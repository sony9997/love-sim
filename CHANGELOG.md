# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [0.8.5] - 2026-12-14

- Streamed model replies into one bubble, accepted ordinary JSON replies and extended desktop chat timeouts to 60 seconds.
- Limited recent context to six messages and 420 characters. Added separate connection, timeout, access, quota, rate limit and model diagnostics. Kept partial replies on interruption.

## [0.8.4] - 2026-12-14

- Saved outgoing messages immediately and showed typing feedback while waiting for AI or paced offline replies.
- Kept replies attached to their original conversation when leaving the phone or changing profiles.

## [0.8.3] - 2026-12-14

- Redrew all 12 desktop characters as chibi versions of the original romance portraits, with separate open and closed eyes.
- Shared the cast mapping across the journal, floating player, companions and roaming NPCs. Preserved walking, waving, props and paired poses.

## [0.8.2] - 2026-12-13

- Defaulted new and existing desktop profiles to local time and preserved subsequent manual clock choices.
- Synchronized time at minute boundaries, during conversations and on wake. Preserved pending choices across midnight.

## [0.8.1] - 2026-12-13

- Added a native macOS AI settings window to the journal and desktop menu with manual configuration, model discovery, connection testing and optional Keychain storage.
- Kept file import and offline defaults. Enabling chat is a separate choice for each session.
- Added isolated tests for simulated provider responses, credential handling and opening the settings window.

## [0.8.0] - 2026-12-13

- Continued all eight desktop romance routes after confession with personalized invitations, daily scenes, and choices remembered in later dialogue.
- Added affectionate check-ins and occasional jealousy after walks, with local replies and no loss of affection.
- Added anniversary scenes on days 7, 30, 100 and every 365 days, collectible keepsakes and journal replays.
- Preserved existing saves, using the confession entry in the journal to recover the relationship start date when available.

## [0.7.0] - 2026-12-13

- Added click-to-walk on the current Mac display, companion walks, gifts, coffee visits, and conversations between passing characters.
- Added idle activities, head pats, shared umbrellas, hand-holding and hugs for the desktop cast.
- Added smiling manga portraits and eight romance illustrations that can be revisited in the journal.
- Extended the offline browser preview and automated tests for desktop interactions and native window movement.

## [0.5.0] - 2026-12-13

- Added two playable protagonists and separate saves in the desktop and original web games. Existing saves continue with Lin Xuan.
- Added Lin Xia’s four desktop romance routes with 20 story chapters, four dates and eight endings.
- Added twelve original manga portraits, a cherry-blossom campus and companion sprites for both casts.

## [0.4.1] - 2026-12-13

- Made all dialogue offline by default, including on Macs with a built-in model.
- Added opt-in OpenAI-compatible Chat Completions with explicit endpoint, key and model settings.
- Added bilingual local replies to the web game, personalized next-day messages and controls for clearing preferences and reminders.

## [0.4.0] - 2026-12-13

- Added a signed local macOS companion build and a browser preview at `/desktop`.
- Added independent desktop characters, manual and automatic walks, two clock modes, quiet mode and persistent messages.
- Added six encounters, four photography-themed storylines, four dates and eight endings.
- Added local dialogue, an optional on-device model and opt-in Gemini support for the desktop app.
- Updated the original web game to reset and save progress correctly, show the opening reply and route cloud requests through the local development server.

## [0.2.0] - 2026-03-23

### Added
- Complete Agent system with mood, memory, goals, and personality traits
- Character scheduling system for dynamic locations
- Relationship progression with personality compatibility
- Agent memory system with emotional valence tracking
- Conversation context management for AI dialogues
- Agent visualization dashboard for debugging
- Test mode for AI responses (via localStorage or URL parameter)

### Changed
- Extended `AgentState` to `ExtendedAgentState` with full agent capabilities
- AI service now uses character context (memories, history, mood, goals)
- Dialogue system supports dynamic AI responses and dialogue loops

### Fixed
- ISSUE-001: Fixed AI dialogue crash by properly initializing `agentStates` with `createAgentState()`
- ISSUE-002: Fixed location description mismatch in Su Qingqian's dialogue (removed hardcoded background)

## [0.1.0] - 2026-02-13

### Added
- Initial release with core game mechanics
- Main menu with new game/continue game
- Campus navigation and location system
- Character dialogue system with AI integration
- Save/Load functionality with localStorage
- Internationalization support (en/zh)
