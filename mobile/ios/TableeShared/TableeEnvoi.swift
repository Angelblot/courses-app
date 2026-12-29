import Foundation
import CryptoKit
import Security

/// Envoi direct des ajouts vers la liste du foyer, depuis Siri, le widget ou l'app.
/// Le jeton ne permet que d'ajouter : la session Supabase ne quitte jamais l'app.
enum TableeEnvoi {
  private struct Acces: Codable { let account: String; let jeton: String; var url: String?; var cle: String? }
  private struct Ajout: Encodable {
    let id: String, name: String, quantity: Int, source: String
    let productID: String?, groupLabel: String?
  }
  private struct Corps: Encodable { let p_jeton: String; let p_ajouts: [Ajout] }

  // Le groupe d'apps sert aussi de groupe de trousseau : l'app et le widget y lisent le même jeton.
  private static let requete: [CFString: Any] = [
    kSecClass: kSecClassGenericPassword, kSecAttrService: "ajouts-directs", kSecAttrAccount: "appareil",
    kSecAttrAccessGroup: TableeStore.group, kSecUseDataProtectionKeychain: true,
  ]
  private static func lire() -> Acces? {
    var brut: CFTypeRef?
    let demande = requete.merging([kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 }
    guard SecItemCopyMatching(demande as CFDictionary, &brut) == errSecSuccess, let data = brut as? Data else { return nil }
    return try? JSONDecoder().decode(Acces.self, from: data)
  }
  private static func ecrire(_ acces: Acces) throws {
    let valeurs: [CFString: Any] = [kSecValueData: try JSONEncoder().encode(acces),
      kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    var statut = SecItemUpdate(requete as CFDictionary, valeurs as CFDictionary)
    if statut == errSecItemNotFound { statut = SecItemAdd(requete.merging(valeurs) { $1 } as CFDictionary, nil) }
    guard statut == errSecSuccess else { throw NSError(domain: NSOSStatusErrorDomain, code: Int(statut)) }
  }
  private static func empreinte(_ jeton: String) -> String {
    SHA256.hash(data: Data(jeton.utf8)).map { String(format: "%02x", $0) }.joined()
  }

  /// Crée le jeton de ce compte au besoin et rend son empreinte, à faire connaître au serveur.
  static func preparer(_ account: String) throws -> String {
    if let acces = lire(), acces.account == account { return empreinte(acces.jeton) }
    var octets = [UInt8](repeating: 0, count: 32)
    guard SecRandomCopyBytes(kSecRandomDefault, octets.count, &octets) == errSecSuccess else { throw CocoaError(.fileWriteUnknown) }
    let acces = Acces(account: account, jeton: octets.map { String(format: "%02x", $0) }.joined())
    try ecrire(acces)
    return empreinte(acces.jeton)
  }
  /// Le serveur connaît l'empreinte : les envois peuvent partir.
  static func activer(_ account: String, url: String, cle: String) throws {
    guard var acces = lire(), acces.account == account else { throw CocoaError(.userCancelled) }
    acces.url = url; acces.cle = cle
    try ecrire(acces)
  }
  static var actif: Bool { lire()?.url != nil }
  /// Rend l'empreinte oubliée, pour la retirer aussi du serveur.
  @discardableResult static func oublier() -> String? {
    let ancienne = lire().map { empreinte($0.jeton) }
    SecItemDelete(requete as CFDictionary)
    return ancienne
  }

  /// Envoie les ajouts en attente et rend ceux que la liste du foyer contient désormais.
  /// En cas d'échec, tout reste en attente ; le serveur ignore les identifiants déjà reçus.
  @discardableResult static func livrer(delai: TimeInterval = 5) async -> Set<String> {
    guard let acces = lire(), let adresse = acces.url, let cle = acces.cle,
          let url = URL(string: adresse)?.appendingPathComponent("rest/v1/rpc/recevoir_ajouts"),
          url.scheme == "https" || ["localhost", "127.0.0.1"].contains(url.host ?? "") else { return [] }
    let reglages = URLSessionConfiguration.ephemeral
    reglages.timeoutIntervalForRequest = delai
    reglages.timeoutIntervalForResource = delai
    let reseau = URLSession(configuration: reglages)
    defer { reseau.finishTasksAndInvalidate() }
    let limite = Date().addingTimeInterval(delai)
    var livres = Set<String>()
    while Date() < limite {
      do {
        let lot = try TableeStore.access(readOnly: true) { data in
          data.account == acces.account ? Array(data.pending.filter { !livres.contains($0.id) }.prefix(50)) : []
        }
        guard !lot.isEmpty else { break }
        var demande = URLRequest(url: url)
        demande.httpMethod = "POST"
        demande.setValue("application/json", forHTTPHeaderField: "Content-Type")
        demande.setValue(cle, forHTTPHeaderField: "apikey")
        demande.httpBody = try JSONEncoder().encode(Corps(p_jeton: acces.jeton, p_ajouts: lot.map {
          Ajout(id: $0.id, name: $0.name, quantity: $0.quantity, source: $0.source, productID: $0.productID, groupLabel: $0.groupLabel)
        }))
        let (reponse, http) = try await reseau.data(for: demande)
        guard (http as? HTTPURLResponse)?.statusCode == 200 else { break }
        let recus = Set(try JSONDecoder().decode([String].self, from: reponse))
        guard !recus.isEmpty else { break }
        try TableeStore.access { data in if data.account == acces.account { data.deliver(recus) } }
        livres.formUnion(recus)
      } catch { break }
    }
    return livres
  }
}
