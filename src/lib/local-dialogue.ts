import type { CharacterId, Gender } from "./game-data/types";

type Lines = Record<CharacterId, [string, string]>;
const replies: Record<"hello" | "tired" | "warm" | "photo" | "more", Lines> = {
    hello: {
        su_qingqian: ["今天最后一个会取消了。西窗的座位，我留了两个。", "My last meeting got cancelled. I saved us two seats by the west window."],
        chen_siyao: ["耳机刚好还空着一边。你猜我在听谁的歌？", "Want the other earbud? Guess whose song this is!"],
        ling_ruoyu: ["刚调完焦距。你想过镜头外面有多大吗？", "I just adjusted the focus. Ever wonder how much is outside the frame?"],
        lu_jiaxin: ["刚换完琴弦。今晚想听什么？", "Fresh strings. What do you want to hear tonight?"],
    },
    tired: {
        su_qingqian: ["我把手机调成静音。你慢慢讲，不限时。", "My phone is on silent now. Take your time. I’m listening."],
        chen_siyao: ["先给你寄一段只有三秒钟的掌声。今天辛苦啦！", "Here’s a three-second standing ovation. You made it through today!"],
        ling_ruoyu: ["观测也要有休息日。我们暂时把烦恼放在地球上吧。", "Even astronomers take nights off. Let’s leave our worries down on Earth."],
        lu_jiaxin: ["想不想出去吹会儿风？你不用说话，我陪着。", "Want some fresh air? We don’t have to talk. I’ll come with you."],
    },
    warm: {
        su_qingqian: ["这句话，我想多听一次。", "I’d like to hear you say that again."],
        chen_siyao: ["哎呀，差点把你这句唱出来了！", "Oops, I almost sang that back to you!"],
        ling_ruoyu: ["奇怪，心率变快了。明明一直坐着。", "Strange. My pulse just went up, and I’m sitting perfectly still."],
        lu_jiaxin: ["胆子挺大。下次看着我的眼睛，再说一遍。", "Bold of you. Next time, look me in the eye and say it again."],
    },
    photo: {
        su_qingqian: ["别拍证件照那种。等我把文件放下，好吗？", "Let me put these files down first. I’d rather this didn’t look like an ID photo."],
        chen_siyao: ["说好啦，按快门之前倒数三下，我要跳起来！", "Count down from three before you take it. I want to jump!"],
        ling_ruoyu: ["把快门放慢点，看看星星在照片上走了多远。", "Try a longer exposure. Let’s see how far the stars travel in one photo."],
        lu_jiaxin: ["你拍我弹琴，下一张换我拍你。公平吧？", "You take one of me playing, then I get one of you. Deal?"],
    },
    more: {
        su_qingqian: ["刚才说到哪儿了？我还有时间。", "Where were we? I still have some time."],
        chen_siyao: ["等一下，我把耳机摘了。然后呢？", "Hang on, let me take my earbuds out. What happened next?"],
        ling_ruoyu: ["有点好奇。你是怎么想的？", "I’m curious. What do you think?"],
        lu_jiaxin: ["我听着呢，接着说。", "I’m listening. Go on."],
    },
};

const fromMen: typeof replies = {
    hello: {
        su_qingqian: ["刚才经过西窗，正好四点。你猜那架光做的梯子有几级？", "The west window caught the sun at four. Guess how many steps of light it made?"],
        chen_siyao: ["刚录了一段自行车铃。猜猜我打算把它藏在哪首歌里？", "I just recorded a bicycle bell. Guess which song I’ll hide it in?"],
        ling_ruoyu: ["我在调投影仪。想看日落，还是想看海？", "I’m adjusting the projector. Shall we watch the sunset or the sea?"],
        lu_jiaxin: ["练完琴了。想听首歌，还是听我讲件丢脸的事？", "Practice is over. Want a song or an embarrassing story?"],
    },
    tired: {
        su_qingqian: ["今天先到这里吧。剩下的事，明天我陪你一起理。", "Let’s stop for today. Tomorrow we can sort it out together."],
        chen_siyao: ["借你一只耳机。今天你只管听，副歌也不用跟着唱。", "Take an earbud. Just listen today. I’ll cover the chorus."],
        ling_ruoyu: ["我把投影调慢一点。你可以在这儿安心睡一会儿。", "I’ll slow down the projector. You can rest here."],
        lu_jiaxin: ["给你留了个安静的位置。想说就说，不想说我就陪你坐着。", "I saved you a quiet seat. We can talk or just sit together."],
    },
    warm: {
        su_qingqian: ["我打了三遍草稿。最后还是觉得，应该当面回你。", "Three drafts later, I think I’d like to answer in person."],
        chen_siyao: ["这句话借给我当歌词吧？署名就写我们俩。", "Could I borrow that line for a song? We’ll share the credit."],
        ling_ruoyu: ["嗯。刚才那一下心跳，仪器应该也听见了。", "I think even the instruments heard my heart skip."],
        lu_jiaxin: ["你挑得真准。刚好赶在我上台前，让我脸红。", "What timing. You got me blushing right before my set."],
    },
    photo: {
        su_qingqian: ["等四点的光吧。西窗的位置，我替你留着。", "Let’s wait for the four o’clock light. I’ll save you the window seat."],
        chen_siyao: ["数到三就按快门！这次我保证睁眼。", "On three! I promise to keep my eyes open."],
        ling_ruoyu: ["带上三脚架吧。今晚试试拍星轨？", "Bring your tripod. Shall we try star trails tonight?"],
        lu_jiaxin: ["来第一排吧。今天特意把最亮的灯调到这边了。", "Come up front. I moved the brightest light here for you."],
    },
    more: replies.more,
};

export function topicFor(input: string) {
    return /累|难过|伤心|烦|紧张|失眠|焦虑|不开心|tired|sad|nervous|upset|anxious/i.test(input) ? "tired"
        : /喜欢你|想你|想见|好看|可爱|谢谢|thank|cute|miss you|like you|love you/i.test(input) ? "warm"
        : /照片|相机|拍照|photo|camera/i.test(input) ? "photo" : "hello";
}

export function localLine(id: CharacterId, input: string, language: "en" | "zh", previous?: string, gender: Gender = "male") {
    const index = language === "zh" ? 0 : 1;
    const topic = topicFor(input);
    const line = (gender === "female" ? fromMen : replies)[topic][id][index];
    return line === previous ? replies.more[id][index] : line;
}
