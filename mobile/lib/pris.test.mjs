// Une ligne prise est un achat fait : une note du même nom, arrivée après, est un besoin neuf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {received} from './drive.ts';
import {listeMaison,possederLigne,quantiteAssociee,remettrePossession,retirerLigne} from './liste-maison.ts';
import {merge,project} from './liste-partagee.ts';
import {importerAjouts} from './widget-products.ts';
import {resume} from './ecran-liste.ts';
import {creerLibelles,ticketDe} from './ticket.ts';

const T1='2026-12-01T09:00:00Z',T2='2026-12-02T09:00:00Z',T3='2026-12-03T09:00:00Z';
const A='11111111-1111-4111-8111-111111111111',K='produit:'+A;
const produits=[{id:A,name:'Adoucisseur',unit:'unité',ean13:null,category:null,product_type:null}];
const vide={selectedRecipes:{},choixProduits:{},quotidien:{},quotidienQty:{},extras:[],lignePossedees:{},ligneQuantites:{},manques:{},drives:[]};
const note=(id='n',quantity=1)=>({id,name:'Adoucisseur',quantity,unit:'unité',rayon:'autre'});
const besoin={...vide,quotidien:{[A]:'needed'},quotidienQty:{[A]:2},manques:{[K]:{name:'Adoucisseur',source:'manuel',ajouteLe:T1}}};
const avecNote={...besoin,extras:[note()],manques:{...besoin.manques,'extra:n':{name:'Adoucisseur',source:'siri',ajouteLe:T1}}};
const liste=e=>listeMaison(e,[],produits),etat=e=>liste(e).map(l=>[l.key,l.owned]);

test('redit à Siri après l’achat, le produit est de nouveau à acheter',()=>{
  for(const achete of [{...besoin,lignePossedees:{[K]:true}},{...besoin,quotidien:{[A]:'have'}},
    possederLigne(avecNote,liste(avecNote)[0],true)]){
    const e=importerAjouts(achete,[{id:'recu',name:'Adoucisseur',quantity:1,source:'siri',createdAt:T2}]);
    assert.deepEqual(liste(e).filter(l=>!l.owned).map(l=>l.key),['extra:siri-recu']);
    assert.equal(resume(liste(e),e.manques),'1 produit noté depuis le 2 décembre');
    assert.equal(ticketDe(liste(e),e.manques,creerLibelles(produits)).length,1);
  }
});
test('un produit remis à acheter absorbe de nouveau la note du même nom',()=>{
  assert.deepEqual(etat({...avecNote,quotidien:{[A]:'have'},lignePossedees:{[K]:false}}),[[K,false]]);
});
test('pris, remis et annulé valent pour la ligne et ses notes absorbées',()=>{
  const [l]=liste(avecNote);
  assert.deepEqual(l.absorbees,['extra:n']);
  const pris=possederLigne(avecNote,l,true);
  assert.deepEqual(etat(pris),[[K,true]]);
  assert.deepEqual(remettrePossession(pris,l,avecNote.lignePossedees),avecNote);
  const [lp]=liste(pris),remis=possederLigne(pris,lp,false);
  assert.deepEqual(etat(remis),[[K,false]]);
  assert.deepEqual(liste(remis)[0].absorbees,['extra:n']);
  assert.deepEqual(remettrePossession(remis,lp,pris.lignePossedees),pris);
});
test('une commande payée ne laisse aucune note absorbée à acheter',()=>{
  const e={...avecNote,extras:[note(),note('n2')]},lignes=liste(e);
  const order={id:'o',shop:'carrefour',listId:'main',keys:[K],items:[{name:'Adoucisseur',product_id:A,quantity:2,ean13:null}]};
  const cles=received(order,'main',lignes,[{item:'Adoucisseur',product_id:A,ok:true,quantity:2}]);
  assert.deepEqual(cles,[K]);
  const apres=lignes.filter(l=>cles.includes(l.key)).reduce((s,l)=>possederLigne(s,l,true),e);
  assert.deepEqual(etat(apres),[[K,true]]);
});
test('associer une note à un produit déjà pris prend la quantité de la note',()=>{
  const cinq={...besoin,ligneQuantites:{[K]:5}};
  assert.equal(quantiteAssociee(liste(cinq),A,1),5);
  assert.equal(quantiteAssociee(liste({...cinq,lignePossedees:{[K]:true}}),A,1),1);
  assert.equal(quantiteAssociee([],A,3),3);
});
test('ancien retrait, 0 sur la seule clé du produit : la note est visible',()=>{
  assert.deepEqual(etat({...avecNote,ligneQuantites:{[K]:0}}),[['extra:n',false]]);
  assert.deepEqual(etat(retirerLigne(avecNote,liste(avecNote)[0])),[]);
});
test('ancien « pris », coché sur la seule clé du produit : la note est visible',()=>{
  assert.deepEqual(etat({...avecNote,lignePossedees:{[K]:true}}).filter(x=>!x[1]),[['extra:n',false]]);
});

const base=project(avecNote),lire=d=>etat({...vide,...d,extras:Object.values(d.extras)});
const dater=(d,ajouteLe)=>({...d,manques:{...d.manques,[K]:{...d.manques[K],ajouteLe}}});
const coche=project(possederLigne(avecNote,liste(avecNote)[0],true));
test('deux appareils : coché ici, renoté là-bas, le besoin reste à acheter',()=>{
  const ailleurs=dater(base,T2),aAcheter=d=>lire(d).filter(x=>!x[1]).map(x=>x[0]);
  assert.deepEqual(aAcheter(merge(base,coche,ailleurs)),[K]);
  assert.deepEqual(aAcheter(merge(base,ailleurs,coche)),[K]);
  // « Déjà chez moi » dans Habitudes écrit aussi le statut du produit.
  const have={...coche,quotidien:{[A]:'have'}},lu=merge(base,have,ailleurs);
  assert.deepEqual(aAcheter(lu),[K]);
  assert.equal(lu.quotidien[A],'needed');
  const neuve={...base,extras:{...base.extras,n2:note('n2')},manques:{...base.manques,'extra:n2':{name:'Adoucisseur',source:'siri',ajouteLe:T2}}};
  assert.deepEqual(aAcheter(merge(base,coche,neuve)),['extra:n2']);
});
test('deux appareils : un achat que personne n’a contredit reste pris',()=>{
  for(const lu of [merge(base,coche,base),merge(base,base,coche),merge(base,dater(coche,T3),dater(base,T2)),merge(base,coche,dater(coche,T2))])
    assert.deepEqual(lire(lu),[[K,true]]);
});
