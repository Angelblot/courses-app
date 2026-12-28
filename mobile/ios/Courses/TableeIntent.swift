import AppIntents
import Foundation
import WidgetKit

struct AjouterManquantIntent: AppIntent {
  static var title: LocalizedStringResource = "Noter un produit manquant"
  static var description = IntentDescription("Ajoute un manque à ta liste de courses après confirmation.")
  static var openAppWhenRun = false
  static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
  @Parameter(title: "Produit", requestValueDialog: "Quel produit te manque ?") var produit: String
  @Parameter(title: "Quantité", default: 1) var quantite: Int
  static var parameterSummary: some ParameterSummary { Summary("Ajouter \(\.$quantite) × \(\.$produit)") }
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let name = produit.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !name.isEmpty, name.count <= 120 else { throw $produit.needsValueError("Quel produit souhaites-tu ajouter ?") }
    guard (1...99).contains(quantite) else { throw $quantite.needsValueError("Choisis une quantité entre 1 et 99.") }
    let account = try TableeStore.access { $0.account }
    guard let account else { return .result(dialog: "Connecte-toi d’abord dans Courses sur cet appareil.") }
    // iOS 16 compatibility; confirmation precedes every persistent mutation.
    try await requestConfirmation(result: .result(dialog: "Ajouter \(quantite) fois \(name) à ta liste de courses ?"))
    try TableeStore.access { data in
      guard data.account == account else { throw NSError(domain: "Tablee", code: 2, userInfo: [NSLocalizedDescriptionKey: "Le compte a changé. Ouvre Courses et réessaie."]) }
      data.pending.append(TableeMissing(id: UUID().uuidString, name: name, quantity: quantite, source: "siri", createdAt: ISO8601DateFormatter().string(from: Date())))
    }
    WidgetCenter.shared.reloadAllTimelines()
    return .result(dialog: "\(quantite) fois \(name) enregistré. Ouvre Courses pour synchroniser ta liste.")
  }
}
/// Un produit de « Mes produits », que Siri reconnaît dans la phrase même.
struct ProduitEntity: AppEntity {
  static var typeDisplayRepresentation: TypeDisplayRepresentation = "Produit"
  static var defaultQuery = ProduitQuery()
  let id: String
  let nom: String
  let synonymes: [String]
  var displayRepresentation: DisplayRepresentation {
    // Les synonymes (phrases retenues, type de produit) arrivent avec iOS 17.
    if #available(iOS 17.0, *) { return DisplayRepresentation(title: "\(nom)", synonyms: synonymes.map { "\($0)" }) }
    return DisplayRepresentation(title: "\(nom)")
  }
  // A typed or dictated label can exist without a catalogue UUID.
  static func free(_ text: String) -> ProduitEntity? {
    let name = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !name.isEmpty, name.count <= 120 else { return nil }
    return ProduitEntity(VoiceEntry(id: "libre:" + name, name: name, members: [], synonyms: []))
  }
  let memberIDs: [String]
  init(_ p: VoiceEntry) {
    id = p.id
    nom = p.name
    synonymes = p.synonyms
    memberIDs = p.members.map { $0.id }
  }
}

struct ProduitQuery: EntityStringQuery {
  private func tous() throws -> [ProduitEntity] {
    try TableeStore.access(readOnly: true) { data in data.voiceEntries.map(ProduitEntity.init) }
  }
  func entities(for identifiers: [String]) async throws -> [ProduitEntity] {
    let entries = try tous()
    return identifiers.compactMap { id in
      if id.hasPrefix("libre:") { return ProduitEntity.free(String(id.dropFirst(6))) }
      return entries.first { $0.id == id }
    }
  }
  func suggestedEntities() async throws -> [ProduitEntity] { try tous() }

  private func key(_ value: String) -> String {
    let clean = value.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "fr_FR"))
      .replacingOccurrences(of: "œ", with: "oe")
      .replacingOccurrences(of: "[^a-z0-9+]+", with: " ", options: .regularExpression)
      .trimmingCharacters(in: .whitespaces)
    return clean.replacingOccurrences(of: "^(du |de la |de l |des |un |une |le |la |l )", with: "", options: .regularExpression)
      .replacingOccurrences(of: " ", with: "")
  }

  func entities(matching texte: String) async throws -> [ProduitEntity] {
    let query = key(texte)
    guard let free = ProduitEntity.free(texte) else { return [] }
    if query.isEmpty { return [free] }
    let entries = try tous()
    let named = entries.filter { key($0.nom) == query }
    if !named.isEmpty { return named.count == 1 ? named : [free] }
    let types = entries.filter { $0.synonymes.map(key).contains(query) }
    return types.count == 1 ? types : [free]
  }
}

struct AjouterProduitIntent: AppIntent {
  static var title: LocalizedStringResource = "Ajouter un de mes produits"
  static var description = IntentDescription("Ajoute un article, même sans fiche produit.")
  static var openAppWhenRun = false
  static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
  @Parameter(title: "Produit", requestValueDialog: "Quel produit te manque ?") var produit: ProduitEntity
  @Parameter(title: "Quantité", default: 1) var quantite: Int
  static var parameterSummary: some ParameterSummary { Summary("Ajouter \(\.$quantite) × \(\.$produit)") }
  func perform() async throws -> some IntentResult & ProvidesDialog {
    guard (1...99).contains(quantite) else { throw $quantite.needsValueError("Choisis une quantité entre 1 et 99.") }
    let account = try TableeStore.access { $0.account }
    guard let account else { return .result(dialog: "Connecte-toi d’abord dans Courses sur cet appareil.") }
    let selection = produit
    let n = quantite
    let count = try TableeStore.access { data -> Int in
      if data.account == account, selection.id == "libre:" + selection.nom,
         let free = ProduitEntity.free(selection.nom) {
        data.pending.append(TableeMissing(id: UUID().uuidString, name: free.nom, quantity: n,
          source: "siri", createdAt: ISO8601DateFormatter().string(from: Date())))
        return 1
      }
      guard data.account == account,
            let entry = data.voiceEntries.first(where: { $0.id == selection.id }),
            !entry.members.isEmpty,
            Set(entry.members.map { $0.id }) == Set(selection.memberIDs) else {
        throw NSError(domain: "Tablee", code: 2, userInfo: [NSLocalizedDescriptionKey: "La sélection a changé. Ouvre Courses et réessaie."])
      }
      let date = ISO8601DateFormatter().string(from: Date())
      for member in entry.members {
        data.pending.append(TableeMissing(id: UUID().uuidString, name: String(member.name.prefix(120)), quantity: n,
          source: "siri", createdAt: date, productID: member.id))
      }
      return entry.members.count
    }
    WidgetCenter.shared.reloadAllTimelines()
    if count > 1 { return .result(dialog: "\(count) produits ajoutés pour \(selection.nom).") }
    return .result(dialog: "\(selection.nom) ajouté à ta liste de courses.")
  }
}

struct TableeShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: AjouterProduitIntent(), phrases: [
      "Ajoute \(\.$produit) à la liste de \(.applicationName)",
      "Ajoute du \(\.$produit) à la liste de \(.applicationName)",
      "Ajoute de la \(\.$produit) à la liste de \(.applicationName)",
      "Ajoute des \(\.$produit) à la liste de \(.applicationName)",
      "Ajoute du \(\.$produit) dans \(.applicationName)",
      "Ajoute de la \(\.$produit) dans \(.applicationName)",
      "Ajoute des \(\.$produit) dans \(.applicationName)",
      "Ajoute \(\.$produit) dans \(.applicationName)",
      "Note \(\.$produit) dans \(.applicationName)",
      "Il manque \(\.$produit) dans \(.applicationName)"
    ], shortTitle: "Ajouter un produit", systemImageName: "cart.badge.plus")
    AppShortcut(intent: AjouterManquantIntent(), phrases: ["Complète ma liste dans \(.applicationName)", "Note un manque dans \(.applicationName)", "Ajoute un produit dans \(.applicationName)"], shortTitle: "Noter un manque", systemImageName: "square.and.pencil")
  }
}
