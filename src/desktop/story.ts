import type { CharacterId, Gender } from "../lib/game-data/types";

export type Person = CharacterId | "zhou" | "tao";
export type Place = "campus_map" | "library" | "city_map" | "lab" | "bar" | "cafeteria" | "classroom";
export const places: Record<Place, string> = {
  campus_map: "雾城大学", library: "图书馆", city_map: "老街",
  lab: "物理实验室", bar: "月台酒吧", cafeteria: "食堂", classroom: "摄影社",
};

type Option = { say: string; reply: string; memory: string; recall: string };
export type Story = {
  name: string; place: Exclude<Place, "campus_map">; greeting: string;
  options: [Option, Option]; visit?: string; photo: string;
};
export const stories: Record<Person, Story> = {
  su_qingqian: {
    name: "苏清浅", place: "library", photo: "窗边的空座",
    greeting: "你镜头里拍的是我，还是我身后那扇窗？",
    options: [
      { say: "是光。你想看看吗？", reply: "……原来闭着眼晒太阳的时候，我看上去这么轻松。能洗一张给我吗？", memory: "给清浅看了一张逆光照", recall: "那张逆光照我夹在法典里了。翻到那一页，就休息五分钟。" },
      { say: "抱歉，我把有你的那张删了。", reply: "谢谢。很少有人先问我愿不愿意入镜。窗边这个位置，留给你。", memory: "尊重了清浅的意愿", recall: "上次你删得太快了。今天……我想请你帮我拍一张。" },
    ],
    visit: "林轩，我偷偷溜出来了。离下次开会还有十分钟，陪我晒会儿太阳？",
  },
  chen_siyao: {
    name: "陈思瑶", place: "city_map", photo: "唱片店的雨",
    greeting: "嘘，别喊我的名字！街角那群人还在找我。你能帮我打个掩护吗？",
    options: [
      { say: "跟我走，唱片店有后门。", reply: "得救啦！哎，店里在放我的第一首歌。要不要听听没发行过的版本？", memory: "和思瑶躲进了唱片店", recall: "还记得那家唱片店吗？老板到现在都以为我是个模仿秀演员。" },
      { say: "我的帽子借你，慢慢走。", reply: "帽檐刚好遮住眼睛。今天我可以当一会儿普通大学生啦。", memory: "把帽子借给了思瑶", recall: "帽子洗好啦。还给你之前，能不能戴着它拍张合照？" },
    ],
    visit: "嗨，今天没有通告！我刚写了两句副歌，你要当第一个听众吗？",
  },
  ling_ruoyu: {
    name: "凌若羽", place: "lab", photo: "一毫米的星空",
    greeting: "同学，你看见我的眼镜了吗？我刚才还在调望远镜……",
    options: [
      { say: "凌老师，在你的头顶。", reply: "啊。请把这次观测结果保密，作为交换，我教你拍星轨。", memory: "替若羽找到了眼镜", recall: "今天我带了眼镜绳。实验结果很好，暂时没再丢过。" },
      { say: "先坐一会儿吧，我帮你调焦。", reply: "你也懂光圈？那就麻烦你啦。我确实已经站了一下午了。", memory: "和若羽一起调了望远镜", recall: "你上次调的焦距刚刚好。我看清了土星环的缝隙。" },
    ],
    visit: "云散开了。今晚的月亮大概只肯给我们留几分钟，带相机了吗？",
  },
  lu_jiaxin: {
    name: "陆嘉欣", place: "bar", photo: "散场以后",
    greeting: "散场了还不走？说实话，最后那首新歌怎么样？",
    options: [
      { say: "最后一句，你好像没唱完。", reply: "耳朵挺尖。那句写给我爸的，每次都唱不下去。今天先讲给你听。", memory: "听到了嘉欣没唱完的歌词", recall: "那句没唱完的歌词，我改了。你愿意再听一次吗？" },
      { say: "我喜欢你唱错时的那个笑。", reply: "喂！那是即兴发挥。下次你站近点，给我拍张好看的。", memory: "记住了嘉欣唱错时的笑", recall: "今天我一个音都没唱错。不过……还是可以笑给你看。" },
    ],
    visit: "喂，小摄影师。今天不用上台，陪我去河堤吹吹风？",
  },
  zhou: {
    name: "周屿", place: "classroom", photo: "第一个取景框",
    greeting: "新来的？我是摄影社的周屿。社里的旧相机还剩最后一格胶片，想拍点什么？",
    options: [
      { say: "拍一张社团合照吧。", reply: "好啊！定时十秒，快跑过来，你也得在里面。", memory: "加入了摄影社的合照", recall: "合照洗出来了。看，只有你因为跑太快糊成一团。" },
      { say: "留给窗外的晚霞。", reply: "有耐心。听说图书馆西窗的光特别好，常有个学姐坐在那儿。", memory: "和周屿等了一场晚霞", recall: "昨天那片晚霞登上校报封面了，署名写了咱俩。" },
    ],
  },
  tao: {
    name: "陶桃", place: "cafeteria", photo: "热腾腾的清晨",
    greeting: "同学，帮忙尝尝甜品社的新配方？只剩两种口味了。",
    options: [
      { say: "桂花酒酿，闻着就很秋天。", reply: "你跟学生会长口味一样。她每次都说不要甜，最后连汤都喝光。", memory: "尝了陶桃的桂花酒酿", recall: "桂花酒酿成了招牌！第一碗给你留着呢。" },
      { say: "薄荷冰粉，颜色很上镜。", reply: "能帮我拍张菜单照吗？报酬是明天也能免费吃一碗。", memory: "帮陶桃拍了菜单照", recall: "换了你拍的菜单照，冰粉每天不到中午就卖光啦。" },
    ],
  },
};
// IDs are stable schedule and save slots. Each protagonist has a separate cast and save.
export const protagonists = { male: "林轩", female: "林夏" };
export const malePersonas = {
  su_qingqian: "学生会长，克制细心，喜欢木工与速写。说话略显郑重，记得很多小事。",
  chen_siyao: "人气歌手，爱笑，喜欢采集街头的声音，珍惜平凡的大学生活。",
  ling_ruoyu: "天体物理研究生，温柔内敛，爱用光影做实验，把实验室变成一片海。",
  lu_jiaxin: "驻唱吉他手，外表张扬，直率又细心，喜欢一只叫队长的猫。",
};
export const men: Record<CharacterId, Story> = {
  su_qingqian: {
    name: "沈砚初", place: "library", photo: "借阅卡背面",
    greeting: "同学，借阅卡掉了。背面这张小小的图书馆，是你画的吗？",
    options: [
      { say: "是啊，可惜西窗一直画不对。", reply: "这里少了一格窗。小时候我常坐在那里等人，数过很多次。", memory: "听砚初说起图书馆的西窗", recall: "我重新数了一遍，确实是七格。你想去看看吗？" },
      { say: "送你一张速写，算失物招领的谢礼。", reply: "那我可以点题吗？想要一张这里下雨的样子。", memory: "答应给砚初画一场雨", recall: "天气预报说周五有雨。我借了两把伞，怕你忘了带。" },
    ],
    visit: "林夏，西窗那排书架搬走了。我想在它变样之前，和你一起去看看。",
  },
  chen_siyao: {
    name: "江予辰", place: "city_map", photo: "三秒钟的合唱",
    greeting: "刚才那段口哨是你吹的？我写了半个月的歌，居然被你接上了尾奏。",
    options: [
      { say: "我还以为你在吹车站的报时曲。", reply: "完了，大明星新作撞曲公交站。陪我再听一遍，找找哪儿像？", memory: "和予辰在车站等报时", recall: "我把车站那三秒录下来了。听，后面还有你笑的声音。" },
      { say: "要不要试试合奏？你先起个调。", reply: "说好了，这一版只有你和我听。来，把左边耳机戴上。", memory: "和予辰即兴合奏", recall: "左边耳机一直给你留着。今天想听哪一段？" },
    ],
    visit: "林夏，我从排练室逃出来啦！有一站路的时间，要一起走吗？",
  },
  ling_ruoyu: {
    name: "顾星野", place: "lab", photo: "会发光的海",
    greeting: "别急着开灯。看天花板，像不像一片海？是我做坏的星空投影。",
    options: [
      { say: "让我把这片海拍下来吧。", reply: "等一下。我把风扇打开，海面就会起波纹了。", memory: "拍下星野的室内海", recall: "上次的海浪有了声音。你听，是风扇叶片扫过纸边。" },
      { say: "也许它刚好缺一座灯塔。", reply: "你拿手电，我转镜片。嗯……那盏灯照到我了。", memory: "和星野点亮了灯塔", recall: "我把手电装在小马达上了。每隔九秒，它就会找到你。" },
    ],
    visit: "今天实验室里涨潮了。林夏，借我一双摄影师的眼睛好吗？",
  },
  lu_jiaxin: {
    name: "陆行川", place: "bar", photo: "末班车前",
    greeting: "你刚才一直举着相机。拍我，还是拍趴在音箱上睡觉的猫？",
    options: [
      { say: "拍猫。你挡住它的尾巴了。", reply: "行，我让位。它叫队长，这儿唯一一个敢在我独奏时打呼的。", memory: "认识了行川的猫队长", recall: "队长把你那张照片踩了个梅花印。拿去，签名版。" },
      { say: "拍你低头看它的那一秒。", reply: "给我看看。原来我也能笑成这样啊……传我一张？", memory: "拍到了行川温柔的一面", recall: "那张照片我换成屏保了。别告诉他们，我说的是猫。" },
    ],
    visit: "喂，队长想你了。好吧，猫在睡觉。是我来找你。",
  },
};
const maleCast: Record<Person, Story> = {
  ...men,
  zhou: { ...stories.zhou, options: [stories.zhou.options[0], { ...stories.zhou.options[1],
    reply: "有耐心。听说图书馆西窗的光特别好，学生会长常去那儿画画。" }] },
  tao: { ...stories.tao, options: [{ ...stories.tao.options[0],
    reply: "你跟学生会长口味一样。他每次都说不要甜，最后连汤都喝光。" }, stories.tao.options[1]] },
};
export function storiesFor(gender: Gender) { return gender === "female" ? maleCast : stories; }
export const people = Object.keys(stories) as Person[];
