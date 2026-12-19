import type { LedgerEntryType, OrderStatus } from "./types";

export function formatYuan(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${(abs / 100).toFixed(2)}`;
}

export function yuanToCents(yuan: number): number {
  return Math.round(yuan * 100);
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; shortLabel: string; tone: "amber" | "blue" | "indigo" | "emerald" | "slate" | "rose" | "violet"; isTerminal: boolean }
> = {
  FROZEN: {
    label: "已冻结 · 待接单",
    shortLabel: "已冻结",
    tone: "amber",
    isTerminal: false,
  },
  ACCEPTED: {
    label: "已接单 · 配送中",
    shortLabel: "配送中",
    tone: "blue",
    isTerminal: false,
  },
  DELIVERED: {
    label: "已送达 · 待确认",
    shortLabel: "待确认",
    tone: "indigo",
    isTerminal: false,
  },
  SETTLED: {
    label: "已确认 · 自动放款",
    shortLabel: "已放款",
    tone: "emerald",
    isTerminal: true,
  },
  TIMEOUT_REFUNDED: {
    label: "超时未接单 · 自动退回",
    shortLabel: "超时退回",
    tone: "slate",
    isTerminal: true,
  },
  CANCELLED_REFUNDED: {
    label: "发单方取消 · 已退回",
    shortLabel: "取消退回",
    tone: "slate",
    isTerminal: true,
  },
  DISPUTED: {
    label: "争议中 · 待人工仲裁",
    shortLabel: "争议锁定",
    tone: "rose",
    isTerminal: false,
  },
  RESOLVED_REFUND: {
    label: "仲裁完结 · 全额退回",
    shortLabel: "仲裁退回",
    tone: "violet",
    isTerminal: true,
  },
  RESOLVED_RELEASE: {
    label: "仲裁完结 · 全额放款",
    shortLabel: "仲裁放款",
    tone: "violet",
    isTerminal: true,
  },
  RESOLVED_SPLIT: {
    label: "仲裁完结 · 拆分结算",
    shortLabel: "仲裁拆分",
    tone: "violet",
    isTerminal: true,
  },
};

export const LEDGER_TYPE_META: Record<
  LedgerEntryType,
  { label: string; tone: "amber" | "emerald" | "slate" | "rose" | "violet" }
> = {
  FREEZE: { label: "下单冻结", tone: "amber" },
  RELEASE: { label: "确认放款", tone: "emerald" },
  TIMEOUT_REFUND: { label: "超时退回", tone: "slate" },
  CANCEL_REFUND: { label: "取消退回", tone: "slate" },
  DISPUTE_LOCK: { label: "争议锁定", tone: "rose" },
  ARBITRATION_REFUND: { label: "仲裁退回", tone: "violet" },
  ARBITRATION_RELEASE: { label: "仲裁放款", tone: "violet" },
  ARBITRATION_SPLIT: { label: "仲裁拆分", tone: "violet" },
};
