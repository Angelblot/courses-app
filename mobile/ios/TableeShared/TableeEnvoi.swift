import Foundation
import CryptoKit
import Security

/// Échanges directs avec la liste du foyer, depuis Siri, le widget ou l'app.
/// Le jeton permet d'ajouter et de lire le ticket, rien d'autre : la session Supabase ne quitte jamais l'app.
enum TableeEnvoi {
  private struct Acces: Codable { let account: String; let jeton: String; var url: String?; var cle: String? }
  private struct Ajout: Encodable {
    let id: String, name: String, quantity: Int, source: String
    let productID: String?, groupLabel: String?
    let ajouteLe: String, court: String?, icone: String?, rayon: String?
  }
  private struct Corps: Encodable { let p_jeton: String; let p_ajouts: [Ajout] }
  private struct Lecture: Encodable { let p_jeton: String }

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
  /// Le serveur connaît l'empreinte : les échanges peuvent commencer.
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

  /// Rien tant que la liste n'est pas partagée : aucune requête ne part.
  private static func demande(_ fonction: String, _ acces: Acces) -> URLRequest? {
    guard let adresse = acces.url, let cle = acces.cle,
          let url = URL(string: adresse)?.appendingPathComponent("rest/v1/rpc/" + fonction),
          url.scheme == "https" || ["localhost", "127.0.0.1"].contains(url.host ?? "") else { return nil }
    var demande = URLRequest(url: url)
    demande.httpMethod = "POST"
    demande.setValue("application/json", forHTTPHeaderField: "Content-Type")
    demande.setValue(cle, forHTTPHeaderField: "apikey")
    return demande
  }
  private static func session(_ delai: TimeInterval) -> URLSession {
    let reglages = URLSessionConfiguration.ephemeral
    reglages.timeoutIntervalForRequest = delai
    reglages.timeoutIntervalForResource = delai
    return URLSession(configuration: reglages)
  }

  /// Envoie les ajouts en attente et rend ceux que la liste du foyer contient désormais.
  /// En cas d'échec, tout reste en attente ; le serveur ignore les identifiants déjà reçus.
  @discardableResult static func livrer(delai: TimeInterval = 5) async -> Set<String> {
    guard let acces = lire(), var demande = demande("recevoir_ajouts", acces) else { return [] }
    let reseau = session(delai)
    defer { reseau.finishTasksAndInvalidate() }
    let limite = Date().addingTimeInterval(delai)
    var livres = Set<String>()
    while Date() < limite {
      do {
        let lot = try TableeStore.access(readOnly: true) { data in
          data.account == acces.account ? Array(data.pending.filter { !livres.contains($0.id) }.prefix(50)) : []
        }
        guard !lot.isEmpty else { break }
        demande.httpBody = try JSONEncoder().encode(Corps(p_jeton: acces.jeton, p_ajouts: lot.map {
          Ajout(id: $0.id, name: $0.name, quantity: $0.quantity, source: $0.source, productID: $0.productID, groupLabel: $0.groupLabel,
            ajouteLe: $0.createdAt, court: $0.court, icone: $0.icone, rayon: $0.rayon)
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

  /// Lit le ticket du foyer ; nil si rien n'a pu être lu. `aJour` : il suit la liste, sinon il est en retard.
  /// `change` : cette lecture a remplacé les lignes enregistrées.
  static func lireTicket(delai: TimeInterval = 5) async -> (aJour: Bool, change: Bool)? {
    guard let acces = lire(), var demande = demande("lire_ticket", acces) else { return nil }
    let reseau = session(delai)
    defer { reseau.finishTasksAndInvalidate() }
    let debut = Date()
    do {
      demande.httpBody = try JSONEncoder().encode(Lecture(p_jeton: acces.jeton))
      let (reponse, http) = try await reseau.data(for: demande)
      guard (http as? HTTPURLResponse)?.statusCode == 200 else { return nil }
      let ticket = try JSONDecoder().decode(LectureTicket.self, from: reponse)
      // Le compte ou le partage a pu changer pendant la lecture.
      return try TableeStore.access { data in
        guard data.account == acces.account, lire()?.jeton == acces.jeton else { return nil }
        let avant = data.ticket
        _ = data.recevoirTicket(ticket.lignes, aJour: ticket.aJour, lectureDebutee: debut)
        return (ticket.aJour, data.lignesChangees(depuis: avant))
      }
    } catch { return nil }
  }
}
