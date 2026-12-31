import Foundation

var paris = Calendar(identifier: .gregorian)
paris.timeZone = TimeZone(identifier: "Europe/Paris")!
let formatIso = ISO8601DateFormatter()
func iso(_ date: Date) -> String { formatIso.string(from: date) }
/// Une heure de Paris, en décembre 2026 sauf mention contraire.
func le(_ jour: Int, _ heure: String, mois: Int = 12, annee: Int = 2026) -> Date {
  let hm = heure.split(separator: ":").map { Int($0)! }
  return paris.date(from: DateComponents(year: annee, month: mois, day: jour, hour: hm[0], minute: hm[1]))!
}
func ligne(_ nom: String, _ quand: Date? = nil, cle: String? = nil, rayon: String = "epicerie", icone: String = "autre") -> LigneTicket {
  LigneTicket(cle: cle ?? nom.lowercased(), nom: nom, rayon: rayon, icone: icone, ajouteLe: quand.map(iso))
}
func n(_ nombre: Int) -> [LigneTicket] { nombre == 0 ? [] : (1...nombre).map { ligne("Produit \($0)") } }
func depot(_ lignes: [LigneTicket], partage: Bool = true, nonSynchronise: Bool = false, luLe: Date? = nil) -> DepotTicket {
  DepotTicket(lignes: lignes, partage: partage, nonSynchronise: nonSynchronise, luLe: luLe.map { $0.timeIntervalSince1970 * 1000 })
}
func attente(_ id: String, _ nom: String, _ quand: Date, produit: String? = nil, court: String? = nil) -> TableeMissing {
  TableeMissing(id: id, name: nom, quantity: 1, source: "siri", createdAt: iso(quand), productID: produit, court: court)
}
func noms(_ data: TableeData) -> [String] { data.lignesTicket().map(\.nom) }
func cas(_ nom: String, _ corps: () throws -> Void) rethrows { try corps(); print("PASS: \(nom)") }

cas("libelles") {
  func libelle(_ heure: String, a maintenant: String = "19:00") -> String? { libelleAjout(le(30, heure), maintenant: le(30, maintenant), calendrier: paris) }
  func libelleHier(_ heure: String, a maintenant: String = "19:00") -> String? { libelleAjout(le(29, heure), maintenant: le(30, maintenant), calendrier: paris) }
  precondition(libelle("18:30") == "à l’instant")
  precondition(libelle("09:00") == "ce matin")
  precondition(libelle("12:00") == "cet après-midi")
  precondition(libelle("18:00", a: "20:00") == "ce soir")
  precondition(libelleHier("23:50", a: "00:10") == "à l’instant")
  precondition(libelleHier("23:50", a: "01:00") == "hier")
  precondition(libelleHier("10:00") == "hier")
  precondition(libelleAjout(le(28, "10:00"), maintenant: le(30, "19:00"), calendrier: paris) == nil)
  precondition(libelleAjout(nil, maintenant: le(30, "19:00"), calendrier: paris) == nil)
  // Une horloge en avance.
  precondition(libelle("20:00") == "à l’instant" && libelle("20:01") == nil)
}

cas("dates") {
  precondition(dateIso("2026-12-30T08:00:00.123Z") != nil && dateIso("2026-12-30T08:00:00Z") != nil && dateIso("demain") == nil)
  precondition(dateIso("2026-12-30T08:00:00Z") == le(30, "09:00") && dateIso(nil) == nil)
}

cas("changementsDeLibelle") {
  func changements(_ dates: [Date], a maintenant: Date) -> [Date] { changementsDeLibelle(dates, depuis: maintenant, calendrier: paris) }
  // « à l’instant », « ce soir », « hier », puis rien.
  precondition(changements([le(30, "18:30")], a: le(30, "19:00")) == [le(30, "19:30"), le(31, "00:00"), le(1, "00:00", mois: 1, annee: 2027)])
  // Encore « à l’instant » à minuit : rien ne change à cette heure-là.
  precondition(changements([le(30, "23:50")], a: le(30, "23:55")) == [le(31, "00:50"), le(1, "00:00", mois: 1, annee: 2027)])
  precondition(changements([le(30, "09:00"), le(30, "10:00")], a: le(30, "19:00")).count == 2)
  precondition(changements([le(20, "09:00")], a: le(30, "19:00")).isEmpty)
  // Une horloge en avance de deux heures : le libellé paraît une heure avant.
  precondition(changements([le(30, "21:00")], a: le(30, "19:00")).first == le(30, "20:00"))
  precondition(changements([le(31, "20:00")], a: le(30, "19:00")).allSatisfy { $0 <= le(1, "19:00", mois: 1, annee: 2027) })
  let beaucoup = changements((0..<59).map { le(30, "18:\($0)") }, a: le(30, "19:00"))
  precondition(beaucoup.count == 40 && beaucoup == beaucoup.sorted() && beaucoup.first == le(30, "19:01"))
}

func page(_ lignes: [LigneTicket], _ format: FormatTicket, _ page: Int = 1) -> PageTicket { decouper(lignes, format: format, page: page) }
/// « # » devant un titre de rayon, les colonnes séparées par « | ».
func plan(_ p: PageTicket) -> String {
  p.colonnes.map { $0.map { rang in if case .rayon(let r) = rang { return "#" + r.titre }; if case .produit(let l) = rang { return l.nom }; return "" }.joined(separator: ",") }.joined(separator: "|")
}
cas("pages") {
  precondition(page(n(23), .moyen).pages == 4 && page(n(23), .moyen, 2).lignes.first?.nom == "Produit 7" && page(n(23), .moyen, 4).lignes.count == 5)
  precondition(plan(page(n(5), .moyen)) == "Produit 1,Produit 2,Produit 3|Produit 4,Produit 5")
  precondition(plan(page(n(3), .moyen)) == "Produit 1,Produit 2,Produit 3")
  precondition(page(n(23), .moyen, 5).lignes.isEmpty && page(n(23), .moyen, 5).page == 5)
  precondition(page(n(23), .petit).pages == 8 && page(n(23), .petit, 8).lignes.map(\.nom) == ["Produit 22", "Produit 23"])
  precondition(page(n(60), .verrouille).lignes.count == 3 && page([], .moyen).pages == 1 && page([], .moyen).lignes.isEmpty)
  precondition(page(n(23), .moyen, 0).page == 1)
  // Chaque produit est sur une page et une seule, quel que soit le format.
  let rayons = ["epicerie", "pls", "maison", "fruits_legumes", "surgeles", "boissons", "charcuterie", "autre", "inconnu", "droguerie", "parfumerie"]
  let melange = (1...97).map { ligne("Produit \($0)", rayon: rayons[$0 % rayons.count]) }
  for format in [FormatTicket.petit, .moyen, .grand, .tresGrand] {
    let vus = (1...page(melange, format).pages).flatMap { page(melange, format, $0).lignes.map(\.cle) }
    precondition(vus.count == 97 && Set(vus).count == 97)
  }
}

cas("rayons") {
  let liste = [ligne("Riz"), ligne("Lait", rayon: "pls"), ligne("Pommes", rayon: "fruits_legumes"), ligne("Œufs", rayon: "charcuterie", icone: "oeuf"), ligne("Poulet", rayon: "charcuterie")]
  // L'ordre reçu est gardé dans un rayon ; les œufs sont au frais.
  precondition(plan(page(liste, .grand)) == "#Fruits et légumes,Pommes,#Frais,Lait,Œufs,#Viande et poisson,Poulet,#Épicerie,Riz")
  precondition(plan(page(liste, .moyen)) == "Riz,Lait,Pommes|Œufs,Poulet")
  // Un rayon coupé répète son titre ; une page n'en porte jamais un seul au bas.
  precondition(plan(page(n(9), .grand)) == "#Épicerie,Produit 1,Produit 2,Produit 3,Produit 4,Produit 5,Produit 6,Produit 7")
  precondition(plan(page(n(9), .grand, 2)) == "#Épicerie,Produit 8,Produit 9")
  precondition(plan(page(n(9), .tresGrand)).hasSuffix("|#Épicerie,Produit 8,Produit 9") && page(n(9), .tresGrand).pages == 1)
  let bord = n(7) + [ligne("Savon", rayon: "parfumerie")]
  precondition(page(bord, .grand).pages == 2 && plan(page(bord, .grand, 2)) == "#Maison et hygiène,Savon")
}

cas("flèches") {
  var data = TableeData(account: "a")
  data.ticket = n(23)
  let t = le(30, "12:00")
  func vue(_ format: FormatTicket, _ depart: Int, _ date: Date) -> Int { data.pageAffichee(format, depart: depart, le: date) }
  precondition(vue(.moyen, 2, t) == 2 && vue(.grand, 3, t) == 1)
  data.tourner(.moyen, depart: 1, page: 3, le: t)
  // Un autre format, ou un autre exemplaire de la pile, ne bouge pas.
  precondition(vue(.moyen, 1, t) == 3 && vue(.moyen, 2, t) == 2 && vue(.petit, 1, t) == 1)
  // Cinq minutes plus tard, les derniers ajouts reviennent.
  precondition(vue(.moyen, 1, t.addingTimeInterval(299)) == 3 && vue(.moyen, 1, t.addingTimeInterval(300)) == 1)
  // Une horloge reculée ne bloque pas la page.
  precondition(vue(.moyen, 1, t.addingTimeInterval(-60)) == 1)
  // La liste a raccourci : on montre la dernière page, pas une page vide.
  data.ticket = n(8)
  precondition(vue(.moyen, 1, t) == 2)
  precondition(data.vientDeTourner(.moyen, depart: 1, le: t.addingTimeInterval(1)) && !data.vientDeTourner(.moyen, depart: 1, le: t.addingTimeInterval(20)) && !data.vientDeTourner(.moyen, depart: 1, le: t.addingTimeInterval(-20)))
  // Un autre ticket rechargé au même moment lit quand même le foyer.
  precondition(!data.vientDeTourner(.grand, depart: 1, le: t) && !data.vientDeTourner(.moyen, depart: 2, le: t))
}

try cas("ancienFichier") {
  let brut = Data(#"{"account":"a","pending":[],"kitchen":[{"id":"produit:1","name":"Lait demi-écrémé Lactel 1 L","detail":"× 2","siri":false},{"id":"produit:2","name":"Café moulu","detail":"× 1","siri":true,"groupLabel":"café"},{"id":"produit:3","name":"Café en grains","detail":"× 1","siri":true,"groupLabel":"café"}]}"#.utf8)
  let data = try JSONDecoder().decode(TableeData.self, from: brut)
  precondition(noms(data) == ["Lait demi-écrémé Lactel 1 L", "Café"])
  precondition(data.lignesTicket().allSatisfy { $0.rayon == "autre" && $0.ajouteLe == nil })
  precondition(data.titreTicket(maintenant: le(30, "19:00"), calendrier: paris) == "À acheter")
}

try cas("depot") {
  // La forme exacte que WidgetSync.tsx envoie.
  let brut = Data(#"{"lignes":[{"cle":"cafe","nom":"Café","rayon":"epicerie","icone":"cafe","ajouteLe":"2026-12-30T08:00:00Z"},{"cle":"lait","nom":"Lait","rayon":"pls","icone":"lait"}],"partage":true,"nonSynchronise":false,"luLe":1798614000123}"#.utf8)
  var data = TableeData(account: "a")
  data.deposerTicket(try JSONDecoder().decode(DepotTicket.self, from: brut), le: le(30, "19:00"))
  data = try JSONDecoder().decode(TableeData.self, from: JSONEncoder().encode(data))
  precondition(noms(data) == ["Café", "Lait"] && data.lignesTicket()[1].icone == "lait")
  precondition(data.ticketPartage == true && data.nonSynchronise == false && data.deposeLe == le(30, "19:00"))
  precondition(abs(data.ticketLe!.timeIntervalSince1970 - 1798614000.123) < 0.001)
  // Aucune lecture du foyer depuis l'ouverture de l'app : la copie n'est pas plus fraîche.
  let avant = data.ticketLe
  data.deposerTicket(depot(n(1)), le: le(31, "19:00"))
  precondition(data.ticketLe == avant && noms(data) == ["Produit 1"])
  // Sans partage, l'app fait foi.
  data.deposerTicket(depot(n(1), partage: false), le: le(31, "20:00"))
  precondition(data.ticketLe == le(31, "20:00"))
  // Un ticket vide ne ramène pas l'ancienne liste.
  data.kitchen = [KitchenItem(id: "produit:1", name: "Lait", detail: "× 1", siri: false)]
  data.deposerTicket(depot([]), le: le(31, "21:00"))
  precondition(noms(data).isEmpty)
}

cas("ticketEnRetard") {
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait")], luLe: le(30, "08:00")), le: le(30, "08:00"))
  precondition(!data.recevoirTicket([ligne("Café")], aJour: false, lectureDebutee: le(30, "09:00")))
  precondition(noms(data) == ["Lait"] && data.ticketLe == le(30, "08:00"))
  precondition(data.recevoirTicket([ligne("Café")], aJour: true, lectureDebutee: le(30, "09:00")))
  precondition(noms(data) == ["Café"] && data.ticketLe == le(30, "09:00"))
}

cas("modificationsLocales") {
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait")], nonSynchronise: true), le: le(30, "08:00"))
  data.pending = [attente("1", "Café", le(30, "08:30"))]
  data.deliver(["1"], at: le(30, "08:31"))
  precondition(!data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: le(30, "09:00")))
  // La copie gardée ignore cet ajout livré : il doit rester affiché.
  precondition(noms(data) == ["Café", "Lait"])
  data.deposerTicket(depot([ligne("Lait")]), le: le(30, "09:05"))
  precondition(data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: le(30, "09:10")) && noms(data) == ["Pain"])
}

cas("lectureAnterieureAuDepot") {
  var data = TableeData(account: "a")
  data.pending = [attente("1", "Café", le(30, "08:30"))]
  data.deliver(["1"], at: le(30, "08:31"))
  let debut = le(30, "09:00")
  data.deposerTicket(depot([ligne("Lait")]), le: debut.addingTimeInterval(1))
  precondition(!data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: debut))
  precondition(noms(data) == ["Café", "Lait"])
}

cas("lecturesCroisees") {
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait")], luLe: le(30, "07:59")), le: le(30, "08:00"))
  // Une première lecture commence, puis « Café » est livré et lu par une seconde, qui finit avant elle.
  let ancienne = le(30, "09:00"), recente = le(30, "09:02")
  data.pending = [attente("1", "Café", le(30, "08:30"))]
  data.deliver(["1"], at: le(30, "09:01"))
  precondition(data.recevoirTicket([ligne("Café"), ligne("Lait")], aJour: true, lectureDebutee: recente))
  precondition(!data.recevoirTicket([ligne("Lait")], aJour: true, lectureDebutee: ancienne))
  precondition(noms(data) == ["Café", "Lait"] && data.ticketLe == recente)
  precondition(data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: le(30, "09:03")) && noms(data) == ["Pain"])
}

cas("horlogeReculee") {
  // Dépôt et lecture faits avec une horloge en avance d'un jour, remise à l'heure depuis.
  let maintenant = le(30, "09:01"), debut = le(30, "09:00")
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait")], luLe: le(31, "08:59")), le: le(31, "09:00"))
  precondition(data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: debut, maintenant: maintenant))
  precondition(noms(data) == ["Pain"] && data.ticketLe == debut)
  // La date est redevenue juste : une lecture plus ancienne est de nouveau refusée.
  precondition(!data.recevoirTicket([ligne("Riz")], aJour: true, lectureDebutee: le(30, "08:59"), maintenant: maintenant))
}

cas("lignesChangees") {
  var data = TableeData(account: "a")
  func change(_ lignes: [LigneTicket], _ heure: String, aJour: Bool = true) -> Bool {
    let avant = data.ticket
    _ = data.recevoirTicket(lignes, aJour: aJour, lectureDebutee: le(30, heure))
    return data.lignesChangees(depuis: avant)
  }
  precondition(change([ligne("Lait")], "09:00"))
  // Les autres pages relisent la même liste : aucune ne relance.
  precondition(!change([ligne("Lait")], "09:01") && !change([ligne("Lait")], "09:02"))
  precondition(change([ligne("Lait", le(30, "08:00"))], "09:03") && !change([ligne("Lait", le(30, "08:00"))], "09:04"))
  // Une lecture refusée ne change rien.
  precondition(!change([ligne("Pain")], "09:05", aJour: false) && !change([ligne("Pain")], "09:00"))
  precondition(change([], "09:06") && !change([], "09:07"))
  // Après un dépôt de l'app, une réponse identique ne relance pas non plus.
  data.deposerTicket(depot([ligne("Riz")]), le: le(30, "09:08"))
  precondition(!change([ligne("Riz")], "09:09"))
}

try cas("reponseDeLireTicket") {
  func lire(_ texte: String) throws -> LectureTicket { try JSONDecoder().decode(LectureTicket.self, from: Data(texte.utf8)) }
  let lu = try lire(#"{"aJour": true, "lignes": [{"cle": "produit:2", "nom": "Lait", "icone": "lait", "rayon": "pls", "ajouteLe": "2026-12-30T08:00:00Z"}, {"cle": "riz", "nom": "Riz", "icone": "riz", "rayon": "epicerie"}], "revision": "5f0c7c1e-6a0e-4b59-9d0a-0f2b8f2f7a11"}"#)
  precondition(lu.aJour && lu.lignes.map(\.nom) == ["Lait", "Riz"] && lu.lignes[1].ajouteLe == nil)
  // Un foyer qui n'a encore ni liste ni ticket.
  let vide = try lire(#"{"aJour": false, "lignes": [], "revision": null}"#)
  precondition(!vide.aJour && vide.lignes.isEmpty)
}

cas("icones") {
  func habille(_ gardee: LigneTicket, _ autre: LigneTicket) -> [String] {
    var data = TableeData(account: "a")
    data.ticket = [gardee, autre]
    return data.lignesTicket().flatMap { [$0.rayon, $0.icone] }
  }
  let bougie = ligne("Bougies", le(30, "09:00"), cle: "1", rayon: "autre", icone: "bougie")
  precondition(habille(bougie, ligne("bougies", cle: "2", rayon: "autre")) == ["autre", "bougie"])
  precondition(habille(bougie, ligne("bougies", cle: "2", rayon: "maison")) == ["maison", "bougie"])
}

cas("surcouche") {
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait", le(30, "12:00")), ligne("Œufs", rayon: "pls", icone: "oeuf")]), le: le(30, "12:00"))
  data.pending = [attente("1", "oeufs", le(30, "18:00"))]
  precondition(noms(data) == ["Oeufs", "Lait"])
  // Le rayon connu du ticket habille l'ajout dicté.
  precondition(data.lignesTicket()[0].icone == "oeuf" && data.lignesTicket()[0].rayon == "pls")
  data.pending = [attente("2", "Café", le(30, "18:00"))]
  data.deposerTicket(depot([ligne("CAFE", le(30, "17:00")), ligne("Lait", le(30, "12:00"))]), le: le(30, "18:00"))
  precondition(noms(data) == ["Café", "Lait"] && dateIso(data.lignesTicket()[0].ajouteLe) == le(30, "18:00"))
  // Même produit sous deux noms : la clé suffit.
  data.deposerTicket(depot([ligne("Capsules", cle: "produit:9")]), le: le(30, "18:00"))
  data.pending = [attente("2", "Café Lungo x10", le(30, "18:00"), produit: "9", court: "Café")]
  precondition(noms(data) == ["Café"])

  for contenu in [[ligne("Café", le(30, "18:00"))], [ligne("Pain")]] {
    var copie = data
    copie.deliver(["2"], at: le(30, "18:01"))
    precondition(copie.recevoirTicket([ligne("Lait")], aJour: true, lectureDebutee: le(30, "18:00")))
    precondition(noms(copie) == ["Café", "Lait"])
    precondition(copie.recevoirTicket(contenu, aJour: true, lectureDebutee: le(30, "18:02")))
    precondition(noms(copie) == contenu.map(\.nom))
  }
  // Pas encore livré : aucune lecture ne l'efface.
  precondition(data.recevoirTicket([ligne("Pain")], aJour: true, lectureDebutee: le(30, "19:00")) && noms(data) == ["Café", "Pain"])
}

cas("ajoutLivreTard") {
  var data = TableeData(account: "a")
  data.deposerTicket(depot([ligne("Lait", le(30, "12:00")), ligne("Pain"), ligne("Riz")]), le: le(30, "12:00"))
  data.pending = [attente("1", "Café", le(30, "08:00"))]
  precondition(noms(data) == ["Lait", "Café", "Pain", "Riz"])
}

cas("groupe") {
  var data = TableeData(account: "a")
  let cafe = VoiceEntry(id: "phrase:cafe", name: "café", members: [
    .init(id: "1", name: "Moulu"), .init(id: "2", name: "Capsules"), .init(id: "3", name: "Grains"),
  ], synonyms: [])
  data.addVoiceEntry(cafe, quantity: 1)
  precondition(data.pending.count == 3 && noms(data) == ["Café"])
}

try cas("champsDesAjouts") {
  let brut = Data(#"{"voice":[{"id":"mot:cafe","name":"café","members":[{"id":"1","name":"Café Lungo x10"}],"synonyms":[],"court":"Café","icone":"cafe","rayon":"epicerie"},{"id":"libre:pain","name":"pain","members":[],"synonyms":[],"court":"Pain","icone":"pain","rayon":"epicerie"}],"products":[{"id":"2","name":"Lait UHT 1 L","detail":"1 L","inList":false,"court":"Lait","icone":"lait","rayon":"pls"}],"account":"a","pending":[]}"#.utf8)
  var data = try JSONDecoder().decode(TableeData.self, from: brut)
  data.addVoiceEntry(data.voiceEntries[0], quantity: 1)
  let pain = data.addFreeText("pain", quantity: 2), inconnu = data.addFreeText("bougies", quantity: 1)
  try data.addProduct("2", account: "a")
  data = try JSONDecoder().decode(TableeData.self, from: JSONEncoder().encode(data))
  precondition(data.pending.map(\.court) == ["Café", "Pain", nil, "Lait"])
  precondition(data.pending.map(\.icone) == ["cafe", "pain", nil, "lait"])
  precondition(data.pending.map(\.rayon) == ["epicerie", "epicerie", nil, "pls"])
  precondition(data.pending[1].id == pain && data.pending[1].quantity == 2 && data.pending[2].id == inconnu)
  precondition(Set(noms(data)) == ["Café", "Pain", "Bougies", "Lait"])
}

try cas("essentiels") {
  // Ajouté depuis « Les essentiels », puis lu sur le ticket sans que l'app soit ouverte.
  var data = TableeData(account: "a")
  data.products = [TableeProduct(id: "2", name: "Lait UHT 1 L", detail: "1 L", imageURL: nil, inList: false, court: "Lait")]
  try data.addProduct("2", account: "a")
  data.deliver([data.pending[0].id], at: le(30, "18:01"))
  var achete = data, pose = data
  precondition(data.recevoirTicket([ligne("Lait")], aJour: true, lectureDebutee: le(30, "18:02")) && data.isAdded("2"))
  precondition(achete.recevoirTicket([], aJour: true, lectureDebutee: le(30, "18:02")) && !achete.isAdded("2"))
  // Une ligne posée par le serveur se reconnaît à sa clé, même sous un autre nom.
  precondition(pose.recevoirTicket([ligne("Lait demi-écrémé", cle: "produit:2")], aJour: true, lectureDebutee: le(30, "18:02")) && pose.isAdded("2"))
}

cas("perime") {
  var data = TableeData(account: "a")
  func titre(_ maintenant: Date) -> String { data.titreTicket(maintenant: maintenant, calendrier: paris) }
  data.deposerTicket(depot(n(1), luLe: le(28, "10:00")), le: le(30, "19:00"))
  precondition(titre(le(29, "09:59")) == "À acheter")
  precondition(titre(le(29, "10:00")) == "Liste du 28 décembre")
  data.deposerTicket(depot(n(1), luLe: le(1, "10:00")), le: le(1, "10:00"))
  precondition(titre(le(5, "10:00")) == "Liste du 1er décembre")
  data.deposerTicket(depot(n(1), partage: false), le: le(28, "10:00"))
  precondition(titre(le(30, "19:00")) == "À acheter")
}

cas("deconnecte") {
  var data = TableeData()
  data.ticket = n(3)
  data.pending = [attente("1", "Café", le(30, "08:00"))]
  precondition(data.lignesTicket().isEmpty)
}
