import { build } from "esbuild";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

if (process.platform !== "darwin") throw new Error("桌面版需要 macOS，其他系统可用 npm run dev 预览 /desktop");
const app = "build/浮光恋曲.app";
const contents = app + "/Contents";
const web = contents + "/Resources";
await mkdir(contents + "/MacOS", { recursive: true });
await mkdir(web + "/assets/backgrounds", { recursive: true });
await mkdir(web + "/assets/portraits", { recursive: true });
for (const sheet of ["leads", "campus", "leads-smile", "campus-smile", "ending-male", "ending-female",
  "mini-leads", "mini-campus", "mini-leads-rest", "mini-campus-rest"]) {
  const path = "/assets/portraits/" + sheet + ".png";
  await copyFile("public" + path, web + path);
}
for (const place of ["spring", "library", "city_map", "lab", "bar", "cafeteria", "classroom"]) {
  const path = "/assets/backgrounds/" + place + ".png";
  await copyFile("public" + path, web + path);
}
await build({
  entryPoints: ["desktop/main.tsx"], bundle: true, minify: true,
  outfile: web + "/game.js", jsx: "automatic", target: "safari16",
  define: { "process.env.NODE_ENV": '"production"' },
});
await build({
  entryPoints: ["desktop/walkers.tsx"], platform: "node", packages: "external",
  bundle: true, outfile: "build/walkers.cjs", jsx: "automatic",
});
execFileSync(process.execPath, ["build/walkers.cjs", web]);
await writeFile(web + "/index.html", `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'">
<title>浮光恋曲</title><link rel="stylesheet" href="game.css"></head>
<body style="margin:0"><div id="root"></div><script src="game.js"></script></body></html>`);
const icons = "build/Fuguang.iconset";
await mkdir(icons, { recursive: true });
for (const size of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const px = String(size * scale);
    const name = icons + "/icon_" + size + "x" + size + (scale === 2 ? "@2x" : "") + ".png";
    execFileSync("sips", ["-s", "format", "png", "-z", px, px, "desktop/mac/icon.svg", "--out", name]);
  }
}
execFileSync("iconutil", ["-c", "icns", icons, "-o", web + "/Fuguang.icns"]);
await copyFile("desktop/mac/Info.plist", contents + "/Info.plist");
execFileSync("xcrun", ["swiftc", "-O", "desktop/mac/main.swift", "desktop/mac/Destination.swift", "desktop/mac/Dialogue.swift", "desktop/mac/ChatConfig.swift", "desktop/mac/ChatTransport.swift", "desktop/mac/ChatSettings.swift", "desktop/mac/ChatVault.swift", "desktop/mac/Walkers.swift", "-o", contents + "/MacOS/LoveSim"], { stdio: "inherit" });
execFileSync("codesign", ["--force", "--sign", "-", app], { stdio: "inherit" });
console.log(app);
