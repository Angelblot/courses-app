// Annuler un abandon rend les courses, sans défaire ce que le foyer a changé pendant le délai.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accept,annulerAbandon,merge,project} from './liste-partagee.ts';
import {abandonner} from './session-courses.ts';
import {retirerLigne} from './liste-maison.ts';
import {importerAjouts} from './widget-products.ts';

const T1='2026-12-30T08:00:00Z',T2='2026-12-30T09:00:00Z';
// Un identifiant du catalogue est un UUID : tout le reste serait lu comme un libellé libre.
const [lait,cafe,riz]=[1,2,3].map(n=>`00000000-0000-4000-8000-00000000000${n}`);
const vide={selectedRecipes:{},choixProduits:{},quotidien:{},quotidienQty:{},extras:[],lignePossedees:{},ligneQuantites:{},manques:{},drives:['carrefour']};
const ajouter=(e,id,createdAt=T1)=>importerAjouts(e,[{id:'recu-'+id+createdAt,productID:id,name:id,quantity:1,source:'widget',createdAt}]);
const libre=(e,id)=>importerAjouts(e,[{id,name:id,quantity:1,source:'siri',createdAt:T1}]);
/** Un parcours entamé : deux notes, une recette, un produit choisi en route, une quantité réglée. */
const avant=(()=>{
  const e=libre(ajouter(vide,lait),'Sel');
  return {...e,sessionEtape:'recap',selectedRecipes:{r:4},quotidien:{...e.quotidien,[riz]:'needed'},quotidienQty:{...e.quotidienQty,[riz]:2},
    ligneQuantites:{['produit:'+lait]:3},manques:{...e.manques,['produit:'+lait]:{...e.manques['produit:'+lait],valide:true}},
    habitudesVues:{[riz]:true},doublonsValides:['d'],choixProduits:{g:riz},enPlus:{[riz]:1}};
})();
const partager=e=>accept({...e,sharing:{household:'f'}},project(e),project(e),'r1');
const abandon=e=>({...abandonner(e),activeList:e.activeList,shelves:e.shelves,order:e.order,sharing:e.sharing,partageRefuse:e.partageRefuse});
/** Une synchronisation : ce que le foyer a changé entre-temps, puis notre fusion. */
const synchroniser=(e,distant,revision)=>{const envoye=project(e);return accept(e,envoye,merge(e.sharing.base,envoye,distant),revision);};
/** L'abandon part au foyer, puis un autre appareil modifie la liste et nous la recevons. */
const recevoir=(a,changer)=>{const s=synchroniser(a,a.sharing.base,'r2');return synchroniser(s,project(changer(s)),'r3');};
const envoyer=(e,distant=e.sharing.base)=>merge(e.sharing.base,project(e),distant);

test('sans rien entre-temps, l’annulation rend exactement l’état d’avant',()=>{
  for(const e of [avant,partager(avant)]){
    const a=abandon(e);
    assert.deepEqual(annulerAbandon(e,a,a),e);
  }
  // L'abandon a eu le temps d'être envoyé : seule la référence commune a avancé.
  const e=partager(avant),a=abandon(e),s=synchroniser(a,e.sharing.base,'r2'),r=annulerAbandon(e,a,s);
  assert.deepEqual({...r,sharing:null},{...e,sharing:null});
  assert.equal(r.sharing,s.sharing);
  assert.deepEqual(envoyer(r),project(e));
});
test('un ajout du foyer reçu pendant le délai survit à l’annulation et à l’envoi suivant',()=>{
  const e=partager(avant),a=abandon(e);
  const s=recevoir(a,x=>ajouter(x,cafe,T2));
  assert.equal(s.quotidien[cafe],'needed');
  const r=annulerAbandon(e,a,s);
  assert.equal(r.quotidien[cafe],'needed');
  assert.deepEqual([r.sessionEtape,r.selectedRecipes,r.quotidien[riz]],['recap',{r:4},'needed']);
  const envoi=envoyer(r);
  assert.equal(envoi.quotidien[cafe],'needed');
  assert.ok(envoi.manques['produit:'+cafe]);
  assert.equal(envoi.selectedRecipes.r,4);
});
test('un produit retiré avant l’abandon et redemandé par le foyer reste demandé',()=>{
  const e=partager(retirerLigne(avant,{key:'produit:'+lait})),a=abandon(e);
  const r=annulerAbandon(e,a,recevoir(a,x=>ajouter(x,lait,T2)));
  assert.notEqual(r.ligneQuantites['produit:'+lait],0);
  assert.notEqual(envoyer(r).ligneQuantites['produit:'+lait],0);
});
test('un retrait du foyer reçu pendant le délai reste retiré',()=>{
  const e=partager(avant),a=abandon(e);
  // Une ligne mise à zéro, et une note effacée.
  const r=annulerAbandon(e,a,recevoir(a,x=>{
    const {['extra:siri-Sel']:_,...manques}=x.manques;
    return {...retirerLigne(x,{key:'produit:'+lait}),manques,extras:[]};
  })),envoi=envoyer(r);
  assert.equal(r.ligneQuantites['produit:'+lait],0);
  assert.equal(envoi.ligneQuantites['produit:'+lait],0);
  assert.deepEqual([r.extras,envoi.extras],[[],{}]);
  assert.equal(envoi.manques['extra:siri-Sel'],undefined);
});
test('un ajout fait ici pendant le délai survit, avec ou sans partage',()=>{
  for(const e of [avant,partager(avant)]){
    const a=abandon(e),r=annulerAbandon(e,a,ajouter(a,cafe,T2));
    assert.deepEqual([r.quotidien[cafe],r.quotidien[riz],r.sessionEtape],['needed','needed','recap']);
    if(r.sharing)assert.equal(envoyer(r).quotidien[cafe],'needed');
  }
});
test('sans partage, un ajout Siri déjà acquitté n’est ni perdu ni repris deux fois',()=>{
  const a=abandon(avant),r=annulerAbandon(avant,a,libre(a,'Poivre'));
  assert.ok(r.extras.some(x=>x.name==='Poivre'));
  assert.ok(r.importsExternes.includes('Poivre')&&r.importsExternes.includes('Sel'));
  assert.equal(libre(r,'Poivre'),r);
});
test('la liste affichée et les listes du foyer sont gardées',()=>{
  const fete={name:'Fête',content:project(vide)},semaine={name:'Cette semaine',content:project(vide)};
  const e=partager({...avant,activeList:'fete',shelves:{main:semaine,fete}}),a=abandon(e);
  const s=synchroniser(a,{...a.sharing.base,quotidien:{[cafe]:'needed'}},'r2'),r=annulerAbandon(e,a,s);
  assert.equal(r.activeList,'fete');
  assert.equal(r.quotidien[riz],'needed');
  assert.equal(r.shelves.main.content.quotidien[cafe],'needed');
});
test('une liste que le partage refuserait se restaure, sans perdre ce qui a suivi',()=>{
  const e={...avant,quotidienQty:{[riz]:NaN}},a=abandon(e);
  assert.deepEqual(annulerAbandon(e,a,a),e);
  const s=ajouter(a,cafe,T2);
  assert.equal(annulerAbandon(e,a,s),s);
});
