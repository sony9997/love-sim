import { expect, test, type Page } from "@playwright/test";

test.use({ timezoneId: "Asia/Shanghai" });
const morning = new Date("2026-12-13T08:00:00+08:00");

async function useStoryTime(page: Page) {
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("手帐");
  await click("电脑时间");
  await click("返回");
}

test("desktop encounter, revisit, photo, reload and invitation", async ({ page }) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  const click = (name: string | RegExp) => page.getByRole("button", { name }).click();
  await useStoryTime(page);
  const library = async () => {
    await click(/图书馆/);
    await expect(page.getByText("去图书馆的路上")).toBeVisible();
    await page.clock.fastForward(5100);
  };
  await library();
  await click("是光。你想看看吗？");
  await expect(page.getByText(/闭着眼晒太阳/)).toBeVisible();
  await click("下次见");
  await library();
  await expect(page.getByText(/逆光照我夹在法典里/)).toBeVisible();
  await click("一起拍张纪念照吧。");
  await click("下次见");
  await page.reload();
  await click("手帐");
  await expect(page.getByText("窗边的空座 · 我和苏清浅")).toBeVisible();
  await click("返回");
  await page.clock.fastForward(95000);
  await expect(page.getByText("主动来访")).toBeVisible();
  await expect(page.getByText(/陪我晒会儿太阳/)).toBeVisible();
});

test("opening a passing encounter keeps it available until dismissed", async ({ page }) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  const click = (name: string | RegExp) => page.getByRole("button", { name }).click();
  await click("自动闲逛");
  await expect(page.getByText("停下脚步")).toBeVisible();
  await click("收起到桌面");
  await page.clock.fastForward(5100);
  await click(/聊一聊/);
  await page.clock.fastForward(70000);
  await expect(page.getByText("初次相遇")).toBeVisible();
  await click("稍后再聊");
  await click("停止闲逛");
  await click("专注");
  await page.clock.fastForward(600000);
  await expect(page.getByText("今天去哪儿？")).toBeVisible();
});

test("remember a message after reload, check in, and reach the photography exhibition", async ({page}) => {
  test.setTimeout(60000);
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await useStoryTime(page);
  const meet = async () => {
    await click(/图书馆/);
    await expect(page.getByText("停下脚步")).toBeVisible();
    await page.clock.fastForward(5100);
  };
  await meet();
  await click("是光。你想看看吗？");
  await click("再聊聊");
  await expect(page.getByText(/离线短句/)).toBeVisible();
  await page.getByRole("textbox").fill("明天有面试");
  await click("发送");
  await expect(page.locator(".fg-messages .me")).toHaveText("明天有面试");
  await expect(page.getByRole("textbox")).toHaveValue("");
  await expect(page.locator(".fg-messages .them")).toHaveCount(0);
  await expect(page.getByText("正在输入…")).toBeVisible();
  await expect(page.locator(".fg-messages .them")).toHaveCount(0);
  await click("返回来信");
  await page.clock.fastForward(5000);
  await expect(page.locator(".fg-contact i")).toBeVisible();
  await click(/苏清浅/);
  await expect(page.getByText(/明天我会发消息/)).toBeVisible();
  await expect(page.getByText("正在输入…")).toHaveCount(0);
  await page.reload();
  await click("下次见");
  await meet();
  await click("一起拍张纪念照吧。");
  await click("下次见");
  for (let day = 2; day <= 7; day++) {
    await click("睡觉");
    if (day === 2) {
      await click("来信");
      await click(/苏清浅/);
      await expect(page.getByText(/今天要面试/)).toBeVisible();
      await click("来信");
    }
    await meet();
    if (day === 2) await expect(page.getByText("周屿 · 没有署名的照片")).toBeVisible();
    if (day === 7) {
      await click("我喜欢你。愿意和我在一起吗？");
      await expect(page.getByText("恋人结局")).toBeVisible();
      await expect(page.getByRole("img", { name: "和苏清浅的恋人纪念照" })).toBeVisible();
      await expect(page.getByText(/法典里的星期天/)).toBeVisible();
    } else {
      await page.locator(".fg-choice").nth(day % 2).click();
    }
    await click("下次见");
  }
});

test("choose a wandering character without starting an automatic walk", async ({page}) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  await page.getByRole("button", {name:"收起到桌面"}).click();
  await expect(page.locator(".fg-passer")).toHaveCount(2);
  const passer = page.getByRole("button", {name:"周屿"});
  const inside = await passer.evaluate(button => {
    const leg = button.querySelector(".right-leg")!.getBoundingClientRect();
    const body = button.querySelector("svg")!.getBoundingClientRect();
    return leg.left >= body.left && leg.right <= body.right;
  });
  expect(inside).toBe(true);
  await passer.click();
  await expect(page.getByText("主动来访")).toBeVisible();
  await expect(page.getByText(/你好，我是周屿/)).toBeVisible();
});


test("a date is recorded with the chosen venue and cannot be claimed twice", async ({page}) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  for (const answer of ["是光。你想看看吗？", "一起拍张纪念照吧。"]) {
    await click(/图书馆/);
    await expect(page.getByText("停下脚步")).toBeVisible();
    await page.clock.fastForward(5100);
    await click(answer);
    await click("下次见");
  }
  await click("来信");
  await click(/苏清浅/);
  await click(/发起约会/);
  await expect(page.getByText("老街", {exact:true})).toBeVisible();
  await click("一人挑一本，写上给对方的话。");
  await expect(page.getByText("约会纪念")).toBeVisible();
  await click("下次见");
  await click("来信");
  await click(/苏清浅/);
  await expect(page.getByText(/发起约会/)).toHaveCount(0);
  await click("手帐");
  await expect(page.locator("figcaption").filter({hasText:"没有行程的下午"})).toBeVisible();
});

test("time and companion preferences persist across reload", async ({page}) => {
  await page.clock.install({time:new Date("2026-12-13T12:36:45+08:00")});
  await page.goto("/desktop");
  await page.getByRole("button", {name:/林轩 · 男生/}).click();
  const click = (name:string) => page.getByRole("button", {name, exact:true}).click();
  await click("手帐");
  await expect(page.getByRole("button", {name:"电脑时间"})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("time")).toHaveText("12:36");
  await page.clock.fastForward(16000);
  await expect(page.locator("time")).toHaveText("12:37");
  await click("桌面同行");
  await page.reload();
  await expect(page.getByText("与电脑时间同步")).toBeVisible();
  await click("收起到桌面");
  await expect(page.locator(".fg-passer")).toHaveCount(0);
  await page.locator(".fg-pet").click();
  await click("手帐");
  await expect(page.getByRole("button",{name:"仅主角"})).toHaveAttribute("aria-pressed","true");
});

test("female protagonist dates Shen, changes saves, and returns to her own album", async ({ page }) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await click(/林夏 · 女生/);
  await click("收起到桌面");
  const shen = page.getByRole("button", {name:"沈砚初"});
  await expect(shen.locator('[data-sprite="2"]')).toBeVisible();
  await expect(page.locator('.fg-pet [data-sprite="1"]')).toBeVisible();
  await page.locator(".fg-pet").click();
  for (const answer of ["是啊，可惜西窗一直画不对。", "一起拍张纪念照吧。"]) {
    await click(/图书馆/);
    await expect(page.getByText("停下脚步")).toBeVisible();
    await page.clock.fastForward(5100);
    await expect(page.locator('[data-character="沈砚初"]')).toBeVisible();
    await click(answer);
    await click("下次见");
  }
  await click("来信");
  await click(/沈砚初/);
  await page.getByRole("textbox").fill("晚安");
  await click("发送");
  await expect(page.getByText(/晚安，林夏/)).toBeVisible();
  await click(/发起约会/);
  await click("站近点，我们共用一把伞。");
  await expect(page.getByText("雨天速写")).toBeVisible();
  await click("下次见");
  await click("手帐");
  await click("切换主角");
  await click(/林轩 · 男生/);
  await click("收起到桌面");
  await expect(page.locator('.fg-pet [data-sprite="0"]')).toBeVisible();
  await expect(page.getByRole("button", {name:"苏清浅"}).locator('[data-sprite="6"]')).toBeVisible();
  const images = await page.locator(".fg-chibi image").evaluateAll(async nodes => {
    const paths = new Set(nodes.map(node => node.getAttribute("href")!));
    return Promise.all([...paths].map(async path => {
      const image = new Image();
      image.src = path;
      await image.decode();
      return [path, image.naturalWidth, image.naturalHeight];
    }));
  });
  for (const atlas of ["leads", "campus", "leads-rest", "campus-rest"]) {
    expect(images).toContainEqual([`/assets/portraits/mini-${atlas}.png`, 1122, 1402]);
  }
  await page.locator(".fg-pet").click();
  await click("手帐");
  await expect(page.getByText("苏清浅")).toBeVisible();
  await expect(page.locator("figure")).toHaveCount(0);
  await page.reload();
  await click("手帐");
  await click("切换主角");
  await click(/林夏 · 女生/);
  await page.reload();
  await click("手帐");
  await expect(page.getByText("借阅卡背面 · 我和沈砚初")).toBeVisible();
  await expect(page.locator("figcaption").filter({hasText:"雨天速写"})).toBeVisible();
  await expect(page.locator('[data-character="苏清浅"]')).toHaveCount(0);
});

test("choose a desktop destination, give a present, walk together and share an umbrella", async ({ page }) => {
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await click(/林夏 · 女生/);
  await useStoryTime(page);
  await click("指定落点");
  await expect(page.getByText(/点选目的地/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/点选目的地/)).toHaveCount(0);
  const pet = page.locator(".fg-pet");
  await pet.click({ modifiers:["Shift"] });
  await expect(pet.locator('[data-activity="blush"]')).toBeVisible();
  await page.clock.fastForward(3000);
  await pet.click();
  await click(/图书馆/);
  await expect(page.getByText("停下脚步")).toBeVisible();
  await page.clock.fastForward(5100);
  await page.locator(".fg-choice").first().click();
  await click("下次见");
  await click("来信");
  await click(/沈砚初/);
  await click("送小礼物");
  await click("星星书签");
  await expect(page.getByText(/夹进速写本/)).toBeVisible();
  await expect(page.getByRole("button", {name:/今日已送/})).toBeDisabled();
  await click("结伴散步");
  await expect(pet.locator('svg.fg-chibi')).toHaveCount(2);
  await page.mouse.click(200, 160);
  await expect(pet.locator(".walking")).toHaveCount(2);
  await page.clock.fastForward(8100);
  await expect(pet.locator(".walking")).toHaveCount(0);
  await expect(pet).toHaveCSS("left","200px");
  await pet.click();
  await click("手帐");
  await expect(page.getByText(/走到约好的地方/)).toBeVisible();
  await click("返回");
  await click("睡觉");
  await click("睡觉");
  await click("来信");
  await click(/沈砚初/);
  await click("结伴散步");
  await expect(pet.locator(".fg-umbrella")).toBeVisible();
  await pet.click();
  await click("结束同行");
  await click("收起到桌面");
  await expect(pet.locator(".fg-chibi")).toHaveCount(1);
});

test("after confession, respond to a letter, soothe jealousy and save an anniversary", async ({page}) => {
  test.setTimeout(60000);
  await page.clock.install({time:morning});
  await page.goto("/desktop");
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  const meet = async (place: RegExp, choice: number) => {
    await click(place);
    await expect(page.getByText("停下脚步")).toBeVisible();
    await page.clock.fastForward(5100);
    await page.locator(".fg-choice").nth(choice).click();
    await click("下次见");
  };
  await click(/林夏 · 女生/);
  await useStoryTime(page);
  await meet(/图书馆/, 0);
  await meet(/图书馆/, 0);
  for (let i = 0; i < 6; i++) {
    await click("睡觉");
    await meet(/图书馆/, i === 5 ? 0 : i % 2);
  }
  await click("睡觉");
  await click(/沈砚初 · 发来邀约/);
  await click(/接受邀约 · 口袋里的西窗/);
  await page.reload();
  await click("画现在低头看我的你。");
  await expect(page.getByText(/脸红的部分/)).toBeVisible();
  await expect(page.getByText("恋人结局")).toHaveCount(0);
  await click("下次见");
  await meet(/老街/, 0);
  await click("来信");
  await click(/江予辰/);
  await click("结伴散步");
  await expect(page.locator(".fg-pet")).toBeVisible();
  await page.mouse.click(145, 105);
  await page.clock.fastForward(7000);
  await page.locator(".fg-pet").click();
  await click("来信");
  await click(/沈砚初/);
  await expect(page.getByText("吃醋 · 恋人")).toBeVisible();
  await click("来，抱抱你。");
  await expect(page.locator(".fg-messages .me").last()).toHaveText("来，抱抱你。");
  await page.clock.fastForward(5000);
  await expect(page.getByText(/抱一下就好了/)).toBeVisible();
  await click("来信");
  await click("睡觉");
  await click("睡觉");
  await click("来信");
  await click(/沈砚初/);
  await expect(page.getByText("想念 · 恋人")).toBeVisible();
  await click("我也想你，抱抱。");
  await expect(page.locator(".fg-messages .me").last()).toHaveText("我也想你，抱抱。");
  await page.clock.fastForward(5000);
  await expect(page.getByText(/等到你了/)).toBeVisible();
  await click("来信");
  for (let i = 0; i < 3; i++) await click("睡觉");
  await click(/沈砚初 · 7 天纪念日/);
  await click(/接受邀约 · 7 天纪念日/);
  await click("夹在第一张合照后面。");
  await click("下次见");
  await page.reload();
  await click("手帐");
  await page.getByText(/7 天纪念日 · 一扇刻着七格窗棂的木窗/).click();
  await expect(page.getByText(/一翻页，就是我们在一起的第一周/)).toBeVisible();
});

test("default clock stays in local time across open scenes, chat, midnight and manual opt-out", async ({page}) => {
  await page.clock.install({time:new Date("2026-12-13T15:58:24Z")});
  await page.goto("/desktop");
  const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await click(/林夏 · 女生/);
  const time = page.locator("time");
  await expect(time).toHaveText("23:58");
  await expect(page.getByText("夜间免打扰")).toBeVisible();
  await click("图书馆");
  await expect(page.getByText("停下脚步")).toBeVisible();
  await page.clock.fastForward(5100);
  await expect(time).toHaveText("23:58");
  await page.clock.fastForward(33000);
  await expect(time).toHaveText("23:59");
  await click("是啊，可惜西窗一直画不对。");
  await click("再聊聊");
  await page.getByRole("textbox").fill("明天见");
  await page.clock.fastForward(60000);
  await expect(time).toHaveText("00:00");
  await expect(page.locator("header")).toContainText("第 2 天");
  await expect(page.getByRole("textbox")).toHaveValue("明天见");
  await click("来信");
  await click("下次见");
  await useStoryTime(page);
  await page.reload();
  await expect(page.getByRole("button",{name:"睡觉"})).toBeVisible();
  await expect(time).toHaveText("08:00");
});
