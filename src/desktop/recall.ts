import type { Person } from "./story";

// Use the same interpretation for the spoken reply and the saved memory.
export function recall(input: string) {
  const event = input.match(/明天.{0,8}?(考试|面试|比赛|答辩|汇报|演出|生日|出差|旅行|开会|拍摄)/)?.[1];
  const cancel = /明天.{0,10}(取消|不用|不去|不考|没有|改期)|不用提醒|别提醒/.test(input);
  const query = /记得|我(?:最)?喜欢(什么|谁|哪)|[?？]|吗[。！!]*$/.test(input);
  const preference = query ? undefined : input.match(/我(?:最)?喜欢([^，。！!？?\n]{1,22})/)?.[1]?.trim();
  return {
    event: cancel ? undefined : event,
    cancel,
    preference: preference && !/^你|^您/.test(preference) ? preference : undefined,
    forget: /忘掉我的喜好|忘了我的喜好|别记我的喜好/.test(input),
  };
}

export function checkIn(person: Person, event: string) {
  if (event === "生日") return "生日快乐！今年第一个愿望想许给谁？";
  const lines: Record<Person, string> = {
    su_qingqian: "日程表上给你留了半小时。结束后来窗边坐坐？",
    chen_siyao: "给你点了首开场曲！忙完回来，我唱给你听。",
    ling_ruoyu: "昨晚看见一颗流星。我把愿望留给你了。",
    lu_jiaxin: "别绷太紧。结束了喊我，带你去兜风。",
    zhou: "相机我帮你看着，忙完了来暗房找我吧。",
    tao: "留了你那份小蛋糕。忙完来拿呀！",
  };
  return "今天要" + event + "吧？" + lines[person];
}
