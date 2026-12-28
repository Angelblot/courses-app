import {test} from 'node:test';
import assert from 'node:assert/strict';
import {twoPanes,kitchenRows,catalogueWidth,mealGrid} from './duo.ts';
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

test('le menu produit et sa cible tactile remplissent la carte, quel que soit le côté réservé',()=>{
  for(const [w,l,r] of [[890,0,84],[890,84,0],[466,0,0],[1024,24,24],[678,0,60]]){
    assert.equal(catalogueWidth(w,l,r)+32+l+r,w);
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
