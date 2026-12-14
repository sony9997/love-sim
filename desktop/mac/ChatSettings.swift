import SwiftUI

@MainActor
final class ChatSettings: ObservableObject {
    @Published private(set) var fields: ChatFields
    @Published private(set) var models: [String] = []
    @Published private(set) var notice = "填写地址和密钥后可获取模型，也可以直接输入模型 ID。"
    @Published private(set) var failed = false
    @Published private(set) var checking = false
    @Published private(set) var saved = false
    @Published var confirming = false
    @Published var remember = true
    @Published var enable: Bool
    private let vault: ChatVault
    private let configuration: URLSessionConfiguration
    private var check: Task<Void, Never>?
    private let apply: (ChatConfig?) -> Void
    var close: () -> Void = {}

    init(active: ChatConfig?, vault: ChatVault, configuration: URLSessionConfiguration = .ephemeral,
         apply: @escaping (ChatConfig?) -> Void) {
        self.vault = vault
        self.configuration = configuration
        self.apply = apply
        enable = active != nil
        fields = active?.fields ?? ChatFields()
        do {
            let stored = try vault.read()
            saved = stored != nil
            if let active {
                remember = stored == active.fields
                report("AI 对话使用中。修改后请点下方按钮应用。")
            } else if let stored {
                fields = stored
                report("已从钥匙串读取配置。当前使用离线短句。")
            }
        } catch {
            remember = false
            report("无法读取钥匙串。你仍可手动填写并仅本次启用。", error: true)
        }
    }

    private func report(_ text: String, error: Bool = false) {
        notice = text
        failed = error
    }

    func edit(_ path: WritableKeyPath<ChatFields, String>, _ value: String) {
        guard fields[keyPath: path] != value else { return }
        cancelCheck()
        report("接口地址需包含版本号，程序会自动添加 /chat/completions。")
        if path != \.model { models = [] }
        if path == \.base && !fields.key.isEmpty {
            // Never carry a masked token over to another endpoint.
            fields.key = ""
            report("地址已更改，请重新输入对应的 API Key。")
        }
        fields[keyPath: path] = value
    }

    func loadFile() {
        let picker = NSOpenPanel()
        picker.title = "导入 OpenAI 兼容配置"
        picker.prompt = "导入"
        picker.showsHiddenFiles = true
        picker.allowsMultipleSelection = false
        guard picker.runModal() == .OK, let url = picker.url else { return }
        guard let file = try? FileHandle(forReadingFrom: url),
              let bytes = try? file.read(upToCount: 65537), bytes.count <= 65536,
              let text = String(data: bytes, encoding: .utf8), let config = ChatConfig(text) else {
            report("导入失败。请检查 .env 的地址、密钥、模型和启用标记。", error: true)
            return
        }
        fields = config.fields
        models = []
        enable = false
        report("已导入表单。请核对地址，应用前不会改变当前对话模式。")
    }

    func cancelCheck() {
        check?.cancel()
        check = nil
        checking = false
    }

    @discardableResult
    func probe(list: Bool) -> Task<Void, Never>? {
        guard !checking else { return nil }
        if let error = fields.validationError(needsModel: !list) {
            report(error, error: true)
            return nil
        }
        let target = fields
        checking = true
        report(list ? "正在获取可用模型…" : "正在测试当前模型…")
        check = Task { @MainActor [weak self, configuration] in
            guard !Task.isCancelled else { return }
            let options = configuration.copy() as! URLSessionConfiguration
            options.timeoutIntervalForResource = 60
            let session = URLSession(configuration: options, delegate: NoRedirects(), delegateQueue: nil)
            defer { session.invalidateAndCancel() }
            do {
                if list, let request = target.authorizedRequest("models") {
                    let (data, response) = try await session.data(for: request)
                    guard !Task.isCancelled, let self else { return }
                    self.checking = false
                    let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                    guard code == 200 else { throw ChatFailure.service(code, data) }
                    self.models = ChatConfig.models(data)
                    if self.models.isEmpty {
                        self.report("没有可用的模型列表，请手动填写模型 ID。", error: true)
                    } else {
                        self.report("已获取 \(self.models.count) 个模型，请从列表选择支持聊天的模型。")
                    }
                } else if let config = ChatConfig(fields: target) {
                    let service = ChatTransport(config: config, session: session)
                    _ = try await service.reply("Reply only with OK.") { _ in }
                    guard !Task.isCancelled, let self else { return }
                    self.checking = false
                    self.report("连接成功，当前模型已回复测试消息。")
                }
            } catch {
                guard !Task.isCancelled, let self else { return }
                self.checking = false
                self.report(ChatFailure.from(error).notice, error: true)
            }
        }
        return check
    }

    func commit() {
        guard !checking else { return }
        if (remember || enable), let error = fields.validationError(needsModel: true) {
            report(error, error: true)
            return
        }
        if remember {
            do { try vault.save(fields) }
            catch {
                report("钥匙串保存失败。可取消勾选保存，仅本次启用。", error: true)
                return
            }
        }
        apply(enable ? ChatConfig(fields: fields) : nil)
        close()
    }

    func forget() {
        do { try vault.delete() }
        catch {
            report("未能删除钥匙串配置，当前设置保持不变。", error: true)
            return
        }
        cancelCheck()
        apply(nil)
        fields = ChatFields()
        models = []
        saved = false
        remember = false
        enable = false
        report("已删除钥匙串配置，恢复离线对话。")
    }
}

struct SettingsView: View {
    @ObservedObject var state: ChatSettings
    @Environment(\.colorScheme) private var scheme
    private var rose: Color { scheme == .dark ? Color(red: 1, green: 0.62, blue: 0.71) : Color(red: 0.68, green: 0.25, blue: 0.36) }

    private func binding(_ path: WritableKeyPath<ChatFields, String>) -> Binding<String> {
        Binding(get: { state.fields[keyPath: path] }, set: { state.edit(path, $0) })
    }

    private var action: String {
        if state.enable { return state.remember ? "保存并启用" : "仅本次启用" }
        return state.remember ? "保存并保持离线" : "切换到离线"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 15) {
            HStack(spacing: 12) {
                Image(systemName: "bubble.left.and.bubble.right.fill")
                    .font(.system(size: 21)).foregroundStyle(rose)
                    .frame(width: 46, height: 46).background(rose.opacity(0.1), in: Circle())
                VStack(alignment: .leading, spacing: 3) {
                    Text("AI 对话").font(.title2.bold())
                    Text("仅用于「来信」聊天 · 每次启动默认离线").font(.callout).foregroundStyle(.secondary)
                }
                Spacer()
                Toggle("本次启用", isOn: $state.enable).toggleStyle(.switch)
            }
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text("OpenAI 兼容服务").font(.headline)
                    Spacer()
                    Button("导入 .env…", action: state.loadFile).buttonStyle(.plain).foregroundStyle(rose)
                }
                row("接口地址") {
                    TextField("https://api.example.com/v1", text: binding(\.base)).accessibilityLabel("接口地址")
                }
                row("API Key") {
                    SecureField("输入服务商提供的密钥", text: binding(\.key)).accessibilityLabel("API Key")
                }
                row("模型 ID") {
                    TextField("手动填写或从列表选择", text: binding(\.model)).accessibilityLabel("模型 ID")
                    if !state.models.isEmpty {
                        Menu("选择模型") {
                            ForEach(state.models, id: \.self) { name in
                                Button { state.edit(\.model, name) } label: { Text(verbatim: name) }
                            }
                        }.fixedSize()
                    }
                }
                HStack {
                    Button("获取模型") { state.probe(list: true) }
                    Button("测试连接") { state.probe(list: false) }
                    if state.checking { ProgressView().controlSize(.small) }
                    Spacer()
                    Toggle("保存到本机钥匙串", isOn: $state.remember)
                }
            }
            .disabled(state.checking)
            .padding(16).background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(rose.opacity(0.16)))
            VStack(alignment: .leading, spacing: 6) {
                Label("仅连接你信任的服务", systemImage: "lock.shield").font(.headline)
                Text("获取模型和测试会使用密钥。测试只发送一条简短指令。启用后发送消息会提交角色设定、记忆和近期对话，可能产生费用。失败时自动使用离线短句。")
                    .foregroundStyle(.secondary).font(.callout).fixedSize(horizontal: false, vertical: true)
            }
            Text(state.notice).foregroundStyle(state.failed ? Color.red : Color.secondary)
                .font(.callout).lineLimit(2).frame(maxWidth: .infinity, minHeight: 34, alignment: .leading)
            Divider()
            HStack {
                if state.saved {
                    Button("删除已存配置…") { state.confirming = true }.buttonStyle(.link).disabled(state.checking)
                }
                Spacer()
                Button("取消", action: state.close).keyboardShortcut(.cancelAction)
                Button(action, action: state.commit).buttonStyle(.borderedProminent)
                    .disabled(state.checking).keyboardShortcut(.defaultAction)
            }
        }
        .alert("删除本机钥匙串中的 AI 配置？", isPresented: $state.confirming) {
            Button("删除并关闭 AI", role: .destructive, action: state.forget)
            Button("取消", role: .cancel) {}
        } message: { Text("将恢复离线对话。游戏进度和来信会保留。") }
        .tint(rose).padding(22).frame(width: 510)
        .background(LinearGradient(colors: [rose.opacity(0.07), rose.opacity(0.015)], startPoint: .topLeading, endPoint: .bottomTrailing))
        .background(Color(nsColor: .windowBackgroundColor))
    }

    private func row<Content: View>(_ label: String, @ViewBuilder content: () -> Content) -> some View {
        HStack(spacing: 8) {
            Text(label).frame(width: 65, alignment: .leading)
            content()
        }.controlSize(.large)
    }
}

// Accessory apps have no Edit menu to dispatch shortcuts to the field editor.
final class SettingsWindow: NSWindow {
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        if event.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command,
           let key = event.charactersIgnoringModifiers,
           let command = ["v":"paste:", "c":"copy:", "x":"cut:", "a":"selectAll:", "z":"undo:"][key],
           NSApp.sendAction(Selector(command), to: nil, from: self) { return true }
        return super.performKeyEquivalent(with: event)
    }
}

@MainActor
final class SettingsController: NSObject, NSWindowDelegate {
    private var window: NSWindow?
    private var state: ChatSettings?
    var isVisible: Bool { window?.isVisible == true }
    func show(active: ChatConfig?, vault: ChatVault, apply: @escaping (ChatConfig?) -> Void) {
        if let window { NSApp.activate(ignoringOtherApps: true); window.makeKeyAndOrderFront(nil); return }
        let state = ChatSettings(active: active, vault: vault, apply: apply)
        let host = NSHostingController(rootView: SettingsView(state: state))
        let window = SettingsWindow(contentViewController: host)
        window.styleMask = [.titled, .closable]
        window.title = "浮光恋曲 · AI 设置"
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.level = .floating
        window.setContentSize(host.view.fittingSize)
        window.center()
        state.close = { [weak window] in window?.close() }
        self.state = state
        self.window = window
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
    }

    func dismiss() { window?.close() }

    func windowWillClose(_ notification: Notification) {
        state?.cancelCheck()
        state = nil
        window = nil
    }
}
