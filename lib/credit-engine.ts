import type {
  CheatPatternTag,
  HistoricalSeedOrder,
  TaskCategory,
  TuntunDatabase,
} from "./types";

export interface FraudAlert {
  id: string;
  ruleCode: Exclude<CheatPatternTag, "NORMAL">;
  ruleName: string;
  severity: "HIGH" | "MEDIUM";
  involvedStudentIds: string[];
  involvedStudentNames: string[];
  flaggedOrderIds: string[];
  evidenceSummary: string;
}

export interface StudentCreditDetail {
  studentId: string;
  studentName: string;
  tuntunName: string;
  campusZone: string;
  avatarBg: string;
  validHelperOrders: number;
  onTimeHelperOrders: number;
  lateHelperOrders: number;
  validReviewedOrders: number;
  goodReviewCount: number;
  uniqueValidPartners: number;
  fulfillmentRate: number; // 0 - 1
  goodReviewRate: number; // 0 - 1
  baseScore: number;
  fulfillmentBonus: number;
  ratingBonus: number;
  diversityBonus: number;
  latePenalty: number;
  cheatPenalty: number;
  flaggedOrderCount: number;
  flaggedRuleCodes: Array<Exclude<CheatPatternTag, "NORMAL">>;
  finalScore: number;
  formulaExpression: string;
}

export interface CreditAnalyticsPayload {
  computedAt: string;
  scopeNotice: string;
  totalOrdersAnalyzed: number;
  validOrderCount: number;
  flaggedOrderCount: number;
  fraudAlerts: FraudAlert[];
  fraudCountsByRule: Record<Exclude<CheatPatternTag, "NORMAL">, number>;
  studentCredits: StudentCreditDetail[];
  pendingEscrowOrdersForReview: Array<{
    orderId: string;
    title: string;
    category: TaskCategory;
    requesterId: string;
    requesterName: string;
    helperId: string;
    helperName: string;
    amountCents: number;
    alreadyReviewed: boolean;
  }>;
  recentOrders: HistoricalSeedOrder[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function analyzeCreditAndFraud(db: TuntunDatabase): CreditAnalyticsPayload {
  const nameMap = new Map<string, string>();
  for (const s of db.students) nameMap.set(s.id, s.name);

  const orders = db.historicalSeedOrders;
  const flaggedOrderIds = new Set<string>();
  const studentCheatRules = new Map<string, Set<Exclude<CheatPatternTag, "NORMAL">>>();
  const fraudAlerts: FraudAlert[] = [];

  const markStudentRule = (stuId: string, rule: Exclude<CheatPatternTag, "NORMAL">) => {
    if (!studentCheatRules.has(stuId)) studentCheatRules.set(stuId, new Set());
    studentCheatRules.get(stuId)!.add(rule);
  };

  // --- Rule 1: PAIR_FREQUENT (双人高频互刷) ---
  const pairOrders = new Map<string, HistoricalSeedOrder[]>();
  const studentTotalCount = new Map<string, number>();
  for (const o of orders) {
    studentTotalCount.set(o.requesterId, (studentTotalCount.get(o.requesterId) ?? 0) + 1);
    studentTotalCount.set(o.helperId, (studentTotalCount.get(o.helperId) ?? 0) + 1);
    const key =
      o.requesterId < o.helperId
        ? `${o.requesterId}|${o.helperId}`
        : `${o.helperId}|${o.requesterId}`;
    if (!pairOrders.has(key)) pairOrders.set(key, []);
    pairOrders.get(key)!.push(o);
  }

  for (const [key, list] of pairOrders.entries()) {
    if (list.length < 4) continue;
    const [a, b] = key.split("|");
    const hasBothDirections =
      list.some((o) => o.requesterId === a && o.helperId === b) &&
      list.some((o) => o.requesterId === b && o.helperId === a);
    const ratioA = list.length / Math.max(1, studentTotalCount.get(a) ?? 1);
    const ratioB = list.length / Math.max(1, studentTotalCount.get(b) ?? 1);

    if (hasBothDirections && (list.length >= 5 || ratioA >= 0.35 || ratioB >= 0.35)) {
      list.forEach((o) => flaggedOrderIds.add(o.id));
      markStudentRule(a, "PAIR_FREQUENT");
      markStudentRule(b, "PAIR_FREQUENT");
      fraudAlerts.push({
        id: `ALERT-PAIR-${a}-${b}`,
        ruleCode: "PAIR_FREQUENT",
        ruleName: "双人高频双向互刷",
        severity: "HIGH",
        involvedStudentIds: [a, b],
        involvedStudentNames: [nameMap.get(a) ?? a, nameMap.get(b) ?? b],
        flaggedOrderIds: list.map((o) => o.id),
        evidenceSummary: `${nameMap.get(a) ?? a} 与 ${
          nameMap.get(b) ?? b
        } 短期内双向互助高达 ${list.length} 次（占双方总单量 ${Math.round(
          Math.max(ratioA, ratioB) * 100
        )}%），判定为高频刷分。`,
      });
    }
  }

  // --- Rule 2: FLASH_COMPLETE (闪电异常完单 < 2 分钟) ---
  const flashByPair = new Map<string, HistoricalSeedOrder[]>();
  for (const o of orders) {
    if (o.durationMinutes < 2) {
      flaggedOrderIds.add(o.id);
      const key = `${o.requesterId}->${o.helperId}`;
      if (!flashByPair.has(key)) flashByPair.set(key, []);
      flashByPair.get(key)!.push(o);
      markStudentRule(o.requesterId, "FLASH_COMPLETE");
      markStudentRule(o.helperId, "FLASH_COMPLETE");
    }
  }
  for (const [key, list] of flashByPair.entries()) {
    const [req, help] = key.split("->");
    const minSec = Math.round(Math.min(...list.map((o) => o.durationMinutes)) * 60);
    fraudAlerts.push({
      id: `ALERT-FLASH-${req}-${help}`,
      ruleCode: "FLASH_COMPLETE",
      ruleName: "闪电异常完单（<2分钟）",
      severity: "HIGH",
      involvedStudentIds: [req, help],
      involvedStudentNames: [nameMap.get(req) ?? req, nameMap.get(help) ?? help],
      flaggedOrderIds: list.map((o) => o.id),
      evidenceSummary: `${nameMap.get(req) ?? req} → ${
        nameMap.get(help) ?? help
      } 存在 ${list.length} 笔不足 2 分钟即确认送达的异常订单（最快仅 ${minSec} 秒），不符合真实校园配送耗时。`,
    });
  }

  // --- Rule 3: RING_COLLUSION (三人环形小团体闭环刷单 A->B->C->A) ---
  const directedEdges = new Map<string, HistoricalSeedOrder[]>();
  const adjacency = new Map<string, Set<string>>();
  for (const o of orders) {
    const edgeKey = `${o.requesterId}->${o.helperId}`;
    if (!directedEdges.has(edgeKey)) directedEdges.set(edgeKey, []);
    directedEdges.get(edgeKey)!.push(o);
  }
  for (const [edgeKey, list] of directedEdges.entries()) {
    if (list.length >= 2) {
      const [u, v] = edgeKey.split("->");
      if (!adjacency.has(u)) adjacency.set(u, new Set());
      adjacency.get(u)!.add(v);
    }
  }
  const seenRings = new Set<string>();
  for (const [a, aNeighbors] of adjacency.entries()) {
    for (const b of aNeighbors) {
      if (b === a) continue;
      const bNeighbors = adjacency.get(b);
      if (!bNeighbors) continue;
      for (const c of bNeighbors) {
        if (c === a || c === b) continue;
        if (adjacency.get(c)?.has(a)) {
          const ringSorted = [a, b, c].sort().join("|");
          if (seenRings.has(ringSorted)) continue;
          seenRings.add(ringSorted);

          const ringOrders = [
            ...(directedEdges.get(`${a}->${b}`) ?? []),
            ...(directedEdges.get(`${b}->${c}`) ?? []),
            ...(directedEdges.get(`${c}->${a}`) ?? []),
          ];
          ringOrders.forEach((o) => flaggedOrderIds.add(o.id));
          [a, b, c].forEach((id) => markStudentRule(id, "RING_COLLUSION"));

          fraudAlerts.push({
            id: `ALERT-RING-${ringSorted}`,
            ruleCode: "RING_COLLUSION",
            ruleName: "小团体闭环循环刷单",
            severity: "HIGH",
            involvedStudentIds: [a, b, c],
            involvedStudentNames: [
              nameMap.get(a) ?? a,
              nameMap.get(b) ?? b,
              nameMap.get(c) ?? c,
            ],
            flaggedOrderIds: ringOrders.map((o) => o.id),
            evidenceSummary: `图环检测发现 ${nameMap.get(a) ?? a} → ${
              nameMap.get(b) ?? b
            } → ${nameMap.get(c) ?? c} → ${
              nameMap.get(a) ?? a
            } 形成 3 人闭环互刷链（共 ${ringOrders.length} 单，每边 ≥2 笔）。`,
          });
        }
      }
    }
  }

  // --- Rule 4: TINY_TEMPLATE (极低金额 ≤1.5元 + 复读机模板评价) ---
  const tinyByReqComment = new Map<string, HistoricalSeedOrder[]>();
  for (const o of orders) {
    if (o.amountCents <= 150) {
      const k = `${o.requesterId}|${o.comment.trim()}`;
      if (!tinyByReqComment.has(k)) tinyByReqComment.set(k, []);
      tinyByReqComment.get(k)!.push(o);
    }
  }
  for (const [k, list] of tinyByReqComment.entries()) {
    if (list.length >= 3) {
      const [req, cmt] = k.split("|");
      const helpers = Array.from(new Set(list.map((o) => o.helperId)));
      list.forEach((o) => flaggedOrderIds.add(o.id));
      markStudentRule(req, "TINY_TEMPLATE");
      fraudAlerts.push({
        id: `ALERT-TINY-${req}`,
        ruleCode: "TINY_TEMPLATE",
        ruleName: "低额复读机批量刷好评",
        severity: "MEDIUM",
        involvedStudentIds: [req, ...helpers],
        involvedStudentNames: [
          nameMap.get(req) ?? req,
          ...helpers.map((h) => nameMap.get(h) ?? h),
        ],
        flaggedOrderIds: list.map((o) => o.id),
        evidenceSummary: `${nameMap.get(req) ?? req} 连续发起 ${
          list.length
        } 笔 ≤1.50 元超低额单，且使用完全相同模板评语「${cmt}」，触发反刷单拦截。`,
      });
    }
  }

  // --- Transparent Formula Calculation per Student ---
  const studentCredits: StudentCreditDetail[] = db.students.map((stu) => {
    const validHelper = orders.filter(
      (o) => o.helperId === stu.id && !flaggedOrderIds.has(o.id)
    );
    const onTimeHelper = validHelper.filter((o) => o.onTime).length;
    const lateHelper = validHelper.length - onTimeHelper;

    const validInvolved = orders.filter(
      (o) =>
        (o.helperId === stu.id || o.requesterId === stu.id) &&
        !flaggedOrderIds.has(o.id)
    );

    const goodReviewCount = validInvolved.filter((o) => {
      const receivedRating = o.helperId === stu.id ? o.requesterRating : o.helperRating;
      return receivedRating >= 4;
    }).length;

    const partners = new Set<string>();
    for (const o of validInvolved) {
      partners.add(o.helperId === stu.id ? o.requesterId : o.helperId);
    }

    const flaggedCount = orders.filter(
      (o) =>
        (o.helperId === stu.id || o.requesterId === stu.id) &&
        flaggedOrderIds.has(o.id)
    ).length;

    const ruleCodes = Array.from(studentCheatRules.get(stu.id) ?? []);

    const fulfillmentRate =
      validHelper.length > 0 ? onTimeHelper / validHelper.length : 0.8;
    const goodReviewRate =
      validInvolved.length > 0 ? goodReviewCount / validInvolved.length : 0.7;

    const baseScore = 60;
    const fulfillmentBonus = round1(fulfillmentRate * 20);
    const ratingBonus = round1(goodReviewRate * 15);
    const diversityBonus = round1(Math.min(5, partners.size * 0.5));
    const latePenalty = round1(lateHelper * 2);
    const cheatPenalty = round1(ruleCodes.length * 10);

    const rawTotal =
      baseScore +
      fulfillmentBonus +
      ratingBonus +
      diversityBonus -
      latePenalty -
      cheatPenalty;
    const finalScore = clamp(round1(rawTotal), 0, 100);

    // Sync live credit score back onto student record for #15 Demand Matching!
    stu.creditScore = finalScore;

    const formulaExpression = `60 + ${fulfillmentBonus.toFixed(1)}(履约) + ${ratingBonus.toFixed(
      1
    )}(好评) + ${diversityBonus.toFixed(1)}(多元) - ${latePenalty.toFixed(
      1
    )}(迟到) - ${cheatPenalty.toFixed(1)}(刷分扣罚) = ${finalScore.toFixed(1)}`;

    return {
      studentId: stu.id,
      studentName: stu.name,
      tuntunName: stu.tuntunName,
      campusZone: stu.campusZone,
      avatarBg: stu.avatarBg,
      validHelperOrders: validHelper.length,
      onTimeHelperOrders: onTimeHelper,
      lateHelperOrders: lateHelper,
      validReviewedOrders: validInvolved.length,
      goodReviewCount,
      uniqueValidPartners: partners.size,
      fulfillmentRate: round1(fulfillmentRate * 100) / 100,
      goodReviewRate: round1(goodReviewRate * 100) / 100,
      baseScore,
      fulfillmentBonus,
      ratingBonus,
      diversityBonus,
      latePenalty,
      cheatPenalty,
      flaggedOrderCount: flaggedCount,
      flaggedRuleCodes: ruleCodes,
      finalScore,
      formulaExpression,
    };
  });

  studentCredits.sort((a, b) => b.finalScore - a.finalScore);

  const fraudCountsByRule: Record<Exclude<CheatPatternTag, "NORMAL">, number> = {
    PAIR_FREQUENT: fraudAlerts.filter((a) => a.ruleCode === "PAIR_FREQUENT").length,
    FLASH_COMPLETE: fraudAlerts.filter((a) => a.ruleCode === "FLASH_COMPLETE").length,
    RING_COLLUSION: fraudAlerts.filter((a) => a.ruleCode === "RING_COLLUSION").length,
    TINY_TEMPLATE: fraudAlerts.filter((a) => a.ruleCode === "TINY_TEMPLATE").length,
  };

  // Linked settled orders from #13 available for mutual review
  const reviewedEscrowIds = new Set(
    orders
      .filter((o) => o.id.startsWith("REV-"))
      .map((o) => o.id.replace(/^REV-/, ""))
  );
  const pendingEscrowOrdersForReview = db.escrowOrders
    .filter((o) => o.status === "SETTLED" && o.helperId)
    .map((o) => ({
      orderId: o.id,
      title: o.title,
      category: o.category,
      requesterId: o.requesterId,
      requesterName: nameMap.get(o.requesterId) ?? o.requesterId,
      helperId: o.helperId!,
      helperName: nameMap.get(o.helperId!) ?? o.helperId!,
      amountCents: o.amountCents,
      alreadyReviewed: reviewedEscrowIds.has(o.id),
    }));

  return {
    computedAt: new Date().toISOString(),
    scopeNotice: "红线声明：豚豚信用分仅在武汉市青年卡校园互助场景内部使用，不对外提供、不挂钩个人征信。",
    totalOrdersAnalyzed: orders.length,
    validOrderCount: orders.length - flaggedOrderIds.size,
    flaggedOrderCount: flaggedOrderIds.size,
    fraudAlerts,
    fraudCountsByRule,
    studentCredits,
    pendingEscrowOrdersForReview,
    recentOrders: [...orders].slice(-12).reverse(),
  };
}

export interface SubmitReviewInput {
  linkedEscrowOrderId?: string;
  requesterId: string;
  helperId: string;
  category: TaskCategory;
  amountCents: number;
  requesterRating: number;
  helperRating: number;
  comment: string;
  onTime: boolean;
  durationMinutes: number;
}

export function submitMutualReview(
  db: TuntunDatabase,
  input: SubmitReviewInput
): HistoricalSeedOrder {
  if(![input.requesterId,input.helperId].every(id=>db.students.some(s=>s.id===id)) ||
     ![input.requesterRating,input.helperRating].every(n=>Number.isInteger(n)&&n>=1&&n<=5) ||
     typeof input.onTime!=="boolean" || typeof input.comment!=="string" || input.comment.length>500 ||
     !Number.isFinite(input.durationMinutes) || input.durationMinutes<=0 || input.durationMinutes>1440 ||
     !Number.isSafeInteger(input.amountCents) || input.amountCents<100 || input.amountCents>20000 ||
     !["带饭","取快递","买日用品","打印资料","借物品"].includes(input.category)) throw Error("请核对双方身份、评分、任务和用时");
  if(input.linkedEscrowOrderId){
    const settled=db.escrowOrders.find(o=>o.id===input.linkedEscrowOrderId);
    if(!settled||settled.status!=="SETTLED"||settled.helperId!==input.helperId||
      settled.requesterId!==input.requesterId||settled.category!==input.category) throw Error("需要已放款的订单，且互评双方必须与原单一致。");
    input={...input,amountCents:settled.amountCents};
  }
  if (input.requesterId === input.helperId) {
    throw new Error("发单方与接单方不能为同一位虚拟同学。");
  }
  const now = new Date();
  const dur = Math.max(0.2, Number(input.durationMinutes) || 15);
  const id = input.linkedEscrowOrderId
    ? `REV-${input.linkedEscrowOrderId}`
    : `REV-${String(db.historicalSeedOrders.length + 1).padStart(4, "0")}`;

  if (db.historicalSeedOrders.some((o) => o.id === id)) {
    throw new Error(`订单 ${input.linkedEscrowOrderId} 已完成互评，不可重复刷评。`);
  }

  const record: HistoricalSeedOrder = {
    id,
    requesterId: input.requesterId,
    helperId: input.helperId,
    category: input.category,
    amountCents: Math.max(100, Math.round(input.amountCents)),
    createdAt: new Date(now.getTime() - dur * 60_000).toISOString(),
    completedAt: now.toISOString(),
    durationMinutes: dur,
    requesterRating: clamp(Math.round(input.requesterRating), 1, 5),
    helperRating: clamp(Math.round(input.helperRating), 1, 5),
    comment: input.comment.trim() || "准时完成互助，合作愉快！",
    onTime: Boolean(input.onTime),
    cheatPatternTag: "NORMAL",
    source: input.linkedEscrowOrderId ? "ESCROW_LIVE" : "INJECTED_TEST",
  };

  db.historicalSeedOrders.push(record);
  db.updatedAt = now.toISOString();
  analyzeCreditAndFraud(db);
  return record;
}

export function injectFraudTestCase(
  db: TuntunDatabase,
  ruleCode: Exclude<CheatPatternTag, "NORMAL">
): string {
  const now = Date.now();
  const baseSeq = db.historicalSeedOrders.length + 1;

  if (ruleCode === "FLASH_COMPLETE") {
    db.historicalSeedOrders.push({
      id: `INJ-FLASH-${baseSeq}`,
      requesterId: "STU-19",
      helperId: "STU-20",
      category: "带饭",
      amountCents: 400,
      createdAt: new Date(now - 30_000).toISOString(),
      completedAt: new Date(now).toISOString(),
      durationMinutes: 0.5,
      requesterRating: 5,
      helperRating: 5,
      comment: "30秒光速完成测试单",
      onTime: true,
      cheatPatternTag: "FLASH_COMPLETE",
      source: "INJECTED_TEST",
    });
    analyzeCreditAndFraud(db);
    return "已注入 1 笔 30 秒闪电完单（孟思齐 → 杜若溪），风控雷达已即时拦截并扣分！";
  }

  if (ruleCode === "PAIR_FREQUENT") {
    for (let i = 0; i < 6; i++) {
      const even = i % 2 === 0;
      db.historicalSeedOrders.push({
        id: `INJ-PAIR-${baseSeq + i}`,
        requesterId: even ? "STU-21" : "STU-22",
        helperId: even ? "STU-22" : "STU-21",
        category: "带饭",
        amountCents: 300,
        createdAt: new Date(now - (12 - i) * 600_000).toISOString(),
        completedAt: new Date(now - (12 - i) * 600_000 + 5 * 60_000).toISOString(),
        durationMinutes: 5,
        requesterRating: 5,
        helperRating: 5,
        comment: "高频互相带饭测试",
        onTime: true,
        cheatPatternTag: "PAIR_FREQUENT",
        source: "INJECTED_TEST",
      });
    }
    analyzeCreditAndFraud(db);
    return "已注入 6 笔双人双向高频互刷（谢明川 ⇄ 温知夏），风控雷达已即时标记！";
  }

  if (ruleCode === "RING_COLLUSION") {
    const edges: Array<[string, string]> = [
      ["STU-15", "STU-16"],
      ["STU-16", "STU-17"],
      ["STU-17", "STU-15"],
      ["STU-15", "STU-16"],
      ["STU-16", "STU-17"],
      ["STU-17", "STU-15"],
    ];
    edges.forEach(([r, h], idx) => {
      db.historicalSeedOrders.push({
        id: `INJ-RING-${baseSeq + idx}`,
        requesterId: r,
        helperId: h,
        category: "取快递",
        amountCents: 200,
        createdAt: new Date(now - (10 - idx) * 600_000).toISOString(),
        completedAt: new Date(now - (10 - idx) * 600_000 + 6 * 60_000).toISOString(),
        durationMinutes: 6,
        requesterRating: 5,
        helperRating: 5,
        comment: "小团体循环单测试",
        onTime: true,
        cheatPatternTag: "RING_COLLUSION",
        source: "INJECTED_TEST",
      });
    });
    analyzeCreditAndFraud(db);
    return "已注入三人环形闭环刷单（白芷若 → 韩子轩 → 秦舒窈 → 白芷若），图环算法已秒级抓获！";
  }

  // TINY_TEMPLATE
  for (let i = 0; i < 3; i++) {
    db.historicalSeedOrders.push({
      id: `INJ-TINY-${baseSeq + i}`,
      requesterId: "STU-14",
      helperId: `STU-${String(10 + i).padStart(2, "0")}`,
      category: "借物品",
      amountCents: 100,
      createdAt: new Date(now - (5 - i) * 300_000).toISOString(),
      completedAt: new Date(now - (5 - i) * 300_000 + 4 * 60_000).toISOString(),
      durationMinutes: 4,
      requesterRating: 5,
      helperRating: 5,
      comment: "一元模板刷好评测试语句",
      onTime: true,
      cheatPatternTag: "TINY_TEMPLATE",
      source: "INJECTED_TEST",
    });
  }
  analyzeCreditAndFraud(db);
  return "已注入 3 笔 1.00 元复读机模板刷好评（叶景明），低额模板拦截已触发！";
}
