import { NextResponse } from "next/server";
import { loadDatabase, saveDatabase } from "@/lib/db";
import {
  createMatchDispatchSession,
  expandMatchSessionNextRound,
  MAX_CANDIDATES_PER_ROUND,
  PRESET_TEN_MENTOR_REQUESTS,
  runBatchTenRequests,
} from "@/lib/matcher-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = loadDatabase();
  return NextResponse.json({
    ok: true,
    maxPerRound: MAX_CANDIDATES_PER_ROUND,
    presetRequests: PRESET_TEN_MENTOR_REQUESTS,
    sessions: db.matchSessions,
    students: db.students.map((s) => ({
      id: s.id,
      name: s.name,
      tuntunName: s.tuntunName,
      building: s.building,
      campusZone: s.campusZone,
      creditScore: s.creditScore,
      freeSlots: s.freeSlots,
      willingTags: s.willingTags,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      requesterId?: string;
      rawRequest?: string;
      autoExpandToMatch?: boolean;
      forceRejectRound1?: boolean;
      sessionId?: string;
      requests?: string[];
    };

    const db = loadDatabase();

    if (body.action === "dispatch") {
      if (!body.rawRequest?.trim()) {
        return NextResponse.json({ ok: false, error: "请输入求助内容" }, { status: 400 });
      }
      const session = createMatchDispatchSession(db, {
        requesterId: body.requesterId ?? "STU-01",
        rawRequest: body.rawRequest,
        autoExpandToMatch: body.autoExpandToMatch !== false,
        forceRejectRound1: Boolean(body.forceRejectRound1),
      });
      saveDatabase(db);
      return NextResponse.json({
        ok: true,
        session,
        sessions: db.matchSessions,
      });
    }

    if (body.action === "expand") {
      const session = expandMatchSessionNextRound(db, body.sessionId ?? "");
      saveDatabase(db);
      return NextResponse.json({
        ok: true,
        session,
        sessions: db.matchSessions,
      });
    }

    if (body.action === "batch_ten") {
      const batch = runBatchTenRequests(db, body.requests);
      saveDatabase(db);
      return NextResponse.json({
        ok: true,
        batch,
        sessions: db.matchSessions,
      });
    }

    return NextResponse.json({ ok: false, error: "未知派单操作" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "派单匹配失败" },
      { status: 400 }
    );
  }
}
