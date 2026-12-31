import AppIntents
import SwiftUI
import WidgetKit

/// La page par laquelle un ticket moyen commence, pour qui empile plusieurs exemplaires. iOS garde la valeur brute avec le widget posé : ne pas la changer.
enum PageDuTicket: String, AppEnum {
  case une = "1", deux = "2", trois = "3", quatre = "4", cinq = "5"
  static var typeDisplayRepresentation: TypeDisplayRepresentation = "Page"
  static var caseDisplayRepresentations: [PageDuTicket: DisplayRepresentation] = [
    .une: "Page 1", .deux: "Page 2", .trois: "Page 3", .quatre: "Page 4", .cinq: "Page 5",
  ]
  var numero: Int { Int(rawValue) ?? 1 }
}

struct PageTicketIntent: WidgetConfigurationIntent {
  static var title: LocalizedStringResource = "Page du ticket"
  static var description = IntentDescription("Au format moyen, la page par laquelle commencer. Les flèches du widget montrent les autres.")
  @Parameter(title: "Page", default: .une) var page: PageDuTicket
}

/// Une flèche, ou un toucher sur la liste : le widget change de page sans ouvrir l'app.
struct TournerPageIntent: AppIntent {
  static var title: LocalizedStringResource = "Changer de page"
  static var openAppWhenRun = false
  static var isDiscoverable = false
  @Parameter(title: "Format") var format: String
  @Parameter(title: "Page de départ") var depart: Int
  @Parameter(title: "Page") var page: Int
  init() {}
  init(format: FormatTicket, depart: Int, page: Int) { (self.format, self.depart, self.page) = (format.rawValue, depart, page) }
  func perform() async throws -> some IntentResult {
    if let format = FormatTicket(rawValue: format) {
      try TableeStore.access { $0.tourner(format, depart: depart, page: page, le: .now) }
    }
    return .result()
  }
}

private extension FormatTicket {
  init(_ famille: WidgetFamily) {
    switch famille {
    case .systemSmall: self = .petit
    case .systemLarge: self = .grand
    case .systemExtraLarge: self = .tresGrand
    case .accessoryRectangular: self = .verrouille
    default: self = .moyen
    }
  }
}

struct TicketEntry: TimelineEntry {
  let date: Date
  let format: FormatTicket
  let contenu: ContenuTicket
}

struct TicketProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> TicketEntry { exemple(FormatTicket(context.family)) }

  func snapshot(for configuration: PageTicketIntent, in context: Context) async -> TicketEntry {
    let format = FormatTicket(context.family), depart = configuration.page.numero
    return context.isPreview ? exemple(format) : entree(lire(), format, depart, .now)
  }

  func timeline(for configuration: PageTicketIntent, in context: Context) async -> Timeline<TicketEntry> {
    let format = FormatTicket(context.family), depart = configuration.page.numero
    var data = lire(), aJour: Bool?
    // Sans copie lisible, la réponse du foyer ne pourrait pas être enregistrée : on n'appelle pas le serveur.
    if let copie = data, !copie.vientDeTourner(format, depart: depart, le: .now) {
      await TableeEnvoi.livrer()
      let lecture = await TableeEnvoi.lireTicket()
      aJour = lecture?.aJour
      data = lire()
      // Les autres pages de la pile montrent encore l'ancienne liste. Elles liront la même et ne relanceront rien.
      if lecture?.change == true { WidgetCenter.shared.reloadTimelines(ofKind: "TableeKitchen") }
    }
    let chronologie = chronologieTicket(data, format: format, page: depart, aJour: aJour, maintenant: .now, calendrier: .current)
    return Timeline(entries: chronologie.entrees.map { entree(data, format, depart, $0) }, policy: .after(chronologie.relance))
  }

  /// nil si la lecture échoue ; un appareil sans compte rend une copie vide.
  private func lire() -> TableeData? { try? TableeStore.access(readOnly: true) { $0 } }

  private func entree(_ data: TableeData?, _ format: FormatTicket, _ depart: Int, _ date: Date) -> TicketEntry {
    TicketEntry(date: date, format: format,
      contenu: ContenuTicket(data, format: format, depart: depart, maintenant: date, calendrier: .current))
  }

  /// La galerie montre une liste d'exemple, avec des dates qui ne dépendent pas de l'heure.
  private func exemple(_ format: FormatTicket) -> TicketEntry {
    let produits: [(nom: String, icone: String, rayon: String)] = [
      ("Café", "cafe", "epicerie"), ("Lait", "lait", "pls"), ("Déodorant", "deodorant", "parfumerie"),
      ("Éponges", "eponge", "droguerie"), ("Avocats", "avocat", "fruits_legumes"), ("Crème fraîche", "creme", "pls"),
      ("Sopalin", "papier", "droguerie"), ("Œufs", "oeuf", "charcuterie"), ("Poulet", "poulet", "charcuterie"),
      ("Pommes de terre", "legume", "fruits_legumes"), ("Oignons", "legume", "fruits_legumes"),
      ("Fromage râpé", "fromage", "pls"), ("Pâtes", "pates", "epicerie"), ("Riz", "riz", "epicerie"),
      ("Sauce soja", "bocal", "epicerie"), ("Bananes", "banane", "fruits_legumes"), ("Jambon", "viande", "charcuterie"),
      ("Miel", "miel", "epicerie"), ("Chapelure", "pain", "epicerie"), ("Adoucissant", "lessive", "droguerie"),
      ("Sacs poubelle", "poubelle", "droguerie"), ("Dentifrice", "dents", "parfumerie"), ("Petits pois", "legume", "fruits_legumes"),
    ]
    let ajouts = ["Café": "à l’instant", "Lait": "ce matin", "Déodorant": "hier"]
    let decoupe = decouper(produits.map { LigneTicket(cle: $0.nom, nom: $0.nom, rayon: $0.rayon, icone: $0.icone) }, format: format, page: 1)
    return TicketEntry(date: .now, format: format, contenu: ContenuTicket(
      etat: .produits, titre: "À acheter", decoupe: decoupe, depart: 1, ajout: { ajouts[$0.nom] }))
  }
}

private struct TicketPose: View {
  let entry: TicketEntry
  @Environment(\.widgetRenderingMode) private var mode
  @Environment(\.showsWidgetContainerBackground) private var fondVisible

  var body: some View {
    if entry.format == .verrouille {
      TicketVerrouille(contenu: entry.contenu).containerBackground(.clear, for: .widget)
    } else {
      TicketVue(contenu: entry.contenu, format: entry.format,
        rendu: mode != .fullColor ? .teinte : fondVisible ? .complet : .sansFond)
        .containerBackground(CouleursTicket.boitier, for: .widget)
    }
  }
}

struct TicketWidget: Widget {
  var body: some WidgetConfiguration {
    // L'identifiant de l'ancien « Ma liste · Cuisine » : un widget déjà posé devient le ticket.
    AppIntentConfiguration(kind: "TableeKitchen", intent: PageTicketIntent.self, provider: TicketProvider()) { entry in
      TicketPose(entry: entry)
        // Un widget ne défile pas : au-delà, les noms seraient coupés.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .widgetURL(URL(string: "coursesapp://ma-liste?liste=main"))
    }
    .configurationDisplayName("Ma liste")
    .description("Ce qu’il reste à acheter, rangé par rayon en grand format. Les flèches font défiler la liste sur place.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}
