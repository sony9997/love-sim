import Foundation

// Keep raw provider errors, headers and hidden reasoning out of WebKit and saves.
enum ChatFailure: Error {
    case timeout, network, auth, quota, limited, model, unavailable, invalid, redirect, cancelled, noStream

    var notice: String {
        switch self {
        case .timeout: return "AI 回复超时"
        case .network: return "无法连接 AI 服务，请检查网络和地址"
        case .auth: return "认证失败，请检查 API Key 和权限"
        case .quota: return "AI 服务额度不足"
        case .limited: return "请求受限，请稍后再试或检查额度"
        case .model: return "请检查模型、接口地址和请求参数"
        case .unavailable: return "AI 服务暂时不可用"
        case .invalid: return "模型未返回有效文本"
        case .redirect: return "已阻止重定向，请使用最终接口地址"
        case .cancelled: return "AI 对话已关闭或配置已更新"
        case .noStream: return "该模型不支持流式回复"
        }
    }

    static func from(_ error: Error) -> Self {
        if let reason = error as? Self { return reason }
        switch (error as? URLError)?.code {
        case .timedOut: return .timeout
        case .cancelled: return .cancelled
        default: return .network
        }
    }

    static func service(_ status: Int, _ data: Data) -> Self {
        let root = try? JSONSerialization.jsonObject(with: data) as? [String:Any]
        let info = root?["error"] as? [String:Any] ?? root
        let details = ["code", "type", "message", "param"].compactMap { info?[$0] as? String }
            .joined(separator: " ").lowercased()
        if status == 402 || ["insufficient_quota", "insufficient_balance", "insufficient balance",
                             "billing_hard_limit", "余额不足", "额度不足"].contains(where: details.contains) { return .quota }
        switch status {
        case 401, 403: return .auth
        case 429: return .limited
        case 408, 504: return .timeout
        case 300..<400: return .redirect
        case 500...599: return .unavailable
        default:
            if [400, 422].contains(status), details.contains("stream"),
               ["unsupported", "not support", "not allowed", "不支持"].contains(where: details.contains) { return .noStream }
            return .model
        }
    }
}

@MainActor
struct ChatTransport {
    let config: ChatConfig
    let session: URLSession

    func reply(_ prompt: String, progress: (String) -> Void) async throws -> String {
        do {
            return try await request(prompt, stream: true, progress: progress)
        } catch ChatFailure.noStream {
            // Retry only an explicit refusal of the stream parameter, never a timeout.
            return try await request(prompt, stream: false, progress: progress)
        }
    }

    private func request(_ prompt: String, stream: Bool, progress: (String) -> Void) async throws -> String {
        let (bytes, response) = try await session.bytes(for: config.request(prompt, stream: stream))
        defer { bytes.task.cancel() }
        guard let http = response as? HTTPURLResponse else { throw ChatFailure.invalid }
        var body = Data()
        var content = ""
        var events = false
        for try await line in bytes.lines {
            if http.statusCode != 200 {
                body.append(contentsOf: line.utf8)
                if body.count > 16384 { break }
                continue
            }
            if line.isEmpty || line.hasPrefix(":") || line.hasPrefix("event:") { continue }
            guard line.hasPrefix("data:") else {
                if !events {
                    guard body.count + line.utf8.count <= 1_048_576 else { throw ChatFailure.invalid }
                    body.append(contentsOf: line.utf8)
                }
                continue
            }
            events = true
            let payload = line.dropFirst(5).trimmingCharacters(in: .whitespaces)
            if payload == "[DONE]" { break }
            if payload.isEmpty { continue }
            let data = Data(payload.utf8)
            guard let chunk = try? JSONSerialization.jsonObject(with: data) as? [String:Any] else {
                throw ChatFailure.invalid
            }
            if chunk["error"] != nil { throw ChatFailure.service(200, data) }
            guard let choice = (chunk["choices"] as? [[String:Any]])?.first else { continue }
            let delta = (choice["delta"] ?? choice["message"]) as? [String:Any]
            if let part = delta?["content"] as? String, !part.isEmpty {
                content += part
                progress(String(content.prefix(240)))
            }
            if content.count >= 240 || choice["finish_reason"] is String { break }
        }
        if http.statusCode != 200 { throw ChatFailure.service(http.statusCode, body) }
        // Some compatible gateways return ordinary JSON even when streaming is requested.
        if !events {
            if let root = try? JSONSerialization.jsonObject(with: body) as? [String:Any], root["error"] != nil {
                throw ChatFailure.service(200, body)
            }
            content = ChatConfig.reply(body)
        }
        let result = content.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !result.isEmpty else { throw ChatFailure.invalid }
        return String(result.prefix(240))
    }
}
