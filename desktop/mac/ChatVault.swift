import Foundation
import Security

protocol ChatVault {
    func read() throws -> ChatFields?
    func save(_ fields: ChatFields) throws
    func delete() throws
}

// Keep the destination and the credential in a single item, outside both game saves.
struct ChatKeychain: ChatVault {
    private let query: [String:Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "studio.mistcity.lovesim.companion.dialogue",
        kSecAttrAccount as String: "OpenAI-compatible"
    ]

    private func check(_ status: OSStatus) throws {
        if status != errSecSuccess { throw NSError(domain: NSOSStatusErrorDomain, code: Int(status)) }
    }

    func read() throws -> ChatFields? {
        var lookup = query
        lookup[kSecReturnData as String] = true
        var result: CFTypeRef?
        let status = SecItemCopyMatching(lookup as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        try check(status)
        guard let data = result as? Data else { throw CocoaError(.fileReadCorruptFile) }
        return try JSONDecoder().decode(ChatFields.self, from: data)
    }

    func save(_ fields: ChatFields) throws {
        let data = try JSONEncoder().encode(fields)
        let changes = [kSecValueData as String: data]
        let status = SecItemUpdate(query as CFDictionary, changes as CFDictionary)
        if status == errSecItemNotFound {
            var item = query
            item[kSecValueData as String] = data
            item[kSecAttrLabel as String] = "浮光恋曲 · AI 对话"
            try check(SecItemAdd(item as CFDictionary, nil))
        } else {
            try check(status)
        }
    }

    func delete() throws {
        let status = SecItemDelete(query as CFDictionary)
        if status != errSecItemNotFound { try check(status) }
    }
}
