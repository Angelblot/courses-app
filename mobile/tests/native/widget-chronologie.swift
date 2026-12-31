import Foundation

// La chronologie du ticket : quand il change d'aspect, et quand le widget relit la liste.
var paris = Calendar(identifier: .gregorian)
paris.timeZone = TimeZone(identifier: "Europe/Paris")!
let midi = paris.date(from: DateComponents(year: 2026, month: 12, day: 28, hour: 12))!
let iso = ISO8601DateFormatter()
func dans(_ minutes: Double) -> Date { midi.addingTimeInterval(minutes * 60) }
func ligne(_ nom: String, _ minutes: Double?) -> LigneTicket {
  LigneTicket(cle: nom, nom: nom, rayon: "autre", icone: "autre", ajouteLe: minutes.map { iso.string(from: dans($0)) })
}
func chrono(_ data: TableeData?, _ format: FormatTicket = .moyen, page: Int = 1, aJour: Bool? = true) -> ChronologieTicket {
  chronologieTicket(data, format: format, page: page, aJour: aJour, maintenant: midi, calendrier: paris)
}
var foyer = TableeData(account: "a")
foyer.ticketPartage = true
foyer.ticketLe = midi

do {
  // Neuf produits : les septième, huitième et neuvième sont sur la page 2.
  foyer.ticket = (1...9).map { ligne("p\($0)", -Double($0)) }
  let une = chrono(foyer).entrees, deux = chrono(foyer, page: 2).entrees
  precondition(une.first == midi && une == une.sorted() && Set(une).count == une.count)
  precondition((1...6).allSatisfy { une.contains(dans(60 - Double($0))) } && !une.contains(dans(53)))
  precondition(deux.contains(dans(53)) && !deux.contains(dans(59)))
  precondition(chrono(foyer, .petit).entrees.contains(dans(57)) && !chrono(foyer, .petit).entrees.contains(dans(56)))
  print("PASS: libellés de la page affichée")
}
do {
  // Après une flèche : la page 2 tout de suite, le retour à la page 1 cinq minutes plus tard, avec ses libellés.
  foyer.tourner(.moyen, depart: 1, page: 2, le: dans(-1))
  let tournee = chrono(foyer)
  precondition(tournee.entrees.contains(dans(4)) && tournee.entrees.contains(dans(53)) && tournee.entrees.contains(dans(59)))
  precondition(tournee.relance == dans(4) && chrono(foyer, .petit).relance == dans(30))
  precondition(!chrono(foyer, .petit).entrees.contains(dans(4)))
  foyer.pagesTicket = nil
  print("PASS: retour à la première page")
}
do {
  foyer.ticket = [ligne("Riz", nil)]
  foyer.ticketLe = dans(-60)
  precondition(chrono(foyer).entrees == [midi, dans(23 * 60)])
  foyer.ticketLe = dans(-24 * 60)
  precondition(chrono(foyer).entrees == [midi])
  // Une liste privée ne vieillit pas : son titre ne change jamais.
  foyer.ticketLe = dans(-60); foyer.ticketPartage = false
  precondition(chrono(foyer).entrees == [midi])
  foyer.ticketPartage = true
  print("PASS: passage à 24 heures")
}
do {
  precondition(chrono(foyer).relance == dans(30) && chrono(foyer, aJour: nil).relance == dans(30))
  precondition(chrono(foyer, aJour: false).relance == dans(15))
  _ = foyer.addFreeText("Sel", quantity: 1)
  precondition(chrono(foyer).relance == dans(15))
  print("PASS: relance à 15 ou 30 minutes")
}
do {
  let echec = chrono(nil, aJour: nil)
  precondition(echec.entrees == [midi] && echec.relance == dans(2))
  // Sans compte, la lecture a réussi : rien ne presse.
  precondition(chrono(TableeData(), aJour: nil).relance == dans(30))
  print("PASS: relance deux minutes après un échec")
}
