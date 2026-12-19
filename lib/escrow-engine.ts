import type {
  EscrowOrder,
  LedgerEntry,
  LedgerEntryType,
  OrderStatus,
  ReconciliationCheckItem,
  ReconciliationReport,
  SandboxLimitsConfig,
  TaskCategory,
  TuntunDatabase,
  VirtualStudent,
} from "./types";
import { formatYuan } from "./format.ts";
import { generateHistoricalSeedOrders, generateVirtualStudents } from "./seed-data.ts";
import { createInitialPrivacyState } from "./privacy-guard.ts";
import { createSampleDiaries } from "./diary-generator.ts";
import { analyzeCreditAndFraud } from "./credit-engine.ts";

export const ESCROW_POOL_ACCOUNT_ID = "PLATFORM_ESCROW_POOL";
export const ESCROW_POOL_ACCOUNT_LABEL = "平台担保托管池（沙盒）";

export const ACTIVE_ESCROW_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "FROZEN",
  "ACCEPTED",
  "DELIVERED",
  "DISPUTED",
]);

function findStudent(db: TuntunDatabase, studentId: string): VirtualStudent {
  const s = db.students.find((item) => item.id === studentId);
  if (!s) {
    throw new Error(`未找到虚拟同学账户：${studentId}`);
  }
  return s;
}

function findOrder(db: TuntunDatabase, orderId: string): EscrowOrder {
  const o = db.escrowOrders.find((item) => item.id === orderId);
  if (!o) {
    throw new Error(`未找到互助订单：${orderId}`);
  }
  return o;
}

function nextOrderId(db: TuntunDatabase): string {
  const id = `ORD-${String(db.nextOrderSeq).padStart(4, "0")}`;
  db.nextOrderSeq += 1;
  return id;
}

function nextLedgerId(db: TuntunDatabase): string {
  const id = `TX-${String(db.nextLedgerSeq).padStart(5, "0")}`;
  db.nextLedgerSeq += 1;
  return id;
}

function appendLedger(
  db: TuntunDatabase,
  params: {
    orderId: string;
    timestamp: string;
    type: LedgerEntryType;
    fromAccountId: string;
    fromAccountLabel: string;
    toAccountId: string;
    toAccountLabel: string;
    amountCents: number;
    balanceSnapshot: string;
    note: string;
  }
): LedgerEntry {
  const entry: LedgerEntry = {
    id: nextLedgerId(db),
    orderId: params.orderId,
    timestamp: params.timestamp,
    type: params.type,
    fromAccountId: params.fromAccountId,
    fromAccountLabel: params.fromAccountLabel,
    toAccountId: params.toAccountId,
    toAccountLabel: params.toAccountLabel,
    amountCents: params.amountCents,
    escrowPoolAfterCents: db.escrowPoolCents,
    balanceSnapshot: params.balanceSnapshot,
    note: params.note,
  };
  db.ledger.unshift(entry);
  return entry;
}

function pushTimeline(
  order: EscrowOrder,
  fromStatus: OrderStatus | "NONE",
  toStatus: OrderStatus,
  actor: string,
  summary: string,
  timestamp: string
) {
  order.timeline.push({
    id: `EVT-${order.timeline.length + 1}`,
    timestamp,
    fromStatus,
    toStatus,
    actor,
    summary,
  });
}

function getLocalDateKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getUserDailyUsedCents(
  db: TuntunDatabase,
  requesterId: string,
  refIso: string = new Date().toISOString()
): number {
  const todayKey = getLocalDateKey(refIso);
  return db.escrowOrders
    .filter(
      (o) =>
        o.requesterId === requesterId &&
        getLocalDateKey(o.createdAt) === todayKey &&
        o.status !== "TIMEOUT_REFUNDED" &&
        o.status !== "CANCELLED_REFUNDED"
    )
    .reduce((acc, o) => acc + o.amountCents, 0);
}

export function sweepExpiredOrders(
  db: TuntunDatabase,
  nowIso: string = new Date().toISOString()
): number {
  const nowMs = new Date(nowIso).getTime();
  let count = 0;
  for (const order of db.escrowOrders) {
    if (order.status === "FROZEN" && new Date(order.acceptDeadlineAt).getTime() <= nowMs) {
      timeoutRefundOrder(db, order.id, { simulated: false, nowIso });
      count += 1;
    }
  }
  return count;
}

export interface CreateOrderInput {
  requesterId: string;
  title: string;
  category: TaskCategory;
  pickupLocation: string;
  dropoffLocation: string;
  amountCents: number;
  timeoutMinutes?: number;
  nowIso?: string;
}

export function createEscrowOrder(db: TuntunDatabase, input: CreateOrderInput): EscrowOrder {
  const nowIso = input.nowIso ?? new Date().toISOString();
  sweepExpiredOrders(db, nowIso);

  const requester = findStudent(db, input.requesterId);
  if(!Number.isSafeInteger(input.amountCents) || (input.timeoutMinutes!==undefined &&
    (!Number.isInteger(input.timeoutMinutes)||input.timeoutMinutes<1||input.timeoutMinutes>180))) throw Error("请检查积分精度和接单时限");
  if(!["带饭","取快递","买日用品","打印资料","借物品"].includes(input.category) ||
    [input.title,input.pickupLocation,input.dropoffLocation].some(x=>typeof x!=="string"||!x.trim()||x.length>160)) throw Error("请核对任务类型、描述和起止地点");
  const amountCents = input.amountCents;

  if (!input.title.trim()) {
    throw new Error("请填写互助任务描述。");
  }
  if (!Number.isFinite(amountCents) || amountCents < 100) {
    throw new Error("跑腿费最低为 1.00 虚拟积分。");
  }
  if (amountCents > db.limits.maxSingleOrderCents) {
    throw new Error(
      `风控拦截：单笔跑腿费 ${formatYuan(amountCents)} 超过当前单笔上限 ${formatYuan(
        db.limits.maxSingleOrderCents
      )} 虚拟元（红线默认 50.00）。`
    );
  }

  const usedToday = getUserDailyUsedCents(db, requester.id, nowIso);
  if (usedToday + amountCents > db.limits.maxDailyUserCents) {
    throw new Error(
      `风控拦截：${requester.name} 今日已用额度 ${formatYuan(
        usedToday
      )}，加上本单 ${formatYuan(amountCents)} 将超过每日上限 ${formatYuan(
        db.limits.maxDailyUserCents
      )} 虚拟元。`
    );
  }

  if (requester.wallet.availableCents < amountCents) {
    throw new Error(
      `虚拟积分不足：${requester.name} 当前可用 ${formatYuan(
        requester.wallet.availableCents
      )}，无法冻结 ${formatYuan(amountCents)}。`
    );
  }

  const timeoutMin = Math.max(
    1,
    Math.min(180, Math.round(input.timeoutMinutes ?? db.limits.defaultTimeoutMinutes))
  );
  const acceptDeadlineAt = new Date(new Date(nowIso).getTime() + timeoutMin * 60_000).toISOString();

  // Execute atomic freeze
  requester.wallet.availableCents -= amountCents;
  requester.wallet.frozenCents += amountCents;
  db.escrowPoolCents += amountCents;

  const orderId = nextOrderId(db);
  const order: EscrowOrder = {
    id: orderId,
    title: input.title.trim(),
    category: input.category,
    pickupLocation: input.pickupLocation.trim() || "校园指定地点",
    dropoffLocation: input.dropoffLocation.trim() || requester.building,
    requesterId: requester.id,
    helperId: null,
    amountCents,
    status: "FROZEN",
    createdAt: nowIso,
    acceptDeadlineAt,
    updatedAt: nowIso,
    timeline: [],
  };

  pushTimeline(
    order,
    "NONE",
    "FROZEN",
    `${requester.name}（发单方）`,
    `创建互助单并冻结跑腿费 ${formatYuan(amountCents)} 积分至平台担保池（${timeoutMin} 分钟无人接单将自动退回）`,
    nowIso
  );

  db.escrowOrders.unshift(order);
  db.updatedAt = nowIso;

  appendLedger(db, {
    orderId,
    timestamp: nowIso,
    type: "FREEZE",
    fromAccountId: `${requester.id}:AVAILABLE`,
    fromAccountLabel: `${requester.name} · 可用积分`,
    toAccountId: ESCROW_POOL_ACCOUNT_ID,
    toAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
    amountCents,
    balanceSnapshot: `${requester.name} 可用 ${formatYuan(
      requester.wallet.availableCents
    )} / 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
    note: `下单冻结跑腿费：${order.title}`,
  });

  return order;
}

export function acceptEscrowOrder(
  db: TuntunDatabase,
  orderId: string,
  helperId: string,
  nowIso: string = new Date().toISOString()
): EscrowOrder {
  sweepExpiredOrders(db, nowIso);
  const order = findOrder(db, orderId);
  const helper = findStudent(db, helperId);

  if (order.status !== "FROZEN") {
    throw new Error(`订单当前状态为 ${order.status}，只有待接单(FROZEN)状态可以接单。`);
  }
  if(db.privacy?.ownerId===order.requesterId&&db.privacy.blockedPeerIds.includes(helper.id))throw Error("接单人已被屏蔽，请更换同学。");
  if (order.requesterId === helper.id) {
    throw new Error("发单方不能接自己的互助单，请选择其他虚拟同学。");
  }

  order.helperId = helper.id;
  order.status = "ACCEPTED";
  order.updatedAt = nowIso;
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    "FROZEN",
    "ACCEPTED",
    `${helper.name}（接单方）`,
    `${helper.tuntunName} 已接单前往「${order.pickupLocation}」，担保金 ${formatYuan(
      order.amountCents
    )} 继续由平台托管`,
    nowIso
  );

  return order;
}

export function markOrderDelivered(
  db: TuntunDatabase,
  orderId: string,
  nowIso: string = new Date().toISOString()
): EscrowOrder {
  const order = findOrder(db, orderId);
  if (order.status !== "ACCEPTED") {
    throw new Error(`订单当前状态为 ${order.status}，只有配送中(ACCEPTED)状态可以标记送达。`);
  }
  const helper = findStudent(db, order.helperId!);

  order.status = "DELIVERED";
  order.updatedAt = nowIso;
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    "ACCEPTED",
    "DELIVERED",
    `${helper.name}（接单方）`,
    `已送达「${order.dropoffLocation}」，等待发单方确认收货后自动放款`,
    nowIso
  );

  return order;
}

export function confirmAndReleaseOrder(
  db: TuntunDatabase,
  orderId: string,
  nowIso: string = new Date().toISOString()
): EscrowOrder {
  const order = findOrder(db, orderId);
  if (order.status !== "DELIVERED" && order.status !== "ACCEPTED") {
    throw new Error(`订单当前状态为 ${order.status}，不可执行确认放款。`);
  }
  if (!order.helperId) {
    throw new Error("订单尚无接单方，无法放款。");
  }

  const requester = findStudent(db, order.requesterId);
  const helper = findStudent(db, order.helperId);
  const prevStatus = order.status;

  requester.wallet.frozenCents -= order.amountCents;
  db.escrowPoolCents -= order.amountCents;
  helper.wallet.availableCents += order.amountCents;

  order.status = "SETTLED";
  order.updatedAt = nowIso;
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    prevStatus,
    "SETTLED",
    `${requester.name}（发单方）`,
    `已确认收货，担保池自动放款 ${formatYuan(order.amountCents)} 积分至 ${helper.name} 可用账户`,
    nowIso
  );

  appendLedger(db, {
    orderId: order.id,
    timestamp: nowIso,
    type: "RELEASE",
    fromAccountId: ESCROW_POOL_ACCOUNT_ID,
    fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
    toAccountId: `${helper.id}:AVAILABLE`,
    toAccountLabel: `${helper.name} · 可用积分`,
    amountCents: order.amountCents,
    balanceSnapshot: `${requester.name} 冻结 ${formatYuan(
      requester.wallet.frozenCents
    )}；${helper.name} 可用 ${formatYuan(helper.wallet.availableCents)}`,
    note: `发单方确认收货，担保放款给 ${helper.name}`,
  });

  return order;
}

export function timeoutRefundOrder(
  db: TuntunDatabase,
  orderId: string,
  options: { simulated?: boolean; nowIso?: string } = {}
): EscrowOrder {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const order = findOrder(db, orderId);

  if (order.status !== "FROZEN") {
    throw new Error(`订单当前状态为 ${order.status}，只有待接单(FROZEN)状态可触发超时退回。`);
  }
  if (!options.simulated && new Date(order.acceptDeadlineAt).getTime() > new Date(nowIso).getTime()) {
    throw new Error("订单尚未到达接单超时时间，可使用“模拟超时”按钮立即演示超时退回。");
  }

  const requester = findStudent(db, order.requesterId);

  requester.wallet.frozenCents -= order.amountCents;
  db.escrowPoolCents -= order.amountCents;
  requester.wallet.availableCents += order.amountCents;

  order.status = "TIMEOUT_REFUNDED";
  order.updatedAt = nowIso;
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    "FROZEN",
    "TIMEOUT_REFUNDED",
    options.simulated ? "沙盒定时任务（模拟超时触发）" : "系统定时任务",
    `超过接单时限无人接单，系统自动解冻并全额退回 ${formatYuan(
      order.amountCents
    )} 积分至 ${requester.name} 可用账户`,
    nowIso
  );

  appendLedger(db, {
    orderId: order.id,
    timestamp: nowIso,
    type: "TIMEOUT_REFUND",
    fromAccountId: ESCROW_POOL_ACCOUNT_ID,
    fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
    toAccountId: `${requester.id}:AVAILABLE`,
    toAccountLabel: `${requester.name} · 可用积分`,
    amountCents: order.amountCents,
    balanceSnapshot: `${requester.name} 可用 ${formatYuan(
      requester.wallet.availableCents
    )} / 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
    note: options.simulated
      ? "模拟超时未接单，系统自动全额原路退回"
      : "超时未接单，系统自动全额原路退回",
  });

  return order;
}

export function cancelFrozenOrder(
  db: TuntunDatabase,
  orderId: string,
  nowIso: string = new Date().toISOString()
): EscrowOrder {
  const order = findOrder(db, orderId);
  if (order.status !== "FROZEN") {
    throw new Error("只有无人接单的待接单(FROZEN)订单可以直接取消。");
  }
  const requester = findStudent(db, order.requesterId);

  requester.wallet.frozenCents -= order.amountCents;
  db.escrowPoolCents -= order.amountCents;
  requester.wallet.availableCents += order.amountCents;

  order.status = "CANCELLED_REFUNDED";
  order.updatedAt = nowIso;
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    "FROZEN",
    "CANCELLED_REFUNDED",
    `${requester.name}（发单方）`,
    `无人接单前主动取消订单，冻结积分 ${formatYuan(order.amountCents)} 已全额退回`,
    nowIso
  );

  appendLedger(db, {
    orderId: order.id,
    timestamp: nowIso,
    type: "CANCEL_REFUND",
    fromAccountId: ESCROW_POOL_ACCOUNT_ID,
    fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
    toAccountId: `${requester.id}:AVAILABLE`,
    toAccountLabel: `${requester.name} · 可用积分`,
    amountCents: order.amountCents,
    balanceSnapshot: `${requester.name} 可用 ${formatYuan(
      requester.wallet.availableCents
    )} / 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
    note: "发单方取消未接单互助，全额退回可用账户",
  });

  return order;
}

export function raiseOrderDispute(
  db: TuntunDatabase,
  orderId: string,
  params: { raisedBy: "REQUESTER" | "HELPER"; reason: string; nowIso?: string }
): EscrowOrder {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const order = findOrder(db, orderId);
  if (order.status !== "ACCEPTED" && order.status !== "DELIVERED") {
    throw new Error("只有配送中(ACCEPTED)或待确认(DELIVERED)的订单可以发起争议。");
  }
  const reason = params.reason.trim();
  if (!reason) {
    throw new Error("请填写争议原因。");
  }

  const requester = findStudent(db, order.requesterId);
  const helper = findStudent(db, order.helperId!);
  const prevStatus = order.status;
  const actorLabel =
    params.raisedBy === "REQUESTER"
      ? `${requester.name}（发单方）`
      : `${helper.name}（接单方）`;

  order.status = "DISPUTED";
  order.updatedAt = nowIso;
  order.dispute = {
    raisedBy: params.raisedBy,
    raisedAt: nowIso,
    reason,
  };
  db.updatedAt = nowIso;

  pushTimeline(
    order,
    prevStatus,
    "DISPUTED",
    actorLabel,
    `发起争议并转入人工仲裁：${reason}（担保金 ${formatYuan(order.amountCents)} 保持锁定）`,
    nowIso
  );

  appendLedger(db, {
    orderId: order.id,
    timestamp: nowIso,
    type: "DISPUTE_LOCK",
    fromAccountId: ESCROW_POOL_ACCOUNT_ID,
    fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
    toAccountId: ESCROW_POOL_ACCOUNT_ID,
    toAccountLabel: "平台担保托管池（争议锁定）",
    amountCents: order.amountCents,
    balanceSnapshot: `托管池总额 ${formatYuan(db.escrowPoolCents)}（争议暂停放款）`,
    note: `争议锁定待人工仲裁：${reason}`,
  });

  return order;
}

export interface ResolveDisputeInput {
  type: "REFUND_REQUESTER" | "RELEASE_HELPER" | "SPLIT";
  helperReleaseCents?: number;
  arbiterNote: string;
  nowIso?: string;
}

export function resolveOrderDispute(
  db: TuntunDatabase,
  orderId: string,
  input: ResolveDisputeInput
): EscrowOrder {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const order = findOrder(db, orderId);
  if (order.status !== "DISPUTED" || !order.dispute) {
    throw new Error("只有处于争议中(DISPUTED)的订单才能执行人工仲裁。");
  }

  const requester = findStudent(db, order.requesterId);
  const helper = findStudent(db, order.helperId!);
  const note = input.arbiterNote.trim() || "人工仲裁员核实凭证后完成裁决";

  let requesterRefundCents = 0;
  if(!["REFUND_REQUESTER","RELEASE_HELPER","SPLIT"].includes(input.type) ||
    (input.helperReleaseCents!==undefined&&!Number.isSafeInteger(input.helperReleaseCents))) throw Error("请检查仲裁类型和分配金额");
  let helperReleaseCents = 0;
  let nextStatus: OrderStatus = "RESOLVED_REFUND";

  if (input.type === "REFUND_REQUESTER") {
    requesterRefundCents = order.amountCents;
    helperReleaseCents = 0;
    nextStatus = "RESOLVED_REFUND";
  } else if (input.type === "RELEASE_HELPER") {
    requesterRefundCents = 0;
    helperReleaseCents = order.amountCents;
    nextStatus = "RESOLVED_RELEASE";
  } else {
    const rawHelper = Math.round(input.helperReleaseCents ?? Math.floor(order.amountCents / 2));
    if (rawHelper <= 0 || rawHelper >= order.amountCents) {
      throw new Error(
        `拆分结算时，放款给接单方的金额必须大于 0 且小于订单总额 ${formatYuan(order.amountCents)}。`
      );
    }
    helperReleaseCents = rawHelper;
    requesterRefundCents = order.amountCents - rawHelper;
    nextStatus = "RESOLVED_SPLIT";
  }

  requester.wallet.frozenCents -= order.amountCents;
  db.escrowPoolCents -= order.amountCents;
  if (requesterRefundCents > 0) {
    requester.wallet.availableCents += requesterRefundCents;
  }
  if (helperReleaseCents > 0) {
    helper.wallet.availableCents += helperReleaseCents;
  }

  order.status = nextStatus;
  order.updatedAt = nowIso;
  order.dispute.resolution = {
    type: input.type,
    requesterRefundCents,
    helperReleaseCents,
    arbiterNote: note,
    resolvedAt: nowIso,
  };
  db.updatedAt = nowIso;

  if (input.type === "REFUND_REQUESTER") {
    pushTimeline(
      order,
      "DISPUTED",
      nextStatus,
      "平台人工仲裁员",
      `仲裁裁决：全额退回发单方 ${requester.name} ${formatYuan(requesterRefundCents)} 积分。说明：${note}`,
      nowIso
    );
    appendLedger(db, {
      orderId: order.id,
      timestamp: nowIso,
      type: "ARBITRATION_REFUND",
      fromAccountId: ESCROW_POOL_ACCOUNT_ID,
      fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
      toAccountId: `${requester.id}:AVAILABLE`,
      toAccountLabel: `${requester.name} · 可用积分`,
      amountCents: requesterRefundCents,
      balanceSnapshot: `${requester.name} 可用 ${formatYuan(
        requester.wallet.availableCents
      )} / 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
      note: `人工仲裁全额退回：${note}`,
    });
  } else if (input.type === "RELEASE_HELPER") {
    pushTimeline(
      order,
      "DISPUTED",
      nextStatus,
      "平台人工仲裁员",
      `仲裁裁决：全额放款给接单方 ${helper.name} ${formatYuan(helperReleaseCents)} 积分。说明：${note}`,
      nowIso
    );
    appendLedger(db, {
      orderId: order.id,
      timestamp: nowIso,
      type: "ARBITRATION_RELEASE",
      fromAccountId: ESCROW_POOL_ACCOUNT_ID,
      fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
      toAccountId: `${helper.id}:AVAILABLE`,
      toAccountLabel: `${helper.name} · 可用积分`,
      amountCents: helperReleaseCents,
      balanceSnapshot: `${helper.name} 可用 ${formatYuan(
        helper.wallet.availableCents
      )}；${requester.name} 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
      note: `人工仲裁全额放款：${note}`,
    });
  } else {
    pushTimeline(
      order,
      "DISPUTED",
      nextStatus,
      "平台人工仲裁员",
      `仲裁裁决：拆分结算（放款 ${helper.name} ${formatYuan(
        helperReleaseCents
      )} + 退回 ${requester.name} ${formatYuan(requesterRefundCents)}）。说明：${note}`,
      nowIso
    );
    appendLedger(db, {
      orderId: order.id,
      timestamp: nowIso,
      type: "ARBITRATION_SPLIT",
      fromAccountId: ESCROW_POOL_ACCOUNT_ID,
      fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
      toAccountId: `${helper.id}:AVAILABLE`,
      toAccountLabel: `${helper.name} · 可用积分`,
      amountCents: helperReleaseCents,
      balanceSnapshot: `${helper.name} 可用 ${formatYuan(helper.wallet.availableCents)}`,
      note: `人工仲裁拆分（接单方部分）：${note}`,
    });
    appendLedger(db, {
      orderId: order.id,
      timestamp: nowIso,
      type: "ARBITRATION_SPLIT",
      fromAccountId: ESCROW_POOL_ACCOUNT_ID,
      fromAccountLabel: ESCROW_POOL_ACCOUNT_LABEL,
      toAccountId: `${requester.id}:AVAILABLE`,
      toAccountLabel: `${requester.name} · 可用积分`,
      amountCents: requesterRefundCents,
      balanceSnapshot: `${requester.name} 可用 ${formatYuan(
        requester.wallet.availableCents
      )} / 冻结 ${formatYuan(requester.wallet.frozenCents)}`,
      note: `人工仲裁拆分（发单方退回部分）：${note}`,
    });
  }

  return order;
}

export function updateSandboxLimits(
  db: TuntunDatabase,
  patch: Partial<SandboxLimitsConfig>
): SandboxLimitsConfig {
  if(Object.values(patch).some(x=>x!==undefined&&!Number.isSafeInteger(x))) throw Error("限额与时限必须为有效整数");
  const nextSingle =
    patch.maxSingleOrderCents !== undefined
      ? Math.round(patch.maxSingleOrderCents)
      : db.limits.maxSingleOrderCents;
  const nextDaily =
    patch.maxDailyUserCents !== undefined
      ? Math.round(patch.maxDailyUserCents)
      : db.limits.maxDailyUserCents;
  const nextTimeout =
    patch.defaultTimeoutMinutes !== undefined
      ? Math.round(patch.defaultTimeoutMinutes)
      : db.limits.defaultTimeoutMinutes;

  if (nextSingle < 100 || nextSingle > 20000) {
    throw new Error("单笔上限需设置在 1.00 ~ 200.00 虚拟元之间（推荐默认 50.00）。");
  }
  if (nextDaily < nextSingle || nextDaily > 100000) {
    throw new Error("每日上限必须大于等于单笔上限，且不超过 1000.00 虚拟元。");
  }
  if (nextTimeout < 1 || nextTimeout > 180) {
    throw new Error("默认接单超时时间需在 1 ~ 180 分钟之间。");
  }

  db.limits = {
    maxSingleOrderCents: nextSingle,
    maxDailyUserCents: nextDaily,
    defaultTimeoutMinutes: nextTimeout,
  };
  db.updatedAt = new Date().toISOString();
  return db.limits;
}

export function computeReconciliation(db: TuntunDatabase): ReconciliationReport {
  const initialIssuedCents = db.students.reduce((s, st) => s + st.wallet.initialCents, 0);
  const totalAvailableCents = db.students.reduce((s, st) => s + st.wallet.availableCents, 0);
  const totalFrozenCents = db.students.reduce((s, st) => s + st.wallet.frozenCents, 0);

  const activeOrdersFrozenCents = db.escrowOrders
    .filter((o) => ACTIVE_ESCROW_STATUSES.has(o.status))
    .reduce((s, o) => s + o.amountCents, 0);

  const settledVolumeCents = db.ledger
    .filter(
      (l) =>
        l.type === "RELEASE" ||
        l.type === "ARBITRATION_RELEASE" ||
        (l.type === "ARBITRATION_SPLIT" && l.note.includes("接单方"))
    )
    .reduce((s, l) => s + l.amountCents, 0);

  const refundedVolumeCents = db.ledger
    .filter(
      (l) =>
        l.type === "TIMEOUT_REFUND" ||
        l.type === "CANCEL_REFUND" ||
        l.type === "ARBITRATION_REFUND" ||
        (l.type === "ARBITRATION_SPLIT" && l.note.includes("退回"))
    )
    .reduce((s, l) => s + l.amountCents, 0);

  // Full double-entry ledger replay check (oldest -> newest)
  const replayAvail = new Map<string, number>();
  for (const st of db.students) {
    replayAvail.set(st.id, st.wallet.initialCents);
  }
  let replayPool = 0;

  const chronoLedger = [...db.ledger].reverse();
  for (const entry of chronoLedger) {
    if (entry.type === "DISPUTE_LOCK") continue;
    if (entry.fromAccountId === ESCROW_POOL_ACCOUNT_ID) {
      replayPool -= entry.amountCents;
      const toStuId = entry.toAccountId.split(":")[0];
      replayAvail.set(toStuId, (replayAvail.get(toStuId) ?? 0) + entry.amountCents);
    } else if (entry.toAccountId === ESCROW_POOL_ACCOUNT_ID) {
      const fromStuId = entry.fromAccountId.split(":")[0];
      replayAvail.set(fromStuId, (replayAvail.get(fromStuId) ?? 0) - entry.amountCents);
      replayPool += entry.amountCents;
    }
  }

  let replayDriftCents = Math.abs(replayPool - db.escrowPoolCents);
  for (const st of db.students) {
    const computedAvail = replayAvail.get(st.id) ?? 0;
    replayDriftCents += Math.abs(computedAvail - st.wallet.availableCents);
  }

  const checks: ReconciliationCheckItem[] = [
    {
      key: "total_conservation",
      label: "全站积分守恒校验（可用总和 + 冻结总和 = 初始发行）",
      expectedCents: initialIssuedCents,
      actualCents: totalAvailableCents + totalFrozenCents,
      diffCents: totalAvailableCents + totalFrozenCents - initialIssuedCents,
      passed: totalAvailableCents + totalFrozenCents === initialIssuedCents,
    },
    {
      key: "pool_vs_frozen",
      label: "担保托管池余额 = 全体同学冻结积分总和",
      expectedCents: totalFrozenCents,
      actualCents: db.escrowPoolCents,
      diffCents: db.escrowPoolCents - totalFrozenCents,
      passed: db.escrowPoolCents === totalFrozenCents,
    },
    {
      key: "pool_vs_active_orders",
      label: "担保托管池余额 = 在途未终结订单冻结总和",
      expectedCents: activeOrdersFrozenCents,
      actualCents: db.escrowPoolCents,
      diffCents: db.escrowPoolCents - activeOrdersFrozenCents,
      passed: db.escrowPoolCents === activeOrdersFrozenCents,
    },
    {
      key: "ledger_replay",
      label: `全量复式流水逐笔重放校验（共 ${db.ledger.length} 笔流水）`,
      expectedCents: 0,
      actualCents: replayDriftCents,
      diffCents: replayDriftCents,
      passed: replayDriftCents === 0,
    },
  ];

  return {
    isBalanced: checks.every((c) => c.passed),
    checkedAt: new Date().toISOString(),
    initialIssuedCents,
    totalAvailableCents,
    totalFrozenCents,
    escrowPoolCents: db.escrowPoolCents,
    activeOrdersFrozenCents,
    settledVolumeCents,
    refundedVolumeCents,
    checks,
  };
}

export function createInitialDatabase(): TuntunDatabase {
  const now = Date.now();
  const isoAt = (offsetMinutes: number) => new Date(now + offsetMinutes * 60_000).toISOString();

  const students = generateVirtualStudents();
  const historicalSeedOrders = generateHistoricalSeedOrders(students);

  const db: TuntunDatabase = {
    version: 2,
    createdAt: isoAt(-60),
    updatedAt: isoAt(0),
    limits: {
      maxSingleOrderCents: 5000, // 严守红线：单笔默认上限 50.00 虚拟元
      maxDailyUserCents: 15000, // 默认每日上限 150.00 虚拟元
      defaultTimeoutMinutes: 15,
    },
    escrowPoolCents: 0,
    nextOrderSeq: 1301,
    nextLedgerSeq: 1,
    students,
    escrowOrders: [],
    ledger: [],
    historicalSeedOrders,
    privacy: createInitialPrivacyState(students[0]),
    matchSessions: [],
    diaries: createSampleDiaries(),
  };

  // Sync live credit scores from #14 onto students on bootstrap
  analyzeCreditAndFraud(db);

  // Seed 5 showcase orders covering EVERY required path cleanly through real engine methods!
  // 1) 完整正常放款闭环 (SETTLED)
  const o1 = createEscrowOrder(db, {
    requesterId: "STU-01",
    title: "梅园二食堂帮忙带一份热干面 + 蛋酒",
    category: "带饭",
    pickupLocation: "梅园二食堂一楼窗口",
    dropoffLocation: "梅园1栋楼下自提点",
    amountCents: 850,
    timeoutMinutes: 15,
    nowIso: isoAt(-50),
  });
  acceptEscrowOrder(db, o1.id, "STU-02", isoAt(-46));
  markOrderDelivered(db, o1.id, isoAt(-28));
  confirmAndReleaseOrder(db, o1.id, isoAt(-25));

  // 2) 超时未接单自动退回 (TIMEOUT_REFUNDED)
  const o2 = createEscrowOrder(db, {
    requesterId: "STU-06",
    title: "校医院旁药店代买一盒退烧贴",
    category: "买日用品",
    pickupLocation: "校医院旁便利药房",
    dropoffLocation: "梅园3栋宿管台",
    amountCents: 1000,
    timeoutMinutes: 10,
    nowIso: isoAt(-40),
  });
  timeoutRefundOrder(db, o2.id, { simulated: false, nowIso: isoAt(-29) });

  // 3) 争议中 · 等待现场演示人工仲裁 (DISPUTED)
  const o3 = createEscrowOrder(db, {
    requesterId: "STU-07",
    title: "湖滨三食堂带一份莲藕排骨瓦罐汤",
    category: "带饭",
    pickupLocation: "湖滨三食堂二楼",
    dropoffLocation: "樱园4栋门厅",
    amountCents: 1500,
    timeoutMinutes: 15,
    nowIso: isoAt(-35),
  });
  acceptEscrowOrder(db, o3.id, "STU-08", isoAt(-32));
  markOrderDelivered(db, o3.id, isoAt(-16));
  raiseOrderDispute(db, o3.id, {
    raisedBy: "REQUESTER",
    reason: "送达时外包装破损、汤洒出约一半，双方对跑腿费是否全额支付存在分歧，申请人工仲裁",
    nowIso: isoAt(-12),
  });

  // 4) 已送达 · 待发单方确认放款 (DELIVERED)
  const o4 = createEscrowOrder(db, {
    requesterId: "STU-04",
    title: "文印店代取高数期末复习讲义（已装订）",
    category: "打印资料",
    pickupLocation: "枫园南门文印中心",
    dropoffLocation: "枫园2栋一楼大厅",
    amountCents: 1200,
    timeoutMinutes: 15,
    nowIso: isoAt(-20),
  });
  acceptEscrowOrder(db, o4.id, "STU-05", isoAt(-17));
  markOrderDelivered(db, o4.id, isoAt(-4));

  // 5) 待接单 · 可现场演示“接单”或“模拟超时退回” (FROZEN)
  createEscrowOrder(db, {
    requesterId: "STU-03",
    title: "樱园菜鸟驿站顺路代取一个小件快递",
    category: "取快递",
    pickupLocation: "樱园菜鸟驿站 3 号货架",
    dropoffLocation: "桂园1栋宿管阿姨处",
    amountCents: 600,
    timeoutMinutes: 15,
    nowIso: isoAt(-2),
  });

  return db;
}
