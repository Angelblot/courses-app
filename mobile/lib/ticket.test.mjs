import {test} from 'node:test';
import assert from 'node:assert/strict';
import {creerLibelles,ticketDe} from './ticket.ts';
import {iconeConnue,iconeDe,ICONES_DES_MOTS,SECOURS} from './icones-ticket.ts';
import {GLYPHES} from './glyphes.ts';
import {RAYONS} from './rayons.ts';
import {listeMaison} from './liste-maison.ts';
import {normalizeProductType} from './typology.ts';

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
  assert.equal(L.produit(crepes).nom,'Crêpes fourrées chocolat');
  assert.equal(L.produit(cafe2).nom,'Café');
  assert.equal(L.produit(lait).nom,'Lait');
  assert.equal(nom('Miel de fleurs 500g','miel','epicerie','Lune de Miel'),'Miel de fleurs');
  assert.equal(nom('Allume-feu naturel 48 cubes','allume-feu','maison'),'Allume-feu');
  assert.equal(nom('Pommes de terre à purée 2,5 kg','pomme de terre','fruits_legumes'),'Pommes de terre');
  assert.equal(nom('Œufs plein air x12','oeuf','charcuterie'),'Œufs');
});
test('un type qui ne veut rien dire laisse place à la fiche, sans marque ni contenance, en trois mots',()=>{
  assert.equal(L.produit(pointe).nom,'Stylo bille');
  assert.equal(nom('Papier aluminium Albal 30 m','papier','maison','Albal'),'Papier aluminium');
  assert.equal(nom('12 x Tablettes lave-vaisselle tout en un - 40 lavages','tablettes','droguerie','Sun'),'Tablettes lave-vaisselle');
  assert.equal(nom('Sacs poubelle 50L à lien coulissant','sac','maison'),'Sacs poubelle');
  assert.equal(nom('LIQUIDE VAISSELLE CITRON 1,5 L','liquide','droguerie'),'Liquide vaisselle citron');
  // Tout retirer ne laisse jamais un nom vide.
  assert.equal(nom('Bic 4 pièces','pointe','maison','Bic'),'Bic');
  assert.equal(nom('6 x 1 L','voir','boissons'),'6 x 1 L');
  assert.equal(nom('Coca-Cola Zéro sucres 1,75L','sucre','boissons','Coca-Cola'),'Coca-Cola Zéro sucres');
  assert.equal(nom('Lessive capsules 3 en 1 x30','cafe','droguerie'),'Lessive capsules');
  // Une coupe ne casse pas un complément.
  assert.equal(nom('Purée de pommes de terre 520g','pomme de terre','epicerie'),'Purée de pommes de terre');
});
test('une marque après un chiffre n’est pas une contenance, et l’emballage ne change pas le besoin',()=>{
  assert.equal(nom("Café capsules Lungo profondo intensité 8 L'OR x20",'cafe','epicerie',"L'Or"),'Café profondo');
  assert.equal(nom('Café capsules Lungo profondo intensité 8 L’OR x20','cafe','epicerie','L’Or'),'Café profondo');
  assert.equal(nom('Lait demi-écrémé bouteille 1 L','lait','pls'),'Lait');
  assert.equal(nom('Lait entier brique 6 x 1L','lait','pls'),'Lait');
  assert.equal(nom('Moutarde classique 370 g','moutarde','epicerie'),'Moutarde');
});
test('un type trop large, ou cité comme un simple ingrédient, ne trompe pas sur le produit',()=>{
  assert.equal(nom('Shampooing Nutrition 250 ml','gel douche','parfumerie'),'Shampoing Nutrition');
  assert.equal(nom('Elsève Huile Extraordinaire','elseve','parfumerie','Elsève'),'Huile Extraordinaire');
  assert.equal(nom('Spaghetti n°5 500 g','pate','epicerie','Barilla'),'Spaghetti');
  assert.equal(nom('Pâtes Penne Rigate 500g','pate','epicerie'),'Pâtes Penne Rigate');
  assert.equal(nom('Pâte feuilletée pur beurre 230g','pate','pls'),'Pâte feuilletée pur beurre');
  assert.equal(nom('Pâté de campagne 180 g','pate','charcuterie'),'Pâté de campagne');
  assert.equal(nom("Thon à l'huile de tournesol 140 g",'huile','epicerie'),"Thon à l'huile de tournesol");
  // Le type déduit du nom attrape parfois un bout de mot : « bœuf » contient « œuf », « croquette » contient « roquette ».
  assert.equal(nom('Steaks hachés pur boeuf x2','oeuf','pls'),'Steaks hachés pur boeuf');
  assert.equal(nom('Croquettes pour chat au saumon 3kg','salade','autre'),'Croquettes pour chat au saumon');
  assert.equal(nom('Lessive capsules fraîcheur','cafe','droguerie'),'Lessive capsules fraîcheur');
  // Déduit de la catégorie, il en sait plus que le nom.
  assert.equal(nom('Menthe Verte 75 cl','sirop','boissons'),'Sirop menthe verte');
  assert.equal(nom('Chips saveur poulet rôti 135 g','poulet','epicerie'),'Chips saveur poulet rôti');
  assert.equal(nom('Brosses à dents souples x3','brosses','parfumerie'),'Brosses à dents souples');
  assert.equal(nom('Lait de coco 40 cl','lait','epicerie'),'Lait de coco');
});
/** Les fiches qui finissent sur la même ligne que la première. */
const reunies=(simple,...autres)=>{
  const fiches=[simple,...autres].map(([name,category])=>fiche(name,normalizeProductType(name),category)), l=creerLibelles(fiches);
  const cle=p=>ticketDe([deFiche(p)],{},l)[0].cle;
  return fiches.slice(1).filter(p=>cle(p)===cle(fiches[0])).map(p=>p.name);
};
test('le type cité après un autre produit ne le désigne pas',()=>{
  for(const [name,rayon,attendu] of [
    ['Jus de pomme 1L','boissons','Jus de pomme'],['Pizza 4 fromages','surgeles','Pizza 4 fromages'],['Thé glacé pêche','boissons','Thé glacé pêche'],
    ['Lait concentré sucré','epicerie','Lait concentré sucré'],['Vinaigre de riz 250ml','epicerie','Vinaigre de riz'],['Nouilles de riz','epicerie','Nouilles de riz'],
    ['Lait de riz 1L','epicerie','Lait de riz'],['Bouillon de poulet x10','epicerie','Bouillon de poulet'],['Thé vert menthe','epicerie','Thé vert menthe'],
    ['Pizza au chorizo','surgeles','Pizza au chorizo']])
    assert.equal(nom(name,normalizeProductType(name),rayon),attendu);
  assert.deepEqual(reunies(['Pommes Golden','fruits_legumes'],['Jus de pomme','boissons']),[]);
  assert.deepEqual(reunies(['Fromage','pls'],['Pizza 4 fromages','surgeles']),[]);
  assert.deepEqual(reunies(['Glace vanille','surgeles'],['Thé glacé pêche','boissons']),[]);
  assert.deepEqual(reunies(['Sucre','epicerie'],['Lait concentré sucré','epicerie']),[]);
  assert.deepEqual(reunies(['Riz basmati','epicerie'],['Vinaigre de riz','epicerie'],['Nouilles de riz','epicerie'],['Lait de riz','epicerie']),[]);
  assert.deepEqual(reunies(['Poulet fermier 1kg','pls'],['Filets de poulet x2','pls'],['Cuisses de poulet','pls'],['Bouillon de poulet','epicerie'],['Nuggets de poulet','surgeles']),[]);
  assert.deepEqual(reunies(['Œufs x6','charcuterie'],["Blancs d'œufs 50cl",'charcuterie']),[]);
});
test('un complément ou un adjectif qui change le besoin garde sa ligne',()=>{
  assert.deepEqual(reunies(['Eau minérale 6x1,5L','boissons'],['Eau gazeuse 1L','boissons'],['Eau minérale gazeuse','boissons'],['Eau minérale naturelle','boissons']),['Eau minérale naturelle']);
  assert.deepEqual(reunies(['Eau gazeuse','boissons'],['Eau minérale gazeuse','boissons']),['Eau minérale gazeuse']);
  assert.deepEqual(reunies(['Pain complet','epicerie'],['Pains au chocolat','epicerie'],['Pains au lait','epicerie'],['Pain burger x4','epicerie'],['Pain sans gluten','epicerie'],['Pain de mie','epicerie']),[]);
  assert.deepEqual(reunies(['Beurre doux','pls'],["Beurre d'amande",'epicerie'],['Beurre de cacahuète','epicerie'],['Beurre demi-sel','pls']),['Beurre demi-sel']);
  assert.deepEqual(reunies(['Lait demi-écrémé UHT 1L','pls'],['Lait demi-écrémé en poudre','epicerie'],['Lait de croissance','epicerie'],['Lait de noisette','epicerie'],['Lait sans lactose','pls'],['Lait entier frais','pls']),['Lait entier frais']);
  assert.deepEqual(reunies(['Oeufs plein air x12','charcuterie'],['Oeufs en chocolat','epicerie'],['Oeufs de lompe','charcuterie'],['Œufs de poules élevées en plein air','charcuterie']),['Œufs de poules élevées en plein air']);
  assert.deepEqual(reunies(['Salade iceberg','fruits_legumes'],['Salade de fruits','fruits_legumes'],['Salade piémontaise','charcuterie']),[]);
  assert.deepEqual(reunies(['Pommes Golden','fruits_legumes'],['Pommes noisettes','surgeles'],['Pommes dauphines','surgeles'],['Pommes de terre','fruits_legumes']),[]);
  assert.deepEqual(reunies(['Lingettes x20','droguerie'],['Lingettes bébé','parfumerie'],['Lingettes désinfectantes','droguerie']),[]);
  assert.equal(nom('Lait demi-écrémé en poudre 300g','lait','epicerie'),'Lait en poudre');
  assert.equal(nom('Pains au chocolat x8','pain','epicerie'),'Pains au chocolat');
  assert.equal(nom("Déodorant à l'aloe vera",'deodorant','parfumerie'),"Déodorant à l'aloe vera");
});
test('d’autres réunions abusives trouvées en relecture',()=>{
  assert.deepEqual(reunies(['Yaourt nature x4','pls'],['Yaourt vanille','pls'],['Yaourt sans lactose','pls']),[]);
  assert.deepEqual(reunies(['Sauce pour pâtes au basilic','epicerie'],['Sauce pour pâtes au pesto','epicerie']),[]);
  assert.deepEqual(reunies(['Déodorant homme','parfumerie'],['Déodorant WC','droguerie']),[]);
  assert.deepEqual(reunies(['Sirop de menthe','boissons'],['Sirop pour la toux','parfumerie'],['Sirop de grenadine','boissons']),[]);
  assert.deepEqual(reunies(['Terrine de campagne','charcuterie'],['Pâté de campagne','charcuterie']),[]);
  assert.deepEqual(reunies(['Piles LR6','maison'],['Piles bouton CR2032','maison']),[]);
  assert.deepEqual(reunies(['Café moulu','epicerie'],['Capsules de thé','epicerie'],['Café décaféiné','epicerie'],['Capsules espresso','epicerie']),['Capsules espresso']);
  assert.deepEqual(reunies(['Bière blonde','boissons'],['Bière blonde sans alcool','boissons']),[]);
  assert.deepEqual(reunies(['Jambon cru','charcuterie'],['Jambon cru fumé','charcuterie']),[]);
  assert.equal(nom('12 Œufs frais plein air','oeuf','charcuterie'),'Œufs');
  assert.deepEqual(reunies(['Œufs frais','charcuterie'],['Œufs durs','charcuterie'],['Œufs brouillés','charcuterie']),[]);
  assert.deepEqual(reunies(['Pain complet','epicerie'],['Pain hot dog','epicerie'],['Pain azyme','epicerie'],['Pain perdu','epicerie']),[]);
  assert.deepEqual(reunies(['Poulet entier','pls'],['Poulet curry','pls'],['Poulet basquaise','pls']),[]);
  assert.deepEqual(reunies(['Lait entier','pls'],['Lait maternisé','parfumerie']),[]);
  assert.equal(nom('Gel douche vanille','gel douche','parfumerie'),'Gel douche vanille');
  assert.deepEqual(reunies(['Fromage blanc','pls'],['Fromage blanc aux fruits','pls'],['Fromage','pls']),[]);
});
test('un mot inconnu après le type garde sa ligne, qu’il soit en majuscule ou non',()=>{
  for(const [type,rayon,...mots] of [['Café','epicerie','zorglub','Zorglub','ZORGLUB','liégeois'],['Poulet','pls','flixou','tikka massala'],['Pain','epicerie','brimbelé','viennois'],
    ['Lait','pls','quazou'],['Jambon','charcuterie','Parme','vrindu'],['Bière','boissons','IPA','plomique'],['Shampoing','parfumerie','antipoux','grobule'],
    ['Lingettes','droguerie','sol','tarvines'],['Piles','maison','auditives','snorf'],['Huile','epicerie','sésame','de glubine'],['Jus','boissons','ananas'],['Sirop','boissons','agave'],['Couches','parfumerie','adultes']])
    assert.deepEqual(reunies([type,rayon],...mots.map(m=>[`${type} ${m}`,rayon])),[],type);
  assert.equal(nom('Café zorglub 250g','cafe','epicerie'),'Café zorglub');
  // La marque est connue par la fiche ; sans elle, le mot reste.
  assert.equal(nom('Café Zorglub 250g','cafe','epicerie','Zorglub'),'Café');
  assert.equal(nom('Poulet tikka massala épicé doux 300g','poulet','pls'),'Poulet tikka massala');
  assert.equal(nom('Biscuits fourrés chocolat sans gluten','biscuit','epicerie'),'Biscuits fourrés chocolat sans gluten');
  assert.equal(nom('Couches taille 4 x30','couches','parfumerie'),'Couches taille 4');
});
test('chaque découpe garde sa ligne',()=>{
  assert.deepEqual(reunies(['Poulet','pls'],['Filets de poulet x2','pls'],['Cuisses de poulet','pls'],['Aiguillettes de poulet','pls']),[]);
  assert.equal(nom('Filets de poulet x2','poulet','pls'),'Filets de poulet');
});
test('les variétés neutres restent réunies',()=>{
  for(const [simple,...autres] of [
    [['Café','epicerie'],['Café moulu 250g','epicerie'],['Café en grains','epicerie'],['Dosettes de café x36','epicerie'],['Capsules espresso x10','epicerie']],
    [['Lait','pls'],['Lait entier 1L','pls'],['Lait demi-écrémé UHT','pls'],['LAIT DEMI ECREME','pls'],['Lait bio','pls']],
    [['Riz','epicerie'],['Riz basmati 1kg','epicerie'],['Riz long grain','epicerie']],
    [['Beurre','pls'],['Beurre doux','pls'],['Beurre demi-sel','pls']],
    [['Déodorant','parfumerie'],['Déodorant bille','parfumerie'],['Déodorant spray anti-transpirant 48h','parfumerie']],
    [['Essuie-tout','droguerie'],['Essuie-tout triple épaisseur x6','droguerie']]])
    assert.deepEqual(reunies(simple,...autres),autres.map(a=>a[0]));
});
test('fromages, vins, huiles de cuisine et piles restent réunis',()=>{
  assert.equal(reunies(['Fromage de chèvre','pls'],['Fromage à raclette','pls']).length,1);
  assert.deepEqual(reunies(['Vin rouge Bordeaux','boissons'],['Vin blanc Chardonnay','boissons'],['Vin sans alcool','boissons']),['Vin blanc Chardonnay']);
  assert.equal(reunies(['Huile de tournesol','epicerie'],['Huile de colza','epicerie'],["Huile d'olive",'epicerie']).length,1);
  assert.equal(reunies(['Piles LR6','maison'],['Piles LR03','maison']).length,1);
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
  // Des fiches rangées différemment : le rayon le plus fréquent, quel que soit l'ordre.
  const mais=['epicerie','surgeles','surgeles'].map(r=>fiche('Quinoa','quinoa',r));
  assert.equal(creerLibelles(mais).note('quinoa').rayon,'surgeles');
  assert.equal(creerLibelles(mais.toReversed()).note('quinoa').rayon,'surgeles');
  // Un pâté ne dit rien du rayon des pâtes.
  assert.equal(creerLibelles([fiche('Pâté de campagne','pate','charcuterie')]).note('pâtes').rayon,'epicerie');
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
  // Le rayon de la recette tient, même là où les mots courants disent autre chose ou rien.
  assert.equal(L.ligne(ligne('ingredient:y','xyzzy',{rayon:'surgeles'})).rayon,'surgeles');
  assert.equal(L.ligne(ligne('ingredient:z','miel',{rayon:'pls'})).rayon,'pls');
});
test('trois références groupées et une note donnent une seule ligne, à la date la plus récente',()=>{
  const lignes=[...[cafe1,cafe2,cafe3].map(p=>deFiche(p)),ligne('extra:a','café')];
  const manques={...Object.fromEntries([cafe1,cafe2,cafe3].map(p=>['produit:'+p.id,note(T1,{groupLabel:'café'})])),'extra:a':note(T2)};
  const t=ticketDe(lignes,manques,L);
  assert.deepEqual(t,[{cle:'cafe',nom:'Café',rayon:'epicerie',icone:'cafe',ajouteLe:T2}]);
});
test('un produit déjà prévu pour un repas remonte à la date où on l’a redemandé',()=>{
  const recette={id:'r',name:'Tarte',ingredients:[{name:'oignons',unit:'unité',quantity_per_serving:1,rayon:'fruits_legumes'},{name:'farine',unit:'g',quantity_per_serving:50,rayon:'epicerie'}]};
  const etat={selectedRecipes:{r:2},quotidien:{},quotidienQty:{},ligneQuantites:{},lignePossedees:{},choixProduits:{},
    extras:['siri-1','siri-2'].map(id=>({id,name:'Oignons',unit:'unité',quantity:1,rayon:'autre'})),
    manques:{'extra:siri-1':note(T2),'extra:siri-2':note(T1)}};
  const lignes=listeMaison(etat,[recette],[]);
  assert.equal(lignes.length,2);
  assert.deepEqual(ticketDe(lignes,etat.manques,L).map(l=>[l.nom,l.ajouteLe]),[['Oignons',T2],['Farine',undefined]]);
});
test('le nom du groupe Siri ne sert que sur le ticket',()=>{
  const l=deFiche(cafe1);
  assert.equal(ticketDe([l],{[l.key]:note(T1,{groupLabel:'petit noir'})},L)[0].nom,'Petit noir');
  assert.equal(L.ligne(l).nom,'Café');
});
test('un rayon connu l’emporte sur « Autres » quand deux lignes se réunissent, dans les deux sens',()=>{
  const connu=ligne('extra:a','xyzzy',{rayon:'surgeles'}), inconnu=ligne('extra:b','xyzzy');
  for(const lignes of [[connu,inconnu],[inconnu,connu]])
    assert.deepEqual(ticketDe(lignes,{'extra:b':note(T2)},L),[{cle:'xyzzy',nom:'Xyzzy',rayon:'surgeles',icone:'surgele',ajouteLe:T2}]);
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
  assert.equal(iconeDe('Brosse WC','maison'),'menage');
  assert.equal(iconeDe('Brosse à cheveux','parfumerie'),'savon');
  assert.equal(iconeDe('Lingettes bébé','parfumerie'),'bebe');
  assert.equal(iconeDe("Sardines à l'huile d'olive",'epicerie'),'bocal');
  assert.equal(iconeDe('Capsules Nespresso','epicerie'),'cafe');
  // Un gel au citron ne se range pas avec les agrumes.
  assert.equal(iconeDe('Gel WC citron','droguerie'),SECOURS.droguerie);
});
