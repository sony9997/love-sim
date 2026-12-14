import AppKit
import WebKit

let testing = CommandLine.arguments.contains("--smoke-test")
let large = NSSize(width: 388, height: 498)
let small = NSSize(width: 186, height: 150)

final class GameView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

final class FloatingPanel: NSPanel {
    var compact = false
    var acceptsTyping = false
    override var canBecomeKey: Bool { acceptsTyping }
    var dragging: Bool { dragOrigin != nil }
    var onPet: (() -> Void)?
    var onDrag: (() -> Void)?
    var onDrop: (() -> Void)?
    var onTap: (() -> Void)?
    var shortcuts: NSMenu?
    var motion: Timer?
    private var dragOrigin: NSPoint?
    private var dragged = false
    private var initialPosition = NSPoint.zero
    private var bounds: NSRect { (screen ?? NSScreen.main!).visibleFrame }

    func place(_ origin: NSPoint, size: NSSize) {
        let area = bounds
        let x = max(area.minX, min(origin.x, area.maxX - size.width))
        let y = max(area.minY, min(origin.y, area.maxY - size.height))
        setFrame(NSRect(x: x, y: y, width: size.width, height: size.height), display: true)
    }

    func resize(compact next: Bool) {
        guard next != compact else { return }
        compact = next
        let size = next ? small : large
        place(NSPoint(x: frame.midX - size.width / 2, y: frame.minY), size: size)
    }

    override func sendEvent(_ event: NSEvent) {
        let point = event.locationInWindow
        switch event.type {
        case .rightMouseDown:
            if let shortcuts, let view = contentView {
                NSMenu.popUpContextMenu(shortcuts, with: event, for: view)
            }
            return
        case .leftMouseDown where compact || (point.y > frame.height - 48 && point.x < frame.width - 50):
            onDrag?()
            motion?.invalidate()
            dragOrigin = NSEvent.mouseLocation
            initialPosition = frame.origin
            dragged = false
            return
        case .leftMouseDragged, .leftMouseUp:
            if let start = dragOrigin {
                let dx = NSEvent.mouseLocation.x - start.x
                let dy = NSEvent.mouseLocation.y - start.y
                if abs(dx) + abs(dy) > 4 { dragged = true }
                if dragged {
                    // Use the pointer's screen so dragging between displays is possible.
                    let origin = NSPoint(x: initialPosition.x + dx, y: initialPosition.y + dy)
                    if event.type == .leftMouseDragged { setFrameOrigin(origin) }
                    else { place(origin, size: frame.size) }
                }
                if event.type == .leftMouseUp {
                    dragOrigin = nil
                    if dragged { onDrop?() }
                    else if compact {
                        if event.modifierFlags.contains(.shift), let onPet { onPet() }
                        else { onTap?() }
                    }
                }
                return
            }
        default: break
        }
        super.sendEvent(event)
    }

    func roam(_ enabled: Bool) {
        motion?.invalidate()
        guard enabled, compact, isVisible, !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
        let start = frame.origin
        let area = bounds
        let sign: CGFloat = frame.midX > area.midX ? -1 : 1
        let dx = sign * CGFloat.random(in: 170...360)
        let dy = CGFloat.random(in: -44...44)
        let began = ProcessInfo.processInfo.systemUptime
        motion = Timer.scheduledTimer(withTimeInterval: 1 / 30, repeats: true) { [weak self] timer in
            guard let self else { timer.invalidate(); return }
            let t = min(1, (ProcessInfo.processInfo.systemUptime - began) / 5)
            let progress = CGFloat(t * t * (3 - 2 * t))
            self.place(NSPoint(x: start.x + dx * progress, y: start.y + dy * progress), size: small)
            if t >= 1 { timer.invalidate() }
        }
    }
}

private struct SmokeVault: ChatVault {
    func read() throws -> ChatFields? { nil }
    func save(_ fields: ChatFields) throws { preconditionFailure("Smoke test must not save credentials") }
    func delete() throws { preconditionFailure("Smoke test must not delete credentials") }
}

final class Companion: NSObject, NSApplicationDelegate, WKScriptMessageHandler {
    private let cast = Walkers()
    private let dialogue = Dialogue()
    private let settings = SettingsController()
    private var offlineItem: NSMenuItem?
    private var panel: FloatingPanel!
    private var web: WKWebView!
    private var status: NSStatusItem!
    private var quietItem: NSMenuItem!
    private var autoItem: NSMenuItem!
    private var pointItem: NSMenuItem?
    private var petItem: NSMenuItem?
    private var picker: Destination?
    private var directed = false
    private var ready = false
    private let key = "game-v1"
    private var testStep = 0

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "companion")
        config.userContentController.addScriptMessageHandler(dialogue, contentWorld: .page, name: "dialogue")
        if !testing, let save = UserDefaults.standard.string(forKey: key),
           let data = try? JSONEncoder().encode(save), let quoted = String(data: data, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: "window.fuguangSave = " + quoted,
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = GameView(frame: NSRect(origin: .zero, size: large), configuration: config)
        web.setValue(false, forKey: "drawsBackground")
        web.underPageBackgroundColor = .clear
        let area = NSScreen.main!.visibleFrame
        let rect = NSRect(x: area.maxX - large.width - 30, y: area.minY + 26, width: large.width, height: large.height)
        panel = FloatingPanel(contentRect: rect, styleMask: [.nonactivatingPanel, .borderless], backing: .buffered, defer: false)
        panel.title = "浮光恋曲"
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.hidesOnDeactivate = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        panel.contentView = web
        panel.onTap = { [weak self] in self?.expand() }
        panel.onPet = { [weak self] in self?.pet() }
        panel.onDrag = { [weak self] in self?.cancelTrip() }
        panel.onDrop = { [weak self] in self?.cast.checkDistance() }
        cast.host = panel
        cast.encounter = { [weak self] id, direct in
            let event = direct ? "fuguang-approach" : "fuguang-pass"
            guard self?.directed == false else { return }
            self?.web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('\(event)', {detail:'\(id)'}))")
        }
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(refreshClock),
            name: NSWorkspace.didWakeNotification, object: nil)
        for name in [Notification.Name.NSSystemClockDidChange, .NSSystemTimeZoneDidChange] {
            NotificationCenter.default.addObserver(self, selector: #selector(refreshClock), name: name, object: nil)
        }
        panel.orderFrontRegardless()
        let url = Bundle.main.resourceURL!.appendingPathComponent("index.html")
        web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        if testing {
            DispatchQueue.main.asyncAfter(deadline: .now() + 23) { fatalError("桌面版启动验证超时") }
        } else { installMenu() }
    }

    private func installMenu() {
        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        status.button?.image = NSImage(systemSymbolName: "camera.macro", accessibilityDescription: "浮光恋曲")
        if status.button?.image == nil { status.button?.title = "浮光" }
        status.button?.toolTip = "浮光恋曲"
        let menu = NSMenu()
        let actions: [(String, Selector)] = [
            ("打开浮光恋曲", #selector(expand)), ("隐藏悬浮窗", #selector(hidePanel)),
            ("指定落点…", #selector(point)), ("摸摸头", #selector(pet)),
            ("自动闲逛", #selector(toggleAuto)), ("专注模式", #selector(mute)),
            ("AI 设置…", #selector(configure)), ("关闭 AI 对话", #selector(disableAI)), ("退出浮光恋曲", #selector(quit))]
        for (title, action) in actions {
            let item = menu.addItem(withTitle: title, action: action, keyEquivalent: "")
            item.target = self
            if action == #selector(mute) { quietItem = item }
            if action == #selector(toggleAuto) { autoItem = item }
        }
        menu.autoenablesItems = false
        pointItem = menu.item(withTitle: "指定落点…")
        petItem = menu.item(withTitle: "摸摸头")
        pointItem?.isEnabled = false
        petItem?.isEnabled = false
        offlineItem = menu.item(withTitle: "关闭 AI 对话")
        offlineItem?.isHidden = true
        status.menu = menu
        panel.shortcuts = menu
    }

    @objc private func point() {
        guard ready else { return }
        panel.orderFrontRegardless()
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-point'))")
    }
    @objc private func pet() {
        guard ready else { return }
        panel.orderFrontRegardless()
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-pet'))")
    }
    private func cancelTrip() {
        guard directed || picker != nil else { return }
        picker?.finish(nil, notify: false)
        picker = nil
        directed = false
        panel.motion?.invalidate()
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-cancel'))")
    }
    private func startTrip() {
        guard picker == nil, !directed, panel.isVisible, panel.compact, ready else { return }
        let destination = Destination(contentRect: .zero, styleMask: [.nonactivatingPanel, .borderless], backing: .buffered, defer: false)
        picker = destination
        destination.begin(in: (panel.screen ?? NSScreen.main!).visibleFrame, visible: !testing) { [weak self] point in
            guard let self else { return }
            guard let point else { self.cancelTrip(); return }
            self.picker = nil
            self.move(to: point)
        }
        if testing {
            // Keep the synthetic landing clear of the random walkers near the bottom.
            // The next step explicitly tests a tap on Tao, independently of proximity.
            let goal = NSPoint(x: panel.frame.midX, y: panel.frame.minY + 190 + 18)
            let event = NSEvent.mouseEvent(with: .leftMouseUp, location: destination.convertPoint(fromScreen: goal),
                modifierFlags: [], timestamp: 0, windowNumber: destination.windowNumber, context: nil,
                eventNumber: 1, clickCount: 1, pressure: 0)!
            destination.sendEvent(event)
        }
    }
    private func move(to point: NSPoint) {
        directed = true
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-moving'))")
        panel.walk(to: point) { [weak self] in
            guard let self else { return }
            self.directed = false
            let id = self.cast.nearest ?? ""
            self.web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('fuguang-arrival',{detail:'\(id)'}))")
        }
    }

    @objc private func refreshClock(_ notification: Notification? = nil) {
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-clock'))")
    }

    @objc private func expand() {
        refreshClock()
        cancelTrip()
        panel.orderFrontRegardless()
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-open'))")
    }
    @objc private func configure() {
        cancelTrip()
        let vault: ChatVault = testing ? SmokeVault() : ChatKeychain()
        settings.show(active: dialogue.config, vault: vault) { [weak self] config in self?.applyDialogue(config) }
    }
    @objc private func disableAI() {
        settings.dismiss()
        applyDialogue(nil)
    }
    private func applyDialogue(_ config: ChatConfig?) {
        dialogue.apply(config)
        offlineItem?.isHidden = !dialogue.enabled
        web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-mode'))")
    }
    @objc private func hidePanel() { cancelTrip(); cast.clear(); panel.roam(false); panel.orderOut(nil) }
    @objc private func mute() { web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-mute'))") }
    @objc private func toggleAuto() { cancelTrip(); web.evaluateJavaScript("window.dispatchEvent(new Event('fuguang-auto'))") }
    @objc private func quit() { NSApp.terminate(nil) }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        expand()
        return true
    }

    func applicationDidChangeScreenParameters(_ notification: Notification) {
        cancelTrip()
        cast.clear()
        panel?.roam(false)
        panel?.place(panel.frame.origin, size: panel.frame.size)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:Any] else { return }
        if body["settings"] as? Bool == true, message.frameInfo.request.url?.isFileURL == true {
            configure()
            if testing && testStep == 8 {
                precondition(settings.isVisible && !dialogue.enabled)
                settings.dismiss()
                print("PASS: floating panel, point walking, NPC encounter, keyboard, journal AI settings, mode: " + dialogue.mode)
                NSApp.terminate(nil)
            }
            return
        }
        if let save = body["save"] as? String, !testing { UserDefaults.standard.set(save, forKey: key) }
        if let compact = body["compact"] as? Bool, let walking = body["walking"] as? Bool {
            panel.resize(compact: compact)
            let typing = body["typing"] as? Bool == true
            if typing != panel.acceptsTyping {
                panel.acceptsTyping = typing
                if typing { panel.makeKey(); panel.makeFirstResponder(web) }
                else { panel.resignKey() }
            }
            cast.show(body["walkers"] as? [String] ?? [])
            ready = body["ready"] as? Bool == true
            let travel = body["travel"] as? String ?? ""
            pointItem?.isEnabled = ready && travel.isEmpty
            petItem?.isEnabled = ready && travel.isEmpty
            if travel.isEmpty { cancelTrip() }
            if travel == "pick" { startTrip() }
            if travel.isEmpty && (!walking || !compact || panel.motion?.isValid != true) { panel.roam(walking) }
            quietItem?.state = (body["quiet"] as? Bool == true) ? .on : .off
            autoItem?.state = (body["auto"] as? Bool == true) ? .on : .off
            if testing { verify(compact, walking) }
        }
    }

    // Exercise the packaged WKWebView and NSPanel without touching a player's save.
    private func verify(_ compact: Bool, _ walking: Bool) {
        precondition(panel.frame.size == (compact ? small : large))
        precondition((panel.acceptsTyping || !panel.isKeyWindow) && panel.level == .floating)
        switch testStep {
        case 0:
            testStep = 1
            web.evaluateJavaScript("document.querySelector('.fg-profiles .female').click()") { _, error in
                precondition(error == nil)
                // Verify the real clock first, then use story time for deterministic daytime motion.
                self.web.evaluateJavaScript("document.querySelector('footer button:last-child').click()") { _, _ in
                    self.web.evaluateJavaScript("""
                        (() => {
                            const clock = document.querySelector('.fg-settings button:nth-child(2)');
                            if (clock?.innerText.trim() !== '电脑时间') return false;
                            clock.click();
                            document.querySelector('.fg-journal h2 button').click();
                            return true;
                        })()
                        """) { value, _ in
                        precondition(value as? Bool == true)
                        self.web.evaluateJavaScript("document.querySelector('.fg-grid button').click()")
                    }
                }
            }
        case 1 where walking:
            testStep = 2
            web.evaluateJavaScript("document.querySelector('header button').click()")
        case 2 where compact:
            testStep = 3
            let origin = panel.frame.origin
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [self] in
                precondition(NSWorkspace.shared.accessibilityDisplayShouldReduceMotion || panel.frame.origin != origin)
            }
        case 3 where compact && !walking:
            expand()
        case 3 where !compact && !walking:
            testStep = 4
            web.evaluateJavaScript("document.querySelector('.fg-choice').click(); document.body.innerText.includes('沈砚初')") { ok, error in
                precondition(error == nil && ok as? Bool == true)
                self.web.evaluateJavaScript("document.querySelector('.fg-primary').click(); document.querySelector('header button').click()")
            }
        case 4 where compact && !walking:
            testStep = 5
            precondition(cast.count == 2)
            let before = cast.positions
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [self] in
                precondition(NSWorkspace.shared.accessibilityDisplayShouldReduceMotion || before != cast.positions)
                let start = panel.frame.origin
                point()
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) { [self] in
                    precondition(!directed && abs(panel.frame.origin.y - start.y - 190) < 2 && cast.nearest == nil)
                    cast.encounter?("tao", true)
                }
            }
        case 5 where !compact:
            testStep = 6
            precondition(cast.count == 0)
            web.evaluateJavaScript("document.body.innerText.includes('陶桃')") { value, _ in
                precondition(value as? Bool == true)
                self.web.evaluateJavaScript("document.querySelector('.fg-meeting h2 button').click(); document.querySelector('[aria-label=来信]').click()") { _, _ in
                    self.web.evaluateJavaScript("document.querySelector('.fg-contact').click()")
                }
            }
        case 6 where panel.acceptsTyping:
            testStep = 7
            web.evaluateJavaScript("document.querySelector('.fg-chat input').focus(); document.activeElement.tagName") { value, _ in
                precondition(value as? String == "INPUT")
                self.web.callAsyncJavaScript("return await window.webkit.messageHandlers.dialogue.postMessage('')", arguments: [:], in: nil, in: .page) { result in
                    precondition((try? result.get() as? String) == "离线短句" && !self.dialogue.enabled)
                    self.web.evaluateJavaScript("document.querySelector('footer button:last-child').click()")
                }
            }
        case 7 where !panel.acceptsTyping:
            testStep = 8
            web.evaluateJavaScript("document.querySelector('.fg-ai-settings').click()")
        default: break
        }
    }
}

let app = NSApplication.shared
let companion = Companion()
app.setActivationPolicy(.accessory)
app.delegate = companion
app.run()
