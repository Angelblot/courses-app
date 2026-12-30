import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogueSiri,cleSiri,ecrirePhrase,phrasesCatalogue} from './siri.ts';
import {importerAjouts,rattacherSiri} from './widget-products.ts';
import {listeMaison} from './liste-maison.ts';

const id=n=>`11111111-1111-4111-8111-11111111111${n}`;
const products=['Café moulu','Décaféiné','Capsules'].map((name,i)=>({
  id:id(i),name,product_type:'café',unit:'unité',category:'epicerie',
  alternatives:i===0?[id(1)]:[],phrases_siri:i===0?['café','arabica']:i===1?['Cafe']:[],
}));
const state={quotidien:{},quotidienQty:{},ligneQuantites:{},lignePossedees:{},extras:[],selectedRecipes:{},choixProduits:{},drives:[]};
const receipt={id:'one',source:'siri',createdAt:'2026-01-01',name:'du café',quantity:1};
test('Siri reçoit une seule entrée pour le café, même avec une alternative et une troisième marque',()=>{
  const entries=catalogueSiri(products);
  const hits=entries.filter(e=>[e.name,...e.synonyms].some(s=>cleSiri(s)===cleSiri('Du CAFÉ')));
  assert.equal(hits.length,1);
  assert.deepEqual(hits[0].members.map(m=>m.id),[id(0),id(1)]);
  assert.equal(entries.find(e=>e.name==='arabica').members.length,1);
  assert.ok(catalogueSiri(products.map(p=>({...p,phrases_siri:[]}))).every(e=>e.members.length<=1));
});
test('les reçus natifs et la dictée libre ajoutent les deux cafés sans doubler une ligne existante',()=>{
  const start={...state,quotidien:{[id(0)]:'needed'},quotidienQty:{[id(0)]:3}};
  const receipts=products.slice(0,2).map(p=>({...receipt,id:p.id,productID:p.id,name:p.name}));
  const native=importerAjouts(start,receipts);
  assert.equal(importerAjouts(native,receipts),native);
  const free=rattacherSiri(importerAjouts(start,[receipt]),products);
  for(const s of [native,free]){
    assert.equal(s.extras.length,0);
    assert.deepEqual(listeMaison(s,[],products).map(l=>[l.product_id,l.totalQuantity]).sort(),[[id(0),3],[id(1),1]]);
  }
});
test('modifier ou supprimer une association conserve les autres expressions',()=>{
  assert.equal(phrasesCatalogue(products).size,2);
  assert.deepEqual(ecrirePhrase('café',new Set([id(1),id(2)]),products),[
    {id:id(0),phrases_siri:['arabica']},{id:id(2),phrases_siri:['café']}]);
  assert.equal(ecrirePhrase('cafe',new Set(),products).length,2);
});

test('Sopalin reste dans la liste sans fiche ni achat et peut être associé plus tard',()=>{
 const pending={...receipt,name:'Sopalin'};
 const imported=importerAjouts(state,[pending]);
 const list=listeMaison(rattacherSiri(imported,products),[],products);
 assert.equal(list.length,1);
 assert.equal(list[0].name,'Sopalin');
 assert.equal(list[0].product_id,null);
 const linked=[{...products[2],name:'Essuie-tout',phrases_siri:['Sopalin']}];
 const next=listeMaison(rattacherSiri(imported,linked),[],linked);
 assert.equal(next.length,1);
 assert.equal(next[0].product_id,id(2));
});

test('plusieurs articles du même type sans association ne choisissent pas arbitrairement une marque',()=>{
 const catalogue=products.map(p=>({...p,phrases_siri:[]}));
 const free=importerAjouts(state,[receipt]);
 assert.equal(rattacherSiri(free,catalogue),free);
});

import {kitchenRows} from './duo.ts';
import {project,accept} from './liste-partagee.ts';
import {importerRappels,annulerReprise} from './rappels.ts';

test('café conserve trois références distinctes sur les deux appareils et leur groupe pour le widget',()=>{
  const catalogue=products.map(p=>({...p,phrases_siri:['café']}));
  const receipts=catalogue.map(p=>({...receipt,id:p.id,productID:p.id,name:p.name,groupLabel:'café'}));
  const native=importerAjouts(state,receipts);
  const free=rattacherSiri(importerAjouts(state,[receipt]),catalogue);
  const reminders=rattacherSiri(importerRappels(state,'Courses',[{id:'one',titre:'Du café'}]),catalogue);
  for(const s of [native,free,reminders]){
    const phone=accept({...state,sharing:{household:'home'}},project(state),project(s),'1');
    for(const available of [catalogue,[]]){
      const lines=listeMaison(phone,[],available);
      assert.deepEqual(lines.map(l=>l.name).sort(),catalogue.map(p=>p.name).sort());
      assert.deepEqual(kitchenRows(lines,phone).map(r=>r.groupLabel),['café','café','café']);
    }
    const partial={...phone,lignePossedees:{['produit:'+id(0)]:true}};
    assert.equal(kitchenRows(listeMaison(partial,[],catalogue),partial).length,2);
  }
  assert.equal(importerAjouts(native,receipts),native);
  const start={...state,quotidien:{[id(1)]:'needed'}};
  const undo=annulerReprise(rattacherSiri(importerRappels(start,'Courses',[{id:'two',titre:'café'}]),catalogue));
  assert.deepEqual(undo.quotidien,start.quotidien);
});

const fiche=(n,name,product_type,extra={})=>({id:id(n),name,product_type,phrases_siri:[],alternatives:[],...extra});
const nomme=(entries,mot)=>entries.filter(e=>cleSiri(e.name)===cleSiri(mot));

test('« lait » est un mot connu de Siri, même quand plusieurs fiches portent ce type',()=>{
  const entries=catalogueSiri([fiche(0,'Lait bio Bio Village Bouteille Demi-écrémé UHT - 1L','lait'),fiche(1,'Roquefort au Lait Cru','lait')]);
  // Un libellé libre : build 127 ajoute « lait » sans choisir une marque.
  assert.deepEqual(nomme(entries,'lait'),[{id:'libre:lait',name:'lait',members:[],synonyms:[]}]);
  assert.ok(entries.every(e=>!e.synonyms.some(s=>cleSiri(s)==='lait')));
});
test('un mot courant désigne la fiche quand une seule porte ce type',()=>{
  const entries=catalogueSiri([fiche(0,'Beurre Extra fin Les Croisés Doux','beurre')]);
  assert.deepEqual(nomme(entries,'beurre')[0].members.map(m=>m.id),[id(0)]);
});
test('un mot courant absent du catalogue reste ajoutable en une phrase',()=>{
  assert.deepEqual(nomme(catalogueSiri([]),'tomates')[0].id,'libre:tomates');
});
test('un type du catalogue garde ses accents et une expression choisie passe avant lui',()=>{
  const entries=catalogueSiri([fiche(0,'Houmous extra au basilic','houmous'),fiche(1,'Pâte de Curry Rouge','pate de curry'),fiche(2,'Lait Lactel','lait',{phrases_siri:['lait']})]);
  assert.equal(entries[0].id,'phrase:lait');
  assert.equal(nomme(entries,'lait').length,1);
  assert.equal(nomme(entries,'pate de curry')[0].name,'pâte de curry');
});
test('les mots courts passent avant les noms de fiches et aucun nom ne se répète',()=>{
  const catalogue=[fiche(0,'Beurre Extra fin Les Croisés Doux','beurre'),fiche(1,'Avocat','avocat'),fiche(2,'Avocats bio','avocat')];
  const entries=catalogueSiri(catalogue);
  const cles=entries.map(e=>cleSiri(e.name));
  assert.equal(new Set(cles).size,cles.length);
  assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
  assert.ok(!entries.some(e=>e.name===catalogue[0].name),'un nom trop long à dicter prend la place des autres');
});
test('un grand catalogue laisse à Siri la place de « … dans Courses »',()=>{
  const catalogue=Array.from({length:400},(_,i)=>({...fiche(0,`Biscuits Marque ${i} chocolat au lait 200 g`,'biscuit'),id:`fiche-${i}`}));
  assert.ok(catalogueSiri(catalogue).length*5<=1000);
});
