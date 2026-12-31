import Foundation

/// Une ligne du ticket, telle que l'app la dépose et que `lire_ticket` la rend.
struct LigneTicket: Codable, Equatable, Identifiable {
  let cle, nom, rayon, icone: String
  var ajouteLe: String? = nil
  var id: String { cle }
}

/// Le ticket que l'app dépose sur l'appareil (WidgetSync.tsx).
struct DepotTicket: Decodable {
  let lignes: [LigneTicket]
  let partage: Bool
  let nonSynchronise: Bool
  /// Dernière lecture du foyer par l'app, en millisecondes.
  let luLe: Double?
}

/// La réponse de `lire_ticket`. Sa révision ne sert qu'à l'app.
struct LectureTicket: Decodable {
  let aJour: Bool
  let lignes: [LigneTicket]
}

private let isoSimple = ISO8601DateFormatter()
private let isoMillisecondes: ISO8601DateFormatter = {
  let format = ISO8601DateFormatter()
  format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  return format
}()

func dateIso(_ texte: String?) -> Date? {
  texte.flatMap { isoSimple.date(from: $0) ?? isoMillisecondes.date(from: $0) }
}

private let heure: TimeInterval = 3600

func libelleAjout(_ date: Date?, maintenant: Date, calendrier: Calendar) -> String? {
  guard let date else { return nil }
  let age = maintenant.timeIntervalSince(date)
  // L'horloge d'un autre appareil peut avancer un peu.
  guard age >= -heure else { return nil }
  if age < heure { return "à l’instant" }
  if calendrier.isDate(date, inSameDayAs: maintenant) {
    switch calendrier.component(.hour, from: date) {
    case ..<12: return "ce matin"
    case ..<18: return "cet après-midi"
    default: return "ce soir"
    }
  }
  let hier = calendrier.date(byAdding: .day, value: -1, to: maintenant)
  return hier.map { calendrier.isDate(date, inSameDayAs: $0) } == true ? "hier" : nil
}

/// Les moments où un libellé change dans les 48 heures : une entrée de chronologie pour chacun.
func changementsDeLibelle(_ dates: [Date], depuis: Date, calendrier: Calendar) -> [Date] {
  let fin = depuis.addingTimeInterval(48 * heure)
  var moments = Set<Date>()
  for date in dates {
    let jour = calendrier.startOfDay(for: date)
    let minuits = [1, 2].compactMap { calendrier.date(byAdding: .day, value: $0, to: jour) }
    for moment in [date.addingTimeInterval(-heure), date.addingTimeInterval(heure)] + minuits where moment > depuis && moment <= fin {
      let avant = libelleAjout(date, maintenant: moment.addingTimeInterval(-1), calendrier: calendrier)
      if avant != libelleAjout(date, maintenant: moment, calendrier: calendrier) { moments.insert(moment) }
    }
  }
  return Array(moments.sorted().prefix(40))
}

enum FormatTicket {
  case petit, moyen, grand, tresGrand, verrouille
  var capacite: Int {
    switch self {
    case .petit: return 4
    case .moyen: return 8
    case .grand: return 24
    case .tresGrand: return 36
    case .verrouille: return 3
    }
  }
}

struct PageTicket {
  let lignes: [LigneTicket]
  /// Produits annoncés par « et 6 autres », à la place de la dernière ligne.
  let autres: Int
  let page: Int
  let pages: Int
}

func decouper(_ lignes: [LigneTicket], format: FormatTicket, page: Int) -> PageTicket {
  let capacite = format.capacite, derniere = format == .moyen ? 5 : 1
  let page = min(max(page, 1), derniere)
  let pages = min(max((lignes.count + capacite - 1) / capacite, 1), derniere)
  let reste = lignes.dropFirst((page - 1) * capacite)
  // Le petit format et l'écran verrouillé montrent les derniers ajouts, sans annoncer la suite.
  let annonce = page == derniere && reste.count > capacite && format != .petit && format != .verrouille
  let visibles = Array(reste.prefix(annonce ? capacite - 1 : capacite))
  return PageTicket(lignes: visibles, autres: annonce ? reste.count - visibles.count : 0, page: page, pages: pages)
}

/// Deux noms qui ne diffèrent que par les accents ou la casse désignent le même besoin.
private func cleDuNom(_ nom: String) -> String {
  nom.trimmingCharacters(in: .whitespaces)
    .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "fr_FR"))
    .replacingOccurrences(of: "œ", with: "oe")
}
private func majuscule(_ nom: String) -> String { nom.prefix(1).uppercased() + nom.dropFirst() }

private extension LigneTicket {
  init(_ ajout: TableeMissing) {
    self.init(cle: ajout.productID.map { "produit:" + $0 } ?? "extra:siri-" + ajout.id,
      nom: ajout.court ?? majuscule(ajout.groupLabel ?? ajout.name),
      rayon: ajout.rayon ?? "autre", icone: ajout.icone ?? "autre", ajouteLe: ajout.createdAt)
  }
  init(_ ligne: KitchenItem) {
    self.init(cle: ligne.id, nom: ligne.groupLabel.map(majuscule) ?? ligne.name, rayon: "autre", icone: "autre")
  }
}

extension TableeData {
  mutating func deposerTicket(_ t: DepotTicket, le date: Date) {
    ticket = t.lignes
    ticketPartage = t.partage
    nonSynchronise = t.nonSynchronise
    deposeLe = date
    // Avec le partage, une copie n'est fraîche que depuis la dernière lecture du foyer.
    if !t.partage { ticketLe = date }
    else if let lu = t.luLe { ticketLe = Date(timeIntervalSince1970: lu / 1000) }
  }

  /// Rend vrai si le ticket du foyer remplace la copie de l'appareil. Les ajouts livrés avant
  /// la lecture quittent alors la surcouche ; si la copie reste, elle peut les ignorer : ils restent aussi.
  mutating func recevoirTicket(_ lignes: [LigneTicket], aJour: Bool, lectureDebutee: Date, maintenant: Date = .now) -> Bool {
    // Une date dans le futur vient d'une horloge remise à l'heure depuis : elle ne prouve rien.
    func passee(_ date: Date?) -> Date { date.flatMap { $0 <= maintenant ? $0 : nil } ?? .distantPast }
    guard aJour, nonSynchronise != true, lectureDebutee >= passee(deposeLe),
          // Deux lectures peuvent se croiser : la plus ancienne ignore ce que la plus récente a déjà rendu.
          lectureDebutee >= passee(ticketLe) else { return false }
    ticket = lignes
    ticketLe = lectureDebutee
    ticketPartage = true
    let coches = widgetAdded ?? [:]
    settle(before: lectureDebutee)
    // « Les essentiels » ne repropose pas un produit que le foyer a encore à acheter.
    let noms = Set(lignes.map { cleDuNom($0.nom) }), cles = Set(lignes.map(\.cle))
    products = products?.map { produit in
      guard coches[produit.id] != nil, widgetAdded?[produit.id] == nil else { return produit }
      var produit = produit
      produit.inList = cles.contains("produit:" + produit.id) || noms.contains(cleDuNom(produit.court ?? produit.name))
      return produit
    }
    return true
  }

  /// Une lecture a-t-elle changé les lignes enregistrées ? Si non, relancer les autres pages tournerait en boucle.
  func lignesChangees(depuis avant: [LigneTicket]?) -> Bool { ticket != avant }

  /// Une ligne par besoin, les derniers ajouts d'abord, ceux de cet appareil compris.
  func lignesTicket() -> [LigneTicket] {
    guard account != nil else { return [] }
    let ajouts = ((awaitingSnapshot ?? []) + pending).reversed().map { LigneTicket($0) }
    let toutes = ajouts + (ticket ?? (kitchen ?? []).map { LigneTicket($0) })
    let quand = toutes.map { dateIso($0.ajouteLe) ?? .distantPast }
    // Les produits sans date gardent l'ordre reçu.
    let ordre = toutes.indices.sorted { quand[$0] == quand[$1] ? $0 < $1 : quand[$0] > quand[$1] }

    var gardees: [LigneTicket] = [], places: [String: Int] = [:]
    for ligne in ordre.map({ toutes[$0] }) {
      let cles = ["cle:" + ligne.cle, "nom:" + cleDuNom(ligne.nom)]
      if let place = cles.compactMap({ places[$0] }).first {
        // La plus récente donne le nom et la date ; l'autre complète le rayon et l'icône inconnus.
        let gardee = gardees[place]
        gardees[place] = LigneTicket(cle: gardee.cle, nom: gardee.nom,
          rayon: gardee.rayon == "autre" ? ligne.rayon : gardee.rayon,
          icone: gardee.icone == "autre" ? ligne.icone : gardee.icone, ajouteLe: gardee.ajouteLe)
        continue
      }
      for cle in cles { places[cle] = gardees.count }
      gardees.append(ligne)
    }
    return gardees
  }

  func titreTicket(maintenant: Date, calendrier: Calendar) -> String {
    guard ticketPartage == true, let ticketLe, maintenant.timeIntervalSince(ticketLe) >= 24 * heure else { return "À acheter" }
    let mois = DateFormatter()
    mois.locale = Locale(identifier: "fr_FR")
    mois.calendar = calendrier
    mois.timeZone = calendrier.timeZone
    mois.dateFormat = "MMMM"
    let jour = calendrier.component(.day, from: ticketLe)
    return "Liste du \(jour == 1 ? "1er" : String(jour)) \(mois.string(from: ticketLe))"
  }
}

struct ChronologieTicket {
  /// Une entrée maintenant, puis une par changement visible.
  let entrees: [Date]
  /// Quand demander à iOS la prochaine lecture.
  let relance: Date
}

/// `data` est nil quand la copie de l'appareil n'a pas pu être lue ; `aJour` vient de `lireTicket`.
func chronologieTicket(_ data: TableeData?, format: FormatTicket, page: Int, aJour: Bool?, maintenant: Date, calendrier: Calendar) -> ChronologieTicket {
  // Avant le premier déverrouillage, le fichier est illisible, mais pas pour longtemps.
  guard let data else { return ChronologieTicket(entrees: [maintenant], relance: maintenant.addingTimeInterval(120)) }
  let affichees = decouper(data.lignesTicket(), format: format, page: page).lignes
  var moments = Set(changementsDeLibelle(affichees.compactMap { dateIso($0.ajouteLe) }, depuis: maintenant, calendrier: calendrier))
  if data.ticketPartage == true, let vieillit = data.ticketLe?.addingTimeInterval(24 * heure), vieillit > maintenant { moments.insert(vieillit) }
  let attente = aJour == false || !data.pending.isEmpty
  return ChronologieTicket(entrees: [maintenant] + moments.sorted(), relance: maintenant.addingTimeInterval(attente ? 900 : 1800))
}
