# Love Sim

## 浮光恋曲 · macOS 桌面版 0.8.5

在 macOS 上安装 Node.js 22 和 Xcode Command Line Tools，首次运行先执行 `npm ci`。
执行 `npm run desktop` 即可构建并打开悬浮窗。也可以直接双击已生成的 `build/浮光恋曲.app`。
应用内含场景、角色和分支对话，运行时无需启动 Next.js 或配置 AI 密钥。

- 林轩可以遇见四位女生，林夏可以遇见四位男生。从图书馆开始，和苏清浅聊聊西窗，或请沈砚初看看借阅卡背面的画。
- 两位主角分别存档，在「手帐」中切换。旧存档会以林轩继续。展开窗口显示日式漫画立绘，收起后显示同款发型、服装和配饰的日韩漫风大头小人。
- 点右上角的减号收起。拖动标题栏或桌面小人可移动窗口，单击小人展开。右键或通过菜单栏可切换闲逛、专注、隐藏和退出。
- 点「自动闲逛」立即随机出发。收起后小人会在桌面走动。手动选目的地会退出自动模式。
- 点「指定落点」，在 12 秒内点一下角色所在屏幕的工作区，小人就会走过去。右键或 Esc 取消。按住 Shift 点击小人可以摸头。
- 在地图打开「来信」，选一位已经认识的朋友，可以送礼或约对方「结伴散步」。雨天两人会共伞，成为恋人后还能牵手和拥抱。
- 从「来信」发消息、找角色见面，合影后还可发起专属约会。八位可恋爱角色各有一条可推进至恋人或挚友结局的故事线。
- 告白成功后的第二天，会收到第一封恋人邀约。可以赴约、改天再约，或从「来信」进入恋人日常。手帐会显示在一起的天数和纪念日收藏。
- 手帐保存相遇、照片、恋人结局插画、剧情进度和最近 30 条回忆。默认同步电脑本地时间。需要快进剧情时，在手帐中点「电脑时间」切换到「游戏时间」。也可以选择仅显示主角。存档独立于旧版。
- 默认离线。闲逛、问候、对话、约会和全部结局都可以在没有模型的情况下游玩。在「手帐 → AI 设置」或右键菜单中可配置 OpenAI 兼容服务、获取模型、测试连接和保存到本机钥匙串。每次启动仍默认离线。

详见[桌面版玩法和开发说明](docs/desktop.md)。其他平台可运行 `npm run dev` 并打开
[网页版预览](http://localhost:3000/desktop)。网页只模拟收起和展开，无法跨窗口悬浮。

## 原版网页游戏

A bilingual visual novel built with Next.js 16.

## Features

- **Offline dialogue** with character-specific replies in Chinese and English
- **Agent System**: Each character has personality traits, goals, memory, and mood that evolve through interactions
- **Relationship Progression**: Choose either protagonist and build relationships with four love interests per storyline, from stranger to lover
- **Character Scheduling**: Characters follow daily routines and appear at different locations based on time
- **Bilingual Support**: Full English and Chinese language support

## Characters

| Character | Personality | Location |
|-----------|-------------|----------|
| Su Qingqian (苏清浅) | Cold, Rational, Formal | Library / Student Council |
| Chen Siyao (陈思瑶) | Hot, Emotional, Casual | Campus / City |
| Ling Ruoyu (凌若羽) | Shy, Rational, Emotional | Physics Lab |
| Lu Jiaxin (陆嘉欣) | Hot, Outgoing, Casual | Bar / Biker Club |
| Shen Yanchu (沈砚初) | Reserved, attentive | Library / Student Council |
| Jiang Yuchen (江予辰) | Playful, musical | City |
| Gu Xingye (顾星野) | Gentle, inquisitive | Physics Lab |
| Lu Xingchuan (陆行川) | Candid, caring | Bar / Biker Club |

## Getting Started

### Prerequisites

- Node.js 22
- npm or yarn

### Installation

```bash
npm install
```

### Configuration

No configuration is required. The original web game can optionally use OpenAI-compatible Chat Completions on a local development server. See [configuration and privacy](docs/desktop.md#对话存档与隐私). Production builds and the browser desktop preview stay offline.

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to play the game.

### Testing

```bash
# Run unit tests
npx vitest run

# Run E2E tests
npm run test:e2e
```

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **React**: 19.2.0
- **State Management**: Zustand 5.0.8
- **Styling**: Tailwind CSS 4
- **Animation**: Framer Motion 12
- **Testing**: Vitest + Playwright
- **Optional dialogue API**: OpenAI-compatible Chat Completions

## Project Structure

```
src/
├── app/                 # Next.js App Router
├── components/game/     # Game UI components
│   ├── GameEngine.tsx   # Main state machine
│   ├── MainMenu.tsx     # Start screen
│   ├── DialogueSystem.tsx # Dialogue and script execution
│   └── AgentVisualization.tsx # Debug dashboard
└── lib/
    ├── game-data/       # Game data and types
    ├── agent/           # Agent system (mood, memory, relationships)
    ├── store.ts         # Zustand state
    └── ai-service.ts    # Character dialogue and local fallback
```

## License

MIT
