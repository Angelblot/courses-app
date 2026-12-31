import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aEnvoyer,aPublier,creerPublieur,demandes,ecriteAilleurs,etatLecture,inconnus,modifsLocales} from './ticket-partage.ts';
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
  assert.deepEqual(inconnus(e,[{id:'a'},{id:'b'}],[{id:'r'}]),[]);
  assert.deepEqual(inconnus(e,[{id:'a'}],[]),['b','r']);
});
test('ecriteAilleurs : la révision lue au serveur, si ce n’est pas celle que cet appareil connaît',()=>{
  assert.equal(ecriteAilleurs('r2','r1'),'r2');
  assert.equal(ecriteAilleurs('r1','r1'),null);
  assert.equal(ecriteAilleurs('r1',undefined),'r1','premier rattachement');
  assert.equal(ecriteAilleurs(undefined,undefined),null,'la liste n’existe pas encore');
});

/** L'app vue par la règle : chaque lecture attend sa réponse et retient ce qu'elle couvrait à son départ. */
function appareil(quotidien={a:'needed'}){
  const etat=()=>({...vide,quotidien:m.quotidien});
  const besoin=()=>({ailleurs:m.ailleurs,revision:m.revision,demandes:demandes(etat())});
  const m={quotidien,ailleurs:'',revision:'r1',serveur:['a'],connus:['a'],enCours:false,erreur:false,dejaLu:true,lectures:0,
    voir:()=>etatLecture({enCours:m.enCours,erreur:m.erreur,dejaLu:m.dejaLu,besoin:besoin(),couvert:m.couvert,confirmes:m.confirmes,
      absents:inconnus(etat(),m.connus.map(id=>({id})),[])}),
    /** Ce que fait WidgetSync à chaque rendu, jusqu'à ce que plus rien ne change. */
    suivre(){for(let i=0;m.voir().relire;i++){assert.ok(i<5,'boucle');m.lire();}return m.voir();},
    lire(){m.lectures++;m.couvert=besoin();m.enCours=true;},
    finir(ok=true){m.enCours=false;m.erreur=!ok;if(ok){m.connus=[...m.serveur];m.dejaLu=true;m.confirmes=m.couvert.demandes;}return m.suivre();},
    dAilleurs(r){m.ailleurs=m.revision=r;return m.suivre();},
    dIci(r){m.revision=r;return m.suivre();}};
  m.couvert=besoin();m.confirmes=m.couvert.demandes;
  return m;
}
test('révision d’un autre appareil : une relecture, et rien à publier avant sa réponse',()=>{
  const m=appareil();
  assert.equal(m.suivre().pret,true);
  assert.equal(m.dAilleurs('r2').pret,false);
  assert.equal(m.lectures,1);
  assert.equal(m.finir().pret,true);
  assert.equal(m.suivre().pret,true);
  assert.equal(m.lectures,1);
});
test('à l’arrivée de la révision, le ticket est retenu avant même le départ de la relecture',()=>{
  const m=appareil();m.ailleurs=m.revision='r2';
  assert.deepEqual([m.voir().relire,m.voir().pret],[true,false]);
});
test('révision de cet appareil : aucune relecture',()=>{
  const m=appareil();
  assert.equal(m.dIci('r2').pret,true);
  assert.equal(m.lectures,0);
});
test('révisions rapprochées : celles arrivées pendant une lecture en partagent une seule autre',()=>{
  const m=appareil();
  for(const r of ['r2','r3','r4','r5'])m.dAilleurs(r);
  assert.equal(m.lectures,1);
  // Partie avant r5, cette lecture a pu manquer ses changements.
  assert.equal(m.finir().pret,false);
  assert.equal(m.lectures,2);
  assert.equal(m.finir().pret,true);
  assert.equal(m.lectures,2);
});
test('relecture en échec : rien n’est publié ni relancé, jusqu’à une révision ou une lecture réussie',()=>{
  const m=appareil();
  m.dAilleurs('r2');
  assert.equal(m.finir(false).pret,false);
  assert.equal(m.suivre().pret,false);
  assert.equal(m.lectures,1);
  // La relecture est toujours due : la révision suivante la retente, même écrite ici.
  m.dIci('r3');
  assert.equal(m.lectures,2);
  assert.equal(m.finir(false).pret,false);
  assert.equal(m.lectures,2);
  // Retour au premier plan.
  m.lire();
  assert.equal(m.finir().pret,true);
  assert.equal(m.lectures,3);
});
test('produit inconnu : une relecture s’il est demandé depuis la dernière, aucune s’il manquait déjà à la réponse',()=>{
  const m=appareil();
  m.quotidien={a:'needed',b:'needed'};m.serveur=['a','b'];
  assert.equal(m.suivre().pret,false);
  assert.equal(m.finir().pret,true);
  assert.equal(m.lectures,1);
  // `b` supprimé ailleurs : la relecture due à la révision suffit à le constater.
  m.serveur=['a'];m.dAilleurs('r2');
  assert.equal(m.finir().pret,true);
  assert.equal(m.lectures,2);
});
test('dépôt sur l’appareil : suspendu seulement si les données en mémoire ne suffisent pas',()=>{
  const m=appareil();
  assert.equal(m.dAilleurs('r2').deposer,true,'pendant la relecture');
  assert.equal(m.finir(false).deposer,true,'après son échec');
  m.quotidien={a:'needed',b:'needed'};
  assert.equal(m.suivre().deposer,false,'produit inconnu');
  assert.equal(Object.assign(appareil(),{dejaLu:false,erreur:true,confirmes:[]}).voir().deposer,false,'jamais lu');
});
test('produit supprimé mais encore demandé : son absence confirmée ne suspend plus le dépôt',()=>{
  const m=appareil({a:'needed',b:'needed'});m.serveur=['a'];
  m.lire();
  assert.equal(m.finir().deposer,true);
  m.lire();
  assert.equal(m.voir().deposer,true,'pendant la relecture suivante');
  assert.equal(m.finir(false).deposer,true,'après son échec');
  // Demandé ensuite : la lecture qui échoue l'a couvert au départ, mais n'a rien confirmé.
  m.quotidien={...m.quotidien,c:'needed'};m.lire();
  assert.equal(m.voir().deposer,false);
  assert.equal(m.finir(false).deposer,false);
});

const demande=(revision,lignes=[],foyer='f')=>({foyer,revision,lignes});
const ligne={cle:'pain',nom:'Pain',rayon:'epicerie',icone:'pain'};
/** Un serveur simulé : chaque envoi attend sa réponse. */
function banc(t){
  t.mock.timers.enable({apis:['setTimeout']});
  const b={envois:[],resync:0,phase:'active'};
  b.p=creerPublieur({phase:()=>b.phase,resynchroniser:()=>{b.resync++;},
    publier:d=>new Promise((oui,non)=>b.envois.push({...d,oui,non}))});
  /** iOS passe par `inactive` avant l'arrière-plan ; le centre de contrôle s'arrête à `inactive`. */
  b.quitter=async()=>{b.phase='inactive';b.phase='background';b.p.partir();await new Promise(setImmediate);};
  b.revenir=async()=>{b.phase='active';b.p.reprendre();await b.passer();};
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
test('passage en arrière-plan : le ticket en attente part aussitôt, une seule fois',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer(100);
  await b.quitter();
  assert.equal(b.envois.length,1);
  await b.passer();await b.repondre(true);
  b.p.proposer(demande('r1'));await b.passer();
  await b.revenir();
  assert.equal(b.envois.length,1);
});
test('passage en arrière-plan sans rien en attente : aucun envoi',async t=>{
  const b=banc(t);
  await b.quitter();
  assert.equal(b.envois.length,0);
  await b.revenir();
  b.p.proposer(demande('r1'));await b.passer();await b.repondre(true);
  await b.quitter();await b.passer();
  b.p.proposer(null);await b.quitter();await b.passer();
  assert.equal(b.envois.length,1);
});
test('ticket prêt en arrière-plan, après une synchronisation commencée avant : il part sans attendre',async t=>{
  const b=banc(t);
  b.p.proposer(null);await b.quitter();
  b.p.proposer(demande('r2',[ligne]));
  assert.deepEqual(b.envois.map(e=>e.revision),['r2']);
});
test('passage en arrière-plan pendant un envoi : le suivant part dès la réponse',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();
  b.p.proposer(demande('r2'));await b.quitter();
  assert.equal(b.envois.length,1);
  b.envois[0].oui(true);await new Promise(setImmediate);
  assert.deepEqual(b.envois.map(e=>e.revision),['r1','r2']);
});
test('échec ou refus en arrière-plan : pas d’autre essai avant le retour',async t=>{
  for(const [i,reponse] of ['erreur',false].entries()){
    if(i)t.mock.timers.reset();
    const b=banc(t);
    b.p.proposer(demande('r1'));await b.quitter();await b.repondre(reponse);
    b.p.proposer(demande('r1',[ligne]));b.p.partir();await b.passer(60000);
    assert.equal(b.envois.length,1);
    await b.revenir();
    assert.equal(b.envois.length,2);
  }
});
test('échec avant de quitter l’app : le même ticket attend le retour',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));await b.passer();await b.repondre('erreur');
  await b.quitter();await b.passer();
  assert.equal(b.envois.length,1);
});
test('app inactive sans être quittée : rien ne part, l’envoi reprend au retour',async t=>{
  const b=banc(t);
  b.p.proposer(demande('r1'));b.phase='inactive';await b.passer();
  assert.equal(b.envois.length,0);
  await b.revenir();
  assert.equal(b.envois.length,1);
});
test('aEnvoyer : au premier plan toujours ; en arrière-plan, une modification pas encore tentée',()=>{
  const modifie=ajouter(synchro,'Riz');
  assert.equal(aEnvoyer('active',synchro,synchro),true);
  assert.equal(aEnvoyer('background',modifie,synchro),true);
  assert.equal(aEnvoyer('background',modifie,modifie),false,'déjà tentée');
  assert.equal(aEnvoyer('background',synchro,undefined),false,'rien à envoyer');
  for(const phase of ['inactive','unknown',null])assert.equal(aEnvoyer(phase,modifie,undefined),false);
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
