// Noter un produit après l'avoir retiré est une demande neuve : elle paraît toujours dans la liste.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ajouterGroupe} from './ajout-groupe.ts';
import {listeMaison,remettreLigne,retirerLigne} from './liste-maison.ts';
import {firstConflict,resolveConflict} from './foyer.ts';
import {merge,project} from './liste-partagee.ts';
import {importerRappels} from './rappels.ts';
import {importerAjouts,rattacherSiri} from './widget-products.ts';

const T1='2026-12-01T09:00:00Z',T2='2026-12-02T09:00:00Z',T3='2026-12-03T09:00:00Z';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const lait=id=>({id,name:'Lait',unit:'unité',ean13:null,category:'pls',product_type:null});
const un=[lait(A)],deux=[lait(A),lait(B)];
const repas=[{id:'r',name:'Crêpes',ingredients:[{id:'i',name:'Lait',quantity_per_serving:1,unit:'unité',rayon:'pls',product_id:A}]}];
const vide={selectedRecipes:{},choixProduits:{},quotidien:{},quotidienQty:{},extras:[],lignePossedees:{},ligneQuantites:{},manques:{},drives:[]};
const note=(id='n',extra={})=>({id,name:'Lait',quantity:1,unit:'unité',rayon:'autre',...extra});
const retire={...vide,quotidien:{[A]:'needed'},quotidienQty:{[A]:1},ligneQuantites:{['produit:'+A]:0},manques:{['produit:'+A]:{name:'Lait',source:'manuel',ajouteLe:T1}}};
const repasRetire={...vide,selectedRecipes:{r:2},ligneQuantites:{['produit:'+A]:0}};
const cles=(e,produits=un,recettes=repas)=>listeMaison(e,recettes,produits).map(l=>l.key);
const recu=extra=>({id:'recu',name:'Lait',quantity:1,source:'siri',createdAt:T2,...extra});

test('ajout direct : une note du même nom qu’un produit retiré paraît',()=>{
  assert.deepEqual(cles({...retire,extras:[note()]}),['extra:n']);
  assert.deepEqual(cles({...repasRetire,extras:[note()]}),['extra:n']);
});
test('ajout direct : une note du nom d’un ingrédient sans produit retiré paraît',()=>{
  const e={...repasRetire,ligneQuantites:{'ingredient:lait::unité':0}};
  assert.deepEqual(cles(e,[]),[]);
  assert.deepEqual(cles({...e,extras:[note()]},[]),['extra:n']);
});
test('une note du même nom qu’une note retirée paraît',()=>{
  assert.deepEqual(cles({...vide,ligneQuantites:{'extra:n':0},extras:[note(),note('n2')]}),['extra:n2']);
});
test('un groupe ou un produit renoté lève le retrait',()=>{
  assert.deepEqual(cles(ajouterGroupe(retire,{phrase:'lait',items:un},1,'manuel',T2)),['produit:'+A]);
});
test('Siri repris par l’app : la dictée libre paraît, rattachée ou non',()=>{
  const e=importerAjouts(retire,[recu()]);
  assert.deepEqual(cles(e),['extra:siri-recu']);
  assert.deepEqual(cles(rattacherSiri(e,un)),['produit:'+A]);
  // Deux produits du même nom : la dictée reste libre.
  assert.deepEqual(cles(rattacherSiri(e,deux),deux),['extra:siri-recu']);
});
test('widget repris par l’app : le produit retiré revient',()=>{
  assert.deepEqual(cles(importerAjouts(retire,[recu({source:'widget',productID:A})])),['produit:'+A]);
});
test('Rappels repris par l’app : l’article paraît',()=>{
  assert.deepEqual(cles(importerRappels(retire,'Courses',[{id:'x',titre:'Lait'}],T2)),['extra:rappel-x']);
});
test('serveur : la note libre que recevoir_ajouts range dans extras paraît',()=>{
  const base=project(retire),serveur={...base,extras:{'siri-recu':note('siri-recu')},manques:{...base.manques,'extra:siri-recu':{name:'Lait',source:'siri',valide:false,ajouteLe:T2}}};
  const lu=merge(base,base,serveur);
  assert.deepEqual(cles({...vide,...lu,extras:Object.values(lu.extras)}),['extra:siri-recu']);
});

// Synchronisation : un appareil retire le produit pendant qu'un autre le renote, sans avoir vu le retrait.
const avant=project({...retire,ligneQuantites:{}}),retrait=project(retire);
const dater=(d,ajouteLe)=>({...d,manques:{['produit:'+A]:{...d.manques['produit:'+A],ajouteLe}}});
const lire=d=>cles({...vide,...d,extras:Object.values(d.extras)});
test('synchronisation : renoté ailleurs pendant un retrait, le produit reste dans la liste',()=>{
  assert.deepEqual(lire(merge(avant,retrait,dater(avant,T2))),['produit:'+A]);
  assert.deepEqual(lire(merge(avant,dater(avant,T2),retrait)),['produit:'+A]);
  const sansNote={...avant,manques:{}};
  assert.deepEqual(lire(merge(sansNote,{...retrait,manques:{}},avant)),['produit:'+A]);
});
test('synchronisation : un retrait que personne n’a contredit tient',()=>{
  assert.deepEqual(lire(merge(avant,retrait,avant)),[]);
  assert.deepEqual(lire(merge(avant,avant,retrait)),[]);
  // Renoté puis retiré sur le même appareil, ou retiré des deux côtés.
  assert.deepEqual(lire(merge(avant,avant,dater(retrait,T2))),[]);
  assert.deepEqual(lire(merge(avant,retrait,dater(retrait,T3))),[]);
});

test('un ingrédient de repas retiré que personne n’a renoté reste retiré',()=>{
  assert.deepEqual(cles(repasRetire),[]);
  assert.deepEqual(cles({...repasRetire,extras:[note('p',{name:'Pain'})]}),['extra:p']);
});
test('retirer une ligne emporte la note qu’elle a absorbée, annuler remet tout',()=>{
  for(const depart of [{...retire,ligneQuantites:{'extra:n':3},extras:[note()]},{...vide,selectedRecipes:{r:2},extras:[note()]}]){
    const [l]=listeMaison(depart,repas,un);
    assert.deepEqual(l.absorbees,['extra:n']);
    const apres=retirerLigne(depart,l);
    assert.deepEqual(cles(apres),[]);
    // Une note neuve paraît, sans ramener l'ancienne.
    assert.deepEqual(cles({...apres,extras:[...apres.extras,note('neuve')]}),['extra:neuve']);
    assert.deepEqual(remettreLigne(apres,l,depart.ligneQuantites),depart);
  }
});

// L'app demande la quantité quand les deux appareils l'ont changée : la réponse doit tenir.
const K='produit:'+A;
const sync=(s,serveur)=>{const envoye=project(s);return merge(s.sharing.base,envoye,serveur);};
const partage=(d,base)=>({...vide,...d,extras:Object.values(d.extras),sharing:{household:'f',base}});
test('conflit de quantité : l’appareil qui a retiré garde le dernier mot',()=>{
  for(const base of [avant,{...avant,ligneQuantites:{[K]:1}}]){
    const ailleurs={...dater(avant,T2),ligneQuantites:{[K]:2}},ici=partage(retrait,base);
    const conflit=firstConflict(base,project(ici),ailleurs);
    assert.deepEqual([conflit.local,conflit.remote],[0,2]);
    for(const [choix,attendu] of [['local',0],['remote',2]]){
      const s=resolveConflict(ici,conflit,choix),lu=sync(s,ailleurs);
      assert.equal(firstConflict(s.sharing.base,project(s),ailleurs),undefined);
      assert.equal(lu.ligneQuantites[K],attendu,choix);
      assert.deepEqual(lire(lu),attendu?[K]:[]);
      // La date de la demande la plus récente n'est pas perdue.
      assert.equal(lu.manques[K].ajouteLe,T2);
    }
  }
});
test('conflit de quantité, vu de l’appareil qui a renoté',()=>{
  const ici=partage({...dater(avant,T2),ligneQuantites:{[K]:2}},avant),conflit=firstConflict(avant,project(ici),retrait);
  assert.deepEqual([conflit.local,conflit.remote],[2,0]);
  for(const [choix,attendu] of [['local',2],['remote',0]])
    assert.equal(sync(resolveConflict(ici,conflit,choix),retrait).ligneQuantites[K],attendu,choix);
});
test('conflit tranché à zéro : une demande encore plus récente ramène le produit',()=>{
  const ailleurs={...dater(avant,T2),ligneQuantites:{[K]:2}},ici=partage(retrait,avant);
  const s=resolveConflict(ici,firstConflict(avant,project(ici),ailleurs),'local');
  assert.deepEqual(lire(sync(s,dater(ailleurs,T3))),[K]);
});
test('un retrait tient face à une note plus ancienne que celle qu’il connaissait',()=>{
  assert.deepEqual(lire(merge(avant,dater(retrait,T3),dater(avant,T2))),[]);
  assert.deepEqual(lire(merge(avant,dater(avant,T2),dater(retrait,T3))),[]);
  const sansNote={...avant,manques:{}};
  assert.deepEqual(lire(merge(sansNote,dater(retrait,T3),dater(avant,T2))),[]);
  assert.deepEqual(lire(merge(sansNote,dater(retrait,T2),dater(avant,T3))),[K]);
});
test('renoté par un groupe après un retrait ailleurs : la quantité réglée revient',()=>{
  const quatre={...avant,ligneQuantites:{[K]:4}};
  const groupe=project(ajouterGroupe(partage(quatre,quatre),{phrase:'lait',items:un},1,'manuel',T2));
  assert.equal(groupe.ligneQuantites[K],4);
  for(const lu of [merge(quatre,retrait,groupe),merge(quatre,groupe,retrait)])
    assert.equal(lu.ligneQuantites[K],4);
});
