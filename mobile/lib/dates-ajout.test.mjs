import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {dater,maintenantIso,plusRecente,redater} from './dates-ajout.ts';
import {ajouterGroupe} from './ajout-groupe.ts';
import {importerAjouts,rattacherSiri} from './widget-products.ts';
import {importerRappels} from './rappels.ts';
import {abandonner,instantaneHabitude,restaurerHabitude} from './session-courses.ts';
import {accept,aReprendre,memeContenu,merge,project,restore,sharedSchema} from './liste-partagee.ts';

const T1='2026-12-30T08:00:00.000Z', T2='2026-12-30T12:00:00Z';
const vide={selectedRecipes:{},quotidien:{},quotidienQty:{},lignePossedees:{},ligneQuantites:{},choixProduits:{},extras:[],drives:[],manques:{}};
const cafe={phrase:'Café',items:[{id:'a',name:'Café'}]};
const oeufs={id:'o',name:'Œufs',product_type:'œufs',unit:'unité'};
const avec=note=>({...vide,quotidien:{a:'needed'},quotidienQty:{a:1},manques:{'produit:a':{name:'Café',source:'manuel',...note}}});
const avecNote=ajouteLe=>avec({ajouteLe});
const brouillon=note=>project(avec(note));
const brouillonAvec=note=>{const d=project(avec({}));return {...d,manques:{'produit:a':{...d.manques['produit:a'],...note}}};};
const dateDe=x=>x.manques['produit:a'].ajouteLe;

test('la plus récente, sans se laisser tromper par une date illisible',()=>{
 assert.equal(plusRecente(T1,T2),T2);
 assert.equal(plusRecente(T2,T1),T2);
 assert.equal(plusRecente('demain',T1),T1);
 assert.equal(plusRecente(T1,'demain'),T1);
 assert.equal(plusRecente(undefined,'demain'),undefined);
 // Date.parse accepterait ces deux-là, pas le serveur.
 assert.equal(plusRecente('1',T1),T1);
 assert.equal(plusRecente('2027-01-01',T1),T1);
 // Les millisecondes comptent : un tri de textes placerait « .5Z » avant « Z ».
 assert.equal(plusRecente('2026-12-30T12:00:00.500Z',T2),'2026-12-30T12:00:00.500Z');
});
test('maintenant : heure courante en UTC, sous la forme du serveur',()=>{
 const avant=Math.floor(Date.now()/1000)*1000,quand=maintenantIso(),apres=Date.now();
 assert.match(quand,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
 assert.ok(Date.parse(quand)>=avant&&Date.parse(quand)<=apres);
});
test('dater réunit deux dates et n’écrit jamais de clé vide',()=>{
 const note={name:'Café',source:'manuel'};
 assert.deepEqual(dater({...note,ajouteLe:T1},T1,T2),{...note,ajouteLe:T2});
 assert.deepEqual(dater({...note,ajouteLe:'demain'},'demain',undefined),note);
});
test('redater ne crée jamais de note',()=>{
 assert.equal(redater(vide,'produit:a',T2),vide);
 assert.equal(dateDe(redater(avecNote(T1),'produit:a',T2)),T2);
 assert.equal(dateDe(redater(avec({}),'produit:a',T2)),T2);
 const recent=avecNote(T2);
 assert.equal(redater(recent,'produit:a',T1),recent);
 assert.equal(redater(recent,'produit:a','demain'),recent);
});
test('groupe : date posée, conservée, ou absente',()=>{
 assert.equal(dateDe(ajouterGroupe(vide,cafe,1,'manuel',T2)),T2);
 assert.ok(!('ajouteLe' in ajouterGroupe(vide,cafe,1,'siri',null).manques['produit:a']));
 assert.equal(dateDe(ajouterGroupe(avecNote(T2),cafe,1,'siri',T1)),T2);
 assert.equal(dateDe(ajouterGroupe(avecNote(T1),cafe,1,'siri',null)),T1);
 const avant=Math.floor(Date.now()/1000)*1000,quand=Date.parse(dateDe(ajouterGroupe(vide,cafe,1)));
 assert.ok(quand>=avant&&quand<=Date.now());
});
test('Siri et widget gardent l’heure de la demande, même après rattachement',()=>{
 const lu=importerAjouts(vide,[{id:'1',name:'œufs',quantity:1,source:'siri',createdAt:T1}]);
 assert.equal(lu.manques['extra:siri-1'].ajouteLe,T1);
 assert.equal(rattacherSiri(lu,[oeufs]).manques['produit:o'].ajouteLe,T1);
});
test('ajout natif d’un produit : heure de la demande, sans reculer ni inventer',()=>{
 const id='11111111-1111-4111-8111-111111111111',cle='produit:'+id;
 const recu={id:'1',name:'Lait',quantity:1,source:'widget',productID:id,createdAt:T1};
 const lu=importerAjouts(vide,[recu]);
 assert.equal(lu.manques[cle].ajouteLe,T1);
 assert.equal(importerAjouts({...lu,manques:{[cle]:{...lu.manques[cle],ajouteLe:T2}}},[{...recu,id:'2'}]).manques[cle].ajouteLe,T2);
 assert.ok(!('ajouteLe' in importerAjouts(vide,[{...recu,createdAt:'demain'}]).manques[cle]));
});
test('rattacher une note ancienne n’invente pas de date',()=>{
 const lu={...vide,extras:[{id:'siri-1',name:'œufs',quantity:1,unit:'unité',rayon:'autre'}],manques:{'extra:siri-1':{name:'œufs',source:'siri'}}};
 assert.ok(!('ajouteLe' in rattacherSiri(lu,[oeufs]).manques['produit:o']));
});
test('Rappels datés du moment de la reprise',()=>{
 const lu=importerRappels(vide,'Courses',[{id:'r',titre:'œufs'}],T2);
 assert.equal(lu.manques['extra:rappel-r'].ajouteLe,T2);
 assert.equal(rattacherSiri(lu,[oeufs]).manques['produit:o'].ajouteLe,T2);
});
test('abandonner le parcours garde les dates',()=>{
 assert.equal(dateDe(abandonner(avecNote(T1))),T1);
 assert.ok(!('ajouteLe' in abandonner(avec({})).manques['produit:a']));
});
test('annuler un ajout rend la date d’avant',()=>{
 const debut=avecNote(T1),apres=ajouterGroupe(debut,cafe,1,'manuel',T2);
 assert.equal(dateDe(restaurerHabitude(apres,'a',instantaneHabitude(debut,'a'))),T1);
});
test('partage : la date voyage, une date illisible ne bloque rien',()=>{
 assert.equal(dateDe(restore(vide,sharedSchema.parse(JSON.parse(JSON.stringify(brouillon({ajouteLe:T1})))),'main')),T1);
 for(const ajouteLe of [12,null,{},'x'.repeat(41)]){
  const lu=sharedSchema.parse(brouillonAvec({ajouteLe}));
  assert.equal(lu.manques['produit:a'].name,'Café');
  assert.equal(lu.manques['produit:a'].ajouteLe,undefined);
 }
 assert.equal(sharedSchema.parse(brouillonAvec({ajouteLe:'demain'})).manques['produit:a'].name,'Café');
});
test('première réunion de deux listes : la date la plus récente',()=>{
 const a=brouillon({ajouteLe:T1}),b=brouillon({ajouteLe:T2});
 assert.equal(dateDe(merge(undefined,a,b)),T2);
 assert.equal(dateDe(merge(undefined,b,a)),T2);
 // La note du groupe l'emporte, pas sa date.
 const groupe=brouillon({ajouteLe:T1,groupLabel:'Café'});
 for(const lu of [merge(undefined,groupe,b),merge(undefined,b,groupe)]){
  assert.equal(lu.manques['produit:a'].groupLabel,'Café');
  assert.equal(dateDe(lu),T2);
 }
});
test('note modifiée ici et redemandée ailleurs : la date la plus récente',()=>{
 const base=brouillon({ajouteLe:T1}),ici=brouillon({ajouteLe:T1,valide:true}),ailleurs=brouillon({ajouteLe:T2});
 const lu=merge(base,ici,ailleurs);
 assert.equal(lu.manques['produit:a'].valide,true);
 assert.equal(dateDe(lu),T2);
});
test('une annulation synchronisée fait bien reculer la date',()=>{
 const base=brouillon({ajouteLe:T2});
 assert.equal(dateDe(merge(base,brouillon({ajouteLe:T1}),base)),T1);
});
test('ajout pendant l’envoi : la nouvelle date survit à la réponse',()=>{
 const envoye=brouillon({ajouteLe:T1}),s={...avecNote(T2),sharing:{household:'f'}};
 assert.equal(dateDe(accept(s,envoye,envoye,'r')),T2);
});
test('ancienne app qui efface la date : le produit reste, sans date',()=>{
 const base=brouillon({ajouteLe:T1}),lu=merge(base,base,brouillon({}));
 assert.equal(lu.manques['produit:a'].name,'Café');
 assert.equal(dateDe(lu),undefined);
 assert.equal(lu.quotidien.a,'needed');
});
test('un schéma sans ajouteLe lit la liste',()=>{
 // Copie du schéma des versions déjà installées.
 const ancienneNote=z.object({groupLabel:z.string().min(1).max(120).optional(),name:z.string(),
  source:z.enum(['widget','siri','rappels','manuel','precedent']),valide:z.boolean().optional()});
 const table=z.record(z.string(),z.any());
 const ancien=z.object({selectedRecipes:table,quotidien:table,quotidienQty:table,ligneQuantites:table,lignePossedees:table,
  choixProduits:table,enPlus:table,manques:z.record(z.string(),ancienneNote),extras:table}).strict();
 const lu=ancien.parse(JSON.parse(JSON.stringify(brouillon({ajouteLe:T1}))));
 assert.deepEqual(lu.manques['produit:a'],{name:'Café',source:'manuel'});
});
test('dates déjà enregistrées pour le foyer : reprises une fois à la même révision, puis plus rien',()=>{
 // L'ancienne app a retenu la révision courante en retirant les dates.
 let s={...avec({}),sharing:{household:'f',base:brouillon({}),revision:'r'}};
 // Postgres rend les clés dans un autre ordre que l'app.
 const {name,...note}=brouillon({ajouteLe:T1}).manques['produit:a'];
 const serveur=sharedSchema.parse({...brouillonAvec({}),manques:{'produit:a':{...note,name}}});
 const tour=()=>{
  const envoye=project(s),lu=merge(s.sharing.base,envoye,serveur);
  assert.ok(memeContenu(lu,serveur),'rien à écrire');
  if(!aReprendre(envoye,lu,'r',s.sharing.revision))return false;
  s=accept(s,envoye,lu,'r');
  return true;
 };
 assert.equal(tour(),true);
 assert.equal(dateDe(s),T1);
 assert.equal(tour(),false);
 assert.equal(aReprendre(project(s),project(s),'r2','r'),true);
});
test('même contenu : ni l’ordre des clés ni un champ indéfini ne comptent',()=>{
 assert.ok(memeContenu({a:1,b:{c:[1,2],d:undefined}},{b:{c:[1,2]},a:1}));
 assert.ok(!memeContenu({a:[1,2]},{a:[2,1]}));
 assert.ok(!memeContenu({a:1},undefined));
});
