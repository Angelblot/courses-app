import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aPublier,creerPublieur,inconnus,modifsLocales} from './ticket-partage.ts';
import {accept,project} from './liste-partagee.ts';
import {importerAjouts,widgetProducts} from './widget-products.ts';
import {catalogueSiri} from './siri.ts';
import {creerLibelles} from './ticket.ts';

const vide={selectedRecipes:{},quotidien:{},quotidienQty:{},lignePossedees:{},ligneQuantites:{},choixProduits:{},extras:[],drives:[],manques:{}};
const ajouter=(s,id)=>importerAjouts(s,[{id,source:'siri',name:id,quantity:2,createdAt:'2026-12-30T08:00:00Z'}]);
const partage={...ajouter(ajouter(vide,'Pain'),'Sel'),sharing:{household:'f'}};
const synchro=accept(partage,project(partage),project(partage),'r1');
const alEnvers=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).reverse().map(([k,v])=>[k,alEnvers(v)])):x;

test('modifsLocales : faux après une synchronisation, dans n’importe quel ordre de clés, vrai après un ajout',()=>{
  assert.equal(modifsLocales(synchro),false);
  const relu={...synchro,sharing:{...synchro.sharing,base:alEnvers(synchro.sharing.base)}};
  assert.notEqual(JSON.stringify(relu.sharing.base),JSON.stringify(synchro.sharing.base));
  assert.equal(modifsLocales(relu),false);
  assert.equal(modifsLocales(JSON.parse(JSON.stringify(synchro))),false);
  assert.equal(modifsLocales(ajouter(synchro,'Riz')),true);
  assert.equal(modifsLocales(partage),true,'jamais synchronisé');
  // Une liste que le partage refuse n'est pas synchronisée ; elle ne doit pas arrêter l'écran.
  assert.equal(modifsLocales({...synchro,quotidienQty:{a:NaN}}),true);
});
test('aPublier : seulement une liste partagée, synchronisée, avec catalogue et recettes chargés',()=>{
  assert.deepEqual(aPublier(synchro,true),{foyer:'f',revision:'r1'});
  assert.equal(aPublier(synchro,false),null);
  assert.equal(aPublier({...synchro,sharing:undefined},true),null);
  assert.equal(aPublier({...synchro,sharing:{...synchro.sharing,revision:undefined}},true),null);
  assert.equal(aPublier(ajouter(synchro,'Riz'),true),null);
});
test('inconnus : ce que la liste demande et que le catalogue ou les recettes ne connaissent pas encore',()=>{
  const e={...vide,quotidien:{a:'needed',b:'needed',c:'have'},selectedRecipes:{r:2,s:0}};
  assert.equal(inconnus(e,[{id:'a'},{id:'b'}],[{id:'r'}]),'');
  assert.equal(inconnus(e,[{id:'a'}],[]),'b,r');
});

const demande=(revision,lignes=[],foyer='f')=>({foyer,revision,lignes});
const ligne={cle:'pain',nom:'Pain',rayon:'epicerie',icone:'pain'};
/** Un serveur simulé : chaque envoi attend sa réponse. */
function banc(t){
  t.mock.timers.enable({apis:['setTimeout']});
  const b={envois:[],resync:0,actif:true};
  b.p=creerPublieur({visible:()=>b.actif,resynchroniser:()=>{b.resync++;},
    publier:d=>new Promise((oui,non)=>b.envois.push({...d,oui,non}))});
  b.passer=async(ms=350)=>{t.mock.timers.tick(ms);await new Promise(setImmediate);};
  b.repondre=async(r)=>{const e=b.envois.at(-1);if(r==='erreur')e.non(new Error('PGRST202'));else e.oui(r);await new Promise(setImmediate);await b.passer();};
  return b;
}
test('publie une fois après 350 ms, puis seulement si la révision ou les lignes changent',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer(200);
  b.p.proposer(demande('r1',[ligne]));await b.passer(200);
  assert.equal(b.envois.length,0);
  await b.passer(150);
  assert.deepEqual(b.envois.map(e=>e.lignes),[[ligne]]);
  await b.repondre(true);
  b.p.proposer(demande('r1',[{...ligne}]));await b.passer();
  assert.equal(b.envois.length,1);
  b.p.proposer(demande('r2',[ligne]));await b.passer();await b.repondre(true);
  b.p.proposer(demande('r2',[]));await b.passer();
  assert.equal(b.envois.length,3);
});
test('une modification locale annule l’envoi en attente',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer(300);
  b.p.proposer(null);await b.passer();
  assert.equal(b.envois.length,0);
});
test('fonction absente ou réseau coupé : un seul essai par révision et par retour au premier plan',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();await b.repondre('erreur');
  for(let i=0;i<5;i++){b.p.proposer(demande('r1',i%2?[ligne]:[]));await b.passer();}
  assert.equal(b.envois.length,1);
  b.p.reprendre();await b.passer();await b.repondre('erreur');
  assert.equal(b.envois.length,2);
  b.p.proposer(demande('r2'));await b.passer();await b.repondre('erreur');
  assert.equal(b.envois.length,3);
  assert.equal(b.resync,0);
});
test('refus répété : une synchronisation par révision refusée, sans boucle',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();await b.repondre(false);
  assert.equal(b.resync,1);
  // syncNow n'a rien ramené de neuf : on attend.
  for(let i=0;i<5;i++){b.p.proposer(demande('r1'));await b.passer();}
  assert.deepEqual([b.envois.length,b.resync],[1,1]);
  b.p.proposer(demande('r2'));await b.passer();await b.repondre(false);
  assert.deepEqual([b.envois.length,b.resync],[2,2]);
});
test('arrière-plan pendant l’attente : rien ne part, l’envoi reprend au retour',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));b.actif=false;await b.passer();
  assert.equal(b.envois.length,0);
  b.actif=true;b.p.reprendre();await b.passer();
  assert.equal(b.envois.length,1);
});
test('retour au premier plan pendant un envoi que le système a coupé : un nouvel essai, un seul',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();
  b.p.reprendre();await b.passer();
  assert.equal(b.envois.length,1);
  await b.repondre('erreur');
  assert.equal(b.envois.length,2);
  await b.repondre('erreur');
  assert.equal(b.envois.length,2);
});
test('réponse arrivée après un nouvel état : un envoi à la fois, et le dernier état finit publié',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();
  b.p.proposer(demande('r1',[ligne]));await b.passer();
  assert.equal(b.envois.length,1);
  await b.repondre(true);
  assert.deepEqual(b.envois[1].lignes,[ligne]);
  // Refus d'une révision déjà dépassée ici : rien à relire.
  b.p.proposer(demande('r2',[ligne]));
  await b.repondre(false);
  assert.equal(b.resync,0);
  assert.equal(b.envois[2].revision,'r2');
});
test('changement de foyer, fermeture et remontage (React strict)',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1',[],'f'));await b.passer();
  b.p.proposer(demande('r1',[],'g'));await b.repondre(false);
  assert.equal(b.resync,0);
  assert.equal(b.envois[1].foyer,'g');
  b.p.fermer();await b.repondre(false);
  assert.deepEqual([b.envois.length,b.resync],[2,0]);
  b.p.proposer(demande('r3'));b.p.reprendre();await b.passer();
  assert.equal(b.envois.length,2);
});

const cafes=['Noisette','Grains'].map((name,i)=>({id:'c'+i,name:`Café ${name}`,brand:null,unit:'unité',category:'epicerie',product_type:'cafe',phrases_siri:['café'],image_url:null}));
const deo={id:'d',name:'Déodorant bille Protection 5 Sans Alcool',brand:null,unit:'unité',category:'parfumerie',product_type:'deodorant',phrases_siri:['mon déo'],image_url:null};
const catalogue=[...cafes,deo], L=creerLibelles(catalogue);
const sansTicket=({court,icone,rayon,...reste})=>reste;
test('Siri et le widget reçoivent nom court, icône et rayon, sans rien changer aux anciens champs',()=>{
  const voix=catalogueSiri(catalogue,L), de=id=>voix.find(v=>v.id===id);
  assert.deepEqual({court:de('phrase:cafe').court,icone:de('phrase:cafe').icone,rayon:de('phrase:cafe').rayon},{court:'Café',icone:'cafe',rayon:'epicerie'});
  // Une phrase pour un seul produit n'est pas un groupe : le ticket porte le nom du produit.
  assert.equal(de('phrase:mondeo').court,'Déodorant');
  const lait=de('libre:lait'), note=L.note('lait');
  assert.deepEqual([lait.court,lait.icone,lait.rayon],['Lait',note.icone,note.rayon]);
  assert.notEqual(lait.rayon,'autre');
  assert.deepEqual(voix.map(sansTicket),catalogueSiri(catalogue));
  const produits=widgetProducts(vide,catalogue,[],L);
  assert.equal(produits.find(x=>x.id==='d').court,'Déodorant');
  assert.equal(produits.find(x=>x.id==='d').rayon,'parfumerie');
  assert.deepEqual(produits.map(sansTicket),widgetProducts(vide,catalogue,[]));
});
