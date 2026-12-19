import type {
  MatchCandidateResult,
  MatchDispatchSession,
  TaskCategory,
  TuntunDatabase,
  VirtualStudent,
} from "./types";
import { analyzeCreditAndFraud } from "./credit-engine.ts";

export const MAX_CANDIDATES_PER_ROUND = 3;

const LANDMARKS: Array<{ keywords: string[]; label: string; coords: { x: number; y: number } }> = [
  { keywords: ["梅园", "一食堂", "二食堂"], label: "梅园片区 / 一二食堂", coords: { x: 185, y: 225 } },
  { keywords: ["樱园", "菜鸟", "驿站"], label: "樱园片区 / 菜鸟驿站", coords: { x: 425, y: 165 } },
  { keywords: ["桂园", "超市"], label: "桂园片区 / 生活超市", coords: { x: 635, y: 265 } },
  { keywords: ["枫园", "文印", "打印"], label: "枫园片区 / 文印中心", coords: { x: 315, y: 435 } },
  { keywords: ["湖滨", "三食堂", "校医院", "药"], label: "湖滨片区 / 三食堂", coords: { x: 585, y: 465 } },
];

export const PRESET_TEN_MENTOR_REQUESTS: string[] = [
  "中午12点梅园二食堂帮忙带一份热干面回梅园3栋，跑腿费6元",
  "下午4点樱园菜鸟驿站帮忙取一个小件快递送到樱园4栋，跑腿费5元",
  "傍晚18点湖滨三食堂带一份瓦罐汤到湖滨1栋，愿付8元",
  "下午3点枫园文印店帮忙取打印好的复习资料送到枫园2栋，跑腿费7元",
  "中午12点半桂园超市帮忙买一提矿泉水送桂园3栋，跑腿费10元",
  "晚上19点半谁能借一个 Type-C 充电宝送到樱园6栋，跑腿费5元",
  "上午10点半梅园一食堂顺路带杯豆浆和包子到梅园5栋，跑腿费5元",
  "下午5点湖滨快递站代取教材包裹到湖滨4栋，跑腿费8元",
  "晚上20点校医院旁药店帮忙买一盒咽喉含片送桂园1栋，跑腿费12元",
  "中午11点50枫园附近顺路打印一份实验报告送枫园5栋，跑腿费6元",
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function parseHelpRequest(rawText: string, fallbackStudent?: VirtualStudent) {
  const text = rawText.trim();

  let category: TaskCategory = "带饭";
  if (/快递|驿站|包裹|菜鸟/.test(text)) category = "取快递";
  else if (/打印|文印|资料|讲义|报告/.test(text)) category = "打印资料";
  else if (/借|充电宝|雨伞|剪刀|计算器/.test(text)) category = "借物品";
  else if (/买|水|药|超市|日用|纸巾|水果|退烧/.test(text)) category = "买日用品";
  else if (/饭|面|汤|食堂|奶茶|豆浆|包子|盖饭|盒饭/.test(text)) category = "带饭";

  let landmark = LANDMARKS[0];
  for (const lm of LANDMARKS) {
    if (lm.keywords.some((kw) => text.includes(kw))) {
      landmark = lm;
      break;
    }
  }
  if (!LANDMARKS.some((lm) => lm.keywords.some((kw) => text.includes(kw))) && fallbackStudent) {
    landmark = {
      label: fallbackStudent.campusZone,
      keywords: [],
      coords: fallbackStudent.coords,
    };
  }

  let timeSlot = "11:30-13:30";
  if (/上午|早上|9点|10点|11点0/.test(text)) timeSlot = "09:30-11:30";
  else if (/下午|14点|15点|16点|3点|4点/.test(text)) timeSlot = "14:00-17:00";
  else if (/傍晚|晚饭|17点|18点|5点|6点/.test(text)) timeSlot = "17:30-19:30";
  else if (/晚上|深夜|19点|20点|21点|7点|8点/.test(text)) timeSlot = "19:00-21:30";

  const feeMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:元|块|积分|rmb)/i);
  const feeYuan = feeMatch ? Math.min(50, Math.max(2, Number(feeMatch[1]))) : 8;
  const feeCents = Math.round(feeYuan * 100);

  const dropoffMatch = text.match(/(梅园\d栋|樱园\d栋|桂园\d栋|枫园\d栋|湖滨\d栋)/);
  const dropoffLocation = dropoffMatch
    ? dropoffMatch[1]
    : fallbackStudent?.building ?? "梅园1栋";

  return {
    category,
    pickupLocation: landmark.label,
    dropoffLocation,
    timeSlot,
    feeCents,
    targetCoords: landmark.coords,
  };
}

function slotScore(freeSlots: string[], targetSlot: string): number {
  if (freeSlots.includes(targetSlot)) return 100;
  // Check hour overlap
  const parseRange = (s: string) => {
    const [a, b] = s.split("-");
    const toMin = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      return h * 60 + (m || 0);
    };
    return [toMin(a), toMin(b)];
  };
  const [tStart, tEnd] = parseRange(targetSlot);
  for (const slot of freeSlots) {
    const [sStart, sEnd] = parseRange(slot);
    if (Math.min(tEnd, sEnd) - Math.max(tStart, sStart) >= 30) {
      return 85;
    }
    if (Math.abs(tStart - sEnd) <= 60 || Math.abs(sStart - tEnd) <= 60) {
      return 62;
    }
  }
  return 25;
}

export function rankAllCandidates(
  db: TuntunDatabase,
  requesterId: string,
  parsed: ReturnType<typeof parseHelpRequest>
): Omit<MatchCandidateResult, "round" | "response" | "responseNote">[] {
  // Always sync live credit scores from #14!
  const creditReport = analyzeCreditAndFraud(db);
  const fraudStudentIds = new Set(
    creditReport.fraudAlerts.flatMap((a) => a.involvedStudentIds)
  );

  const ranked = db.students
    .filter((s) => s.id !== requesterId && !(db.privacy.ownerId === requesterId && db.privacy.blockedPeerIds.includes(s.id)))
    .map((s) => {
      const dx = s.coords.x - parsed.targetCoords.x;
      const dy = s.coords.y - parsed.targetCoords.y;
      const distanceMeters = Math.max(45, Math.round(Math.hypot(dx, dy) * 1.35));
      const distanceScore = Math.max(15, Math.min(100, Math.round(100 - distanceMeters * 0.13)));
      const freeScore = slotScore(s.freeSlots, parsed.timeSlot);
      const exactWilling = s.willingTags.includes(parsed.category);
      const willingScore = exactWilling ? 100 : 58;
      const creditScore = round1(s.creditScore);
      const hasFraudFlag = fraudStudentIds.has(s.id);

      const totalScore = round1(
        0.35 * distanceScore +
          0.25 * freeScore +
          0.2 * willingScore +
          0.2 * creditScore
      );

      const reasonParts: string[] = [
        `距离${parsed.pickupLocation}约 ${distanceMeters}m（${s.building}）`,
        freeScore >= 85
          ? `在 ${parsed.timeSlot} 时段空闲`
          : freeScore >= 60
          ? `临近时段可协调空档`
          : `当前排期较紧`,
        exactWilling ? `偏好「${parsed.category}」互助` : `可兼顾常规互助`,
        hasFraudFlag
          ? `信用分 ${creditScore}（#14 存在风控降权）`
          : `信用分 ${creditScore}（#14 实时同步）`,
      ];

      return {
        studentId: s.id,
        studentName: s.name,
        tuntunName: s.tuntunName,
        building: s.building,
        campusZone: s.campusZone,
        distanceMeters,
        distanceScore,
        freeScore,
        willingScore,
        creditScore,
        totalScore,
        reasonText: reasonParts.join(" · "),
      };
    });

  ranked.sort((a, b) => b.totalScore - a.totalScore);
  return ranked;
}

function simulateCandidateReply(
  candidate: Omit<MatchCandidateResult, "round" | "response" | "responseNote">,
  seedKey: string,
  feeCents: number,
  forceReject: boolean
): { response: "ACCEPTED" | "REJECTED"; responseNote: string } {
  if (forceReject) {
    return {
      response: "REJECTED",
      responseNote: "主人临时在开小组讨论会，本轮婉拒（触发自动扩圈）",
    };
  }
  if (candidate.creditScore < 65) {
    return {
      response: "REJECTED",
      responseNote: "账号正处于 #14 信用核查期，暂不参与派单",
    };
  }
  if (candidate.freeScore < 50) {
    return {
      response: "REJECTED",
      responseNote: "主人该时段正在上课，豚豚按规则自动婉拒",
    };
  }

  // Deterministic realistic response so ~65% of top-tier matches accept in Round 1 and Round 2 catches the rest
  const h = hashCode(`${seedKey}|${candidate.studentId}`) % 100;
  const acceptThreshold =
    candidate.totalScore >= 82 && feeCents >= 500
      ? 68
      : candidate.totalScore >= 72
      ? 55
      : 42;

  if (h < acceptThreshold) {
    return {
      response: "ACCEPTED",
      responseNote: `${candidate.tuntunName} 已征得主人同意：正好顺路，愿意接单！`,
    };
  }
  const rejectReasons = [
    "主人刚回宿舍准备午休，豚豚代为婉拒",
    "手头已经帮另一位同学带了两份东西，拿不下了",
    "临时接到社团通知要赶去活动室，抱歉这次接不了",
  ];
  return {
    response: "REJECTED",
    responseNote: rejectReasons[h % rejectReasons.length],
  };
}

export function createMatchDispatchSession(
  db: TuntunDatabase,
  params: {
    requesterId: string;
    rawRequest: string;
    autoExpandToMatch?: boolean;
    forceRejectRound1?: boolean;
  }
): MatchDispatchSession {
  const requester = db.students.find((s) => s.id === params.requesterId) ;
  if (!requester || typeof params.rawRequest!=="string" || !params.rawRequest.trim() || params.rawRequest.length>300) throw Error("请核对发单人并填写 300 字内的求助");
  const parsed = parseHelpRequest(params.rawRequest, requester);
  const allRanked = rankAllCandidates(db, requester.id, parsed);

  const sessionId = `MCH-${String(1 + Math.max(100, ...db.matchSessions.map(s=>Number(s.id.slice(4)) || 0)))}`;
  const session: MatchDispatchSession = {
    id: sessionId,
    createdAt: new Date().toISOString(),
    requesterId: requester.id,
    rawRequest: params.rawRequest.trim(),
    parsed,
    currentRound: 0,
    maxPerRound: MAX_CANDIDATES_PER_ROUND,
    status: "DISPATCHING",
    matchedStudentId: null,
    rounds: [],
  };

  const maxRoundsToTry = params.autoExpandToMatch ? 5 : 1;

  for (let r = 1; r <= maxRoundsToTry; r++) {
    const start = (r - 1) * MAX_CANDIDATES_PER_ROUND;
    const slice = allRanked.slice(start, start + MAX_CANDIDATES_PER_ROUND);
    if (slice.length === 0) {
      session.status = "EXHAUSTED";
      break;
    }

    const roundCandidates: MatchCandidateResult[] = [];
    let acceptedInRound: string | null = null;

    for (const c of slice) {
      if (acceptedInRound) {
        roundCandidates.push({
          ...c,
          round: r,
          response: "PENDING",
          responseNote: "本轮已有同学先一步接单，停止打扰",
        });
        continue;
      }
      const forceReject = Boolean(params.forceRejectRound1 && r === 1);
      const reply = simulateCandidateReply(c, `${sessionId}-${params.rawRequest}`, parsed.feeCents, forceReject);

      roundCandidates.push({
        ...c,
        round: r,
        response: reply.response,
        responseNote: reply.responseNote,
      });

      if (reply.response === "ACCEPTED") {
        acceptedInRound = c.studentId;
      }
    }

    session.currentRound = r;
    session.rounds.push({ round: r, candidates: roundCandidates });

    if (acceptedInRound) {
      session.status = "MATCHED";
      session.matchedStudentId = acceptedInRound;
      break;
    }
  }

  db.matchSessions.unshift(session);
  db.matchSessions = db.matchSessions.slice(0, 30);
  db.updatedAt = new Date().toISOString();
  return session;
}

export function expandMatchSessionNextRound(
  db: TuntunDatabase,
  sessionId: string
): MatchDispatchSession {
  const session = db.matchSessions.find((s) => s.id === sessionId);
  if (!session) throw new Error(`未找到派单会话：${sessionId}`);
  if (session.status !== "DISPATCHING") {
    return session;
  }

  const allRanked = rankAllCandidates(db, session.requesterId, session.parsed);
  const nextRound = session.currentRound + 1;
  const seen = new Set(session.rounds.flatMap(r=>r.candidates.map(c=>c.studentId)));
  const slice = allRanked.filter(c=>!seen.has(c.studentId)).slice(0,MAX_CANDIDATES_PER_ROUND);

  if (slice.length === 0) {
    session.status = "EXHAUSTED";
    return session;
  }

  let acceptedId: string | null = null;
  const roundCandidates: MatchCandidateResult[] = slice.map((c) => {
    if (acceptedId) {
      return {
        ...c,
        round: nextRound,
        response: "PENDING",
        responseNote: "本轮已有同学接单，自动停止群发打扰",
      };
    }
    const reply = simulateCandidateReply(
            c,
            `${session.id}-expand-${nextRound}`,
            session.parsed.feeCents,
            false
          );
    if (reply.response === "ACCEPTED") acceptedId = c.studentId;
    return {
      ...c,
      round: nextRound,
      response: reply.response,
      responseNote: reply.responseNote,
    };
  });

  session.currentRound = nextRound;
  session.rounds.push({ round: nextRound, candidates: roundCandidates });
  if (acceptedId) {
    session.status = "MATCHED";
    session.matchedStudentId = acceptedId;
  }
  db.updatedAt = new Date().toISOString();
  return session;
}

export function runBatchTenRequests(
  db: TuntunDatabase,
  requests: string[] = PRESET_TEN_MENTOR_REQUESTS
) {
  const cleanReqs = requests.filter((r) => r.trim().length > 0).slice(0, 10);
  if(!cleanReqs.length)throw Error("请至少填写一条求助");
  const results = cleanReqs.map((raw, idx) => {
    const reqStu = db.students[idx % db.students.length];
    return createMatchDispatchSession(db, {
      requesterId: reqStu.id,
      rawRequest: raw,
      autoExpandToMatch: true,
    });
  });

  const matched = results.filter((r) => r.status === "MATCHED");
  const totalRounds = matched.reduce((s, r) => s + r.currentRound, 0);
  const avgRounds = matched.length > 0 ? round1(totalRounds / matched.length) : 0;
  const maxPerRoundObserved = Math.max(
    0,
    ...results.flatMap((r) => r.rounds.map((rd) => rd.candidates.length))
  );

  return {
    totalRequests: results.length,
    matchedCount: matched.length,
    averageRounds: avgRounds,
    maxPerRoundObserved,
    meetsThreeRoundRule: matched.length === results.length && avgRounds <= 3,
    meetsMaxThreePerRoundRule: maxPerRoundObserved <= MAX_CANDIDATES_PER_ROUND,
    sessions: results,
  };
}
