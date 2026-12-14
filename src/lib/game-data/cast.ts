import { men } from "../../desktop/story";
import { CHARACTERS } from "./characters";
import type { CharacterId, Gender } from "./types";

const englishNames = {
    su_qingqian: "Shen Yanchu", chen_siyao: "Jiang Yuchen",
    ling_ruoyu: "Gu Xingye", lu_jiaxin: "Lu Xingchuan",
};
export function nameFor(id: CharacterId, gender: Gender = "male") {
    return gender === "female" ? { zh: men[id].name, en: englishNames[id] } : CHARACTERS[id].name;
}
export const manLocations = {
    library: { en: "It’s quiet here. Shen Yanchu often draws by the west window.", zh: "馆里很安静。沈砚初常在西窗边画画。" },
    lab: { en: "Gu Xingye is testing his new projector.", zh: "顾星野在调试新做的投影仪。" },
    bar: { en: "The lights are low. Lu Xingchuan plays guitar here.", zh: "台灯亮着，陆行川有时会在这里弹吉他。" },
};
