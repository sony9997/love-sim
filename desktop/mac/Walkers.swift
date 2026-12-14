import AppKit
import WebKit

// Two small panels share the player's screen. Their transparent margins don't cover a full display.
@MainActor
final class Walkers {
    private let size = NSSize(width: 78, height: 108)
    private var cast = [String]()
    private var windows = [FloatingPanel]()
    private var next: Timer?
    private var step = 0
    weak var host: FloatingPanel?
    var encounter: ((String, Bool) -> Void)?
    var nearest: String? {
        guard let host, host.compact, host.isVisible else { return nil }
        return windows.first(where: {
            abs($0.frame.midX - host.frame.midX) < 180 && abs($0.frame.minY - host.frame.minY) < 94
        })?.title
    }
    func checkDistance() {
        guard let id = nearest else { return }
        encounter?(id, false)
    }
    var count: Int { windows.count }
    var positions: [NSPoint] { windows.map { $0.frame.origin } }

    func clear() {
        next?.invalidate()
        for window in windows {
            window.motion?.invalidate()
            window.orderOut(nil)
        }
        cast.removeAll()
        windows.removeAll()
    }

    func show(_ ids: [String]) {
        guard let host, host.isVisible, host.compact else { clear(); return }
        guard ids != cast else { return }
        clear()
        let area = (host.screen ?? NSScreen.main!).visibleFrame
        for (index, id) in ids.prefix(2).enumerated() {
            guard id.range(of: "^[a-z_]+$", options: .regularExpression) != nil,
                  let url = Bundle.main.url(forResource: id, withExtension: "html") else { continue }
            let x = area.minX + area.width * (index == 0 ? 0.10 : 0.53)
            let y = area.minY + 20 + CGFloat(index) * 18
            let window = FloatingPanel(contentRect: NSRect(origin: NSPoint(x:x,y:y), size:size),
                styleMask: [.nonactivatingPanel,.borderless], backing: .buffered, defer: false)
            let view = GameView(frame: NSRect(origin:.zero,size:size))
            view.setValue(false, forKey: "drawsBackground")
            view.underPageBackgroundColor = .clear
            window.contentView = view
            window.compact = true
            window.level = .floating
            window.collectionBehavior = host.collectionBehavior
            window.hidesOnDeactivate = false
            window.isOpaque = false
            window.backgroundColor = .clear
            let slot = String(id.drop(while: { $0 != "_" }).dropFirst())
            window.title = slot
            window.hasShadow = false
            window.onDrop = { [weak self] in self?.checkDistance() }
            window.onTap = { [weak self] in self?.encounter?(slot, true) }
            window.shortcuts = host.shortcuts
            view.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
            window.orderFrontRegardless()
            cast.append(id)
            windows.append(window)
        }
        if !windows.isEmpty { move() }
    }

    private func move() {
        guard let host else { return }
        let chat = step % 3 == 1 && windows.count == 2
        let gentle = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        for (index, window) in windows.enumerated() {
            guard !window.dragging else { continue }
            let area = (window.screen ?? NSScreen.main!).visibleFrame
            let origin = window.frame.origin
            let side = (index + step) % 2 == 0 ? 1.0 : -1.0
            let approach = step % 3 == 2 && index == 0
            let meet = NSPoint(x: area.midX + (index == 0 ? -86 : 6), y: area.minY + 35)
            let target = chat ? meet : approach ? NSPoint(x:host.frame.minX + (host.frame.midX > area.midX ? -80 : host.frame.width + 2),
                y:host.frame.minY + 4) : NSPoint(x:origin.x + side * CGFloat.random(in:140...300), y:area.minY + CGFloat.random(in:10...70))
            let view = window.contentView as? WKWebView
            view?.evaluateJavaScript("document.body.className = ''")
            window.motion?.invalidate()
            let begin = ProcessInfo.processInfo.systemUptime
            let duration = 5.0 + Double(index) * 2.2
            window.motion = Timer.scheduledTimer(withTimeInterval: gentle ? duration : 1 / 24, repeats:true) {
                [weak self, weak window, weak view] timer in
                guard let self, let window else { timer.invalidate(); return }
                let t = min(1, (ProcessInfo.processInfo.systemUptime - begin) / duration)
                let f = CGFloat(t * t * (3 - 2 * t))
                if !gentle {
                    window.place(NSPoint(x:origin.x + (target.x-origin.x)*f, y:origin.y + (target.y-origin.y)*f), size:self.size)
                }
                if t >= 1 || gentle {
                    timer.invalidate()
                    view?.evaluateJavaScript("document.body.className = '\(chat ? "rest chat" : "rest")'")
                    if !gentle && !chat { MainActor.assumeIsolated { self.checkDistance() } }
                }
            }
        }
        step += 1
        next = Timer.scheduledTimer(withTimeInterval:22, repeats:false) { [weak self] _ in MainActor.assumeIsolated { self?.move() } }
    }
}
