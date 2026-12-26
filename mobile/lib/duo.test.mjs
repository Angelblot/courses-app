import {test} from 'node:test';
import assert from 'node:assert/strict';
import {twoPanes,kitchenRows} from './duo.ts';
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
