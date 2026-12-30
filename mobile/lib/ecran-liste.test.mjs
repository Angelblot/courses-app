// Le jour affiché est celui de l'appareil : on le fixe avant tout calcul de date.
process.env.TZ='Europe/Paris';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {annonceLigne,boutonPrincipal,detailLigne,lignesDuNom,listeAOuvrir,provenances,quantiteLisible,resume,sections} from './ecran-liste.ts';
import {choisirPour,listeMaison} from './liste-maison.ts';
import {creerLibelles} from './ticket.ts';

const ligne=(key,name,rayon='autre',extra={})=>({key,name,rayon,product_id:key.startsWith('produit:')?key.slice(8):null,ean13:null,owned:false,
  totalQuantity:1,unit:'unité',sources:[],candidats:[],aPreciser:false,...extra});
const cles=(...args)=>sections(...args).map(s=>[s.titre,s.lignes.map(l=>l.key)]);
const huitLignes=['a','b','c','d','e','f','g','h'].map(k=>ligne(k,k)),uneLigne=[ligne('a','a')];
const commande={id:'o',shop:'carrefour',listId:'main',items:[],keys:[]};

test('le résumé compte ce qui reste à acheter et donne la plus ancienne date',()=>{
  assert.equal(resume(huitLignes,{a:{ajouteLe:'2026-12-01T09:00:00Z'}}),'8 produits notés depuis le 1er décembre');
  assert.equal(resume(huitLignes,{a:{ajouteLe:'2026-12-12T09:00:00Z'},b:{ajouteLe:'2026-12-03T09:00:00Z'}}),'8 produits notés depuis le 3 décembre');
  assert.equal(resume(huitLignes,{}),'8 produits à acheter');
  assert.equal(resume(huitLignes,undefined),'8 produits à acheter');
  assert.equal(resume(uneLigne,{}),'1 produit à acheter');
  assert.equal(resume(uneLigne,{a:{ajouteLe:'2026-12-02T09:00:00Z'}}),'1 produit noté depuis le 2 décembre');
});
test('le résumé ignore les lignes prises, leur date et les dates illisibles',()=>{
  const pris=[ligne('a','a','autre',{owned:true}),...huitLignes.slice(1)];
  assert.equal(resume(pris,{a:{ajouteLe:'2026-12-01T09:00:00Z'},b:{ajouteLe:'2026-12-05T09:00:00Z'}}),'7 produits notés depuis le 5 décembre');
  assert.equal(resume(huitLignes,{a:{ajouteLe:'1'},b:{ajouteLe:'hier'}}),'8 produits à acheter');
  assert.equal(resume([pris[0]],{}),'Tout est pris');
  assert.equal(resume([],{}),'');
});
test('le résumé lit la date des notes absorbées par une ligne de repas',()=>{
  const repas=ligne('produit:p','Lait','pls',{absorbees:['extra:x']});
  assert.equal(resume([repas],{'extra:x':{ajouteLe:'2026-11-28T09:00:00Z'}}),'1 produit noté depuis le 28 novembre');
});
test('le jour du résumé est celui de l’appareil, pas celui de Londres',()=>{
  assert.equal(resume(uneLigne,{a:{ajouteLe:'2026-11-30T23:30:00Z'}}),'1 produit noté depuis le 1er décembre');
});

test('le bouton principal : parcours, puis commande, puis préparation',()=>{
  assert.deepEqual(boutonPrincipal({sessionEtape:'recettes',order:commande}),{libelle:'Reprendre mes courses',vers:'parcours'});
  assert.deepEqual(boutonPrincipal({order:commande}),{libelle:'Suivre mon drive',vers:'drive'});
  assert.deepEqual(boutonPrincipal({}),{libelle:'Préparer mes courses',vers:'parcours'});
});

test('les groupes d’abord, puis les rayons dans leur ordre',()=>{
  const lignes=[ligne('produit:c1','Café moulu','epicerie'),ligne('produit:b','Beurre','pls'),ligne('produit:g','Glace','surgeles'),
    ligne('produit:p','Poires','fruits_legumes'),ligne('produit:c2','Capsules','epicerie'),ligne('produit:r','Riz','epicerie')];
  const manques={'produit:c1':{groupLabel:'café'},'produit:c2':{groupLabel:'café'}};
  assert.deepEqual(cles(lignes,manques),[['Café',['produit:c1','produit:c2']],['Fruits & légumes',['produit:p']],
    ['Produits laitiers',['produit:b']],['Épicerie',['produit:r']],['Surgelés',['produit:g']]]);
  assert.deepEqual(sections(lignes,manques).map(s=>s.groupe),[true,false,false,false,false]);
  const toutes=sections(lignes,manques).map(s=>s.cle);
  assert.equal(new Set(toutes).size,toutes.length);
});
test('Droguerie, Hygiène et Maison forment une seule section, à la place de la première',()=>{
  const lignes=[ligne('produit:g','Glace','surgeles'),ligne('produit:m','Ampoule','maison'),ligne('produit:d','Lessive','droguerie'),
    ligne('produit:h','Savon','parfumerie'),ligne('produit:e','Riz','epicerie')];
  assert.deepEqual(cles(lignes,{}),[['Épicerie',['produit:e']],['Maison et hygiène',['produit:m','produit:d','produit:h']],['Surgelés',['produit:g']]]);
});
test('une note libre va au rayon de ses semblables, un mot inconnu dans Autres',()=>{
  const lignes=[ligne('extra:1','lait'),ligne('extra:2','machin bidule')];
  assert.deepEqual(cles(lignes,{}),[['Produits laitiers',['extra:1']],['Autres',['extra:2']]]);
  // Le catalogue du foyer passe avant les mots courants.
  const libelles=creerLibelles([{id:'k',name:'Zorglub 200 g',product_type:'zorglub',category:'surgeles',brand:null,unit:'unité'}]);
  assert.deepEqual(cles([ligne('extra:3','Zorglub')],{},libelles),[['Surgelés',['extra:3']]]);
});
test('un produit pris reste à sa place, et chaque ligne paraît une seule fois',()=>{
  const lignes=[ligne('produit:a','Beurre','pls'),ligne('produit:b','Crème','pls',{owned:true}),ligne('produit:c','Lait','pls')];
  assert.deepEqual(cles(lignes,{}),[['Produits laitiers',['produit:a','produit:b','produit:c']]]);
  // Un rayon inconnu ne fait pas disparaître le produit.
  assert.deepEqual(cles([ligne('produit:z','Truc','jardin')],{}),[['Autres',['produit:z']]]);
  assert.deepEqual(sections([],{}),[]);
});

test('la quantité dit un nombre d’articles, ou une mesure quand le produit se vend ainsi',()=>{
  assert.equal(quantiteLisible(ligne('produit:a','Lait','pls',{totalQuantity:6})),'6');
  assert.equal(quantiteLisible(ligne('produit:a','Pommes','fruits_legumes',{totalQuantity:1.5,unit:'kg'})),'1,5 kg');
  // « 1 g » serait faux : c'est un article à préciser, ou un ingrédient compté en articles.
  assert.equal(quantiteLisible(ligne('produit:a','Riz','epicerie',{unit:'g',aPreciser:true})),'1');
  assert.equal(quantiteLisible(ligne('ingredient:x::g','Sauce soja','epicerie',{unit:'g'})),'1');
});
test('sous le nom court, la fiche exacte, ou de quoi la reconnaître si elle dit la même chose',()=>{
  const lait=ligne('produit:l','Lait demi-écrémé UHT 6 x 1L');
  assert.equal(detailLigne(lait,'Lait'),'Lait demi-écrémé UHT 6 x 1L');
  assert.equal(detailLigne(ligne('produit:a','Avocat'),'Avocat',{brand:'Bio Village',grammage_g:null,volume_ml:1000}),'Bio Village, 1 L');
  assert.equal(detailLigne(ligne('produit:a','Avocat'),'Avocat',{brand:null,grammage_g:250,volume_ml:null}),'250 g');
  assert.equal(detailLigne(ligne('produit:a','Avocat'),'Avocat'),'');
  assert.equal(detailLigne(ligne('ingredient:x','Sauce soja','epicerie',{besoin:'2 cuillère à soupe pour les recettes'}),'Sauce soja'),'2 cuillère à soupe pour les recettes');
});

test('la provenance nomme chaque repas avec sa quantité',()=>{
  const e={selectedRecipes:{g:2,b:1},quotidien:{},quotidienQty:{},extras:[],choixProduits:{},drives:[],ligneQuantites:{},lignePossedees:{}};
  const recette=(id,name,...ingredients)=>({id,name,ingredients});
  const champignons=q=>({name:'Champignons',unit:'g',quantity_per_serving:q,rayon:'fruits_legumes'});
  const [l]=listeMaison(e,[recette('g','Galette forestière',champignons(160)),recette('b','Brochettes',champignons(100.5),champignons(20))],[]);
  assert.deepEqual(provenances(l,{}),['320 g pour Galette forestière','120,5 g pour Brochettes']);
  const [o]=listeMaison({...e,selectedRecipes:{g:4}},[recette('g','Gratin',{name:'Oignons',unit:'unité',quantity_per_serving:.5,rayon:'fruits_legumes'})],[]);
  assert.deepEqual(provenances(o,{}),['2 pour Gratin']);
});
test('la provenance d’une note dit par où elle est arrivée',()=>{
  const note=ligne('extra:1','Café','autre',{sources:[{type:'extra',label:'Noté',qty:1}]});
  assert.deepEqual(provenances(note,{'extra:1':{name:'Café',source:'siri'}}),['Ajouté via Siri']);
  assert.deepEqual(provenances(note,{'extra:1':{name:'Café',source:'rappels'}}),['Repris de Rappels']);
  assert.deepEqual(provenances(note,{}),['Noté dans la liste']);
  const habitude=ligne('produit:h','Riz','epicerie',{sources:[{type:'quotidien',label:'Habitudes',qty:1},{type:'extra',label:'Siri',qty:1}]});
  assert.deepEqual(provenances(habitude,{}),['Dans tes habitudes','Ajouté via Siri']);
});

test('une note absorbée par un repas garde sa provenance',()=>{
  const repas=ligne('produit:p','Lait','pls',{absorbees:['extra:w','extra:r'],
    sources:[{type:'recipe',label:'Crêpes',qty:1,unit:'l'},{type:'extra',label:'Noté',qty:1},{type:'extra',label:'Noté',qty:1}]});
  assert.deepEqual(provenances(repas,{'extra:w':{source:'widget'},'extra:r':{source:'rappels'}}),
    ['1 l pour Crêpes','Ajouté depuis le widget','Repris de Rappels']);
  assert.deepEqual(provenances(repas,{'extra:w':{source:'manuel'}}),['1 l pour Crêpes','Noté dans la liste']);
});
test('la provenance d’une note absorbée ne remplace pas celle du produit',()=>{
  const l=ligne('produit:p','Lait','pls',{absorbees:['extra:w'],sources:[{type:'quotidien',label:'Noté',qty:1},{type:'extra',label:'Noté',qty:1}]});
  assert.deepEqual(provenances(l,{'produit:p':{source:'manuel'},'extra:w':{source:'widget'}}),['Noté dans la liste','Ajouté depuis le widget']);
});

const pates=id=>({id,name:`Pâtes ${id}`,unit:'unité',ean13:null,category:null,product_type:null});
const plat={id:'r',name:'Gratin',ingredients:[{id:'i',name:'Pâtes A',quantity_per_serving:1,unit:'unité',rayon:'epicerie',product_id:'A'}]};
const etatRepas=extra=>({selectedRecipes:{r:2},choixProduits:{},quotidien:{},quotidienQty:{},extras:[],lignePossedees:{},ligneQuantites:{},...extra});
const apresChoix=extra=>{
  const e=etatRepas(extra),[avant]=listeMaison(e,[plat],[pates('A'),pates('B')]).filter(l=>l.choixKey);
  const suite=choisirPour(e,avant.choixKey,'B');
  return {e,suite,ligne:listeMaison(suite,[plat],[pates('A'),pates('B')]).find(l=>l.key==='produit:B')};
};
test('choisir un produit retiré ou déjà pris remet le besoin à acheter',()=>{
  for(const extra of [{ligneQuantites:{'produit:B':0}},{lignePossedees:{'produit:B':true}},{ligneQuantites:{'produit:B':0},lignePossedees:{'produit:B':true}},{quotidien:{B:'have'}}]){
    const {ligne:l}=apresChoix(extra);
    assert.ok(l,JSON.stringify(extra));
    assert.equal(l.owned,false,JSON.stringify(extra));
    assert.equal(l.totalQuantity,2);
  }
});
test('choisir un produit garde les quantités réglées à la main et ne modifie pas l’état reçu',()=>{
  const quantites={'produit:B':4,'portion:produit:B:2':3,'produit:Z':0},{e,suite,ligne:l}=apresChoix({ligneQuantites:quantites});
  assert.deepEqual(suite.ligneQuantites,quantites);
  assert.equal(l.totalQuantity,3);
  assert.deepEqual(e.choixProduits,{});
  assert.deepEqual(e.lignePossedees,{});
});

test('VoiceOver annonce une ligne prise juste après son nom',()=>{
  assert.equal(annonceLigne(ligne('a','Lait'),'Lait','Lactel, 1 L'),'Lait, Lactel, 1 L, quantité 1');
  assert.equal(annonceLigne(ligne('a','Lait','pls',{owned:true}),'Lait',''),'Lait, pris, quantité 1');
});

test('retaper un nom vise la seule ligne encore à acheter',()=>{
  const pris=ligne('produit:p','Lait','pls',{owned:true}),neuve=ligne('extra:n','lait'),autre=ligne('extra:o','Sel');
  assert.deepEqual(lignesDuNom([pris,neuve,autre],'LAIT').map(l=>l.key),['extra:n']);
  assert.deepEqual(lignesDuNom([pris,autre],'Lait').map(l=>l.key),['produit:p']);
  // Plusieurs lignes à acheter, ou plusieurs prises : à l'utilisateur de choisir.
  assert.equal(lignesDuNom([pris,neuve,ligne('extra:m','Lait')],'Lait').length,3);
  assert.equal(lignesDuNom([pris,{...neuve,owned:true}],'Lait').length,2);
  // Avec un produit précis, le nom ne compte pas. Un nom vide ne vise rien.
  assert.deepEqual(lignesDuNom([pris,neuve],'Lait','p').map(l=>l.key),['produit:p']);
  assert.deepEqual(lignesDuNom([ligne('extra:v','')],' '),[]);
});

test('un lien du widget ouvre la liste du foyer sans défaire un parcours ni un envoi',()=>{
  assert.equal(listeAOuvrir('main',{activeList:'fete'}),'main');
  assert.equal(listeAOuvrir('main',{activeList:'main'}),null);
  // Avant tout changement de liste, aucune n'est nommée : c'est déjà celle du foyer.
  assert.equal(listeAOuvrir('main',{}),null);
  assert.equal(listeAOuvrir('main',{activeList:'fete',sessionEtape:'recettes'}),null);
  assert.equal(listeAOuvrir('main',{activeList:'fete',envoiEnDoute:'x'}),null);
  assert.equal(listeAOuvrir('inconnue',{activeList:'fete'}),null);
  assert.equal(listeAOuvrir(undefined,{activeList:'fete'}),null);
});
