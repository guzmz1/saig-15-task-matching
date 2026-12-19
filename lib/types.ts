export type OrderStatus =
  | "FROZEN"
  | "ACCEPTED"
  | "DELIVERED"
  | "SETTLED"
  | "TIMEOUT_REFUNDED"
  | "CANCELLED_REFUNDED"
  | "DISPUTED"
  | "RESOLVED_REFUND"
  | "RESOLVED_RELEASE"
  | "RESOLVED_SPLIT";

export type LedgerEntryType =
  | "FREEZE"
  | "RELEASE"
  | "TIMEOUT_REFUND"
  | "CANCEL_REFUND"
  | "DISPUTE_LOCK"
  | "ARBITRATION_REFUND"
  | "ARBITRATION_RELEASE"
  | "ARBITRATION_SPLIT";

export type TaskCategory = "带饭" | "取快递" | "买日用品" | "打印资料" | "借物品";

export type PersonalityType = "social" | "shy" | "tsundere";

export interface VirtualStudent {
  id: string;
  name: string;
  tuntunName: string;
  avatarBg: string;
  personality: PersonalityType;
  campusZone: string;
  building: string;
  coords: { x: number; y: number };
  freeSlots: string[];
  willingTags: TaskCategory[];
  creditScore: number;
  privacyDefaults: {
    publicBuildingZone: string;
    privatePhoneMock: string;
    privateDormRoomMock: string;
    privateScheduleMock: string;
  };
  wallet: {
    initialCents: number;
    availableCents: number;
    frozenCents: number;
  };
}

export interface OrderTimelineEvent {
  id: string;
  timestamp: string;
  fromStatus: OrderStatus | "NONE";
  toStatus: OrderStatus;
  actor: string;
  summary: string;
}

export interface DisputeInfo {
  raisedBy: "REQUESTER" | "HELPER";
  raisedAt: string;
  reason: string;
  resolution?: {
    type: "REFUND_REQUESTER" | "RELEASE_HELPER" | "SPLIT";
    requesterRefundCents: number;
    helperReleaseCents: number;
    arbiterNote: string;
    resolvedAt: string;
  };
}

export interface EscrowOrder {
  requestKey?:string;
  id: string;
  title: string;
  category: TaskCategory;
  pickupLocation: string;
  dropoffLocation: string;
  requesterId: string;
  helperId: string | null;
  amountCents: number;
  status: OrderStatus;
  createdAt: string;
  acceptDeadlineAt: string;
  updatedAt: string;
  dispute?: DisputeInfo;
  timeline: OrderTimelineEvent[];
}

export interface LedgerEntry {
  id: string;
  orderId: string;
  timestamp: string;
  type: LedgerEntryType;
  fromAccountId: string;
  fromAccountLabel: string;
  toAccountId: string;
  toAccountLabel: string;
  amountCents: number;
  escrowPoolAfterCents: number;
  balanceSnapshot: string;
  note: string;
}

export interface SandboxLimitsConfig {
  maxSingleOrderCents: number; // 红线默认 5000 (50.00 虚拟元)
  maxDailyUserCents: number; // 默认 15000 (150.00 虚拟元)
  defaultTimeoutMinutes: number; // 默认 15 分钟未接单自动退回
}

export type CheatPatternTag =
  | "NORMAL"
  | "PAIR_FREQUENT"
  | "FLASH_COMPLETE"
  | "RING_COLLUSION"
  | "TINY_TEMPLATE";

export interface HistoricalSeedOrder {
  id: string;
  requesterId: string;
  helperId: string;
  category: TaskCategory;
  amountCents: number;
  createdAt: string;
  completedAt: string;
  durationMinutes: number;
  requesterRating: number;
  helperRating: number;
  comment: string;
  onTime: boolean;
  cheatPatternTag: CheatPatternTag;
  source?: "SEED" | "ESCROW_LIVE" | "INJECTED_TEST";
}

// #12 Privacy & Authorization types
export interface PrivacyFieldPolicy {
  key: "buildingZone" | "freeSlots" | "phone" | "dormRoom" | "schedule" | "realName";
  label: string;
  value: string;
  allowExternal: boolean;
  sensitivity: "PUBLIC_DEFAULT" | "PRIVATE_DEFAULT";
}

export type HighRiskActionType = "SPEND_MONEY" | "MEET_IN_PERSON" | "DISCLOSE_LOCATION";

export interface OwnerApprovalRequest {
  id: string;
  timestamp: string;
  peerId: string;
  peerName: string;
  actionType: HighRiskActionType;
  actionLabel: string;
  incomingMessage: string;
  summary: string;
  suggestedAmountCents?: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decidedAt?: string;
}

export interface PrivacyChatMessage {
  id: string;
  timestamp: string;
  peerId: string;
  peerName: string;
  direction: "INCOMING" | "OUTGOING" | "SYSTEM";
  text: string;
  guardStatus:
    | "ALLOWED"
    | "PRIVACY_BLOCKED"
    | "APPROVAL_REQUIRED"
    | "RATE_LIMITED"
    | "PEER_BLOCKED"
    | "SENSITIVE_BLOCKED";
  guardDetail: string;
  approvalId?: string;
}

export interface PrivacySandboxState {
  ownerId: string;
  policies: PrivacyFieldPolicy[];
  blockedPeerIds: string[];
  rateLimitPerMinute: number;
  sensitiveKeywords: string[];
  peerMessageTimestamps: Record<string, number[]>;
  approvals: OwnerApprovalRequest[];
  messages: PrivacyChatMessage[];
}

// #15 Match session history
export interface MatchCandidateResult {
  studentId: string;
  studentName: string;
  tuntunName: string;
  building: string;
  campusZone: string;
  distanceMeters: number;
  distanceScore: number;
  freeScore: number;
  willingScore: number;
  creditScore: number;
  totalScore: number;
  reasonText: string;
  round: number;
  response: "ACCEPTED" | "REJECTED" | "PENDING";
  responseNote: string;
}

export interface MatchDispatchSession {
  id: string;
  createdAt: string;
  requesterId: string;
  rawRequest: string;
  parsed: {
    category: TaskCategory;
    pickupLocation: string;
    dropoffLocation: string;
    timeSlot: string;
    feeCents: number;
    targetCoords: { x: number; y: number };
  };
  currentRound: number;
  maxPerRound: number;
  status: "DISPATCHING" | "MATCHED" | "EXHAUSTED";
  matchedStudentId: string | null;
  rounds: Array<{
    round: number;
    candidates: MatchCandidateResult[];
  }>;
}

// #16 Diary types
export interface TuntunDiaryEntry {
  id: string;
  createdAt: string;
  dateLabel: string;
  ownerId: string;
  ownerName: string;
  tuntunName: string;
  personality: PersonalityType;
  peerName: string;
  peerTuntunName: string;
  title: string;
  moodTag: string;
  weatherTag: string;
  linkedOrderId?: string;
  negotiationSteps: Array<{
    time: string;
    speaker: string;
    summary: string;
  }>;
  diaryBody: string;
  closingQuote: string;
  isSample?: boolean;
}

export interface TuntunDatabase {
  revision?: number;
  meal?: import("./meal-engine").Meal;
  version: number;
  createdAt: string;
  updatedAt: string;
  limits: SandboxLimitsConfig;
  escrowPoolCents: number;
  nextOrderSeq: number;
  nextLedgerSeq: number;
  students: VirtualStudent[];
  escrowOrders: EscrowOrder[];
  ledger: LedgerEntry[];
  historicalSeedOrders: HistoricalSeedOrder[];
  privacy: PrivacySandboxState;
  matchSessions: MatchDispatchSession[];
  diaries: TuntunDiaryEntry[];
}

export interface ReconciliationCheckItem {
  key: string;
  label: string;
  expectedCents: number;
  actualCents: number;
  diffCents: number;
  passed: boolean;
}

export interface ReconciliationReport {
  isBalanced: boolean;
  checkedAt: string;
  initialIssuedCents: number;
  totalAvailableCents: number;
  totalFrozenCents: number;
  escrowPoolCents: number;
  activeOrdersFrozenCents: number;
  settledVolumeCents: number;
  refundedVolumeCents: number;
  checks: ReconciliationCheckItem[];
}
