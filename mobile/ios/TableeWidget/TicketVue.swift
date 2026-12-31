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
    famille = FamilleRayon(rayon: ligne.rayon, icone: ligne.icone)
    self.ajout = ajout
  }
}

struct ContenuTicket {
  /// `illisible` : la copie de l'appareil n'a pas pu être lue, le compte est peut-être connecté.
  enum Etat { case illisible, deconnecte, vide, fin, produits }
  let etat: Etat
  let titre: String
  let lignes: [LigneAffichee]
  /// « et 6 autres », à la place de la dernière ligne.
  let autres: Int
  let page, pages: Int
}

extension ContenuTicket {
  init(_ data: TableeData?, format: FormatTicket, page: Int, maintenant: Date, calendrier: Calendar) {
    let toutes = data?.lignesTicket() ?? []
    let decoupe = decouper(toutes, format: format, page: page)
    // Un compte sans aucune liste déposée n'a pas encore ouvert Courses sur cet appareil.
    let connu = data?.account != nil && (data?.ticket != nil || data?.kitchen != nil || !toutes.isEmpty)
    self.init(
      etat: data == nil ? .illisible : !connu ? .deconnecte : !decoupe.lignes.isEmpty ? .produits : decoupe.page > 1 ? .fin : .vide,
      titre: connu ? data?.titreTicket(maintenant: maintenant, calendrier: calendrier) ?? "À acheter" : "À acheter",
      lignes: decoupe.lignes.map {
        LigneAffichee($0, ajout: libelleAjout(dateIso($0.ajouteLe), maintenant: maintenant, calendrier: calendrier))
      },
      autres: decoupe.autres, page: decoupe.page, pages: decoupe.pages)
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

  init(rayon: String, icone: String) {
    let frais: (UInt32, UInt32) = (0xDCE8F2, 0x23435C), epicerie: (UInt32, UInt32) = (0xF8E3B8, 0x65420E)
    let maison: (UInt32, UInt32) = (0xE3DDF0, 0x46366B)
    let couleurs: (UInt32, UInt32)
    switch rayon {
    case "pls": (couleurs, secours) = (frais, "creme")
    case "surgeles": (couleurs, secours) = (frais, "surgele")
    case "fruits_legumes": (couleurs, secours) = ((0xD9EBCB, 0x28501F), "legume")
    // Le magasin range les œufs avec la charcuterie ; sur le ticket, ils sont au frais.
    case "charcuterie": (couleurs, secours) = (icone == "oeuf" ? frais : (0xF7D9D0, 0x74301F), "viande")
    case "droguerie": (couleurs, secours) = (maison, "menage")
    case "parfumerie": (couleurs, secours) = (maison, "savon")
    case "maison": (couleurs, secours) = (maison, "maison")
    case "boissons": (couleurs, secours) = (epicerie, "jus")
    case "epicerie": (couleurs, secours) = (epicerie, "bocal")
    default: (couleurs, secours) = (epicerie, "autre")
    }
    fond = Color(hex: couleurs.0)
    trait = Color(hex: couleurs.1)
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

private struct MesuresTicket {
  let ligne, texte, cote: CGFloat
  let colonnes: [CGFloat]
  let parColonne: Int
  let dentele, dates: Bool
  static let haut: CGFloat = 40, marge: CGFloat = 13, ecart: CGFloat = 8

  init(_ format: FormatTicket, _ taille: CGSize, lignes: Int) {
    let parts: [CGFloat], texteParLigne: CGFloat, coteParLigne: CGFloat
    switch format {
    case .petit: (parts, parColonne, texteParLigne, coteParLigne) = ([1], 4, 0.566, 0.755)
    case .grand: (parts, parColonne, texteParLigne, coteParLigne) = ([1.17, 1], 12, 0.604, 0.792)
    case .tresGrand: (parts, parColonne, texteParLigne, coteParLigne) = ([1, 1, 1], 12, 0.604, 0.792)
    case .moyen, .verrouille: (parts, parColonne, texteParLigne, coteParLigne) = ([1.17, 1], 4, 0.55, 0.74)
    }
    dentele = parColonne == 12
    dates = format != .petit
    // La maquette donne 29 points à la ligne d'un iPad moyen, 26,5 aux autres ; un petit écran resserre.
    let place = (taille.height - Self.haut - 7 - (dentele ? 14 : 5)) / CGFloat(parColonne)
    ligne = min(format == .moyen ? 29 : 26.5, max(1, place))
    func demi(_ valeur: CGFloat) -> CGFloat { (valeur * 2).rounded() / 2 }
    texte = demi(ligne * texteParLigne)
    cote = demi(ligne * coteParLigne)
    // Une colonne vide laisse sa place aux noms et aux dates des autres.
    let occupees = parts.prefix(max(1, (lignes + parColonne - 1) / parColonne))
    let utile = taille.width - 4 * Self.marge + 1 - Self.ecart * CGFloat(occupees.count - 1)
    colonnes = occupees.map { max(1, utile * $0 / occupees.reduce(0, +)) }
  }
}

struct TicketVue: View {
  let contenu: ContenuTicket
  let format: FormatTicket
  let rendu: RenduTicket

  var body: some View {
    GeometryReader { proxy in
      let mesures = MesuresTicket(format, proxy.size, lignes: contenu.lignes.count + (contenu.autres > 0 ? 1 : 0))
      ZStack(alignment: .topLeading) {
        PapierTicket(dentele: mesures.dentele, rendu: rendu)
        // L'en-tête d'abord : VoiceOver suit cet ordre.
        EnTeteTicket(titre: contenu.titre, petit: format == .petit, ajout: contenu.etat != .deconnecte)
          .foregroundStyle(rendu == .complet ? .white : .primary)
        CorpsTicket(contenu: contenu, mesures: mesures, rendu: rendu)
          .padding(.top, MesuresTicket.haut).padding(.horizontal, MesuresTicket.marge)
        if format == .moyen && contenu.pages > 1 && contenu.page <= contenu.pages {
          PointsDePage(page: contenu.page, pages: contenu.pages)
            .foregroundStyle(rendu == .complet ? .white : .primary)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing).padding(.trailing, 4)
        }
      }
    }
  }
}

private struct PapierTicket: View {
  let dentele: Bool
  let rendu: RenduTicket
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    ZStack(alignment: .top) {
      Capsule().fill(rendu == .complet ? CouleursTicket.fente : Color.primary.opacity(0.22))
        .frame(height: rendu == .complet ? 10 : 2).padding(.horizontal, 5)
        .padding(.top, rendu == .complet ? 35 : 37)
      if rendu == .complet {
        FormePapier(dentele: dentele).fill(CouleursTicket.papier(scheme))
          .padding(.top, MesuresTicket.haut).padding(.horizontal, MesuresTicket.marge)
      }
    }.accessibilityHidden(true)
  }
}

private struct FormePapier: Shape {
  let dentele: Bool
  func path(in rect: CGRect) -> Path {
    guard dentele else { return Path(rect) }
    let base = rect.maxY - 9
    let dents = max(1, (rect.width / 12.2).rounded()), pas = rect.width / dents
    var trace = Path()
    trace.move(to: CGPoint(x: rect.minX, y: rect.minY))
    trace.addLine(to: CGPoint(x: rect.minX, y: base))
    for dent in 0..<Int(dents) {
      let x = rect.minX + CGFloat(dent) * pas
      trace.addLine(to: CGPoint(x: x + pas / 2, y: base + 8))
      trace.addLine(to: CGPoint(x: x + pas, y: base))
    }
    trace.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
    trace.closeSubpath()
    return trace
  }
}

private struct EnTeteTicket: View {
  let titre: String
  let petit, ajout: Bool
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1

  var body: some View {
    HStack(spacing: 0) {
      // « Liste du 28 décembre » passe sur deux lignes en petit format.
      ViewThatFits(in: .horizontal) {
        Text(titre).font(.system(size: 15 * echelle, weight: .semibold)).lineLimit(1)
        Text(titre.replacingOccurrences(of: "Liste du ", with: "Liste du\n")).font(.system(size: 12.5, weight: .semibold)).lineLimit(2)
          .fixedSize(horizontal: false, vertical: true)
      }.accessibilityAddTraits(.isHeader)
      Spacer(minLength: 0)
      if ajout {
        if petit {
          Button(intent: OuvrirAjoutIntent()) { SignePlus() }.buttonStyle(.plain).accessibilityLabel("Ajouter un produit")
        } else {
          Link(destination: OuvrirAjoutIntent.adresse) { SignePlus() }.accessibilityLabel("Ajouter un produit")
        }
      }
    }
    .frame(height: 36).padding(.leading, 17).padding(.trailing, 7)
  }
}

private struct SignePlus: View {
  var body: some View {
    Image("ajouter").resizable().frame(width: 21, height: 21).frame(width: 40, height: 36).contentShape(Rectangle())
  }
}

private struct PointsDePage: View {
  let page, pages: Int
  var body: some View {
    VStack(spacing: 5) {
      ForEach(1...pages, id: \.self) { numero in
        Circle().opacity(numero == page ? 1 : 0.42).frame(width: 5, height: 5)
      }
    }
    .accessibilityElement(children: .ignore).accessibilityLabel("Page \(page) sur \(pages)")
  }
}

private struct CorpsTicket: View {
  let contenu: ContenuTicket
  let mesures: MesuresTicket
  let rendu: RenduTicket

  var body: some View {
    switch contenu.etat {
    case .illisible, .deconnecte: MessageTicket(texte: "Ouvre Courses pour voir ta liste", rendu: rendu)
    case .vide: MessageTicket(texte: "Rien à acheter", rendu: rendu)
    case .fin: MessageTicket(texte: "Fin du ticket", rendu: rendu)
    case .produits:
      HStack(alignment: .top, spacing: MesuresTicket.ecart) {
        ForEach(mesures.colonnes.indices, id: \.self) { colonne in
          let debut = colonne * mesures.parColonne
          VStack(alignment: .leading, spacing: 0) {
            ForEach(contenu.lignes.dropFirst(debut).prefix(mesures.parColonne)) { ligne in
              LigneTicketVue(ligne: ligne, mesures: mesures, rendu: rendu)
            }
            if contenu.autres > 0 && colonne == contenu.lignes.count / mesures.parColonne {
              AutresTicket(nombre: contenu.autres, mesures: mesures, rendu: rendu)
            }
          }.frame(width: mesures.colonnes[colonne], alignment: .leading)
        }
      }.padding(.top, 7).padding(.leading, 13)
    }
  }
}

private struct MessageTicket: View {
  let texte: String
  let rendu: RenduTicket
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1
  var body: some View {
    Text(texte).font(.system(size: 15 * echelle, weight: .semibold)).multilineTextAlignment(.center)
      .foregroundStyle(rendu == .complet ? CouleursTicket.encre : .primary)
      .padding(.horizontal, 10).frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

private struct AutresTicket: View {
  let nombre: Int
  let mesures: MesuresTicket
  let rendu: RenduTicket
  @Environment(\.colorScheme) private var scheme
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1
  var body: some View {
    Text("et \(nombre) autres").font(.system(size: (mesures.texte - 2) * echelle, weight: .medium)).lineLimit(1)
      .foregroundStyle(rendu == .complet ? CouleursTicket.date(scheme) : .primary)
      .padding(.leading, mesures.cote + 7).frame(height: mesures.ligne)
  }
}

private struct LigneTicketVue: View {
  let ligne: LigneAffichee
  let mesures: MesuresTicket
  let rendu: RenduTicket
  @Environment(\.colorScheme) private var scheme
  @Environment(\.redactionReasons) private var masques
  @ScaledMetric(relativeTo: .body) private var echelle: CGFloat = 1

  var body: some View {
    HStack(spacing: 7) {
      IconeTicket(ligne: ligne, cote: mesures.cote, teintee: rendu == .teinte)
      // La date s'efface avant que le nom ne soit coupé.
      ViewThatFits(in: .horizontal) {
        if mesures.dates, let ajout = ligne.ajout {
          HStack(spacing: 7) {
            nom
            Text(ajout).font(.system(size: 11 * echelle, weight: .medium)).lineLimit(1).padding(.top, 2)
              .foregroundStyle(rendu == .complet ? CouleursTicket.date(scheme) : .primary.opacity(0.75))
          }
        }
        nom.minimumScaleFactor(0.85)
      }
    }
    .frame(height: mesures.ligne).privacySensitive()
    .accessibilityElement(children: .ignore)
    // Un libellé explicite n'est pas masqué par `privacySensitive`.
    .accessibilityLabel(masques.contains(.privacy) ? "Produit masqué" : ligne.ajout.map { "\(ligne.nom), ajouté \($0)" } ?? ligne.nom)
  }

  private var nom: some View {
    Text(ligne.nom).font(.system(size: mesures.texte * echelle, weight: .semibold)).lineLimit(1)
      .foregroundStyle(rendu == .complet ? CouleursTicket.encre : .primary).widgetAccentable()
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
