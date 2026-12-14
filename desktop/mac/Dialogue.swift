import AppKit
import WebKit

@MainActor
final class Dialogue: NSObject, WKScriptMessageHandlerWithReply {
    private(set) var config: ChatConfig?
    private var session: URLSession?
    var enabled: Bool { config != nil }
    var mode: String { enabled ? "AI 对话" : "离线短句" }

    func apply(_ settings: ChatConfig?) {
        session?.invalidateAndCancel()
        config = settings
        let options = URLSessionConfiguration.ephemeral
        options.timeoutIntervalForResource = 60
        session = settings == nil ? nil : URLSession(configuration: options, delegate: NoRedirects(), delegateQueue: nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true else {
            replyHandler(nil, "Invalid frame")
            return
        }
        if message.body as? String == "" { replyHandler(mode, nil); return }
        guard let body = message.body as? [String:Any], let id = body["id"] as? String, id.count <= 80,
              let prompt = body["prompt"] as? String, !prompt.isEmpty, prompt.count <= 6000,
              let config, let session else {
            replyHandler(["error": ChatFailure.cancelled.notice], nil)
            return
        }
        Task { @MainActor [weak web = message.webView] in
            do {
                let transport = ChatTransport(config: config, session: session)
                let answer = try await transport.reply(prompt) { text in
                    guard session === self.session else { return }
                    web?.callAsyncJavaScript(
                        "window.dispatchEvent(new CustomEvent('fuguang-stream', {detail:{id,text}}))",
                        arguments: ["id": id, "text": text], in: nil, in: .page, completionHandler: nil)
                }
                guard session === self.session else { throw ChatFailure.cancelled }
                replyHandler(["text": answer], nil)
            } catch {
                let reason = session === self.session ? ChatFailure.from(error) : .cancelled
                replyHandler(["error": reason.notice], nil)
            }
        }
    }
}
