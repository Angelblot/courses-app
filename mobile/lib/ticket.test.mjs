import {test} from 'node:test';
import assert from 'node:assert/strict';
import {creerLibelles,ticketDe} from './ticket.ts';
import {iconeConnue,iconeDe,ICONES_DES_MOTS,SECOURS} from './icones-ticket.ts';
import {GLYPHES} from './glyphes.ts';
import {RAYONS} from './rayons.ts';

// Fiches inventées : aucune ne vient du catalogue d'un foyer.
let n=0;
const fiche=(name,product_type,category,brand=null)=>({id:`p${++n}`,name,product_type,category,brand,unit:'unité'});
const deo=fiche('Déodorant bille Anti-transpirant Protection 5 Sans Alcool','deodorant','parfumerie','Narta');
const crepes=fiche('Crêpes fourrées chocolat x8','crepes','epicerie','Whaou');
const cafe1=fiche('Café moulu pur arabica 250 g','cafe','epicerie','Carte Noire');
const cafe2=fiche('Capsules espresso intense x10','cafe','epicerie',"L'Or");
const cafe3=fiche('Café en grains 1 kg','cafe','epicerie','Lavazza');
const pointe=fiche('Stylo bille Bic 4 pièces','pointe','maison','Bic');
const lait=fiche('Lait demi-écrémé UHT 6 x 1L','lait','pls','Lactel');
const tout=fiche('Essuie-tout décoré 6 rouleaux','essuie-tout','droguerie','Okay');
const L=creerLibelles([deo,crepes,cafe1,cafe2,cafe3,pointe,lait,tout]);
const nom=(...f)=>{const p=fiche(...f);return creerLibelles([p]).produit(p).nom;};

test('un produit porte son type, bien écrit',()=>{
  assert.equal(L.produit(deo).nom,'Déodorant');
  assert.equal(L.produit(crepes).nom,'Crêpes');
  assert.equal(L.produit(cafe2).nom,'Café');
  assert.equal(L.produit(lait).nom,'Lait');
  assert.equal(nom('Miel de fleurs 500g','miel','epicerie','Lune de Miel'),'Miel');
  assert.equal(nom('Allume-feu naturel 48 cubes','allume-feu','maison'),'Allume-feu');
  assert.equal(nom('Pommes de terre à purée 2,5 kg','pomme de terre','fruits_legumes'),'Pommes de terre');
  assert.equal(nom('Œufs plein air x12','oeuf','charcuterie'),'Œufs');
});
test('un type qui ne veut rien dire laisse place à la fiche, sans marque ni contenance, en trois mots',()=>{
  assert.equal(L.produit(pointe).nom,'Stylo bille');
  assert.equal(nom('Papier aluminium Albal 30 m','papier','maison','Albal'),'Papier aluminium');
  assert.equal(nom('12 x Tablettes lave-vaisselle tout en un - 40 lavages','tablettes','droguerie','Sun'),'Tablettes lave-vaisselle');
  assert.equal(nom('Sacs poubelle 50L à lien coulissant','sac','maison'),'Sacs poubelle');
  assert.equal(nom('LIQUIDE VAISSELLE CITRON 1,5 L','liquide','droguerie'),'Liquide vaisselle');
  // Tout retirer ne laisse jamais un nom vide.
  assert.equal(nom('Bic 4 pièces','pointe','maison','Bic'),'Bic');
  assert.equal(nom('6 x 1 L','voir','boissons'),'6 x 1 L');
  assert.equal(nom('Coca-Cola Zéro sucres 1,75L','sucre','boissons','Coca-Cola'),'Coca-Cola');
  assert.equal(nom('Lessive capsules 3 en 1 x30','cafe','droguerie'),'Lessive capsules');
});
test('un type trop large, ou cité comme un simple ingrédient, ne trompe pas sur le produit',()=>{
  assert.equal(nom('Shampooing Nutrition 250 ml','gel douche','parfumerie'),'Shampoing');
  assert.equal(nom('Spaghetti n°5 500 g','pate','epicerie','Barilla'),'Spaghetti');
  assert.equal(nom('Pâtes Penne Rigate 500g','pate','epicerie'),'Pâtes');
  assert.equal(nom('Pâte feuilletée pur beurre 230g','pate','pls'),'Pâte feuilletée');
  assert.equal(nom('Pâté de campagne 180 g','pate','charcuterie'),'Pâté de campagne');
  assert.equal(nom("Thon à l'huile de tournesol 140 g",'huile','epicerie'),"Thon à l'huile");
  // Le type déduit du nom attrape parfois un bout de mot : « bœuf » contient « œuf », « croquette » contient « roquette ».
  assert.equal(nom('Steaks hachés pur boeuf x2','oeuf','pls'),'Steaks hachés');
  assert.equal(nom('Croquettes pour chat au saumon 3kg','salade','autre'),'Croquettes pour chat');
  assert.equal(nom('Lessive capsules fraîcheur','cafe','droguerie'),'Lessive capsules fraîcheur');
  // Déduit de la catégorie, il en sait plus que le nom.
  assert.equal(nom('Menthe Verte 75 cl','sirop','boissons'),'Sirop');
  assert.equal(nom('Chips saveur poulet rôti 135 g','poulet','epicerie'),'Chips');
  assert.equal(nom('Brosses à dents souples x3','brosses','parfumerie'),'Brosses à dents');
  assert.equal(nom('Lait de coco 40 cl','lait','epicerie'),'Lait de coco');
});
test('une note garde son texte, avec une majuscule',()=>{
  assert.equal(L.note('  piles LR6 ').nom,'Piles LR6');
  assert.equal(L.note('œufs').nom,'Œufs');
  assert.equal(L.note('é'.repeat(300)).nom.length,120);
});
test('le rayon d’une note vient du catalogue, puis des mots courants',()=>{
  assert.equal(L.note('lait').rayon,'pls');
  assert.equal(L.note('piles').rayon,'maison');
  assert.equal(L.note('xyzzy').rayon,'autre');
  // Le catalogue du foyer l'emporte sur les mots courants.
  const ailleurs=fiche('Piles alcalines AA','piles','droguerie');
  assert.equal(creerLibelles([ailleurs]).note('Piles').rayon,'droguerie');
  // Une sauce n'est pas rangée avec les tomates.
  const tomates=fiche('Tomates grappe','tomate','fruits_legumes');
  assert.equal(creerLibelles([tomates]).note('sauce tomate').rayon,'epicerie');
});

const ligne=(key,name,extra={})=>({key,name,product_id:null,rayon:'autre',owned:false,totalQuantity:1,unit:'unité',sources:[],candidats:[],aPreciser:false,ean13:null,...extra});
const deFiche=(p,extra)=>ligne('produit:'+p.id,p.name,{product_id:p.id,rayon:p.category,...extra});
const T1='2026-12-30T08:00:00Z',T2='2026-12-30T09:00:00Z';
const note=(ajouteLe,plus={})=>({name:'x',source:'manuel',...(ajouteLe?{ajouteLe}:{}),...plus});

test('ligne : la fiche si elle est connue, sinon le nom noté et le rayon de la ligne',()=>{
  assert.equal(L.ligne(deFiche(deo)).nom,'Déodorant');
  assert.equal(L.ligne(ligne('produit:parti','moutarde',{product_id:'parti'})).nom,'Moutarde');
  assert.deepEqual(L.ligne(ligne('ingredient:x','fromage de brebis',{rayon:'pls'})),{nom:'Fromage de brebis',rayon:'pls',icone:'fromage'});
});
test('trois références groupées et une note donnent une seule ligne, à la date la plus récente',()=>{
  const lignes=[...[cafe1,cafe2,cafe3].map(p=>deFiche(p)),ligne('extra:a','café')];
  const manques={...Object.fromEntries([cafe1,cafe2,cafe3].map(p=>['produit:'+p.id,note(T1,{groupLabel:'café'})])),'extra:a':note(T2)};
  const t=ticketDe(lignes,manques,L);
  assert.deepEqual(t,[{cle:'cafe',nom:'Café',rayon:'epicerie',icone:'cafe',ajouteLe:T2}]);
});
test('le nom du groupe Siri ne sert que sur le ticket',()=>{
  const l=deFiche(cafe1);
  assert.equal(ticketDe([l],{[l.key]:note(T1,{groupLabel:'petit noir'})},L)[0].nom,'Petit noir');
  assert.equal(L.ligne(l).nom,'Café');
});
test('les synonymes se réunissent sous le nom de l’ajout le plus récent',()=>{
  const lignes=[deFiche(tout),ligne('extra:s','sopalin')];
  const t=(a,b)=>ticketDe(lignes,{['produit:'+tout.id]:note(a),'extra:s':note(b)},L);
  assert.deepEqual(t(T1,T2).map(l=>[l.nom,l.ajouteLe,l.rayon]),[['Sopalin',T2,'droguerie']]);
  assert.deepEqual(t(T2,T1).map(l=>[l.nom,l.ajouteLe]),[['Essuie-tout',T2]]);
  assert.equal(ticketDe([ligne('extra:p','pomme de terre'),ligne('extra:q','pommes de terre')],{},L).length,1);
  // Même lettres, mais pas le même besoin.
  assert.equal(ticketDe([ligne('extra:p','pâtes'),ligne('extra:q','pâté')],{},L).length,2);
});
test('les plus récents d’abord, puis les non datés par ordre alphabétique français',()=>{
  const lignes=['yaourts','éponges','Zeste','avocats','miel'].map(x=>ligne('extra:'+x,x));
  const t=ticketDe(lignes,{'extra:miel':note(T1),'extra:yaourts':note(T2)},L);
  assert.deepEqual(t.map(l=>l.nom),['Yaourts','Miel','Avocats','Éponges','Zeste']);
  assert.ok(t.slice(2).every(l=>!('ajouteLe' in l)));
});
test('une ligne possédée est absente, une note orpheline aussi',()=>{
  assert.deepEqual(ticketDe([ligne('extra:a','miel',{owned:true})],{'extra:a':note(T1),'extra:parti':note(T2)},L),[]);
  assert.deepEqual(ticketDe([],undefined,L),[]);
});
test('dates : illisible vaut absente, millisecondes retirées sans perdre l’ordre',()=>{
  const lignes=['a1','b1','c1','d1'].map(x=>ligne('extra:'+x,x));
  const t=ticketDe(lignes,{'extra:a1':note('2026-12-30T08:00:00.100Z'),'extra:b1':note('2026-12-30T08:00:00.900Z'),
    'extra:c1':note('demain'),'extra:d1':note('1')},L);
  assert.deepEqual(t.map(l=>[l.nom,l.ajouteLe]),[['B1',T1],['A1',T1],['C1',undefined],['D1',undefined]]);
});
test('au plus 200 lignes, 65 536 octets et des clés uniques, même avec des noms démesurés ou sans lettres',()=>{
  const lignes=Array.from({length:230},(_,i)=>ligne('extra:'+i,`produit ${i}`));
  const t=ticketDe(lignes,{'extra:229':note(T1)},L);
  assert.equal(t.length,200);
  assert.equal(t[0].nom,'Produit 229');
  assert.equal(new Set(t.map(l=>l.cle)).size,200);
  const longs=ticketDe(Array.from({length:200},(_,i)=>ligne('extra:'+i,`${i} ${'茶'.repeat(300)}`)),{},L);
  assert.ok(longs.length>50&&Buffer.byteLength(JSON.stringify(longs,null,1))<65536);
  const signes=ticketDe([ligne('extra:a','茶'),ligne('extra:b','!!')],{},L);
  assert.equal(new Set(signes.map(l=>l.cle)).size,2);
  assert.ok(signes.every(l=>l.cle));
});

test('chaque icône citée existe dans la police',()=>{
  for(const nom of [...Object.keys(ICONES_DES_MOTS),...Object.values(SECOURS)]) assert.ok(Object.hasOwn(GLYPHES,nom),nom);
  assert.deepEqual(Object.keys(SECOURS).sort(),RAYONS.map(r=>r.cle).sort());
  // Le serveur pose « autre » quand l'appareil n'a rien dit.
  assert.equal(SECOURS.autre,'autre');
  for(const nom of ['ajouter','compte','liste','recettes','drive','recherche','fermer','chevron','coche','corbeille']) assert.ok(Object.hasOwn(GLYPHES,nom),nom);
});
test('un mot ne désigne qu’une icône',()=>{
  const mots=Object.values(ICONES_DES_MOTS).flatMap(([,liste])=>liste.split(',').map(m=>m.trim()));
  assert.deepEqual(mots.filter((m,i)=>mots.indexOf(m)!==i),[]);
  for(const m of mots) assert.ok(iconeConnue(m),m);
});
test('l’icône suit le premier mot reconnu, sinon le rayon',()=>{
  assert.equal(iconeDe('deodorant','parfumerie'),'deodorant');
  assert.equal(iconeDe('Pommes de terre','fruits_legumes'),'legume');
  assert.equal(iconeDe('Pommes','fruits_legumes'),'pomme');
  assert.equal(iconeDe(null,'surgeles'),SECOURS.surgeles);
  assert.equal(iconeDe('xyzzy','pls'),SECOURS.pls);
  // Un gel au citron ne se range pas avec les agrumes.
  assert.equal(iconeDe('Gel WC citron','droguerie'),SECOURS.droguerie);
});
