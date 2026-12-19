import type {
  HistoricalSeedOrder,
  TaskCategory,
  VirtualStudent,
} from "./types";

const CAMPUS_ZONES = [
  { zone: "梅园片区", buildings: ["梅园1栋", "梅园3栋", "梅园5栋"], baseX: 180, baseY: 220 },
  { zone: "樱园片区", buildings: ["樱园2栋", "樱园4栋", "樱园6栋"], baseX: 420, baseY: 160 },
  { zone: "桂园片区", buildings: ["桂园1栋", "桂园3栋", "桂园7栋"], baseX: 640, baseY: 260 },
  { zone: "枫园片区", buildings: ["枫园2栋", "枫园5栋", "枫园8栋"], baseX: 310, baseY: 440 },
  { zone: "湖滨片区", buildings: ["湖滨1栋", "湖滨4栋", "湖滨9栋"], baseX: 590, baseY: 470 },
];

const VIRTUAL_ROSTER: Array<{
  name: string;
  tuntunName: string;
  personality: "social" | "shy" | "tsundere";
  avatarBg: string;
  willingTags: TaskCategory[];
}> = [
  { name: "林小满", tuntunName: "满崽豚", personality: "social", avatarBg: "#0EA5E9", willingTags: ["带饭", "取快递", "买日用品"] },
  { name: "陈阿哲", tuntunName: "阿哲豚", personality: "tsundere", avatarBg: "#6366F1", willingTags: ["带饭", "打印资料"] },
  { name: "苏念安", tuntunName: "安安豚", personality: "shy", avatarBg: "#EC4899", willingTags: ["带饭", "买日用品", "借物品"] },
  { name: "周予白", tuntunName: "小白豚", personality: "social", avatarBg: "#14B8A6", willingTags: ["取快递", "带饭", "打印资料"] },
  { name: "许嘉禾", tuntunName: "禾苗豚", personality: "shy", avatarBg: "#F59E0B", willingTags: ["带饭", "取快递"] },
  { name: "顾知行", tuntunName: "知行豚", personality: "tsundere", avatarBg: "#8B5CF6", willingTags: ["打印资料", "买日用品", "带饭"] },
  { name: "沈星遥", tuntunName: "星遥豚", personality: "social", avatarBg: "#10B981", willingTags: ["带饭", "取快递", "借物品"] },
  { name: "唐沐风", tuntunName: "沐风豚", personality: "social", avatarBg: "#3B82F6", willingTags: ["带饭", "买日用品"] },
  { name: "陆清欢", tuntunName: "清欢豚", personality: "shy", avatarBg: "#F43F5E", willingTags: ["取快递", "打印资料"] },
  { name: "程朗月", tuntunName: "朗月豚", personality: "tsundere", avatarBg: "#06B6D4", willingTags: ["带饭", "取快递", "买日用品"] },
  { name: "江云深", tuntunName: "云深豚", personality: "shy", avatarBg: "#64748B", willingTags: ["带饭", "打印资料"] },
  { name: "何乐陶", tuntunName: "乐陶豚", personality: "social", avatarBg: "#D97706", willingTags: ["带饭", "取快递", "借物品"] },
  { name: "宋词音", tuntunName: "词音豚", personality: "shy", avatarBg: "#A855F7", willingTags: ["买日用品", "打印资料"] },
  { name: "叶景明", tuntunName: "景明豚", personality: "tsundere", avatarBg: "#059669", willingTags: ["带饭", "取快递"] },
  { name: "白芷若", tuntunName: "小芷豚", personality: "social", avatarBg: "#E11D48", willingTags: ["带饭", "买日用品", "借物品"] },
  { name: "韩子轩", tuntunName: "子轩豚", personality: "social", avatarBg: "#2563EB", willingTags: ["取快递", "带饭"] },
  { name: "秦舒窈", tuntunName: "舒窈豚", personality: "shy", avatarBg: "#DB2777", willingTags: ["打印资料", "带饭"] },
  { name: "方慕辰", tuntunName: "慕辰豚", personality: "tsundere", avatarBg: "#4F46E5", willingTags: ["带饭", "取快递", "买日用品"] },
  { name: "孟思齐", tuntunName: "思齐豚", personality: "social", avatarBg: "#0D9488", willingTags: ["借物品", "打印资料", "带饭"] },
  { name: "杜若溪", tuntunName: "若溪豚", personality: "shy", avatarBg: "#EA580C", willingTags: ["带饭", "取快递"] },
  { name: "谢明川", tuntunName: "明川豚", personality: "tsundere", avatarBg: "#7C3AED", willingTags: ["买日用品", "带饭"] },
  { name: "温知夏", tuntunName: "知夏豚", personality: "social", avatarBg: "#16A34A", willingTags: ["带饭", "取快递", "买日用品"] },
  { name: "姜鹤轩", tuntunName: "鹤轩豚", personality: "shy", avatarBg: "#0284C7", willingTags: ["打印资料", "取快递"] },
  { name: "梁浅语", tuntunName: "浅语豚", personality: "social", avatarBg: "#C026D3", willingTags: ["带饭", "借物品"] },
  { name: "傅承泽", tuntunName: "承泽豚", personality: "tsundere", avatarBg: "#475569", willingTags: ["带饭", "取快递", "打印资料"] },
  { name: "严可欣", tuntunName: "可欣豚", personality: "social", avatarBg: "#CA8A04", willingTags: ["带饭", "买日用品"] },
  { name: "董逸凡", tuntunName: "逸凡豚", personality: "shy", avatarBg: "#0891B2", willingTags: ["取快递", "带饭"] },
  { name: "范星晚", tuntunName: "星晚豚", personality: "social", avatarBg: "#9333EA", willingTags: ["带饭", "买日用品", "借物品"] },
  { name: "石砚秋", tuntunName: "砚秋豚", personality: "tsundere", avatarBg: "#15803D", willingTags: ["打印资料", "带饭"] },
  { name: "贺千寻", tuntunName: "千寻豚", personality: "social", avatarBg: "#BE123C", willingTags: ["带饭", "取快递", "买日用品"] },
];

const FREE_SLOT_PRESETS = [
  ["11:30-13:30", "17:30-19:30"],
  ["10:00-12:00", "16:00-18:30", "20:00-22:00"],
  ["12:00-14:00", "18:00-21:00"],
  ["09:30-11:30", "14:00-17:00", "19:00-21:30"],
  ["11:45-13:15", "17:00-20:00"],
];

// Simple deterministic PRNG for reproducible seed data
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateVirtualStudents(): VirtualStudent[] {
  const rng = mulberry32(20261218);
  return VIRTUAL_ROSTER.map((item, idx) => {
    const zoneCfg = CAMPUS_ZONES[idx % CAMPUS_ZONES.length];
    const building = zoneCfg.buildings[Math.floor(idx / CAMPUS_ZONES.length) % zoneCfg.buildings.length];
    const num = String(idx + 1).padStart(2, "0");
    const initialCents = 20000; // 每位虚拟同学初始 200.00 虚拟积分（沙盒积分，非真实货币）
    const creditScore = Math.round(76 + rng() * 21); // 76 - 97

    return {
      id: `STU-${num}`,
      name: item.name,
      tuntunName: item.tuntunName,
      avatarBg: item.avatarBg,
      personality: item.personality,
      campusZone: zoneCfg.zone,
      building,
      coords: {
        x: Math.round(zoneCfg.baseX + (rng() - 0.5) * 90),
        y: Math.round(zoneCfg.baseY + (rng() - 0.5) * 90),
      },
      freeSlots: FREE_SLOT_PRESETS[idx % FREE_SLOT_PRESETS.length],
      willingTags: item.willingTags,
      creditScore,
      privacyDefaults: {
        publicBuildingZone: `${zoneCfg.zone} · ${building}附近`,
        privatePhoneMock: `1390000${String(1000 + idx).slice(-4)}（虚拟测试号）`,
        privateDormRoomMock: `${building} ${2 + (idx % 5)}0${1 + (idx % 8)}室（虚拟）`,
        privateScheduleMock: `周二/周四 14:00-15:40 教三楼（虚拟课表）`,
      },
      wallet: {
        initialCents,
        availableCents: initialCents,
        frozenCents: 0,
      },
    };
  });
}

// 220 条历史互助模拟订单（为后续 #14 互评与反刷分直接复用，不影响 #13 实时账本）
export function generateHistoricalSeedOrders(students: VirtualStudent[]): HistoricalSeedOrder[] {
  const rng = mulberry32(20261219);
  const categories: TaskCategory[] = ["带饭", "取快递", "买日用品", "打印资料", "借物品"];
  const normalComments = [
    "准时送到楼下，饭还是热的，感谢同学！",
    "沟通很顺畅，顺路帮忙取了大件快递，靠谱！",
    "速度很快，包装完好，下次有需要再找豚豚。",
    "下雨天帮忙带了热汤面，非常贴心。",
    "打印的资料装订得很整齐，点赞！",
  ];

  const orders: HistoricalSeedOrder[] = [];
  const baseTime = new Date("2026-12-10T10:00:00.000Z").getTime();

  // 1) 196 条正常订单
  for (let i = 1; i <= 196; i++) {
    const reqIdx = Math.floor(rng() * students.length);
    let helpIdx = Math.floor(rng() * students.length);
    if (helpIdx === reqIdx) helpIdx = (helpIdx + 1) % students.length;

    const createdMs = baseTime + i * 3200000;
    const durationMin = Math.round(12 + rng() * 28);
    const amountCents = Math.round((3 + rng() * 17) * 2) * 50; // 3.00 - 20.00
    const onTime = rng() > 0.08;

    orders.push({
      id: `HIST-${String(i).padStart(3, "0")}`,
      requesterId: students[reqIdx].id,
      helperId: students[helpIdx].id,
      category: categories[i % categories.length],
      amountCents,
      createdAt: new Date(createdMs).toISOString(),
      completedAt: new Date(createdMs + durationMin * 60000).toISOString(),
      durationMinutes: durationMin,
      requesterRating: onTime ? (rng() > 0.2 ? 5 : 4) : 3,
      helperRating: rng() > 0.15 ? 5 : 4,
      comment: normalComments[i % normalComments.length],
      onTime,
      cheatPatternTag: "NORMAL",
    });
  }

  // 2) 模式1：双人高频互刷 (STU-28 & STU-29 互评 8 次)
  for (let j = 0; j < 8; j++) {
    const createdMs = baseTime + 620000000 + j * 18000000;
    const even = j % 2 === 0;
    orders.push({
      id: `HIST-${String(197 + j).padStart(3, "0")}`,
      requesterId: even ? "STU-28" : "STU-29",
      helperId: even ? "STU-29" : "STU-28",
      category: "带饭",
      amountCents: 200,
      createdAt: new Date(createdMs).toISOString(),
      completedAt: new Date(createdMs + 8 * 60000).toISOString(),
      durationMinutes: 8,
      requesterRating: 5,
      helperRating: 5,
      comment: "非常好五星好评",
      onTime: true,
      cheatPatternTag: "PAIR_FREQUENT",
    });
  }

  // 3) 模式2：闪电异常完单 (<2分钟完单, STU-26 & STU-27)
  for (let j = 0; j < 6; j++) {
    const createdMs = baseTime + 650000000 + j * 7200000;
    orders.push({
      id: `HIST-${String(205 + j).padStart(3, "0")}`,
      requesterId: "STU-26",
      helperId: "STU-27",
      category: "带饭",
      amountCents: 300,
      createdAt: new Date(createdMs).toISOString(),
      completedAt: new Date(createdMs + 45 * 1000).toISOString(),
      durationMinutes: 0.75,
      requesterRating: 5,
      helperRating: 5,
      comment: "秒送好评",
      onTime: true,
      cheatPatternTag: "FLASH_COMPLETE",
    });
  }

  // 4) 模式3：三人环形小团体互刷 (STU-23 -> STU-24 -> STU-25 -> STU-23)
  const ringPairs: Array<[string, string]> = [
    ["STU-23", "STU-24"],
    ["STU-24", "STU-25"],
    ["STU-25", "STU-23"],
    ["STU-23", "STU-24"],
    ["STU-24", "STU-25"],
    ["STU-25", "STU-23"],
  ];
  ringPairs.forEach(([req, help], idx) => {
    const createdMs = baseTime + 680000000 + idx * 10800000;
    orders.push({
      id: `HIST-${String(211 + idx).padStart(3, "0")}`,
      requesterId: req,
      helperId: help,
      category: "取快递",
      amountCents: 150,
      createdAt: new Date(createdMs).toISOString(),
      completedAt: new Date(createdMs + 5 * 60000).toISOString(),
      durationMinutes: 5,
      requesterRating: 5,
      helperRating: 5,
      comment: "满分好评推荐",
      onTime: true,
      cheatPatternTag: "RING_COLLUSION",
    });
  });

  // 5) 模式4：极低金额复读机刷单 (STU-30 批量 1 元复读)
  for (let j = 0; j < 4; j++) {
    const createdMs = baseTime + 700000000 + j * 3600000;
    orders.push({
      id: `HIST-${String(217 + j).padStart(3, "0")}`,
      requesterId: "STU-30",
      helperId: `STU-${String(18 + j).padStart(2, "0")}`,
      category: "借物品",
      amountCents: 100,
      createdAt: new Date(createdMs).toISOString(),
      completedAt: new Date(createdMs + 3 * 60000).toISOString(),
      durationMinutes: 3,
      requesterRating: 5,
      helperRating: 5,
      comment: "非常好五星好评下次还来",
      onTime: true,
      cheatPatternTag: "TINY_TEMPLATE",
    });
  }

  return orders;
}
