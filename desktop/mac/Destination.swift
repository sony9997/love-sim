import AppKit

// One short-lived panel on the character's display. Never install a global mouse monitor.
final class Destination: NSPanel {
    private var timer: Timer?
    private var completion: ((NSPoint?) -> Void)?
    override var canBecomeKey: Bool { true }

    func begin(in area: NSRect, visible: Bool = true, completion: @escaping (NSPoint?) -> Void) {
        self.completion = completion
        setFrame(area, display: false)
        isOpaque = false
        backgroundColor = NSColor.systemPink.withAlphaComponent(0.045)
        level = .popUpMenu
        isFloatingPanel = true
        hidesOnDeactivate = false
        hasShadow = false
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        let hint = NSTextField(labelWithString: "  点击选择落点    ·    右键或 Esc 取消  ")
        hint.font = .systemFont(ofSize: 14, weight: .medium)
        hint.textColor = .white
        hint.drawsBackground = true
        hint.backgroundColor = NSColor(calibratedRed: 0.2, green: 0.18, blue: 0.27, alpha: 0.95)
        hint.alignment = .center
        hint.sizeToFit()
        hint.setFrameOrigin(NSPoint(x: (area.width - hint.frame.width)/2, y: area.height - 50))
        contentView?.addSubview(hint)
        if visible {
            orderFrontRegardless()
            makeKey()
            NSCursor.crosshair.set()
        }
        timer = Timer.scheduledTimer(withTimeInterval: 12, repeats: false) { [weak self] _ in
            MainActor.assumeIsolated { self?.finish(nil) }
        }
    }

    func finish(_ point: NSPoint?, notify: Bool = true) {
        timer?.invalidate()
        let done = completion
        completion = nil
        orderOut(nil)
        if !testing { NSCursor.arrow.set() }
        if notify { done?(point) }
    }

    override func sendEvent(_ event: NSEvent) {
        switch event.type {
        case .leftMouseUp: finish(convertPoint(toScreen: event.locationInWindow))
        case .rightMouseUp: finish(nil)
        case .keyDown where event.keyCode == 53: finish(nil)
        case .leftMouseDown, .rightMouseDown: break
        default: super.sendEvent(event)
        }
    }
}

extension FloatingPanel {
    func walk(to point: NSPoint, completion: @escaping () -> Void) {
        motion?.invalidate()
        let start = frame.origin
        let area = (screen ?? NSScreen.main!).visibleFrame
        let goal = NSPoint(x: max(area.minX, min(area.maxX - frame.width, point.x - frame.width/2)),
                           y: max(area.minY, min(area.maxY - frame.height, point.y - 18)))
        let dx = goal.x - start.x, dy = goal.y - start.y
        let duration = min(8, max(0.55, hypot(dx, dy)/150))
        let begin = ProcessInfo.processInfo.systemUptime
        let instant = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        motion = Timer.scheduledTimer(withTimeInterval: 1/30, repeats: true) { [weak self] timer in
            guard let self else { timer.invalidate(); return }
            let t = instant ? 1 : min(1, (ProcessInfo.processInfo.systemUptime - begin)/duration)
            let p = t*t*(3-2*t)
            self.place(NSPoint(x: start.x + dx*p, y: start.y + dy*p), size: self.frame.size)
            if t >= 1 { timer.invalidate(); completion() }
        }
    }
}
