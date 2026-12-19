"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Layers,
  Play,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import type { MatchDispatchSession } from "@/lib/types";
import { formatYuan } from "@/lib/format";

interface MatchStudentSummary {
  id: string;
  name: string;
  tuntunName: string;
  building: string;
  campusZone: string;
  creditScore: number;
}

interface BatchTenReport {
  totalRequests: number;
  matchedCount: number;
  averageRounds: number;
  maxPerRoundObserved: number;
  meetsThreeRoundRule: boolean;
  meetsMaxThreePerRoundRule: boolean;
  sessions: MatchDispatchSession[];
}

interface MatchWorkbenchProps {
  onHandoffToEscrow?: (draft: {
    requesterId: string;
    helperId: string;
    title: string;
    category: string;
    pickupLocation: string;
    dropoffLocation: string;
    amountCents: number;
  }) => void;
  onHandoffToPrivacy?: () => void;
}

export function MatchWorkbench({
  onHandoffToEscrow,
  onHandoffToPrivacy,
}: MatchWorkbenchProps) {
  const [students, setStudents] = useState<MatchStudentSummary[]>([]);
  const [sessions, setSessions] = useState<MatchDispatchSession[]>([]);
  const [activeSession, setActiveSession] = useState<MatchDispatchSession | null>(null);
  const [presetRequests, setPresetRequests] = useState<string[]>([]);

  const [requesterId, setRequesterId] = useState<string>("STU-01");
  const [rawRequest, setRawRequest] = useState<string>(
    "中午12点梅园二食堂帮忙带一份热干面回梅园3栋，跑腿费8元"
  );
  const [forceRejectR1, setForceRejectR1] = useState<boolean>(false);
  const [batchReport, setBatchReport] = useState<BatchTenReport | null>(null);
  const [error,setError]=useState("");
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    const res = await fetch("/api/match", { cache: "no-store" });
    const json = await res.json();
    if (json.ok) {
      setStudents(json.students);
      setSessions(json.sessions);
      setPresetRequests(json.presetRequests);
      if (!activeSession && json.sessions.length > 0) {
        setActiveSession(json.sessions[0]);
      }
    }
  };

  useEffect(() => {
    loadData().catch(()=>setError("未能读取派单数据，请检查连接并重新打开本页。"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dispatch",
          requesterId,
          rawRequest,
          autoExpandToMatch: !forceRejectR1,
          forceRejectRound1: forceRejectR1,
        }),
      });
      const json = await res.json();
      if (!json.ok)throw Error(json.error||"操作失败，请重新尝试");
      if (json.ok) {
        setActiveSession(json.session);
        setSessions(json.sessions);
      }
    } catch(e){setError(e instanceof Error?e.message:"暂时无法连接，请重试");} finally {
      setBusy(false);
    }
  };

  const handleExpandRound = async (sessionId: string) => {
    setBusy(true);setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "expand", sessionId }),
      });
      const json = await res.json();
      if (!json.ok)throw Error(json.error||"操作失败，请重新尝试");
      if (json.ok) {
        setActiveSession(json.session);
        setSessions(json.sessions);
      }
    } catch(e){setError(e instanceof Error?e.message:"暂时无法连接，请重试");} finally {
      setBusy(false);
    }
  };

  const handleRunBatchTen = async () => {
    setBusy(true);setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "batch_ten", requests: presetRequests }),
      });
      const json = await res.json();
      if (!json.ok)throw Error(json.error||"操作失败，请重新尝试");
      if (json.ok) {
        setBatchReport(json.batch);
        setSessions(json.sessions);
        if (json.batch.sessions[0]) {
          setActiveSession(json.batch.sessions[0]);
        }
      }
    } catch(e){setError(e instanceof Error?e.message:"暂时无法连接，请重试");} finally {
      setBusy(false);
    }
  };

  const matchedCandidate = activeSession?.rounds
    .flatMap((r) => r.candidates)
    .find((c) => c.studentId === activeSession.matchedStudentId);

  return (
    <div className="space-y-5">
      {error&&<div role="alert" className="sticky top-24 z-10 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {/* Top Info + Batch 10 Mentor Acceptance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-950">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-sky-600" />
          <span>
            <strong>四维智能派单算法：</strong>距离(35%) + 空闲时段(25%) + 互助意愿(20%) +{" "}
            <strong>#14 实时信用分(20%)</strong>；每轮最多邀请 <strong>3 个豚豚</strong>。
          </span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleRunBatchTen}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          测试 10 条求助
        </button>
      </div>

      {/* Batch 10 Results Card */}
      {batchReport && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                10 条求助测试结果
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                接单率：{batchReport.matchedCount} / {batchReport.totalRequests}
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                平均接单轮数：{batchReport.averageRounds} 轮{batchReport.meetsThreeRoundRule ? "（达标）" : "（有未接单或平均超过 3 轮）"}
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                单轮最大人数：{batchReport.maxPerRoundObserved} 人{batchReport.meetsMaxThreePerRoundRule ? "（达标）" : "（超出 3 人）"}
              </span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {batchReport.sessions.map((s, idx) => {
              const winner = s.rounds
                .flatMap((r) => r.candidates)
                .find((c) => c.studentId === s.matchedStudentId);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSession(s)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    activeSession?.id === s.id
                      ? "border-sky-400 bg-sky-50/50"
                      : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">
                      #{idx + 1} {s.rawRequest}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      命中：{winner ? `${winner.studentName}（${winner.tuntunName}）` : "无"} · 综合分{" "}
                      {winner?.totalScore}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                    第 {s.currentRound} 轮成交
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left 5 cols: Dispatch Form & Preset Mentor Prompts */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleDispatch}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-sky-600" />
              <h2 id="request" tabIndex={-1} className="text-sm font-semibold text-slate-900">
                发起求助
              </h2>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">求助同学（虚拟）</span>
              <select
                value={requesterId}
                onChange={(e) => setRequesterId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} {s.name}（{s.building} · 信用 {s.creditScore}）
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                自然语言求助内容（导师可现场任意输入）
              </span>
              <textarea
                rows={3}
                required
                value={rawRequest}
                onChange={(e) => setRawRequest(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-sky-400 focus:outline-none"
                placeholder="例如：下午4点谁能帮我从樱园驿站取个快递送到樱园4栋，跑腿费6元"
              />
            </label>

            <label className="flex items-center gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={forceRejectR1}
                onChange={(e) => setForceRejectR1(e.target.checked)}
                className="h-4 w-4 rounded border-amber-300"
              />
              演示“首轮 3 人全拒 → 手动点扩圈到第 2 轮”流程
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              智能排序并派单（每轮最多 3 个豚豚）
            </button>
          </form>

          {/* Quick sample requests */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="mb-2 text-xs font-semibold text-slate-700">
              快捷求助示例（点击填入）
            </h3>
            <div className="space-y-1.5">
              {presetRequests.slice(0, 5).map((req, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setRawRequest(req)}
                  className="block w-full rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] text-slate-700 hover:border-sky-200 hover:bg-sky-50/50"
                >
                  {req}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 7 cols: Active Dispatch Wave View */}
        <div id="results" tabIndex={-1} className="space-y-4 lg:col-span-7">
          {!activeSession ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              <Compass size={40} className="mx-auto mb-3 text-sky-600" /><strong className="block mb-1 text-slate-900">等待派单</strong>发起求助后，这里会展示每轮人选和推荐理由。
              <div className="mx-auto mt-6 max-w-md space-y-3 border-t border-slate-100 pt-5 text-left text-xs">
                <h2 className="mb-4 text-slate-900">候选人排序权重</h2>
                {([["距离",35],["空闲时段",25],["互助意愿",20],["实时信用",20]] as const).map(([label,weight]) =>
                  <div key={label} className="flex items-center gap-3">
                    <span className="w-16">{label}</span>
                    <div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-600" style={{width:weight+"%"}}/></div>
                    <b className="text-slate-900">{weight}%</b>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-sky-700">
                      {activeSession.id}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {activeSession.parsed.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        activeSession.status === "MATCHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {activeSession.status === "MATCHED"
                        ? `第 ${activeSession.currentRound} 轮匹配成功`
                        : activeSession.status==="EXHAUSTED"?"暂无人接单，请调整需求":`第 ${activeSession.currentRound} 轮无人接 · 待扩圈`}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">
                    {activeSession.rawRequest}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    解析结构：{activeSession.parsed.pickupLocation} →{" "}
                    {activeSession.parsed.dropoffLocation} · 时段 {activeSession.parsed.timeSlot} ·
                    预算 {formatYuan(activeSession.parsed.feeCents)} 积分
                  </p>
                </div>

                {activeSession.status === "DISPATCHING" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleExpandRound(activeSession.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    扩大至第 {activeSession.currentRound + 1} 轮（下 3 人）
                  </button>
                )}
              </div>

              {/* Wave rounds */}
              <div className="space-y-4">
                {activeSession.rounds.map((rd) => (
                  <div key={rd.round} className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <Users className="h-3.5 w-3.5 text-sky-600" />
                        第 {rd.round} 轮波次派单（本轮询问 {rd.candidates.length} 人，严格 ≤3 人）
                      </span>
                    </div>

                    <div className="space-y-2">
                      {rd.candidates.map((cand, idx) => (
                        <div
                          key={cand.studentId}
                          className={`rounded-xl border p-3 text-xs ${
                            cand.response === "ACCEPTED"
                              ? "border-emerald-300 bg-emerald-50/50"
                              : cand.response === "REJECTED"
                              ? "border-slate-200 bg-slate-50/60"
                              : "border-dashed border-slate-200 bg-white opacity-75"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                TOP {(rd.round - 1) * 3 + idx + 1}
                              </span>
                              <span className="font-bold text-slate-900">
                                {cand.studentName}（{cand.tuntunName}）
                              </span>
                              <span className="text-[11px] text-slate-500">{cand.building}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-indigo-700">
                                匹配分 {cand.totalScore}
                              </span>
                              {cand.response === "ACCEPTED" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <CheckCircle2 className="h-3 w-3" />
                                  已接单
                                </span>
                              ) : cand.response === "REJECTED" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                  <XCircle className="h-3 w-3" />
                                  婉拒
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                                  未打扰
                                </span>
                              )}
                            </div>
                          </div>

                          {/* 4D mini bars */}
                          <div className="mt-2 grid grid-cols-4 gap-2 text-[10px] text-slate-600">
                            <div>
                              距离分 <strong className="text-slate-900">{cand.distanceScore}</strong>
                              <div className="mt-0.5 h-1 rounded bg-slate-200">
                                <div
                                  className="h-full rounded bg-sky-500"
                                  style={{ width: `${cand.distanceScore}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              空闲分 <strong className="text-slate-900">{cand.freeScore}</strong>
                              <div className="mt-0.5 h-1 rounded bg-slate-200">
                                <div
                                  className="h-full rounded bg-emerald-500"
                                  style={{ width: `${cand.freeScore}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              意愿分 <strong className="text-slate-900">{cand.willingScore}</strong>
                              <div className="mt-0.5 h-1 rounded bg-slate-200">
                                <div
                                  className="h-full rounded bg-amber-500"
                                  style={{ width: `${cand.willingScore}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              信用分 <strong className="text-slate-900">{cand.creditScore}</strong>
                              <div className="mt-0.5 h-1 rounded bg-slate-200">
                                <div
                                  className="h-full rounded bg-indigo-500"
                                  style={{ width: `${cand.creditScore}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="mt-2 text-[11px] text-slate-700">
                            <strong>排序理由：</strong>
                            {cand.reasonText}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            <strong>豚豚反馈：</strong>
                            {cand.responseNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Cross-module handoff buttons */}
              {activeSession.status === "MATCHED" && matchedCandidate && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3">
                  <div className="text-xs text-indigo-950">
                    <strong>全链路联动：</strong>已匹配{" "}
                    <strong>
                      {matchedCandidate.studentName}（{matchedCandidate.tuntunName}）
                    </strong>
                    ，可直接进入下一步沟通或冻结担保金！
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {onHandoffToPrivacy && (
                      <button
                        type="button"
                        onClick={onHandoffToPrivacy}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
                      >
                        去 #12 隐私授权沟通
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onHandoffToEscrow && (
                      <button
                        type="button"
                        onClick={() =>
                          onHandoffToEscrow({
                            requesterId: activeSession.requesterId,
                            helperId: matchedCandidate.studentId,
                            title: activeSession.rawRequest,
                            category: activeSession.parsed.category,
                            pickupLocation: activeSession.parsed.pickupLocation,
                            dropoffLocation: activeSession.parsed.dropoffLocation,
                            amountCents: activeSession.parsed.feeCents,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        一键转入 #13 冻结担保下单
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent sessions quick switcher */}
          {sessions.length > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="mb-2 text-xs font-semibold text-slate-600">
                历史派单记录（最近 {sessions.length} 条）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sessions.slice(0, 8).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSession(s)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                      activeSession?.id === s.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {s.id} (R{s.currentRound})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
