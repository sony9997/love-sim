import type { CharacterId, Gender } from "../lib/game-data/types";
import type { Scene } from "./routes";
import type { Person } from "./story";
import type { Pick } from "./engine";

export type Moment = Scene & { venue: Person; invite: string };
type Couple = {
  miss: string;
  jealous: string;
  keepsake: string;
  first: Moment;
  next: Moment;
};

const couples: Record<Gender, Record<CharacterId, Couple>> = {
  male: {
    su_qingqian: {
      miss: "西窗的座位还空着。今天没带法典，只想看看你。", jealous: "我把散步也写进了计划表。看到你们走过去，才想起来我还没约你。", keepsake: "一枚写着休息时间的书签",
      first: {
        title: "休会十分钟", venue: "su_qingqian", invite: "替我保管一下手表好吗？想和你偷十分钟懒。",
        prompt: "表摘下来了。现在谁也不知道这十分钟从什么时候算起。",
        trust: ["等你睡醒了再算。", "那你得借我一边肩膀。领口皱了，我负责熨平。"],
        spark: ["从我们松开手的时候算。", "同意。看来今天的会议要延期了。"],
      },
      next: {
        title: "两人议案", venue: "tao", invite: "食堂的最后一碗桂花酒酿，需要两个人表决。",
        prompt: "议案一，平分。议案二，谁先笑，谁就少吃一颗圆子。",
        trust: ["申请增加第三案，明天再来。", "全票通过。明天还坐这里。"],
        spark: ["你嘴角沾了桂花。", "……你明知道我会笑。最后一颗也归你了。"],
      },
    },
    chen_siyao: {
      miss: "新歌的试听版发给你之前，我又听了一遍。怎么每句都像在说想你呀？", jealous: "看你们一块儿走，我居然把副歌唱快了半拍。", keepsake: "一张只有两个座号的演出票",
      first: {
        title: "耳机分你一半", venue: "chen_siyao", invite: "唱片店淘到一首老歌！带上左耳朵就行。",
        prompt: "左边是钢琴，右边是人声。哎，离远了就听不全啦。",
        trust: ["把钢琴那段哼给你听。", "好听。下次录小样，和声那栏写林轩。"],
        spark: ["那我靠近一点。", "完了。现在右边全是我的心跳。"],
      },
      next: {
        title: "便衣巡演", venue: "tao", invite: "今天只在食堂巡演，点歌送一只小笼包。",
        prompt: "台下只有你。想听安可曲，还是听陈思瑶今天过得怎么样？",
        trust: ["先说说今天开心的事。", "第一件，排练提前结束。第二件，你坐在我对面。"],
        spark: ["想听你唱我的名字。", "林——轩。糟了，隔壁桌跟着唱起来了！"],
      },
    },
    ling_ruoyu: {
      miss: "观测本翻了两页，旁边都没你的字。想你了，今天不做误差分析。", jealous: "刚才看见你们并肩走，我竟然算了一下中间的距离。", keepsake: "一小片刻着双星的透明胶片",
      first: {
        title: "双星实验", venue: "ling_ruoyu", invite: "实验室多了一对双星，想请你来看。",
        prompt: "两颗玻璃珠绕着同一个点转。我还没决定哪颗是我。",
        trust: ["轮流当亮一点的那颗。", "这样就算有一个人累了，星星也不会熄灭。"],
        spark: ["贴在一起还能转吗？", "理论上……你把手伸过来，我们试一次。"],
      },
      next: {
        title: "迷路地图", venue: "zhou", invite: "来摄影社吗？我终于画好了从实验室去找你的地图。",
        prompt: "这条路要多绕四百米，可是能路过三只猫和一棵银杏。",
        trust: ["每个拐角拍张照吧。", "再印成小册子，书名就叫《往你那里去》。"],
        spark: ["回去我牵着你走。", "那我可以暂时把地图忘在这里吗？"],
      },
    },
    lu_jiaxin: {
      miss: "散场收线，习惯性地给你留了条路。下次来坐第一排吧，想看见你。", jealous: "刚才看见你们走远，我手里这根琴弦都快拧高一个调了。", keepsake: "一枚磨圆了边角的红拨片",
      first: {
        title: "试音时间", venue: "lu_jiaxin", invite: "空场试音，缺个敢说真话的小摄影师。",
        prompt: "喂，最后一排听得清吗？这句我没开麦。",
        trust: ["我走近点，你不用喊。", "听见了吧？刚才说的是，今天有你来真好。"],
        spark: ["听见了，你说喜欢我。", "猜错了。我说的是特别、特别喜欢你。"],
      },
      next: {
        title: "两顶头盔", venue: "chen_siyao", invite: "老街新开了家贴纸店。来给头盔挑个记号？",
        prompt: "火焰、闪电，还有这只很凶的小兔子。别笑，我觉得它挺酷。",
        trust: ["两顶都贴兔子。", "行。车队就叫长耳朵，队员两个，暂不招新。"],
        spark: ["我的给你贴，你的给我。", "背后偷偷贴了颗心。上车以后别回头看啊。"],
      },
    },
  },
  female: {
    su_qingqian: {
      miss: "速写本上又多了一扇西窗。画到窗边时，很想知道你今天过得怎么样。", jealous: "刚才想叫住你。看见你们在散步，忽然不知道该怎么开口了。", keepsake: "一扇刻着七格窗棂的木窗",
      first: {
        title: "口袋里的西窗", venue: "su_qingqian", invite: "我做了个很小的东西。在西窗等你，来拆礼物吗？",
        prompt: "七格窗棂，刚好装进掌心。窗后还空着，你想画什么？",
        trust: ["画两把挨在一起的椅子。", "那我今晚再刻两把。椅背的弧度，照着我们常坐的那对。"],
        spark: ["画现在低头看我的你。", "好。我尽量不动。脸红的部分……能不能画淡一点？"],
      },
      next: {
        title: "借阅期限", venue: "su_qingqian", invite: "有张特殊的借阅卡想交给你，还是老位置。",
        prompt: "借阅人林夏，借出物沈砚初的一个下午。归还日期，你来填。",
        trust: ["到下次一起看书的时候。", "那我这就把下一本也借好。"],
        spark: ["这里能写永久续借吗？", "可以。管理员刚刚批准了，你看，我签的字。"],
      },
    },
    chen_siyao: {
      miss: "今天录到了车铃、汽水和树叶。还差一个声音，想听你叫我的名字。", jealous: "你们笑得好开心，我居然有点羡慕今天陪你散步的人。", keepsake: "一盘写着两个人名字的磁带",
      first: {
        title: "声音明信片", venue: "chen_siyao", invite: "来老街帮个忙？我在录一张能听见的明信片。",
        prompt: "已经录好了清晨的街。最后三秒，留给你。",
        trust: ["录下两个人的脚步。", "听，开始还一前一后，最后一步刚好踩在一起。"],
        spark: ["江予辰，回头。", "回头就看见你笑。我决定把这三秒设成起床铃。"],
      },
      next: {
        title: "跑调合唱", venue: "lu_jiaxin", invite: "借到了两支麦克风。今天谁跑调谁请吃冰。",
        prompt: "我已经故意唱错两句了。林夏同学，怎么还不笑场？",
        trust: ["忙着想吃哪种口味。", "不用选了，两种都点。我负责吃掉你不喜欢的那个。"],
        spark: ["因为一直在看你。", "等一下，这次是真的忘词了。"],
      },
    },
    ling_ruoyu: {
      miss: "今天调出来的蓝色，很像你相机背带上的那一小块。忽然特别想你。", jealous: "窗外走过那么多人，我一眼就认出了你，也看见了你身边的人。", keepsake: "一张封着蓝色光斑的底片",
      first: {
        title: "掌心的潮汐", venue: "ling_ruoyu", invite: "实验室的海涨潮了，要来接一朵浪花吗？",
        prompt: "光透过这杯水，落在手心就变成海了。手别动。",
        trust: ["把你的手也放过来。", "两个人的海岸线接上了。原来只差这么一点。"],
        spark: ["我能把造海的人一起带走吗？", "可以。他正好下班了，而且很想送你回去。"],
      },
      next: {
        title: "过曝的底片", venue: "zhou", invite: "有张照片洗坏了，舍不得扔。想让你看看。",
        prompt: "那天的夕阳全白了，只剩下我们两个人的影子。",
        trust: ["在空白的地方写下日期。", "再加一句，今天的光比预计的多了一点。"],
        spark: ["看，影子在偷偷牵手。", "嗯。其实那时候，我就想这么做了。"],
      },
    },
    lu_jiaxin: {
      miss: "队长又趴在你的椅子上了。行吧，是我想你，猫只是困了。", jealous: "刚才看你们走过去，差点把手里的零食全倒给队长。", keepsake: "一枚印着队长爪印的拨片",
      first: {
        title: "队长的面试", venue: "lu_jiaxin", invite: "队长坐在吧台上等你。它说今天要招个新室友。",
        prompt: "它把爪子搭你手上了。恭喜，比我当年快了整整三个月。",
        trust: ["那你负责教我怎么照顾它。", "第一课，挠下巴。第二课，陪它和我一起晒太阳。"],
        spark: ["另一只手留给你。", "成交。队长，松松爪，别跟我抢。"],
      },
      next: {
        title: "背带上的结", venue: "chen_siyao", invite: "老街那家修琴店有空位，陪我去换根背带？",
        prompt: "这段旧的没坏，就是太短了。做条相机腕带，怎么样？",
        trust: ["教我打这个结吧。", "来，绕一圈，拉紧。以后每次拍照都能用上了。"],
        spark: ["帮我戴上吧，陆老师。", "叫得这么好听，老师差点把自己的手也系进去了。"],
      },
    },
  },
};

export function couple(gender: Gender, id: Person) {
  return id === "zhou" || id === "tao" ? undefined : couples[gender][id];
}

export function routine(c: Couple, count: number, previous?: Pick): Moment {
  switch (count % 7) {
    case 0: return c.first;
    case 2: return c.next;
    case 1: return {
      title: "双人自拍", venue: "zhou", invite: "借到摄影社的三脚架了。一起拍一张吧？",
      prompt: previous === 1 ? `上次你说「${c.first.spark[0]}」害我脸红。这次换我按快门。三、二……` : `还记得你说「${c.first.trust[0]}」吗？我想把当时的心情拍下来。`,
      trust: ["等一下，把定时调长一点。", "这样就不用急着跑过来了。我们慢慢走进画面里。"],
      spark: ["趁倒数的时候靠在你肩上。", "我忘了按停。相机里现在有十二张一模一样的傻笑。"],
    };
    case 3: return {
      title: "交换套餐", venue: "tao", invite: "食堂出了两份新套餐。一起去尝尝？",
      prompt: "一份甜，一份咸。要不要闭上眼睛猜猜我选的哪份？",
      trust: ["一人一半，就不用猜了。", "好。连那颗煎得最漂亮的蛋，也从中间切开。"],
      spark: ["猜对了可以牵手回去吗？", "猜错也可以。回去那条路，今天走长一点吧。"],
    };
    case 4: return {
      title: "十年后的信", venue: "chen_siyao", invite: "老街有家慢递邮局，想寄封信给以后。",
      prompt: "信封上要写十年后的地址。糟糕，到那时候我们会住在哪里？",
      trust: ["寄到学校，每年都回来看看。", "那到了第十年，我们就牵着手来领它。"],
      spark: ["只写收件人，寄到你心里。", "收到。十年以后也是这个地址。"],
    };
    case 5: return {
      title: "旧书里的花", venue: "su_qingqian", invite: "整理旧书时，掉出来一朵很薄很薄的花。陪我找找它原来在哪一页？",
      prompt: "这本书从头到尾都在讲春天。以前读到哪一页，你会停下来？",
      trust: ["找找花瓣留下的浅印。", "找到了。刚好落在「久别重逢」那一行。"],
      spark: ["有你名字的那一页。", "那就翻到扉页吧。借书卡上，我们的名字挨在一起。"],
    };
    default: return {
      title: "一人一颗星", venue: "ling_ruoyu", invite: "天文社今天开放星空投影，想和你一起去。",
      prompt: "灯一关，天花板上全是星星。你来挑两颗吧。",
      trust: ["最远的那两颗，连成一条线。", "以后隔得再远，我们也能沿着这条线找到彼此。"],
      spark: ["你眼睛里刚好一边一颗。", "别动。现在两颗星星里都有你了。"],
    };
  }
}

export function anniversary(c: Couple, days: number): Moment & { souvenir: string } {
  const title = days + " 天纪念日";
  if (days === 7) return {
    title, venue: "zhou", souvenir: c.keepsake,
    invite: "在一起的第 7 天，想和你去摄影社，给我们的相册加一页。",
    prompt: `这一周，我偷偷准备了${c.keepsake}。想把它夹在哪一页？`,
    trust: ["夹在第一张合照后面。", "好。下次翻到相遇那天，一翻页，就是我们在一起的第一周。"],
    spark: ["留在下一页，和以后的我们放在一起。", "那我多留几页。以后还要和你去好多地方。"],
  };
  if (days === 30) return {
    title, venue: "chen_siyao", souvenir: "老街的双人车票",
    invite: "第三十天，想和你去老街坐一趟电车。只带相机，终点你定。",
    prompt: "买了两张票。沿河的那站有花市，再坐一站，就能看到海。",
    trust: ["在花市下车，带一盆薄荷回去。", "以后清早醒来，推开窗就会想起这趟电车。"],
    spark: ["坐到海边吧，我想多靠你一会儿。", "好。睡着了也没关系，到了海边，我轻轻叫醒你。"],
  };
  if (days === 100) return {
    title, venue: "ling_ruoyu", souvenir: "第一百颗星星",
    invite: "第一百天，实验室借给我们一整面白墙。来看看吗？",
    prompt: "每过一天，我就在投影胶片上戳一个小孔。第一百颗星，留给你。",
    trust: ["把它放在第一颗旁边。", "你看，光连起来了。原来第一天的我们，离今天这么近。"],
    spark: ["让它落在你心口。", "这里一直都亮着。从你说喜欢我的那天开始。"],
  };
  return {
    title, venue: "zhou", souvenir: `第 ${days / 365} 年的合照`,
    invite: `今天是我们的第 ${days / 365} 个周年。回摄影社，用那台旧相机再拍一张吧？`,
    prompt: "这次的合照洗好了。我们给照片背面写点什么吧？",
    trust: ["写一件今天的小事。", "今天拍照的时候，我们谁都没看镜头。因为都在看对方。"],
    spark: ["写给下一个纪念日的我们。", "亲爱的我们，希望你们读到这里的时候，还会像今天这样笑。"],
  };
}
