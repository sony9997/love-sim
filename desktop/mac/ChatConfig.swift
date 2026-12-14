import Foundation

struct ChatFields: Codable, Equatable {
    var base = ""
    var key = ""
    var model = ""

    static func valid(_ value: String) -> Bool {
        !value.isEmpty && value.utf8.allSatisfy { (33...126).contains($0) }
    }

    var url: URL? {
        guard Self.valid(base), !base.contains("\\"),
              let url = URL(string: base), let host = url.host?.lowercased(), !host.isEmpty,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
              url.scheme == "https" || (url.scheme == "http" && ["localhost", "127.0.0.1", "[::1]"].contains(host)),
              !url.path.lowercased().hasSuffix("/chat/completions"), !url.path.lowercased().hasSuffix("/models")
        else { return nil }
        return url
    }

    func validationError(needsModel: Bool) -> String? {
        if url == nil { return "请填写 HTTPS 接口根地址，保留版本号，去掉 /chat/completions。" }
        if !Self.valid(key) { return "请输入 API Key，检查是否有空格或换行。" }
        if needsModel && !Self.valid(model) { return "请填写模型 ID，或先获取模型再选择。" }
        return nil
    }

    func authorizedRequest(_ path: String) -> URLRequest? {
        guard let url, Self.valid(key) else { return nil }
        var request = URLRequest(url: url.appendingPathComponent(path), timeoutInterval: 15)
        request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
        return request
    }
}

struct ChatConfig {
    let fields: ChatFields

    init?(fields: ChatFields) {
        guard fields.validationError(needsModel: true) == nil else { return nil }
        self.fields = fields
    }

    init?(_ text: String) {
        var fields: [String:String] = [:]
        for line in text.components(separatedBy: .newlines) {
            let parts = line.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
            guard parts.count == 2 else { continue }
            let name = parts[0].trimmingCharacters(in: .whitespaces)
            var value = parts[1].trimmingCharacters(in: .whitespaces)
            if value.count >= 2, value.first == value.last, value.first == "\"" || value.first == "'" {
                value = String(value.dropFirst().dropLast()).trimmingCharacters(in: .whitespaces)
            }
            fields[name] = value
        }
        guard fields["LOVE_SIM_AI_ENABLED"] == "true" else { return nil }
        self.init(fields: ChatFields(base: fields["OPENAI_BASE_URL"] ?? "", key: fields["OPENAI_API_KEY"] ?? "",
                                     model: fields["OPENAI_MODEL"] ?? ""))
    }

    func request(_ prompt: String, stream: Bool = false) throws -> URLRequest {
        guard var request = fields.authorizedRequest("chat/completions") else { throw URLError(.badURL) }
        request.httpMethod = "POST"
        request.timeoutInterval = 60
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: [
            "model": fields.model, "messages": [["role": "user", "content": prompt]], "stream": stream
        ])
        return request
    }

    static func models(_ data: Data) -> [String] {
        guard let result = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
              let rows = result["data"] as? [[String:Any]] else { return [] }
        let names = rows.compactMap { $0["id"] as? String }.filter(ChatFields.valid)
        return Set(names).sorted()
    }

    static func reply(_ data: Data) -> String {
        guard let result = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
              let choices = result["choices"] as? [[String:Any]],
              let message = choices.first?["message"] as? [String:Any],
              let text = message["content"] as? String else { return "" }
        return String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(240))
    }
}

// Only send player messages to the endpoint selected by the player.
final class NoRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
