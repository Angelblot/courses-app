import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listeMaison } from './liste-maison.ts';
import { construireItems } from './consolidation.ts';
const base={selectedRecipes:{r:1},quotidien:{},quotidienQty:{},extras:[],choixProduits:{},drives:['carrefour'],ligneQuantites:{},lignePossedees:{}};
const produits=[{id:'p1',name:'Lait A',unit:'unité',volume_ml:1000,product_type:'lait',ean13:'1234567890123',category:'pls'},{id:'p2',name:'Lait B',unit:'unité',volume_ml:500,product_type:'lait',ean13:'3210987654321',category:'pls'}];
const recettes=[{id:'r',name:'Crêpes',ingredients:[{name:'Lait',unit:'ml',quantity_per_serving:600,product_id:'p1',rayon:'pls'}]}];
test('une recette seule compose la liste et utilise le conditionnement lié',()=>{const l=listeMaison(base,recettes,produits);assert.equal(l.length,1);assert.equal(l[0].totalQuantity,1);assert.equal(l[0].ean13,produits[0].ean13);});
test('le remplacement affiché porte son EAN et sa quantité dans le travail Chrome',()=>{const before=listeMaison(base,recettes,produits);const e={...base,choixProduits:{[before[0].choixKey]:'p2'}};const sent=construireItems(listeMaison(e,recettes,produits));assert.equal(sent[0].product_id,'p2');assert.equal(sent[0].quantity,2);assert.equal(sent[0].ean13,produits[1].ean13);});
test('déjà chez moi reste visible mais est exclu de l’envoi',()=>{const l=listeMaison({...base,lignePossedees:{'produit:p1':true}},recettes,produits);assert.equal(l[0].owned,true);assert.equal(construireItems(l.filter(l=>!l.owned)).length,0);});
test('le quotidien ne supprime pas un besoin recette plus important',()=>{const l=listeMaison({...base,selectedRecipes:{r:4},quotidien:{p1:'needed'},quotidienQty:{p1:1}},recettes,produits);assert.equal(l.length,1);assert.equal(l[0].totalQuantity,3);});
test('les kg et g sont additionnés avant arrondi au paquet',()=>{const rec=[{id:'r',name:'Deux préparations',ingredients:[{name:'Pommes de terre',unit:'kg',quantity_per_serving:.4,rayon:'fruits_legumes'},{name:'Pommes de terre',unit:'g',quantity_per_serving:100,rayon:'fruits_legumes'}]}];const p=[{id:'p',name:'Pommes de terre',unit:'unité',grammage_g:500}];const l=listeMaison(base,rec,p);assert.equal(l.length,1);assert.equal(l[0].totalQuantity,1);});
test('conditionnement inconnu bloque au lieu d’envoyer 600 articles',()=>{const l=listeMaison(base,recettes,[]);assert.equal(l[0].aPreciser,true);assert.equal(l[0].totalQuantity,1);const confirme=listeMaison({...base,ligneQuantites:{[l[0].key]:2}},recettes,[]);assert.equal(confirme[0].aPreciser,false);assert.equal(confirme[0].unit,'unité');assert.equal(confirme[0].totalQuantity,2);});
test('le brouillon sérialisé conserve portions, choix, possessions et quantités',()=>{const e={...base,lignePossedees:{'produit:p1':true},ligneQuantites:{'produit:p1':4}};assert.deepEqual(listeMaison(JSON.parse(JSON.stringify(e)),recettes,produits),listeMaison(e,recettes,produits));});
test('une suppression et un ajout manuel sont reflétés dans le même calcul',()=>{const e={...base,ligneQuantites:{'produit:p1':0},extras:[{id:'x',name:'Pain',quantity:2,unit:'unité',rayon:'epicerie'}]};const l=listeMaison(e,recettes,produits);assert.equal(l.length,1);assert.equal(l[0].name,'Pain');assert.equal(l[0].totalQuantity,2);});
test('une cuillère sans conditionnement connu vaut un article, sans bloquer l’envoi',()=>{const rec=[{id:'r',name:'Tsukune',ingredients:[{name:'Sauce soja',unit:'cuillère à soupe',quantity_per_serving:2,rayon:'epicerie'},{name:'Sel',unit:'pincée',quantity_per_serving:1,rayon:'epicerie'}]}];const l=listeMaison({...base,selectedRecipes:{r:2}},rec,[]);assert.equal(l.length,2);for(const x of l){assert.equal(x.aPreciser,false);assert.equal(x.totalQuantity,1);}assert.equal(l.find(x=>x.name==='Sauce soja').besoin,'4 cuillère à soupe pour les recettes');});

test('un ingrédient déjà en cuisine ne retire pas celui du second repas',async()=>{
 const {pantryKey,mealDelta}=await import('./liste-maison.ts');
 const recipe={...recettes[0],ingredients:[{...recettes[0].ingredients[0],id:'milk'}]};
 const other={...recipe,id:'other'};
 const stock={[pantryKey('other','milk')]:true};
 assert.equal(mealDelta(base,[recipe],produits,other,1,{}).length,1);
 assert.equal(mealDelta(base,[recipe],produits,other,1,stock).length,0);
 const lines=listeMaison({...base,selectedRecipes:{r:1,other:1},lignePossedees:stock},[recipe,other],produits);
 assert.equal(lines[0].totalQuantity,1);
 assert.equal(lines[0].sources.length,1);
});
test('le compteur manuel respecte les nouveaux besoins après changement de portions',()=>{
 const line=listeMaison(base,recettes,produits)[0];
 const adjusted={...base,ligneQuantites:{[line.quantityKey]:3}};
 assert.equal(listeMaison(adjusted,recettes,produits)[0].totalQuantity,3);
 assert.equal(listeMaison({...adjusted,selectedRecipes:{r:2}},recettes,produits)[0].totalQuantity,2);
 assert.equal(listeMaison({...adjusted,ligneQuantites:{...adjusted.ligneQuantites,[line.key]:0}},recettes,produits).length,0);
});
