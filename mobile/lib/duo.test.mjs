import {test} from 'node:test';
import assert from 'node:assert/strict';
import {twoPanes,kitchenRows,layoutMetrics,mealGrid} from './duo.ts';
import {listeMaison} from './liste-maison.ts';
import {importerAjouts} from './widget-products.ts';
import {project, merge, accept, sharedSchema} from './liste-partagee.ts';

const empty={selectedRecipes:{},quotidien:{},quotidienQty:{},lignePossedees:{},ligneQuantites:{},choixProduits:{},extras:[],drives:['carrefour']};
const add=(s,id)=>importerAjouts(s,[{id,source:'siri',name:id,quantity:2,createdAt:'2026-10-12'}]);
test('Duo adapts to size and Dynamic Type, including compact landscape',()=>{
  assert.equal(twoPanes(466,678,1),false);
  assert.equal(twoPanes(890,626,1),true);
  assert.equal(twoPanes(890,626,1.4),false);
  assert.equal(twoPanes(860,390,1),false);
});
test('Siri -> current list -> kitchen, checked items disappear and replay is idempotent',()=>{
  const milk=add(add(empty,'Lait'),'Lait');
  const rows=s=>kitchenRows(listeMaison(s,[],[]),s);
  assert.deepEqual(rows(milk),[{name:'Lait',id:'extra:siri-Lait',detail:'× 2',siri:true}]);
  assert.deepEqual(rows({...milk,lignePossedees:{'extra:siri-Lait':true}}),[]);
});
test('offline additions, checkmarks, remote removal and changes during the request',()=>{
  const start=add(empty,'Poires'),base=project(start);
  const a=project(add(start,'Sel')),b=project(add(empty,'Lait'));
  const joint=merge(base,a,b);
  assert.deepEqual(Object.keys(joint.extras).sort(),['siri-Lait','siri-Sel']);
  const s=accept({...add(add(start,'Sel'),'Riz'),sharing:{household:'abc'}},a,joint,'r');
  assert.deepEqual(s.extras.map(x=>x.name).sort(),['Lait','Riz','Sel']);
  const checked=project({...s,lignePossedees:{'extra:siri-Lait':true}});
  assert.equal(merge(joint,checked,joint).lignePossedees['extra:siri-Lait'],true);
  assert.deepEqual(merge(joint,project(empty),joint),project(empty));
});
test('shared draft excludes receipts, local settings and malformed remote data',()=>{
  const data=project(add(empty,'Pain'));
  assert.ok(!('importsExternes' in data||'drives' in data));
  assert.throws(()=>sharedSchema.parse({...data,extras:{x:{}}}));
  assert.throws(()=>sharedSchema.parse({...data,selectedRecipes:{x:-2}}));
  assert.throws(()=>sharedSchema.parse({...data,sharing:{}}));
});

test('Les colonnes, les cartes et leurs cibles respectent la même largeur utile',()=>{
  for(const [w,h,l,r,gutter,rail] of [[948,666,0,84,10,0],[948,666,84,0,10,0],
    [466,678,0,84,12,0],[393,852,0,0,16,0],[1194,834,0,0,24,108]]){
    const layout=layoutMetrics(w,h,1,{left:l,right:r,top:0,bottom:34});
    assert.equal(layout.gutter,gutter);
    const {primaryWidth,secondaryWidth,panes}=layout;
    assert.equal(primaryWidth+2*gutter,panes?.first??w-l-r);
    assert.equal(secondaryWidth+2*gutter,panes?.second??w-l-r);
    if(panes){
      assert.equal(primaryWidth+secondaryWidth+4*gutter+l+r+rail,w);
      if(!rail)assert.equal(l+primaryWidth+2*gutter,w/2);
    }
  }
});
test('les tuiles des repas laissent les actions dans la largeur utile',()=>{
  for(const width of [320,359,360,466,618,806,900,1024]){
    for(const scale of [1,1.4])for(const count of [1,2,4,8]){
      const {columns,tileWidth}=mealGrid(width,scale,count);
      assert.ok(columns<=count);
      assert.ok(columns*tileWidth+10*(columns-1)+40<=width);
      if(scale>=1.4)assert.equal(columns,1);
    }
  }
});

test('le menu vertical reste dans la moitié basse du bord libre du Duo',async()=>{
  const {portraitMenu}=await import('./duo.ts');
  for(const side of ['left','right']){
    const insets={left:0,right:0,top:0,bottom:34,[side]:84};
    const menu=portraitMenu(466,678,1,insets);
    assert.equal(menu.side,side);
    assert.ok(menu.offset+menu.width<=84);
    assert.ok(menu.height+menu.bottom<=678/2);
    assert.equal(portraitMenu(890,626,1,insets),null);
    assert.equal(portraitMenu(466,545,1,insets),null);
    assert.equal(portraitMenu(466,678,1.3,insets),null);
    assert.equal(portraitMenu(466,678,1,{...insets,left:0,right:0}),null);
  }
});

test('retour bas sur écran extérieur, des deux côtés et sans dépendre du menu',async()=>{
  const {exteriorScreen}=await import('./duo.ts');
  for(const [left,right] of [[0,84],[84,0],[0,56],[60,8]]){
    assert.equal(exteriorScreen(466,678,{left,right}),true);
    assert.equal(exteriorScreen(890,626,{left,right}),false);
    assert.equal(exteriorScreen(890,1120,{left,right}),false);
  }
  assert.equal(exteriorScreen(390,844,{left:0,right:0}),false);
});

import {bookPanes,bookMenu} from './duo.ts';
test('pliure physique et navigation sous la zone système du Duo',()=>{
  for(const [left,right] of [[0,84],[84,0]]) {
    const {first,second}=bookPanes(948,666,1,left,right);
    assert.equal(first+left,474);
    assert.equal(second+right,474);
    const menu=bookMenu(948,666,1,{left,right,top:0,bottom:24});
    assert.equal(menu.side,right?'right':'left');
    assert.ok(menu.offset+menu.width<=84);
    assert.ok(666-menu.bottom-menu.height>=166);
  }
  assert.equal(bookMenu(948,666,1,{left:0,right:0,top:0,bottom:24}),null);
  assert.equal(bookPanes(466,678,1,0,84),null);
  assert.equal(bookPanes(948,666,1.5,0,84),null);
});

test('deux appareils fusionnent leurs listes, le produit libre Siri et une coche',()=>{
 const ipad=add(empty,'Sopalin'), phone=add(empty,'Café');
 const remote=project(ipad),sent=project(phone);
 const union=merge(undefined,sent,remote);
 const phoneNext=accept({...phone,sharing:{household:'maison'}},sent,union,'rev2');
 const tabletNext=accept({...ipad,sharing:{household:'maison'}},remote,union,'rev2');
 assert.deepEqual(project(phoneNext),project(tabletNext));
 assert.equal(tabletNext.extras.length,2);
 const checked={...tabletNext,lignePossedees:{'extra:siri-Sopalin':true}};
 const merged=merge(union,project(add(phoneNext,'Pain')),project(checked));
 assert.equal(merged.lignePossedees['extra:siri-Sopalin'],true);
 assert.equal(Object.keys(merged.extras).length,3);
});

import {rattachement} from './liste-partagee.ts';
import {ajouterGroupe,groupePourNom} from './ajout-groupe.ts';
import {rattacherSiri} from './widget-products.ts';
import {instantaneHabitude,restaurerHabitude} from './session-courses.ts';

const cafe=['Noisette','Grains','Décaféiné'].map((name,i)=>({name,id:'c'+i,unit:'unité',phrases_siri:['Café']}));
test('seul le foyer du compte est eligible, pas de réactivation après désactivation',()=>{
 const self={household_id:'f',user_id:'a'},other={...self,user_id:'b'};
 assert.equal(rattachement(empty,'a',[other]),null);
 assert.equal(rattachement(empty,'a',[self,{...other,household_id:'g'}]),null);
 assert.equal(rattachement({...empty,partageRefuse:true},'a',[self]),null);
 assert.equal(rattachement({...empty,sharing:{household:'old'}},'a',[self]),null);
 assert.deepEqual(rattachement(empty,'a',[self,other]),{household:'f',confirm:false});
 assert.equal(rattachement(add(empty,'Pain'),'a',[self,other]).confirm,true);
});
test('groupe manuel, double tap, catalogue absent sur iPad et annulation',()=>{
 const g=groupePourNom('DU CAFE',cafe);
 const start={...empty,manques:{},habitudesVues:{},ligneQuantites:{'produit:c1':0,'produit:c2':4},lignePossedees:{'produit:c1':true}};
 const quand='2026-12-30T12:00:00Z',next=ajouterGroupe(start,g,1,'manuel',quand);
 assert.deepEqual(ajouterGroupe(next,g,1,'manuel',quand),next);
 const ipad=accept({...empty,sharing:{household:'f'}},project(empty),project(next),'1');
 const rows=listeMaison(ipad,[],[]);
 assert.deepEqual(rows.map(x=>x.name).sort(),cafe.map(x=>x.name).sort());
 assert.equal(rows.find(l=>l.product_id==='c2').totalQuantity,4);
 assert.ok(kitchenRows(rows,ipad).every(x=>x.groupLabel==='Café'&&!x.siri));
 const undone=cafe.reduce((s,p)=>restaurerHabitude(s,p.id,instantaneHabitude(start,p.id)),next);
 assert.deepEqual(undone,start);
});
test('libellé hors ligne résolu au chargement, sans recréer une note retirée ni transformer un ajout à part',()=>{
 const note={id:'extra-1',name:'Café',unit:'unité',quantity:1,rayon:'autre'};
 const state={...empty,extras:[note],manques:{'extra:extra-1':{name:'Café',source:'manuel'}}};
 assert.equal(rattacherSiri(state,[]),state);
 const loaded=rattacherSiri(state,cafe);
 assert.equal(loaded.extras.length,0);
 assert.equal(listeMaison(loaded,[],cafe).length,3);
 for(const s of [{...state,extras:[]},{...state,extras:[{...note,distinct:true}]},{...state,lignePossedees:{'extra:extra-1':true}}])
   assert.equal(rattacherSiri(s,cafe),s);
});

test('première fusion symétrique sans perdre un café actif face à un ancien retrait',()=>{
 const active=project(ajouterGroupe(empty,groupePourNom('café',cafe),2));
 const old=project({...empty,quotidien:{c1:'have'},ligneQuantites:{'produit:c1':0},lignePossedees:{'produit:c1':true}});
 for(const draft of [merge(undefined,active,old),merge(undefined,old,active)]){
  assert.equal(draft.quotidien.c1,'needed');
  assert.equal(draft.ligneQuantites['produit:c1'],2);
  assert.ok(!draft.lignePossedees['produit:c1']);
  assert.equal(draft.manques['produit:c1'].groupLabel,'Café');
 }
 assert.deepEqual(merge(active,old,active),old);
});

import {switchList} from './liste-partagee.ts';
import {compare,received,invoiceDates} from './drive.ts';

test('Listes du foyer indépendantes, changement en cours de synchronisation',()=>{
 const first={...add(empty,'Pain'),sharing:{household:'f'}};
 const a=add(switchList(first,'weekend','Week-end'),'Sel');
 const sent=project(a);
 const b=accept({...empty,sharing:first.sharing},project(empty),sent,'1');
 assert.equal(b.activeList,'main');
 assert.deepEqual(b.extras.map(x=>x.name),['Pain']);
 const edit=project(add(switchList(b,'weekend'),'Lait'));
 const local=add(switchList(add(a,'Poivre'),'main'),'Riz');
 const merged=accept(local,sent,edit,'2');
 assert.deepEqual(merged.extras.map(x=>x.name).sort(),['Pain','Riz']);
 assert.deepEqual(switchList(merged,'weekend').extras.map(x=>x.name).sort(),['Lait','Poivre','Sel']);
 assert.ok(!('order' in project({...local,order:{id:'local'}})));
});

test('Drive, comparaison limitée aux références communes et au centime',()=>{
 const [a,b]=compare([{product_id:'a',totalQuantity:2},{product_id:'b',totalQuantity:1}],{
  carrefour:new Map([['a',{prix:2.33}],['b',{prix:10}]]),leclerc:new Map([['a',{prix:2.07}]])});
 assert.equal(a.known.amount,'14,66 €');
 assert.equal(a.common.amount,'4,66 €');
 assert.equal(b.common.amount,'4,14 €');
 assert.equal(a.common.count,1);
});

test('Paiement, préserver les ruptures, nouveaux achats et quantités modifiées',()=>{
 const keys=['A','B','C','D'];
 const items=keys.map(name=>({product_id:name,name,quantity:1}));
 const order={items,keys,listId:'main'};
 const rows=[...keys,'E'].map(key=>({key,product_id:key,totalQuantity:key==='C'?2:1}));
 const result=keys.map(item=>({item,ok:item!=='B',quantity:item==='D'?0:1}));
 assert.deepEqual(received(order,'main',rows,result),['A']);
 assert.deepEqual(received(order,'weekend',rows,result),[]);
 assert.deepEqual(received(order,'main',rows,[]),[]);
});

import {firstConflict,resolveConflict,primary,importPrimary} from './foyer.ts';
import {totalForPeople,perPerson} from './portions.ts';

test('Siri et widget restent sur Cette semaine pendant la préparation d’une autre liste',()=>{
 const weekend={...add(switchList(empty,'wk','Week-end'),'Pain'),sessionEtape:'recap'};
 const next=importPrimary(weekend,d=>add(d,'Sopalin'));
 assert.equal(next.activeList,'wk');
 assert.equal(next.sessionEtape,'recap');
 assert.deepEqual(next.extras.map(x=>x.name),['Pain']);
 assert.deepEqual(primary(next).extras.map(x=>x.name),['Sopalin']);
 assert.equal(importPrimary(next,d=>add(d,'Sopalin')),next);
});

test('Résolution de conflit sans écraser un changement indépendant',()=>{
 const set=(s,n)=>({...s,ligneQuantites:{'produit:x':n}});
 for(const first of [empty,switchList(empty,'wk','Week-end')]){
  const base=project(set(first,1)),mine=set(first,2),theirs=project(add(set(first,3),'Riz'));
  const conflict=firstConflict(base,project(mine),theirs);
  assert.equal(conflict.remote,3);
  assert.equal(conflict.local,2);
  for(const choice of ['remote','local']){
    const s=resolveConflict({...mine,sharing:{household:'h',base}},conflict,choice);
    assert.equal(firstConflict(s.sharing.base,project(s),theirs),undefined);
    const merged=merge(s.sharing.base,project(s),theirs);
    const final=accept(s,project(s),merged,'2');
    assert.equal(final.ligneQuantites['produit:x'],choice==='remote'?3:2);
    assert.equal(final.extras[0].name,'Riz');
  }
 }
});

test('Quantités de recette, décimales françaises et changement de portions',()=>{
 assert.equal(totalForPeople('100',2),'200');
 assert.equal(totalForPeople(perPerson('200',2),4),'400');
 assert.equal(totalForPeople(perPerson('2,5',3),3),'2,5');
});
test('Un produit remplacé ou retiré ne doit pas être coché automatiquement',()=>{
 const order={listId:'main',keys:['x'],items:[{name:'Café',product_id:'x',quantity:1,ean13:'123'}]};
 const rows=[{key:'x',product_id:'x',totalQuantity:1}];
 for(const patch of [{ean:'456'},{label:'Autre café'},{retrait:{ok:true}},{retireSeulement:true}]){
  assert.deepEqual(received(order,'main',rows,[{item:'Café',ok:true,product_id:'x',...patch}]),[]);
 }
});
test('La largeur iPad réserve le rail, la pliure Duo reste au centre',()=>{
 assert.deepEqual(bookPanes(1194,834,1,0,0),{first:536,second:550});
 assert.equal(bookMenu(948,666,1,{left:0,right:78,top:0,bottom:24}).offset,5);
 assert.equal(bookPanes(948,666,1,0,78).first,474);
});

test('Les dates de facture ne couvrent que les références sélectionnées',()=>{
 const prices=new Map([['a',{jour:'2026-03-15'}],['b',{jour:'2026-01-30'}],['c',{jour:'2025-03-11'}]]);
 const rows=['a','b','missing'].map(product_id=>({product_id}));
 assert.equal(invoiceDates(rows,prices),'Factures du 30/01/2026 au 15/03/2026');
 assert.equal(invoiceDates(rows.slice(0,1),prices),'Facture du 15/03/2026');
 assert.equal(invoiceDates([],prices),'');
});

import {recipeFrame} from './duo.ts';
test('La fiche Duo gagne le bord libre sans déplacer le menu ni la pliure',()=>{
  const edges={left:0,right:84,top:0,bottom:34};
  const frame=recipeFrame(948,666,1,edges);
  assert.deepEqual(frame,{foot:14,photo:94});
  assert.deepEqual(recipeFrame(948,666,1,{...edges,left:84,right:0}),frame);
  assert.equal(recipeFrame(393,852,1,{...edges,right:0}),null);
  assert.equal(recipeFrame(1194,834,1,{...edges,right:0}),null);
  assert.equal(recipeFrame(948,666,1.5,edges),null);
});

import {empreintePaiement} from './drive.ts';
test('le paiement se revérifie quand une note change, même au même endroit',()=>{
  const payees=[{key:'produit:p',absorbees:['extra:a']}],note=ajouteLe=>({name:'Lait',source:'manuel',ajouteLe});
  const de=manques=>empreintePaiement('main','o',payees,manques);
  const avant={'produit:p':note('2026-12-30T08:00:00Z'),'extra:a':note('2026-12-30T08:00:00Z')};
  assert.equal(de(avant),de({...avant,'extra:z':note('2026-12-30T12:00:00Z')}));
  assert.notEqual(de(avant),de({...avant,'produit:p':note('2026-12-30T12:00:00Z')}));
  assert.notEqual(de(avant),de({...avant,'extra:a':note('2026-12-30T12:00:00Z')}));
  assert.notEqual(de(avant),empreintePaiement('main','o',[{key:'produit:p'}],avant));
  assert.notEqual(de(avant),empreintePaiement('fete','o',payees,avant));
  assert.equal(de(undefined),de({}));
});

import {portraitMenu} from './duo.ts';
test('trois onglets : le menu latéral raccourcit, les seuils ne bougent pas',()=>{
  const edges={left:0,right:84,top:0,bottom:34};
  assert.equal(portraitMenu(466,678,1,edges).height,3*55+8);
  assert.ok(bookMenu(948,666,1,{...edges,bottom:24}).height<=180);
  // 44 pt au moins par onglet.
  assert.ok((bookMenu(948,666,1,{...edges,bottom:24}).height-8)/3>=44);
  // Les hauteurs de fenêtre où chaque menu apparaît, relevées avec quatre onglets.
  assert.equal(portraitMenu(466,561,1,edges),null);
  assert.ok(portraitMenu(466,562,1,edges));
  assert.equal(bookMenu(948,479,1,{...edges,bottom:24}),null);
  assert.ok(bookMenu(948,480,1,{...edges,bottom:24}));
});

import {raisonExclusion} from './drive.ts';
test('une ligne hors drive n’a rien à préciser, les autres exclues si',()=>{
  const l=(product_id,aPreciser=false)=>({product_id,aPreciser}),ids=new Set(['x']);
  assert.equal(raisonExclusion(l(null),ids),'à associer');
  assert.equal(raisonExclusion(l('x',true),ids),'quantité à préciser');
  assert.equal(raisonExclusion(l('parti'),ids),'fiche indisponible');
  assert.equal(raisonExclusion(l('x'),ids),'hors drive');
});
