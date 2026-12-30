import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manquesDuBrouillon, manquesAPreciser, pointsAPreciser, doublonsPossibles, instantaneHabitude, restaurerHabitude, resumeBilan, lignesSimilaires, abandonner, cleDistinct, etapeDeReprise } from './session-courses.ts';
import {listeMaison,retirerLigne} from './liste-maison.ts';
import { importerAjouts } from './widget-products.ts';
const base={selectedRecipes:{},quotidien:{},quotidienQty:{},extras:[],choixProduits:{},drives:[],ligneQuantites:{},lignePossedees:{}};
const p={id:'11111111-1111-4111-8111-111111111111',name:'Pommes de terre',unit:'unité',grammage_g:1000,ean13:'1234567890123',category:'fruits_legumes'};
test('migration garde les manques historiques sans inventer une provenance widget',()=>{
 const e={...base,quotidien:{p:'needed',h:'needed'},habitudesVues:{h:true},extras:[{id:'siri-a',name:'Pain',quantity:1}]};
 assert.deepEqual(Object.keys(manquesDuBrouillon(e)),['produit:p','extra:siri-a']);
 assert.equal(manquesDuBrouillon(e)['produit:p'].source,'precedent');
 assert.deepEqual(manquesAPreciser({...e,ligneQuantites:{'produit:p':0}},[]).map(([k])=>k),['extra:siri-a']);
});
test('un produit du catalogue arrivé par le widget est prêt sans validation',()=>{
 const key=`produit:${p.id}`,e={...base,sessionEtape:'recap',manques:{[key]:{name:p.name,source:'widget',valide:true}}};
 const next=importerAjouts(e,[{id:'new',name:p.name,source:'widget',productID:p.id,quantity:1,createdAt:'2026-09-14'}]);
 assert.equal(next.sessionEtape,'recap');assert.equal(manquesAPreciser(next,[p.id]).length,0);
});
test('seuls un libellé libre et un produit sorti du catalogue restent à préciser',()=>{
 const e={...base,quotidien:{ok:'needed',parti:'needed'},manques:{'produit:ok':{name:'Œufs',source:'widget'},'produit:parti':{name:'Lait',source:'siri'},'extra:x':{name:'lessive',source:'manuel'}},extras:[{id:'x',name:'lessive',quantity:1}]};
 assert.deepEqual(manquesAPreciser(e,['ok']).map(([k])=>k),['produit:parti','extra:x']);
 const valide={...e,manques:{...e.manques,'extra:x':{name:'lessive',source:'manuel',valide:true}}};
 assert.deepEqual(manquesAPreciser(valide,['ok']).map(([k])=>k),['produit:parti']);
});
test('recette, widget et ajout au même nom ne créent qu’une ligne avec toutes les origines',()=>{
 const e={...base,selectedRecipes:{r:2},quotidien:{[p.id]:'needed'},quotidienQty:{[p.id]:2},manques:{[`produit:${p.id}`]:{name:p.name,source:'widget'}},extras:[{id:'x',name:'  Pommes de terre ',quantity:1,unit:'unité',rayon:'fruits_legumes'}]};
 const recettes=[{id:'r',name:'Gratin',ingredients:[{name:p.name,product_id:p.id,unit:'g',quantity_per_serving:300,rayon:'fruits_legumes'}]}];
 const lines=listeMaison(e,recettes,[p]);assert.equal(lines.length,1);assert.equal(lines[0].totalQuantity,2);
 assert.deepEqual(lines[0].sources.map(s=>s.label),['Gratin','Widget','Noté']);
});
test('les formats différents restent distincts et les doublons possibles nécessitent une décision',()=>{
 const e={...base,quotidien:{[p.id]:'needed'},extras:[{id:'x',name:'Pommes de terre bio',quantity:500,unit:'g',rayon:'fruits_legumes'}]};
 const lines=listeMaison(e,[],[p]),pairs=doublonsPossibles(lines);assert.equal(lines.length,2);assert.equal(pairs.length,1);
 assert.equal(doublonsPossibles(lines,[pairs[0].id]).length,0);
 assert.equal(doublonsPossibles(lines.map(l=>({...l,totalQuantity:l.totalQuantity+1})),[pairs[0].id]).length,1);
});
test('un manque déjà possédé ou retiré ne bloque pas la suite',()=>{
 const e={...base,quotidien:{p:'needed'},manques:{'produit:p':{name:'Pain',source:'widget'}},lignePossedees:{'produit:p':true}};
 assert.equal(manquesAPreciser(e,[]).length,0);
});
test('retirer une ligne fusionnée ne fait pas réapparaître son ajout manuel',()=>{
 const e={...base,quotidien:{[p.id]:'needed'},extras:[{id:'x',name:p.name,quantity:1,unit:'unité',rayon:'fruits_legumes'}]};
 const lines=listeMaison(e,[],[p]);assert.equal(lines.length,1);
 assert.deepEqual(listeMaison(retirerLigne(e,lines[0]),[],[p]),[]);
});
test('annuler une décision Habitudes rend exactement l’état d’avant',()=>{
 const e={...base,quotidien:{o:'needed'},quotidienQty:{o:3},habitudesVues:{}};
 const avant=instantaneHabitude(e,'o');
 const apres={...e,habitudesVues:{o:true},quotidien:{o:'have'},quotidienQty:{o:1},ligneQuantites:{'produit:o':1},lignePossedees:{'produit:o':true}};
 assert.deepEqual(restaurerHabitude(apres,'o',avant),{...e,habitudesVues:{}});
});
test('le résumé du bilan compte repas, manques, habitudes et extras',()=>{
 const e={...base,selectedRecipes:{a:2,b:4},quotidien:{m:'needed',h:'needed',x:'have'},habitudesVues:{h:true,x:true},manques:{'produit:m':{name:'M',source:'widget'},'extra:s':{name:'S',source:'siri'}},extras:[{id:'s',name:'S',quantity:1},{id:'z',name:'Z',quantity:1}]};
 assert.deepEqual(resumeBilan(e),['2 repas','2 manques','1 habitude','1 extra']);
 assert.deepEqual(resumeBilan(base),[]);
});
test('le résumé du bilan ignore les lignes retirées ou déjà possédées',()=>{
 const e={...base,manques:{},quotidien:{h:'needed'},habitudesVues:{h:true},extras:[{id:'z',name:'Z',quantity:1},{id:'y',name:'Y',quantity:1}],ligneQuantites:{'extra:z':0},lignePossedees:{'produit:h':true}};
 assert.deepEqual(resumeBilan(e),['1 extra']);
});
test('une ligne proche est retrouvée pendant la saisie d’un extra',()=>{
 const l=(key,name,owned=false)=>({key,name,owned,unit:'unité',totalQuantity:2,sources:[],rayon:'autre',product_id:null,ean13:null,aPreciser:false,candidats:[]});
 const lignes=[l('produit:p','Pommes de terre'),l('produit:o','Oignons jaunes'),l('extra:x','Pommes de terre nouvelles',true)];
 assert.deepEqual(lignesSimilaires('Pommes de terre bio',lignes).map(x=>x.key),['produit:p']);
 assert.deepEqual(lignesSimilaires('oignon',lignes).map(x=>x.key),['produit:o']);
 assert.deepEqual(lignesSimilaires('Lait',lignes),[]);
 assert.deepEqual(lignesSimilaires('po',lignes),[]);
});
test('abandonner des courses garde les manques notés et efface le reste',()=>{
 const e={...base,sessionEtape:'recap',selectedRecipes:{r:2},quotidien:{m:'needed',h:'needed'},quotidienQty:{m:2,h:1},habitudesVues:{h:true},
  manques:{'produit:m':{name:'M',source:'widget',valide:true},'extra:s':{name:'S',source:'siri'}},extras:[{id:'s',name:'S',quantity:1},{id:'z',name:'Z',quantity:1}],
  ligneQuantites:{'produit:h':3},lignePossedees:{'produit:m':false},doublonsValides:['d'],importsExternes:['i'],extrasFrequents:{z:{name:'Z',count:2}},drives:['leclerc'],choixProduits:{g:'p'}};
 const a=abandonner(e);
 assert.equal(a.sessionEtape,undefined);
 assert.deepEqual(a.selectedRecipes,{});assert.deepEqual(a.quotidien,{m:'needed'});assert.deepEqual(a.quotidienQty,{m:2});
 assert.deepEqual(a.extras.map(x=>x.id),['s']);assert.deepEqual(Object.keys(a.manques),['produit:m','extra:s']);
 assert.deepEqual([a.habitudesVues,a.ligneQuantites,a.lignePossedees,a.doublonsValides,a.choixProduits],[{},{},{},[],{}]);
 assert.deepEqual([a.importsExternes,a.extrasFrequents,a.drives],[['i'],{z:{name:'Z',count:2}},['leclerc']]);
});
test('un produit noté « à part » ne revient pas comme doublon, même si les quantités changent',()=>{
 const e={...base,quotidien:{[p.id]:'needed'},extras:[{id:'x',name:'Pommes de terre bio',quantity:1,unit:'unité',rayon:'fruits_legumes'}]};
 const lines=listeMaison(e,[],[p]);
 assert.equal(doublonsPossibles(lines,[],[cleDistinct('Pommes de terre','Pommes de terre bio')]).length,0);
 assert.equal(doublonsPossibles(lines.map(l=>({...l,totalQuantity:l.totalQuantity+3})),[],[cleDistinct('pommes de terre bio','POMMES DE TERRE')]).length,0);
 assert.equal(doublonsPossibles(lines,[],[]).length,1);
});
test('un brouillon arrêté sur une ancienne étape reprend au bilan',()=>{
 assert.equal(etapeDeReprise('recettes'),'recettes');assert.equal(etapeDeReprise('recap'),'recap');
 for(const v of ['manques','habitudes','exceptions'])assert.equal(etapeDeReprise(v),'recap');
 assert.equal(etapeDeReprise(undefined),undefined);assert.equal(etapeDeReprise('inconnue'),undefined);
});

test('produitsProches : type ou mot du libellé, sans faux voisin', async () => {
 const { produitsProches } = await import('./session-courses.ts');
 const produits = [{ name: 'Lessive liquide Le Chat' }, { name: 'Lessives capsules' }, { name: 'Liquide vaisselle' }, { name: 'Pommes de terre', product_type: 'pomme_de_terre' }];
 assert.deepEqual(produitsProches('lessive', produits).map(p => p.name), ['Lessive liquide Le Chat', 'Lessives capsules']);
 assert.deepEqual(produitsProches('Lessive', produits, 1).length, 1);
 assert.deepEqual(produitsProches('xy', produits), []);
 assert.deepEqual(produitsProches('ananas', produits), []);
});

test('deux noms ne sont pas des doublons pour leur seul premier mot',()=>{
 const l=(key,name)=>({key,name,product_id:null,ean13:null,totalQuantity:1,unit:'unité',owned:false,sources:[]});
 assert.equal(doublonsPossibles([l('extra:a','Papier aluminium'),l('extra:b','Papier film')]).length,0);
 assert.equal(doublonsPossibles([l('extra:a','Lait'),l('extra:b','Lait demi-écrémé bio')]).length,1);
});
test('deux produits choisis ne sont jamais un doublon ; une note en texte libre à côté, si',()=>{
 const l=(key,name,id,label)=>({key,name,unit:'unité',totalQuantity:1,product_id:id,ean13:null,rayon:'epicerie',sources:[{type:'quotidien',label,qty:1}],owned:false,aPreciser:false,candidats:[]});
 const bjorg=l('produit:a','Céréales Croustillant Bjorg','a','Habitudes'),lion=l('produit:b','Céréales Lion Nestlé','b','Habitudes');
 assert.equal(doublonsPossibles([bjorg,lion]).length,0);
 assert.equal(doublonsPossibles([bjorg,{...lion,sources:[{type:'recipe',label:'Granola',qty:1}]}]).length,0);
 assert.equal(doublonsPossibles([bjorg,{...lion,key:'extra:c',name:'Céréales',product_id:null,sources:[{type:'extra',label:'Widget',qty:1}]}]).length,1);
 // Lardons d'une recette, poitrine des habitudes : même type, achats différents.
 const lardons={...l('produit:l','Lardons fumés conservation sans nitrite','l','Habitudes'),sources:[{type:'recipe',label:'Pâtes à la carbonara',qty:1}]};
 assert.equal(doublonsPossibles([lardons,l('produit:p','Poitrine fumée fines tranches','p','Habitudes')]).length,0);
});
test('le bilan et Drive proposent de préciser les mêmes points',()=>{
 const l=(key,name,extra)=>({key,name,rayon:'autre',product_id:null,owned:false,totalQuantity:1,unit:'unité',sources:[],candidats:[],...extra});
 const e={...base,extras:[{id:'a',name:'Pain',quantity:1}],manques:{'extra:a':{name:'Pain',source:'manuel'}},ingredientsSansProduit:['g:sel']};
 const acheter=[l('extra:a','Pain'),l('ingredient:g:sel','Sel',{choixKey:'g:sel'}),l('ingredient:g:riz','Riz',{choixKey:'g:riz'}),l('produit:x','Lait',{product_id:'x'})];
 const r=pointsAPreciser(e,acheter,['x']);
 assert.deepEqual(r.manques.map(([k])=>k),['extra:a']);
 assert.deepEqual(r.ingredients.map(x=>x.key),['ingredient:g:riz']);
 assert.deepEqual(r.doublons,[]);
 assert.deepEqual(r.noms,['Pain','Riz']);
 assert.deepEqual(pointsAPreciser({...e,extras:[],manques:{}},[acheter[3]],['x']),{manques:[],doublons:[],ingredients:[],noms:[]});
});
