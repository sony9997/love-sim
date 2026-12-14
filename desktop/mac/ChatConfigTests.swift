import SwiftUI

private final class TestVault: ChatVault {
    var fields: ChatFields?
    var locked = false
    func read() throws -> ChatFields? { fields }
    func save(_ fields: ChatFields) throws {
        if locked { throw CocoaError(.fileWriteNoPermission) }
        self.fields = fields
    }
    func delete() throws { fields = nil }
}

private final class FakeService: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        let url = request.url!
        precondition(url.host == "gateway.invalid")
        let authorized = request.value(forHTTPHeaderField: "Authorization") == "Bearer test-only=="
        var status = authorized ? 200 : 401
        let data: String
        if url.path == "/api/v1/models" {
            precondition(request.httpMethod == "GET")
            data = #"{"data":[{"id":"example/model-b"},{"id":"demo/model"},{"id":"demo/model"},{"id":"has space"}]}"#
        } else {
            precondition(url.path == "/api/v1/chat/completions" && request.httpMethod == "POST")
            if request.value(forHTTPHeaderField: "X-Test") == "stream" {
                data = """
                : keep-alive

                data: {"choices":[{"delta":{"reasoning_content":"hidden"}}]}

                data: {"choices":[{"delta":{"content":"蓝色"}}]}

                data: {"choices":[{"delta":{"content":"书签"}}]}

                data: [DONE]

                """
            } else if request.value(forHTTPHeaderField: "X-Test") == "quota" {
                status = 429
                data = #"{"error":{"code":"insufficient_quota","message":"private"}}"#
            } else {
                data = #"{"choices":[{"message":{"content":"OK"}}]}"#
            }
        }
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        for byte in data.utf8 { client?.urlProtocol(self, didLoad: Data([byte])) }
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

@main
struct ChatConfigTests {
    @MainActor static func main() async throws {
        // Only in-memory credentials and fake URL responses are used.
        let fields = [
            "LOVE_SIM_AI_ENABLED=true", "OPENAI_API_KEY='test-only=='",
            "OPENAI_BASE_URL=https://gateway.invalid/api/v1/", "OPENAI_MODEL=demo/model"
        ]
        let valid = fields.joined(separator: "\n")
        for index in fields.indices {
            var missing = fields
            missing.remove(at: index)
            precondition(ChatConfig(missing.joined(separator: "\n")) == nil)
        }
        for invalid in ["LOVE_SIM_AI_ENABLED=false", "OPENAI_API_KEY=", "OPENAI_MODEL=  ",
                        "OPENAI_BASE_URL=http://gateway.invalid", "OPENAI_BASE_URL=https://a:b@gateway.invalid",
                        "OPENAI_BASE_URL=https://gateway.invalid/v1?p=1"] {
            precondition(ChatConfig(valid + "\n" + invalid) == nil)
        }
        precondition(ChatConfig(valid + "\nOPENAI_BASE_URL=http://127.0.0.1:8989/v1") != nil)
        let request = try ChatConfig(valid)!.request("你好")
        precondition(request.url?.absoluteString == "https://gateway.invalid/api/v1/chat/completions")
        precondition(request.httpMethod == "POST")
        precondition(request.value(forHTTPHeaderField: "Authorization") == "Bearer test-only==")
        let body = try JSONSerialization.jsonObject(with: request.httpBody!) as! [String:Any]
        precondition(body["model"] as? String == "demo/model")
        precondition(body["messages"] as? [[String:String]] == [["role":"user", "content":"你好"]])
        precondition(body["stream"] as? Bool == false)
        let data = Data(#"{"choices":[{"message":{"role":"assistant","content":"  你好  "}}]}"#.utf8)
        precondition(ChatConfig.reply(data) == "你好")
        precondition(ChatConfig.reply(Data("{}".utf8)).isEmpty)
        let vault = TestVault()
        let session = URLSessionConfiguration.ephemeral
        session.protocolClasses = [FakeService.self]
        let config = ChatConfig(valid)!
        let streamRequest = try config.request("你好", stream: true)
        let streamBody = try JSONSerialization.jsonObject(with: streamRequest.httpBody!) as! [String:Any]
        precondition(streamRequest.timeoutInterval == 60 && streamBody["stream"] as? Bool == true)
        precondition(ChatFailure.from(URLError(.timedOut)) == .timeout)
        precondition(ChatFailure.service(403, Data()) == .auth)
        precondition(ChatFailure.service(404, Data()) == .model)
        precondition(ChatFailure.service(429, Data()) == .limited)
        precondition(ChatFailure.service(503, Data()) == .unavailable)
        precondition(ChatFailure.service(400, Data(#"{"error":{"message":"stream not supported"}}"#.utf8)) == .noStream)
        for scenario in ["stream", "quota"] {
            let options = session.copy() as! URLSessionConfiguration
            options.httpAdditionalHeaders = ["X-Test": scenario]
            let client = URLSession(configuration: options)
            defer { client.invalidateAndCancel() }
            var chunks: [String] = []
            do {
                let text = try await ChatTransport(config: config, session: client).reply("你好") { chunks.append($0) }
                precondition(scenario == "stream" && text == "蓝色书签" && chunks == ["蓝色", "蓝色书签"])
            } catch {
                precondition(scenario == "quota" && ChatFailure.from(error) == .quota && chunks.isEmpty)
            }
        }
        var applied: ChatConfig?
        var commits = 0
        let settings = ChatSettings(active: nil, vault: vault, configuration: session) { config in
            applied = config
            commits += 1
        }
        precondition(!settings.enable && settings.fields.key.isEmpty)
        settings.commit()
        precondition(settings.failed && commits == 0)
        settings.edit(\.base, "https://gateway.invalid/api/v1/")
        settings.edit(\.key, "test-only==")
        await settings.probe(list: true)?.value
        precondition(settings.models == ["demo/model", "example/model-b"] && !settings.enable)
        precondition(settings.probe(list: false) == nil)
        settings.edit(\.model, "demo/model")
        await settings.probe(list: false)?.value
        precondition(!settings.failed && settings.notice.contains("连接成功") && commits == 0)
        if CommandLine.arguments.contains("--preview") {
            try render(settings)
        }
        settings.commit()
        precondition(vault.fields == settings.fields && applied == nil && commits == 1)
        let restored = ChatSettings(active: nil, vault: vault, configuration: session) { applied = $0 }
        precondition(restored.saved && !restored.enable && restored.fields == settings.fields)
        restored.enable = true
        restored.commit()
        precondition(applied?.fields == restored.fields)
        restored.edit(\.base, "https://elsewhere.invalid/v1")
        precondition(restored.fields.key.isEmpty && restored.probe(list: true) == nil)
        settings.edit(\.key, "wrong")
        precondition(settings.models.isEmpty)
        await settings.probe(list: true)?.value
        precondition(settings.failed && settings.notice.contains("认证失败") && !settings.notice.contains("wrong"))
        settings.enable = true
        vault.locked = true
        settings.commit()
        precondition(settings.failed && commits == 1)
        settings.remember = false
        settings.commit()
        precondition(commits == 2 && applied?.fields == settings.fields && applied?.fields != vault.fields)
        settings.forget()
        precondition(vault.fields == nil && applied == nil && !settings.enable && settings.fields.key.isEmpty)
        print("PASS: offline defaults, request format, simulated model list, probe, opt-in, key binding, save & delete")
    }

    @MainActor private static func render(_ state: ChatSettings) throws {
        _ = NSApplication.shared
        let host = NSHostingController(rootView: SettingsView(state: state))
        let window = SettingsWindow(contentViewController: host)
        window.styleMask = [.titled, .closable]
        let view = host.view
        window.setContentSize(view.fittingSize)
        window.appearance = NSAppearance(named: .aqua)
        window.display()
        view.layoutSubtreeIfNeeded()
        let image = view.bitmapImageRepForCachingDisplay(in: view.bounds)!
        view.cacheDisplay(in: view.bounds, to: image)
        try image.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "build/settings-preview.png"))
    }
}
