import AppIntents
import SwiftUI
import WidgetKit

// Le dessin du ticket, sans rien de la chronologie : il se rend aussi hors d'un widget.

struct LigneAffichee: Identifiable {
  let id, nom, icone: String
  let famille: FamilleRayon
  let ajout: String?

  init(_ ligne: LigneTicket, ajout: String?) {
    (id, nom, icone) = (ligne.id, ligne.nom, ligne.icone)
    famille = FamilleRayon(ligne)
    self.ajout = ajout
  }
}

enum RangAffiche: Identifiable {
  case rayon(RayonTicket), produit(LigneAffichee)
  var id: String {
    switch self {
    case .rayon(let rayon): return "rayon:\(rayon.rawValue)"
    case .produit(let ligne): return ligne.id
    }
  }
}

struct ContenuTicket {
  /// `illisible` : la copie de l'appareil n'a pas pu être lue, le compte est peut-être connecté.
  enum Etat { case illisible, deconnecte, vide, fin, produits }
  let etat: Etat
  let titre: String
  let colonnes: [[RangAffiche]]
  /// `depart` est le réglage « Page » du widget, `page` celle qu'il montre.
  let depart, page, pages: Int
  /// Il y a une autre page à montrer, même quand celle de départ dépasse la fin de la liste.
  var tourne: Bool { pages > 1 || page > pages }
  var suivante: Int { page < pages ? page + 1 : 1 }
  var lignes: [LigneAffichee] {
    colonnes.joined().compactMap { if case .produit(let ligne) = $0 { return ligne } else { return nil } }
  }
}

extension ContenuTicket {
  init(etat: Etat, titre: String, decoupe: PageTicket, depart: Int, ajout: (LigneTicket) -> String?) {
    self.init(etat: etat, titre: titre,
      colonnes: decoupe.colonnes.map { colonne in
        colonne.map { rang in
          switch rang {
          case .rayon(let rayon): return .rayon(rayon)
          case .produit(let ligne): return .produit(LigneAffichee(ligne, ajout: ajout(ligne)))
          }
        }
      },
      depart: depart, page: decoupe.page, pages: decoupe.pages)
  }

  init(_ data: TableeData?, format: FormatTicket, depart: Int, maintenant: Date, calendrier: Calendar) {
    let toutes = data?.lignesTicket() ?? []
    let decoupe = decouper(toutes, format: format, page: data?.pageAffichee(format, depart: depart, le: maintenant) ?? 1)
    // Un compte sans aucune liste déposée n'a pas encore ouvert Courses sur cet appareil.
    let connu = data?.account != nil && (data?.ticket != nil || data?.kitchen != nil || !toutes.isEmpty)
    self.init(
      etat: data == nil ? .illisible : !connu ? .deconnecte : toutes.isEmpty ? .vide : decoupe.lignes.isEmpty ? .fin : .produits,
      titre: connu ? data?.titreTicket(maintenant: maintenant, calendrier: calendrier) ?? "À acheter" : "À acheter",
      decoupe: decoupe, depart: depart,
      ajout: { libelleAjout(dateIso($0.ajouteLe), maintenant: maintenant, calendrier: calendrier) })
  }
}

private extension Color {
  init(hex: UInt32) {
    self.init(.sRGB, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
  }
}

enum CouleursTicket {
  static let boitier = Color(hex: 0x20583E), fente = Color(hex: 0x0F3324)
  static let encre = Color(hex: 0x182F25)
  static func date(_ scheme: ColorScheme) -> Color { Color(hex: scheme == .dark ? 0x5A6453 : 0x66705F) }
  static func papier(_ scheme: ColorScheme) -> Color { Color(hex: scheme == .dark ? 0xE9E6DA : 0xFFFDF6) }
}

/// La couleur d'un rayon et son icône de secours, celle de SECOURS dans lib/icones-ticket.ts.
struct FamilleRayon {
  let fond, trait: Color
  let secours: String

  init(_ ligne: LigneTicket) {
    (fond, trait) = Self.couleurs(RayonTicket(ligne))
    switch ligne.rayon {
    case "pls": secours = "creme"
    case "surgeles": secours = "surgele"
    case "fruits_legumes": secours = "legume"
    case "charcuterie": secours = "viande"
    case "droguerie": secours = "menage"
    case "parfumerie": secours = "savon"
    case "maison": secours = "maison"
    case "boissons": secours = "jus"
    case "epicerie": secours = "bocal"
    default: secours = "autre"
    }
  }

  static func couleurs(_ rayon: RayonTicket) -> (fond: Color, trait: Color) {
    switch rayon {
    case .frais, .surgeles: return (Color(hex: 0xDCE8F2), Color(hex: 0x23435C))
    case .fruitsLegumes: return (Color(hex: 0xD9EBCB), Color(hex: 0x28501F))
    case .viande: return (Color(hex: 0xF7D9D0), Color(hex: 0x74301F))
    case .maison: return (Color(hex: 0xE3DDF0), Color(hex: 0x46366B))
    case .epicerie, .boissons, .autres: return (Color(hex: 0xF8E3B8), Color(hex: 0x65420E))
    }
  }
}

/// Ce que le système laisse du décor.
enum RenduTicket {
  /// Boîtier et papier.
  case complet
  /// iOS a retiré le fond (StandBy) : les couleurs restent, le papier non.
  case sansFond
  /// Écran d'accueil teinté ou transparent, écran verrouillé : une seule teinte.
  case teinte
}

/// Les hauteurs se mesurent en points de widget : un iPad les affiche environ 20 % plus petites.
private struct MesuresTicket {
  let entete, titre, compteur, disque, touche, marge: CGFloat
  /// Hauteur d'une ligne ; le texte et l'icône la suivent.
  let ligne, texte: CGFloat
  static let bord: CGFloat = 11

  init(_ format: FormatTicket, _ taille: CGSize) {
    let haut: CGFloat, lignes: CGFloat, part: CGFloat
    switch format {
    case .petit:
      // Sur les plus petits écrans, les boutons se resserrent pour laisser sa place au titre.
      let etroit = taille.width < 158
      (entete, titre, compteur, disque, touche, marge) = (40, 15, 0, etroit ? 27 : 28, etroit ? 30 : 34, 8)
      (haut, lignes, part) = (5, 3, 0.51)
    case .moyen, .verrouille: (entete, titre, compteur, disque, touche, marge) = (43, 18, 14, 34, 44, 7)
      (haut, lignes, part) = (3, 3, 0.475)
    case .grand, .tresGrand: (entete, titre, compteur, disque, touche, marge) = (54, 22, 16, 38, 48, 11)
      (haut, lignes, part) = (5, CGFloat(HauteurTicket.colonne) / CGFloat(HauteurTicket.produit), 0.6)
    }
    ligne = min(40, max(1, (taille.height - entete - haut - 3) / lignes))
    texte = ((ligne * part) * 2).rounded() / 2
  }
  var cote: CGFloat { ligne * 0.78 }
}

struct TicketVue: View {
  let contenu: ContenuTicket
  let format: FormatTicket
  let rendu: RenduTicket

  var body: some View {
    GeometryReader { proxy in
      let mesures = MesuresTicket(format, proxy.size)
      ZStack(alignment: .topLeading) {
        PapierTicket(entete: mesures.entete, rendu: rendu)
        // L'en-tête d'abord : VoiceOver suit cet ordre.
        EnTeteTicket(contenu: contenu, format: format, mesures: mesures, rendu: rendu)
        CorpsTicket(contenu: contenu, format: format, mesures: mesures, rendu: rendu)
          .padding(.top, mesures.entete).padding(.horizontal, MesuresTicket.bord)
      }
    }
  }
}

private struct PapierTicket: View {
  let entete: CGFloat
  let rendu: RenduTicket
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    ZStack(alignment: .top) {
      Capsule().fill(rendu == .complet ? CouleursTicket.fente : Color.primary.opacity(0.22))
        .frame(height: rendu == .complet ? 10 : 2).padding(.horizontal, 5)
        .padding(.top, rendu == .complet ? entete - 5 : entete - 3)
      if rendu == .complet {
        Rectangle().fill(CouleursTicket.papier(scheme))
          .padding(.top, entete).padding(.horizontal, MesuresTicket.bord)
      }
    }.accessibilityHidden(true)
  }
}

private struct EnTeteTicket: View {
  let contenu: ContenuTicket
  let format: FormatTicket
  let mesures: MesuresTicket
  let rendu: RenduTicket

  var body: some View {
    HStack(spacing: 0) {
      // « Liste du 28 décembre » passe sur deux lignes si la place manque.
      ViewThatFits(in: .horizontal) {
        Text(contenu.titre).font(.system(size: mesures.titre, weight: .semibold)).lineLimit(1)
        Text(contenu.titre).font(.system(size: mesures.titre * 0.86, weight: .semibold)).lineLimit(1)
        Text(contenu.titre.replacingOccurrences(of: "Liste du ", with: "Liste du\n")).font(.system(size: 13, weight: .semibold))
          .lineLimit(contenu.titre.hasPrefix("Liste du ") ? 2 : 1).minimumScaleFactor(0.7)
      }
      .frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.isHeader)
      if contenu.tourne {
        if format == .petit {
          // Une seule flèche, faute de place : après la dernière page, elle revient à la première.
          fleche("bas", contenu.page < contenu.pages ? "Page suivante, \(contenu.page + 1) sur \(contenu.pages)" : "Revenir à la première page", vers: contenu.suivante)
        } else {
          if contenu.page <= contenu.pages {
            Text("\(contenu.page) sur \(contenu.pages)").font(.system(size: mesures.compteur, weight: .medium)).monospacedDigit()
              .opacity(0.85).fixedSize().padding(.trailing, 5).accessibilityLabel("Page \(contenu.page) sur \(contenu.pages)")
          }
          fleche("haut", "Page précédente", vers: contenu.page > 1 ? min(contenu.page - 1, contenu.pages) : nil)
          fleche("bas", "Page suivante", vers: contenu.page < contenu.pages ? contenu.page + 1 : nil)
        }
      }
      if contenu.etat != .deconnecte {
        // En petit format, iOS n'accepte pas de lien.
        if format == .petit {
          Button(intent: OuvrirAjoutIntent()) { plus }.buttonStyle(.plain).accessibilityLabel("Ajouter un produit")
        } else {
          Link(destination: OuvrirAjoutIntent.adresse) { plus }.accessibilityLabel("Ajouter un produit")
        }
      }
    }
    .foregroundStyle(encre)
    .frame(height: mesures.entete - 5).padding(.leading, format == .petit ? 14 : 18).padding(.trailing, format == .petit ? 6 : 7)
  }

  private var encre: Color { rendu == .complet ? .white : .primary }

  private var plus: some View {
    Disque(icone: "ajouter", mesures: mesures, fond: rendu == .complet ? .white : .primary.opacity(0.16),
      trait: rendu == .complet ? CouleursTicket.boitier : .primary)
  }

  /// `nil` : il n'y a pas de page de ce côté. Le bouton reste actif, sans effet : désactivé, un toucher de trop ouvrirait l'app.
  private func fleche(_ icone: String, _ libelle: String, vers page: Int?) -> some View {
    Button(intent: TournerPageIntent(format: format, depart: contenu.depart, page: page ?? contenu.page)) {
      Disque(icone: icone, mesures: mesures, fond: encre.opacity(page == nil ? 0.08 : 0.26), trait: encre.opacity(page == nil ? 0.4 : 1))
    }
    .buttonStyle(.plain).accessibilityLabel(libelle).accessibilityHidden(page == nil)
  }
}

private struct Disque: View {
  let icone: String
  let mesures: MesuresTicket
  let fond, trait: Color
  var body: some View {
    // Une flèche occupe moins de son dessin que le « + ».
    let cote = mesures.disque * (icone == "ajouter" ? 0.68 : 0.94)
    Image(icone).resizable().frame(width: cote, height: cote).foregroundStyle(trait)
      .frame(width: mesures.disque, height: mesures.disque).background(fond, in: Circle())
      .frame(width: mesures.touche, height: mesures.entete - 5).contentShape(Rectangle())
  }
}

private struct CorpsTicket: View {
  let contenu: ContenuTicket
  let format: FormatTicket
  let mesures: MesuresTicket
  let rendu: RenduTicket

  var body: some View {
    switch contenu.etat {
    case .illisible, .deconnecte: MessageTicket(texte: "Ouvre Courses pour voir ta liste", rendu: rendu)
    case .vide: MessageTicket(texte: "Rien à acheter", rendu: rendu)
    case .fin: MessageTicket(texte: "Fin du ticket", rendu: rendu).overlay { suite }
    case .produits:
      HStack(alignment: .top, spacing: format == .tresGrand ? 28 : 12) {
        ForEach(contenu.colonnes.indices, id: \.self) { rang in
          ColonneTicket(rangs: contenu.colonnes[rang], dates: dates, mesures: mesures, rendu: rendu)
        }
        // Une deuxième colonne vide garde sa place en très grand : des dates au bout du widget seraient loin de leur nom.
        if format == .tresGrand && contenu.colonnes.count == 1 { Color.clear.frame(maxWidth: .infinity) }
      }
      .padding(.top, format == .moyen ? 3 : 5).padding(.horizontal, mesures.marge)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
      .overlay { suite }
    }
  }

  /// Toucher la liste passe à la suite. VoiceOver a les flèches, et lit les lignes une à une.
  @ViewBuilder private var suite: some View {
    if contenu.tourne {
      Button(intent: TournerPageIntent(format: format, depart: contenu.depart, page: contenu.suivante)) {
        Color.clear.contentShape(Rectangle())
      }.buttonStyle(.plain).accessibilityHidden(true)
    }
  }

  private var dates: LigneTicketVue.Dates {
    switch format {
    case .petit, .verrouille: return .aucune
    case .moyen: return contenu.colonnes.count > 1 ? .dessous : .auBout
    case .grand, .tresGrand: return .auBout
    }
  }
}

private struct ColonneTicket: View {
  let rangs: [RangAffiche]
  let dates: LigneTicketVue.Dates
  let mesures: MesuresTicket
  let rendu: RenduTicket

  var body: some View {
    // Un filet sépare deux produits, pas un produit et le titre qui suit.
    let filets = Set(zip(rangs, rangs.dropFirst()).compactMap { rang, suivant -> String? in
      if case .produit = rang, case .produit = suivant { return rang.id } else { return nil }
    })
    VStack(alignment: .leading, spacing: 0) {
      ForEach(rangs) { rang in
        switch rang {
        case .rayon(let rayon): TitreRayon(rayon: rayon, mesures: mesures, rendu: rendu)
        case .produit(let ligne):
          LigneTicketVue(ligne: ligne, dates: dates, filet: filets.contains(rang.id), mesures: mesures, rendu: rendu)
        }
      }
    }.frame(maxWidth: .infinity, alignment: .leading)
  }
}

private struct TitreRayon: View {
  let rayon: RayonTicket
  let mesures: MesuresTicket
  let rendu: RenduTicket
  @Environment(\.redactionReasons) private var masques
  var body: some View {
    let haut = mesures.ligne * CGFloat(HauteurTicket.rayon) / CGFloat(HauteurTicket.produit)
    Text(rayon.titre).font(.system(size: haut * 0.52, weight: .bold)).lineLimit(1)
      .foregroundStyle(rendu == .teinte ? .primary : rendu == .sansFond ? FamilleRayon.couleurs(rayon).fond : FamilleRayon.couleurs(rayon).trait)
      .padding(.bottom, haut * 0.1).frame(height: haut, alignment: .bottomLeading).accessibilityAddTraits(.isHeader)
      .privacySensitive().accessibilityLabel(masques.contains(.privacy) ? "Rayon masqué" : rayon.titre)
  }
}

private struct MessageTicket: View {
  let texte: String
  let rendu: RenduTicket
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1
  var body: some View {
    Text(texte).font(.system(size: 17 * echelle, weight: .semibold)).multilineTextAlignment(.center)
      .foregroundStyle(rendu == .complet ? CouleursTicket.encre : .primary)
      .padding(.horizontal, 10).frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

private struct LigneTicketVue: View {
  enum Dates { case aucune, dessous, auBout }
  let ligne: LigneAffichee
  let dates: Dates
  let filet: Bool
  let mesures: MesuresTicket
  let rendu: RenduTicket
  @Environment(\.colorScheme) private var scheme
  @Environment(\.redactionReasons) private var masques
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1

  var body: some View {
    HStack(spacing: 8) {
      IconeTicket(ligne: ligne, cote: mesures.cote, teintee: rendu == .teinte)
      Group {
        // La date s'efface avant que le nom ne soit coupé, ou quand la ligne est trop basse pour les deux.
        ViewThatFits(in: .horizontal) {
          if let ajout = ligne.ajout {
            if dates == .dessous && echelle <= 1 && mesures.ligne >= 33 {
              VStack(alignment: .leading, spacing: -1) { nom; date(ajout, 12) }
            } else if dates == .auBout {
              HStack(spacing: 8) { nom; Spacer(minLength: 0); date(ajout, 15) }
            }
          }
          nom
          // À peine trop long, le nom rétrécit un peu ; au-delà, une colonne étroite le met sur deux lignes.
          texte(mesures.texte * echelle * 0.87).lineLimit(1)
          if dates == .auBout { nom.minimumScaleFactor(0.78) } else { texte(mesures.ligne * 0.375).lineLimit(2).minimumScaleFactor(0.85) }
        }
      }.frame(maxWidth: .infinity, alignment: .leading)
    }
    .frame(height: mesures.ligne)
    .overlay(alignment: .bottom) {
      if filet { Rectangle().fill((rendu == .complet ? CouleursTicket.encre : .primary).opacity(0.12)).frame(height: 1).padding(.leading, mesures.cote + 8) }
    }
    .privacySensitive()
    .accessibilityElement(children: .ignore)
    // Un libellé explicite n'est pas masqué par `privacySensitive`.
    .accessibilityLabel(masques.contains(.privacy) ? "Produit masqué" : ligne.ajout.map { "\(ligne.nom), ajouté \($0)" } ?? ligne.nom)
  }

  private var nom: some View { texte(mesures.texte * echelle).lineLimit(1) }

  private func texte(_ taille: CGFloat) -> some View {
    Text(ligne.nom).font(.system(size: taille, weight: .semibold))
      .foregroundStyle(rendu == .complet ? CouleursTicket.encre : .primary).widgetAccentable()
  }

  private func date(_ ajout: String, _ taille: CGFloat) -> some View {
    Text(ajout).font(.system(size: taille, weight: .medium)).lineLimit(1).fixedSize()
      .foregroundStyle(rendu == .complet ? CouleursTicket.date(scheme) : .primary.opacity(0.75))
  }
}

private struct IconeTicket: View {
  let ligne: LigneAffichee
  let cote: CGFloat
  let teintee: Bool
  var body: some View {
    Image(UIImage(named: ligne.icone) == nil ? ligne.famille.secours : ligne.icone)
      .resizable().frame(width: cote * 0.68, height: cote * 0.68)
      .foregroundStyle(teintee ? .primary : ligne.famille.trait).widgetAccentable()
      .frame(width: cote, height: cote)
      .background(teintee ? Color.primary.opacity(0.14) : ligne.famille.fond, in: RoundedRectangle(cornerRadius: cote * 0.32))
  }
}

/// Écran verrouillé : « À acheter », puis « Café, lait, déodorant ».
struct TicketVerrouille: View {
  let contenu: ContenuTicket
  @Environment(\.redactionReasons) private var masques

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      switch contenu.etat {
      case .illisible, .deconnecte: Text("Ouvre Courses pour voir ta liste").font(.headline).lineLimit(2)
      case .vide, .fin: Text("Rien à acheter").font(.headline)
      case .produits:
        Text(contenu.titre).font(.footnote.weight(.medium)).lineLimit(1)
        Text(phrase).font(.system(.subheadline, weight: .semibold)).lineLimit(2).widgetAccentable().privacySensitive()
          .accessibilityHidden(masques.contains(.privacy))
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }

  private var phrase: String {
    contenu.lignes.enumerated().map { rang, ligne in
      // Un sigle garde ses capitales.
      let sigle = ligne.nom.dropFirst().first?.isUppercase == true
      return rang == 0 || sigle ? ligne.nom : ligne.nom.prefix(1).lowercased() + ligne.nom.dropFirst()
    }.joined(separator: ", ")
  }
}
