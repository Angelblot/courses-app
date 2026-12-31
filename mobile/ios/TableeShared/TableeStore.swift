import Foundation
import Darwin

struct TableeMissing: Codable {
  let id: String
  let name: String
  let quantity: Int
  let source: String
  let createdAt: String
  var productID: String? = nil
  var groupLabel: String? = nil
  /// Nom court, icône et rayon du ticket, choisis par l'app.
  var court: String? = nil
  var icone: String? = nil
  var rayon: String? = nil
}
struct TableeProduct: Codable, Identifiable {
  let id: String
  let name: String
  let detail: String
  let imageURL: String?
  var imageFile: String? = nil
  var inList: Bool
  /// Autres façons de le dire à Siri : phrases retenues, type de produit.
  var synonyms: [String]? = nil
  /// Nom court, icône et rayon du ticket, choisis par l'app.
  var court: String? = nil
  var icone: String? = nil
  var rayon: String? = nil
}
struct KitchenItem: Codable, Identifiable {
  let id: String
  let name: String
  let detail: String
  let siri: Bool
  var groupLabel: String? = nil
  var referenceCount: Int? = nil
}

struct VoiceEntry: Codable {
  struct Member: Codable { let id: String; let name: String }
  let id: String
  let name: String
  let members: [Member]
  let synonyms: [String]
  /// Nom court, icône et rayon du ticket, choisis par l'app.
  var court: String? = nil
  var icone: String? = nil
  var rayon: String? = nil
}

struct TableeData: Codable {
  var voice: [VoiceEntry]? = nil
  var voiceEntries: [VoiceEntry] {
    voice ?? (products ?? []).map {
      VoiceEntry(id: $0.id, name: $0.name, members: [.init(id: $0.id, name: $0.name)], synonyms: $0.synonyms ?? [])
    }
  }
  var kitchenUpdatedAt: Date? = nil
  var kitchen: [KitchenItem]? = nil
  // Receipts saved by JS may be acknowledged before the catalogue finishes
  // loading. Keep a display-only copy until its matching snapshot is published.
  var awaitingSnapshot: [TableeMissing]? = nil

  mutating func acknowledge(_ ids: Set<String>) {
    let saved = pending.filter { ids.contains($0.id) }
    if !saved.isEmpty {
      awaitingSnapshot = (awaitingSnapshot ?? []) + saved
      pending.removeAll { ids.contains($0.id) }
    }
  }

  /// La liste du foyer contient ces ajouts : ils restent affichés jusqu'à ce que l'app l'ait relue.
  mutating func deliver(_ ids: Set<String>, at date: Date = Date()) {
    let received = pending.filter { ids.contains($0.id) }
    acknowledge(ids)
    delivered = (delivered ?? [:]).merging(received.map { ($0.id, date) }) { old, _ in old }
  }

  /// L'app a relu la liste du foyer après `date` : elle fait foi pour les ajouts livrés avant.
  @discardableResult mutating func settle(before date: Date) -> Bool {
    let done = Set((delivered ?? [:]).filter { $0.value < date }.keys)
    guard !done.isEmpty else { return false }
    delivered = delivered?.filter { !done.contains($0.key) }
    awaitingSnapshot = awaitingSnapshot?.filter { !done.contains($0.id) }
    widgetAdded = widgetAdded?.filter { !done.contains($0.value) }
    return true
  }

  mutating func publishKitchen(_ rows: [KitchenItem], imported: Set<String>) {
    kitchen = rows
    kitchenUpdatedAt = Date()
    pending.removeAll { imported.contains($0.id) }
    awaitingSnapshot = awaitingSnapshot?.filter { !imported.contains($0.id) }
  }

  mutating func addVoiceEntry(_ entry: VoiceEntry, quantity: Int) {
    let date = ISO8601DateFormatter().string(from: Date())
    let label = entry.members.count > 1 ? entry.name : nil
    for member in entry.members {
      pending.append(TableeMissing(id: UUID().uuidString, name: String(member.name.prefix(120)), quantity: quantity,
        source: "siri", createdAt: date, productID: member.id, groupLabel: label,
        court: entry.court, icone: entry.icone, rayon: entry.rayon))
    }
  }

  /// Un besoin dicté sans fiche. Un mot que l'app a appris à Siri (`libre:`) apporte son icône et son rayon.
  mutating func addFreeText(_ name: String, quantity: Int) -> String {
    let known = voice?.first { $0.id == "libre:" + name }
    let item = TableeMissing(id: UUID().uuidString, name: name, quantity: quantity, source: "siri",
      createdAt: ISO8601DateFormatter().string(from: Date()), court: known?.court, icone: known?.icone, rayon: known?.rayon)
    pending.append(item)
    return item.id
  }

  var kitchenRows: [KitchenItem] {
    guard account != nil else { return [] }
    var seen = Set<String>()
    var rows: [KitchenItem] = []
    for item in ((awaitingSnapshot ?? []) + pending).reversed() {
      let key = item.productID.map { "produit:" + $0 } ?? "extra:siri-" + item.id
      guard seen.insert(key).inserted else { continue }
      let existing = kitchen?.first { $0.id == key }
      rows.append(KitchenItem(id: key, name: item.name, detail: existing?.detail ?? "× " + String(item.quantity), siri: item.source == "siri", groupLabel: item.groupLabel))
    }
    rows += (kitchen ?? []).filter { !seen.contains($0.id) }

    // Only collapse after matching pending receipts to individual product IDs.
    // The app still needs each ID to mark purchases independently.
    let groups = Dictionary(grouping: rows, by: { $0.groupLabel })
    var shown = Set<String>()
    return rows.compactMap { row -> KitchenItem? in
      guard let label = row.groupLabel, !label.isEmpty, let members = groups[label] else { return row }
      guard shown.insert(label).inserted else { return nil }
      return KitchenItem(id: "group:" + label, name: label.prefix(1).uppercased() + label.dropFirst(),
        detail: members.count == 1 ? "1 référence" : "\(members.count) références",
        siri: members.contains { $0.siri }, groupLabel: label, referenceCount: members.count)
    }
  }

  var account: String? = nil
  var pending: [TableeMissing] = []
  // Optional fields keep inboxes written by build 29 readable.
  var products: [TableeProduct]? = nil
  var widgetAdded: [String: String]? = nil
  var widgetPage: Int? = nil
  var pageChangedAt: Date? = nil
  /// Ajouts déjà dans la liste du foyer, avec l'heure de leur livraison.
  var delivered: [String: Date]? = nil
  /// La liste courte du foyer (TableeTicket.swift), et le moment où elle était à jour.
  var ticket: [LigneTicket]? = nil
  var ticketLe: Date? = nil
  /// Dernier dépôt de l'app : une lecture commencée avant lui ne le remplace pas.
  var deposeLe: Date? = nil
  /// L'app a des modifications que le foyer n'a pas encore reçues.
  var nonSynchronise: Bool? = nil
  var ticketPartage: Bool? = nil
  /// La page choisie avec les flèches, par format et page de départ.
  var pagesTicket: [String: PageTournee]? = nil

  func isAdded(_ id: String) -> Bool {
    products?.first(where: { $0.id == id })?.inList == true || widgetAdded?[id] != nil || pending.contains { $0.productID == id }
  }
  mutating func addProduct(_ id: String, account expected: String) throws {
    guard account == expected, let product = products?.first(where: { $0.id == id }) else {
      throw NSError(domain: "Tablee", code: 2, userInfo: [NSLocalizedDescriptionKey: "Ouvre Courses pour actualiser tes produits."])
    }
    guard !isAdded(id) else { return }
    let item = TableeMissing(id: UUID().uuidString, name: String(product.name.prefix(120)), quantity: 1,
      source: "widget", createdAt: ISO8601DateFormatter().string(from: Date()), productID: id,
      court: product.court, icone: product.icone, rayon: product.rayon)
    pending.append(item)
    var added = widgetAdded ?? [:]; added[id] = item.id; widgetAdded = added
  }
  mutating func syncProducts(_ values: [TableeProduct], imported: [String]) {
    products = values
    if pageChangedAt == nil { pageChangedAt = .now }
    let done = Set(imported)
    widgetAdded = (widgetAdded ?? [:]).filter { !done.contains($0.value) }
  }
}
enum TableeStore {
  static let group = "group.com.coursesapp.mobile"
  static func access<T>(readOnly: Bool = false, _ body: (inout TableeData) throws -> T) throws -> T {
    guard let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {
      throw NSError(domain: "Tablee", code: 1, userInfo: [NSLocalizedDescriptionKey: "Ouvre Courses sur cet appareil pour activer les ajouts Siri."])
    }
    let fd = open(root.appendingPathComponent("inbox.lock").path, O_CREAT | O_RDWR, 0o600)
    guard fd >= 0 else { throw CocoaError(.fileWriteUnknown) }
    defer { close(fd) }
    guard flock(fd, LOCK_EX) == 0 else { throw CocoaError(.fileWriteUnknown) }
    defer { flock(fd, LOCK_UN) }
    let file = root.appendingPathComponent("inbox.json")
    var state: TableeData
    if FileManager.default.fileExists(atPath: file.path) {
      state = try JSONDecoder().decode(TableeData.self, from: Data(contentsOf: file))
    } else { state = TableeData() }
    let result = try body(&state)
    if !readOnly { try JSONEncoder().encode(state).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
    return result
  }
  static func session(_ account: String?) throws {
    try access { data in
      // Preserve each account's pending additions through logout/account switching.
      if data.account != account {
        TableeEnvoi.oublier()
        let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)!
        if let old = data.account, UUID(uuidString: old) != nil {
          try JSONEncoder().encode(data.pending).write(to: root.appendingPathComponent("pending-\(old).json"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
        var pending: [TableeMissing] = []
        if let account {
          guard UUID(uuidString: account) != nil else { throw CocoaError(.validationMissingMandatoryProperty) }
          let file = root.appendingPathComponent("pending-\(account).json")
          if FileManager.default.fileExists(atPath: file.path) { pending = try JSONDecoder().decode([TableeMissing].self, from: Data(contentsOf: file)) }
        }
        data = TableeData(account: account, pending: pending)
      }
    }
  }
}
