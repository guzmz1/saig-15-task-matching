import { syncSqliteSnapshot } from "./sqlite-store";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { TuntunDatabase } from "./types";
import { createInitialDatabase, sweepExpiredOrders, computeReconciliation } from "./escrow-engine.ts";
import { createInitialPrivacyState } from "./privacy-guard.ts";
import { createSampleDiaries } from "./diary-generator.ts";

const dir = path.join(process.cwd(), "data");
const file = path.join(dir, "tuntun-db.json");
const lock = file + ".lock";

function validate(db:TuntunDatabase) {
  if (![1,2].includes(db.version) || !db.students?.length || !db.limits ||
      !Array.isArray(db.historicalSeedOrders) || !Array.isArray(db.escrowOrders) ||
      !Array.isArray(db.ledger) || !Number.isSafeInteger(db.revision ?? 0) ||
      !computeReconciliation(db).isBalanced) throw Error("账本结构或余额校验失败，已停止写入。");
}
function read() {
  try {
    const db = JSON.parse(fs.readFileSync(file, "utf8")) as TuntunDatabase;
    validate(db);
    db.privacy ??= createInitialPrivacyState(db.students[0]);
    db.matchSessions ??= [];
    db.diaries ??= createSampleDiaries();
    db.version = 2;
    return db;
  } catch {
    throw Error("本地账本无法读取或对账失败，原文件已保留。请先备份并检查 data 目录。");
  }
}
function atomic(target:string, data:string) {
  const tmp = target + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp, data, {flag:"wx",mode:0o600,flush:true});
    fs.renameSync(tmp,target);
  } finally { fs.rmSync(tmp,{force:true}); }
}
function write(db:TuntunDatabase, mode:"create"|"reset"|"save") {
  validate(db);
  fs.mkdirSync(dir,{recursive:true});
  let fd:number;
  try { fd = fs.openSync(lock,"wx"); }
  catch { throw Error("账本暂时无法锁定，请检查写入权限或稍后重试。"); }
  try {
    const prev = fs.existsSync(file) ? read() : null;
    if(mode==="create" && prev) return prev;
    if(mode==="save" && (!prev || (db.revision??0)!==(prev.revision??0)))
      throw Error("另一页面已更改记录，本次操作未写入，请刷新后重试。");
    const next = {...db, revision:(prev?.revision??0)+1,updatedAt:new Date().toISOString()};
    if(prev) atomic(file+".bak",JSON.stringify(prev));
    atomic(file,JSON.stringify(next));
    syncSqliteSnapshot(next, mode, next.revision);
    Object.assign(db,next);
    return db;
  } finally { fs.closeSync(fd);fs.unlinkSync(lock); }
}
export function saveDatabase(db:TuntunDatabase){write(db,"save");}
export function loadDatabase():TuntunDatabase {
  const db=fs.existsSync(file)?read():write(createInitialDatabase(),"create");
  if(sweepExpiredOrders(db)>0) saveDatabase(db);
  return db;
}
export function resetDatabase(){return write(createInitialDatabase(),"reset");}
