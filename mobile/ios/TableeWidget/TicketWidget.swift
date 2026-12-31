import AppIntents
import SwiftUI
import WidgetKit

/// La page montrée par un ticket moyen. iOS garde la valeur brute avec le widget posé : ne pas la changer.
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
  static var description = IntentDescription("Au format moyen, la page de la liste à montrer.")
  @Parameter(title: "Page", default: .une) var page: PageDuTicket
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
  func placeholder(in context: Context) -> TicketEntry { exemple(FormatTicket(context.family), page: 1) }

  func snapshot(for configuration: PageTicketIntent, in context: Context) async -> TicketEntry {
    let format = FormatTicket(context.family), page = configuration.page.numero
    return context.isPreview ? exemple(format, page: page) : entree(lire(), format, page, .now)
  }

  func timeline(for configuration: PageTicketIntent, in context: Context) async -> Timeline<TicketEntry> {
    await TableeEnvoi.livrer()
    let aJour = await TableeEnvoi.lireTicket()
    let format = FormatTicket(context.family), page = configuration.page.numero
    let maintenant = Date(), data = lire()
    // Une entrée par changement de libellé, et une quand la liste devient trop vieille.
    var moments = changementsDeLibelle((data?.lignesTicket() ?? []).compactMap { dateIso($0.ajouteLe) },
      depuis: maintenant, calendrier: .current)
    if let vieillit = data?.ticketLe?.addingTimeInterval(24 * 3600), vieillit > maintenant { moments.append(vieillit) }
    let attente = aJour == false || data?.pending.isEmpty == false
    return Timeline(entries: ([maintenant] + Set(moments).sorted()).map { entree(data, format, page, $0) },
      policy: .after(maintenant.addingTimeInterval(attente ? 900 : 1800)))
  }

  private func lire() -> TableeData? { try? TableeStore.access(readOnly: true) { $0 } }

  private func entree(_ data: TableeData?, _ format: FormatTicket, _ page: Int, _ date: Date) -> TicketEntry {
    TicketEntry(date: date, format: format,
      contenu: ContenuTicket(data, format: format, page: page, maintenant: date, calendrier: .current))
  }

  /// La galerie montre une liste d'exemple, avec des dates qui ne dépendent pas de l'heure.
  private func exemple(_ format: FormatTicket, page: Int) -> TicketEntry {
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
    let ajouts = ["Café": "à l'instant", "Lait": "ce matin", "Déodorant": "hier"]
    let decoupe = decouper(produits.map { LigneTicket(cle: $0.nom, nom: $0.nom, rayon: $0.rayon, icone: $0.icone) }, format: format, page: page)
    return TicketEntry(date: .now, format: format, contenu: ContenuTicket(
      etat: decoupe.lignes.isEmpty ? .fin : .produits, titre: "À acheter",
      lignes: decoupe.lignes.map {
        LigneAffichee(id: $0.id, nom: $0.nom, icone: $0.icone, famille: FamilleRayon(rayon: $0.rayon, icone: $0.icone), ajout: ajouts[$0.nom])
      },
      autres: decoupe.autres, page: decoupe.page, pages: decoupe.pages))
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
    .description("Ce qu’il reste à acheter, les derniers ajouts d’abord. Touche le ticket pour ouvrir la liste.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}
