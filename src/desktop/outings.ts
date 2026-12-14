import { maleOutings } from "./maleRoutes";
import type { CharacterId, Gender } from "../lib/game-data/types";
import type { Person } from "./story";
import type { Scene } from "./routes";

export type Outing = Scene & { venue: Person; invitation: string; hour: number };
const outings: Record<CharacterId, Outing> = {
  su_qingqian: {
    venue: "chen_siyao", hour: 16, title: "没有行程的下午", invitation: "老街散步",
    prompt: "我的计划表上，下午四点到六点都是空的。你看，那家旧书店好像快打烊了。",
    trust: ["你慢慢挑，我在窗边等。", "挑到了。一本空白的手账，第一页我想画上今天走过的路。"],
    spark: ["一人挑一本，写上给对方的话。", "不许现在翻到最后一页。等你回家以后，一个人看的时候再拆。"],
  },
  chen_siyao: {
    venue: "lu_jiaxin", hour: 18, title: "只有一位听众", invitation: "听一场小演出",
    prompt: "今晚只排练不开门，整个场子都是我们的。第一首歌你想听哪一首？",
    trust: ["你一直没敢唱给别人听的那首。", "那你一定要听到最后哦。最后一句，我想用自己的名字唱。"],
    spark: ["唱最慢的那首，陪我跳支舞。", "我数一二三，你往前一步。哎呀，先说好，踩到脚了也不准松手。"],
  },
  ling_ruoyu: {
    venue: "chen_siyao", hour: 20, title: "街灯与北极星", invitation: "去老街找星星",
    prompt: "这条街以前没有这么多灯。星星少了，人好像反而更多了。",
    trust: ["试试把灯的位置连成星座。", "这三盏连起来是相机，你看，最亮的那盏是闪光灯。"],
    spark: ["我找到了，在你眼睛里。", "光线反射的原理……算了，这次我想听你再说一遍。"],
  },
  lu_jiaxin: {
    venue: "zhou", hour: 17, title: "迟到的唱片封面", invitation: "去摄影社拍封面",
    prompt: "在镜头前站半小时了，我连手该怎么放都不知道。你别笑啊。",
    trust: ["抱上吉他，弹你最熟悉的那首。", "这张不错。看得出来我是真的喜欢唱歌。"],
    spark: ["我跟你一起入镜。", "这张我要留给自己。封面嘛……明天再来拍一次怎么样？"],
  },
};
export function outingFor(person: Person, gender: Gender = "male") {
  return person === "tao" || person === "zhou" ? undefined : (gender === "female" ? maleOutings : outings)[person];
}
