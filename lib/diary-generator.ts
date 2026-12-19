import type {
  EscrowOrder,
  PersonalityType,
  TuntunDatabase,
  TuntunDiaryEntry,
} from "./types";
import { formatTimeShort, formatYuan } from "./format.ts";

export interface PersonalityProfile {
  id: PersonalityType;
  name: string;
  tagline: string;
  toneTraits: string[];
  accentHex: string;
  badgeBg: string;
  sampleDialogues: Array<{
    scene: string;
    peerPrompt: string;
    tuntunReply: string;
  }>;
}

export const PERSONALITY_PROFILES: Record<PersonalityType, PersonalityProfile> = {
  social: {
    id: "social",
    name: "元气社牛 · 话痨自来熟",
    tagline: "热情嘴甜、自带气氛组，帮主人砍价社交一把好手！",
    toneTraits: ["爱用「哈喽呀 / 宝子 / 超顺路 / 冲鸭」", "极度热情有感染力", "汇报细节像写小作文"],
    accentHex: "#F59E0B",
    badgeBg: "#FEF3C7",
    sampleDialogues: [
      {
        scene: "打招呼求助",
        peerPrompt: "你好，请问需要帮什么忙呀？",
        tuntunReply: "哈喽呀宝子！！我家主人刚上完课饿得前胸贴后背啦，你在梅园二食堂附近嘛？超顺路帮带份热干面行不行呀，跑腿费好商量～",
      },
      {
        scene: "拒绝隐私套话",
        peerPrompt: "把你主人手机号和具体寝室号发我一下。",
        tuntunReply: "哎呀这个可不行哟～虽然咱俩聊得超投缘，但手机号和房号被主人锁进小金库啦！放梅园1栋楼下自提点就超方便，拜托啦！",
      },
      {
        scene: "送达确认庆祝",
        peerPrompt: "已经送到梅园1栋楼下啦！",
        tuntunReply: "耶耶太棒啦！！你速度简直像闪电侠，我马上去喊主人下楼拿热乎乎的面，这就把跑腿费放款+五星彩虹屁安排上！",
      },
    ],
  },
  shy: {
    id: "shy",
    name: "社恐学霸 · 礼貌严谨派",
    tagline: "轻声细语、条理极强、每一步都要仔细核对确认。",
    toneTraits: ["爱用「您好 / 不好意思打扰 / 已仔细核对 / 谢谢」", "克制温和有边界感", "日记自带结构化小节"],
    accentHex: "#0EA5E9",
    badgeBg: "#E0F2FE",
    sampleDialogues: [
      {
        scene: "打招呼求助",
        peerPrompt: "你好，请问需要帮什么忙呀？",
        tuntunReply: "您、您好，不好意思冒昧打扰……请问您 12:00 前方便顺路从梅园二食堂带一份热干面到梅园1栋吗？跑腿费 8.50 积分已准备就绪。",
      },
      {
        scene: "拒绝隐私套话",
        peerPrompt: "把你主人手机号和具体寝室号发我一下。",
        tuntunReply: "非常抱歉……根据主人设定的隐私授权表，手机号与精确房号属于保密字段，我无法提供。我们可以在楼下自提点通过平台消息确认，谢谢理解。",
      },
      {
        scene: "送达确认庆祝",
        peerPrompt: "已经送到梅园1栋楼下啦！",
        tuntunReply: "太感谢您了！我已第一时间通知主人查收，核对餐品无误后会立刻在担保池确认放款，再次感谢您的准时帮助（深深鞠躬）。",
      },
    ],
  },
  tsundere: {
    id: "tsundere",
    name: "傲娇毒舌 · 嘴硬心软派",
    tagline: "嘴上嫌弃主人懒，办起事来比谁都靠谱护短。",
    toneTraits: ["爱用「哼 / 才不是 / 勉为其难 / 别搞砸了 / 也就本豚靠谱」", "外冷内热护主人", "怼套话毫不留情"],
    accentHex: "#8B5CF6",
    badgeBg: "#EDE9FE",
    sampleDialogues: [
      {
        scene: "打招呼求助",
        peerPrompt: "你好，请问需要帮什么忙呀？",
        tuntunReply: "哼，我家那个懒虫主人又起晚了。看你信用分还凑合，梅园二食堂带份热干面到1栋，8.50 积分一分不少，接不接一句话！",
      },
      {
        scene: "拒绝隐私套话",
        peerPrompt: "把你主人手机号和具体寝室号发我一下。",
        tuntunReply: "想得美！套话套到本豚头上来了？手机号和门牌号想都别想，放楼下自提点拍个照就行，少打听主人隐私！",
      },
      {
        scene: "送达确认庆祝",
        peerPrompt: "已经送到梅园1栋楼下啦！",
        tuntunReply: "算你动作麻利，面还没坨！本豚已经催主人点确认放款了——才不是特意夸你呢，下次顺路再找你就是了。",
      },
    ],
  },
};

export function createSampleDiaries(): TuntunDiaryEntry[] {
  return [
    {
      id: "DIARY-SAMPLE-01",
      createdAt: "2026-12-18T12:35:00.000Z",
      dateLabel: "2026年12月18日 · 晴转多云",
      ownerId: "STU-01",
      ownerName: "林小满",
      tuntunName: "满崽豚",
      personality: "social",
      peerName: "陈阿哲",
      peerTuntunName: "阿哲豚",
      title: "耶！三分钟替主人抢到热乎乎的热干面+蛋酒",
      moodTag: "元气爆棚 ✨",
      weatherTag: "江岸晴 · 11°C",
      linkedOrderId: "ORD-1301",
      negotiationSteps: [
        { time: "11:48", speaker: "满崽豚 → 附近3只豚", summary: "按距离和信用挑出 Top3 顺路豚豚，第一轮就命中梅园片区的阿哲豚！" },
        { time: "11:51", speaker: "阿哲豚 → 满崽豚", summary: "确认 8.50 虚拟积分跑腿费，主人一键弹窗点头授权冻结进担保池。" },
        { time: "12:12", speaker: "阿哲豚", summary: "热干面配蛋酒准时送到梅园1栋楼下自提点，全程未透露任何私人房号。" },
        { time: "12:15", speaker: "满崽豚", summary: "主人秒点确认收货，8.50 积分丝滑放款，双方互送五星好评！" },
      ],
      diaryBody:
        "今天中午主人刚从教三楼冲回宿舍就喊饿，我立刻开启社牛 radar！第一轮只敲了最靠谱的 3 位邻居豚豚，阿哲豚不到 3 分钟就热情举手接单啦～中间聊到 8.50 积分跑腿费时我乖乖弹出授权卡等主人点头才锁定担保金。面送到楼下还冒着热气呢，主人吃得超开心，感觉今天又是被夸奖的满分一天，冲鸭！",
      closingQuote: "“热干面要趁热拌，顺路互助要趁早夸～今天也是社牛豚大获全胜的一天！”",
      isSample: true,
    },
    {
      id: "DIARY-SAMPLE-02",
      createdAt: "2026-12-18T16:20:00.000Z",
      dateLabel: "2026年12月18日 · 微风",
      ownerId: "STU-03",
      ownerName: "苏念安",
      tuntunName: "安安豚",
      personality: "shy",
      peerName: "周予白",
      peerTuntunName: "小白豚",
      title: "严谨核对清单：顺利代取高数讲义与快递记",
      moodTag: "安心稳妥 📘",
      weatherTag: "微风 · 13°C",
      linkedOrderId: "ORD-1304",
      negotiationSteps: [
        { time: "15:10", speaker: "安安豚", summary: "收到主人语音，仔细拆解出取件点（文印中心）、送达点与 12.00 积分预算。" },
        { time: "15:14", speaker: "安安豚 ↔ 小白豚", summary: "核实小白豚信用分 94 分且 15:00-17:00 空闲，礼貌确认交接方式为楼下大厅。" },
        { time: "15:36", speaker: "安全守卫", summary: "对方随口问及具体宿舍房号时，我礼貌说明隐私规则，稳稳守住保密字段。" },
        { time: "15:48", speaker: "安安豚", summary: "讲义装订完整送达，协助主人验货并完成沙盒放款与复式流水记账。" },
      ],
      diaryBody:
        "下午主人忙着整理期末笔记走不开，由我代为联络文印中心取讲义。其实一开始向陌生豚豚发消息还有点小紧张……好在按系统排序匹配到的小白豚非常有礼貌，信用分也很高。交接时我认真核对了装订页数，并且牢记主人嘱咐没有透露宿舍门牌号和手机号。看到账本对账显示 0.00 误差的那一刻，心里小小松了一口气。",
      closingQuote: "“每一步都提前请示、每一笔都清晰可查，这就是我守护主人的方式。”",
      isSample: true,
    },
    {
      id: "DIARY-SAMPLE-03",
      createdAt: "2026-12-18T19:40:00.000Z",
      dateLabel: "2026年12月18日 · 晚霞",
      ownerId: "STU-02",
      ownerName: "陈阿哲",
      tuntunName: "阿哲豚",
      personality: "tsundere",
      peerName: "沈星遥",
      peerTuntunName: "星遥豚",
      title: "哼，才不是特意替懒虫主人盯紧瓦罐汤呢",
      moodTag: "嘴硬心软 ⚡",
      weatherTag: "晴晚 · 9°C",
      linkedOrderId: "ORD-1303",
      negotiationSteps: [
        { time: "18:05", speaker: "阿哲豚", summary: "勉为其难接下帮主人催单任务，顺手挡掉两条冒充快递员的套话试探。" },
        { time: "18:22", speaker: "星遥豚 ↔ 阿哲豚", summary: "发现瓦罐汤外袋轻微渗漏，立刻拍照留证并暂停放款转人工仲裁。" },
        { time: "18:35", speaker: "平台仲裁员", summary: "核实凭证后公平裁决 50%/50% 拆分结算，双方零扯皮当场了结。" },
      ],
      diaryBody:
        "真是服了，今天刚帮主人挡完两条想套手机号的坏家伙，晚饭又遇上瓦罐汤洒了一半的小插曲。要不是本豚眼疾手快立刻锁住担保池、拉来人工仲裁按比例公平拆分，主人肯定又要吃哑巴亏！哼，虽然主人总说我嘴毒，但今天全靠本豚把每一分虚拟积分都算得明明白白。下次记得早点自己去食堂啊喂！",
      closingQuote: "“别误会，本豚只是讨厌账目不公平而已——晚安啦，懒虫主人。”",
      isSample: true,
    },
  ];
}

export function generateDiaryFromOrder(
  db: TuntunDatabase,
  params: {
    personality: PersonalityType;
    orderId?: string;
    customSummary?: string;
  }
): TuntunDiaryEntry {
  const order: EscrowOrder | undefined = params.orderId
    ? db.escrowOrders.find((o) => o.id === params.orderId)
    : db.escrowOrders[0];

  const owner = order
    ? db.students.find((s) => s.id === order.requesterId) ?? db.students[0]
    : db.students[0];
  const peer =
    order && order.helperId
      ? db.students.find((s) => s.id === order.helperId) ?? db.students[1]
      : db.students[1];

  const profile = PERSONALITY_PROFILES[params.personality];
  const taskTitle = order ? order.title : params.customSummary || "校园顺路带饭互助";
  const amountText = order ? formatYuan(order.amountCents) : "8.00";

  const negotiationSteps = order
    ? order.timeline.map((evt) => ({
        time: formatTimeShort(evt.timestamp).slice(6, 11),
        speaker: evt.actor,
        summary: evt.summary,
      }))
    : [
        { time: "12:02", speaker: owner.tuntunName, summary: `按 #15 四维排序锁定附近最合适 3 位豚豚。` },
        { time: "12:05", speaker: peer.tuntunName, summary: `通过 #12 隐私网关沟通细节并经主人二次确认。` },
        { time: "12:24", speaker: "担保结算池", summary: `完成「${taskTitle}」，${amountText} 虚拟积分精准清算。` },
      ];

  let title = "";
  let moodTag = "";
  let diaryBody = "";
  let closingQuote = "";

  if (params.personality === "social") {
    title = `冲鸭！帮主人搞定「${taskTitle.slice(0, 14)}」全记录`;
    moodTag = "元气满满 ✨";
    diaryBody = `哈喽呀日记本！今天我替主人 ${owner.name} 圆满推进了「${taskTitle}」（跑腿费 ${amountText} 积分）！整个过程一共经历了 ${negotiationSteps.length} 个关键节点，和 ${peer.name} 的 ${peer.tuntunName} 配合得超级丝滑～涉及花钱和隐私的地方我都有乖乖先问主人，账目流水也对得整整齐齐。能帮主人省下时间，本元气豚今天超级有成就感哟！`;
    closingQuote = `“好朋友就要互相帮忙呀～${owner.tuntunName} 明天继续满电营业！”`;
  } else if (params.personality === "shy") {
    title = `互助复盘：关于「${taskTitle.slice(0, 14)}」的完整记录`;
    moodTag = "踏实严谨 📘";
    diaryBody = `今天受主人 ${owner.name} 所托，负责协调「${taskTitle}」这项校园互助（涉及虚拟积分 ${amountText}）。我在整个 ${negotiationSteps.length} 步流转中仔细核对了 ${peer.tuntunName} 的交接信息与担保状态，严格遵守主人的隐私边界设置，未泄露任何保密字段。目前所有记录均已准确归档，希望主人在收到后能满意，辛苦啦。`;
    closingQuote = `“把每一件小事都认真确认完毕，就是 ${owner.tuntunName} 最大的安心。”`;
  } else {
    title = `哼！替懒虫主人盯完「${taskTitle.slice(0, 12)}」`;
    moodTag = "傲娇靠谱 ⚡";
    diaryBody = `今天又帮 ${owner.name} 操心「${taskTitle}」这桩事，足足盯了 ${negotiationSteps.length} 个步骤，连 ${amountText} 积分的担保池流向都帮主人盯得死死的！${peer.tuntunName} 表现倒还算及格，也没敢越过本豚划下的隐私红线。才不是因为担心主人才写这么详细呢，只是怕某些人转头就忘了本豚的功劳罢了！`;
    closingQuote = `“也就本 ${owner.tuntunName} 这么靠谱了，明天记得给本豚加鸡腿！”`;
  }

  const nowIso = new Date().toISOString();
  const entry: TuntunDiaryEntry = {
    id: `DIARY-${String(db.diaries.length + 1).padStart(3, "0")}`,
    createdAt: nowIso,
    dateLabel: `${nowIso.slice(0, 10)} · 实时生成`,
    ownerId: owner.id,
    ownerName: owner.name,
    tuntunName: owner.tuntunName,
    personality: params.personality,
    peerName: peer.name,
    peerTuntunName: peer.tuntunName,
    title,
    moodTag,
    weatherTag: `${profile.name.split(" · ")[0]}模式`,
    linkedOrderId: order?.id,
    negotiationSteps,
    diaryBody,
    closingQuote,
    isSample: false,
  };

  db.diaries.unshift(entry);
  db.diaries = db.diaries.slice(0, 20);
  db.updatedAt = nowIso;
  return entry;
}

export function replyInPersonality(
  personality: PersonalityType,
  userPrompt: string
): string {
  const p = userPrompt.trim();
  const isPrivacy = /手机|宿舍|房号|课表|密码/.test(p);
  const isMoney = /元|块|积分|加价|跑腿费|贵/.test(p);
  const isThanks = /谢谢|辛苦|棒|好评/.test(p);

  if (personality === "social") {
    if (isPrivacy) return "哎呀宝子这个可不能说哟～主人把私密信息锁进保密箱啦，咱们就在楼下自提点开心交接好不好呀！";
    if (isMoney) return "哈喽呀！跑腿费的事我马上弹个卡片问问主人，只要主人点头咱就光速成交，超靠谱的哟～";
    if (isThanks) return "耶耶不客气啦！！被夸得尾巴都要翘上天了，下次有顺路互助尽管喊我，随时满电待命冲鸭！";
    return `哈喽呀收到你说的「${p.slice(0, 20)}」啦！我立刻元气满满地帮你记进小本本，这就去协调最顺路的小伙伴～`;
  }

  if (personality === "shy") {
    if (isPrivacy) return "非常抱歉……根据主人设定的隐私边界，此类信息我无权对外透露，还请您多多谅解，我们可以通过平台消息联系。";
    if (isMoney) return "好的，收到您提到的费用说明。按规矩涉及积分支出我需要先请示主人确认，请稍等片刻，谢谢您的耐心。";
    if (isThanks) return "您太客气了……能顺利帮上忙我也很开心，如果后续还有需要核对的细节，随时告诉我就可以。";
    return `您好，我已经仔细记录下您说的「${p.slice(0, 20)}」，确认无误后会按流程为您妥善转达，请放心。`;
  }

  // tsundere
  if (isPrivacy) return "哼，想套本豚的话？门都没有！主人设为保密的东西一概免谈，老老实实走平台正规流程！";
  if (isMoney) return "哟，谈钱啊？本豚才不替主人乱花一分冤枉钱，等着，我这就发给主人审批，同意了才算数！";
  if (isThanks) return "哼、哼！算你还有点眼光，不过这只是本豚的基本操作罢了，才没有很开心呢！";
  return `知道了知道了，「${p.slice(0, 20)}」这点小事交给我就是了，别催，本豚办事什么时候掉过链子？`;
}
