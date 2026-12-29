import Foundation
let old = Data(#"{"account":"a","pending":[{"id":"siri-old","name":"Lait","quantity":2,"source":"siri","createdAt":"2026-09-12"}]}"#.utf8)
var state = try JSONDecoder().decode(TableeData.self, from: old)
assert(state.pending.count == 1 && state.products == nil)
let product = TableeProduct(id:"milk", name:"Lait", detail:"1 L", imageURL:nil, inList:false)
state.syncProducts([product], imported:[])
try state.addProduct("milk", account:"a")
try state.addProduct("milk", account:"a")
assert(state.pending.count == 2 && state.pending.last?.productID == "milk")
let receipt = state.pending.last!.id
state.pending.removeAll { $0.id == receipt }
state.syncProducts([product], imported:[]) // stale app snapshot must preserve the added checkmark
assert(state.isAdded("milk"))
var selected = product; selected.inList = true
state.syncProducts([selected], imported:[receipt]); assert(state.isAdded("milk"))
state.syncProducts([product], imported:[receipt]); assert(!state.isAdded("milk"))
do { try state.addProduct("milk", account:"other"); fatalError("Wrong account accepted") } catch {}
let roundTrip = try JSONDecoder().decode(TableeData.self, from: JSONEncoder().encode(state))
assert(roundTrip.pending.first?.id == "siri-old")
print("PASS: legacy Siri inbox, product ID, double tap, stale snapshot, removal, account guard, persistence")

assert(roundTrip.kitchenRows.first?.siri == true)
state.acknowledge(["siri-old"])
assert(state.pending.isEmpty && state.kitchenRows.count == 1)
let milk = KitchenItem(id:"extra:siri-siri-old", name:"Lait", detail:"× 2", siri:true)
state.publishKitchen([milk], imported:["siri-old"])
assert(state.kitchenRows.count == 1 && state.awaitingSnapshot?.isEmpty == true)
state.publishKitchen([], imported:["siri-old"])
assert(state.kitchenRows.isEmpty)
state.account = nil
state.kitchen = [milk]
assert(state.kitchenRows.isEmpty)
print("PASS: kitchen receipt through acknowledgement, snapshot and logout")

var coffee = TableeData(account: "a")
let entry = VoiceEntry(id: "phrase:cafe", name: "café", members: [
  .init(id: "a", name: "Moulu"), .init(id: "b", name: "Capsules"), .init(id: "c", name: "Grains")
], synonyms: [])
coffee.addVoiceEntry(entry, quantity: 2)
let ids = Set(coffee.pending.map { $0.id })
assert(ids.count == 3 && coffee.pending.allSatisfy { $0.quantity == 2 })
assert(coffee.kitchenRows.count == 1 && coffee.kitchenRows.first?.name == "Café")
assert(coffee.kitchenRows.first?.detail == "3 références")
coffee.acknowledge(ids)
coffee = try JSONDecoder().decode(TableeData.self, from: JSONEncoder().encode(coffee))
assert(coffee.kitchenRows.first?.referenceCount == 3)
let rows = entry.members.map { KitchenItem(id: "produit:" + $0.id, name: $0.name, detail: "× 2", siri: true, groupLabel: entry.name) }
let other = KitchenItem(id: "produit:d", name: "Café soluble", detail: "× 1", siri: false)
coffee.publishKitchen(rows + [other], imported: [])
assert(coffee.kitchenRows.count == 2 && coffee.kitchenRows.first?.referenceCount == 3)
for n in (0...3).reversed() {
  coffee.publishKitchen(Array(rows.prefix(n)) + [other], imported: ids)
  assert(coffee.kitchenRows.last?.id == other.id)
  assert(coffee.kitchenRows.count == (n == 0 ? 1 : 2))
  if n > 0 { assert(coffee.kitchenRows.first?.referenceCount == n) }
  if n == 1 { assert(coffee.kitchenRows.first?.detail == "1 référence") }
}
print("PASS: grouped coffee before and after sync, partial purchases, unrelated coffee")

// Livraison directe : l'ajout reste visible jusqu'à la relecture de la liste du foyer.
var direct = TableeData(account: "a")
direct.syncProducts([product], imported: [])
try direct.addProduct("milk", account: "a")
let sent = direct.pending[0].id, moment = Date()
direct.deliver([sent, "inconnu"], at: moment)
direct = try JSONDecoder().decode(TableeData.self, from: JSONEncoder().encode(direct))
assert(direct.pending.isEmpty && direct.kitchenRows.count == 1 && direct.isAdded("milk"))
assert(direct.delivered?.count == 1)
assert(!direct.settle(before: moment.addingTimeInterval(-1)) && direct.kitchenRows.count == 1)
// Acheté sur le téléphone entre-temps : la ligne disparaît et le produit redevient proposable.
assert(direct.settle(before: moment.addingTimeInterval(1)))
assert(direct.kitchenRows.isEmpty && !direct.isAdded("milk") && direct.delivered?.isEmpty == true)
print("PASS: direct delivery, persistence, settlement after household read")
