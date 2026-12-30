import { phraseSiri } from './references.ts';
import type { NomIcone } from './glyphes.ts';
import type { CleRayon } from './rayons.ts';

/**
 * Les mots que chaque icône représente, au singulier ou au pluriel, accents facultatifs, et le rayon
 * où on les cherche si le catalogue n'en sait rien. Le premier mot reconnu décide :
 * « crème de marrons » est une crème, sauf si l'expression entière est citée.
 */
export const ICONES_DES_MOTS: Partial<Record<NomIcone, readonly [CleRayon, string]>> = {
  lait: ['pls', 'lait'],
  creme: ['pls', 'creme, creme fraiche, creme liquide, beurre, margarine, mascarpone'],
  yaourt: ['pls', 'yaourt, yogourt, skyr, fromage blanc, petit suisse, faisselle, creme dessert, mousse au chocolat, liegeois, dessert'],
  fromage: ['pls', 'fromage, fromage rape, mozzarella, parmesan, feta, cheddar, gorgonzola, roquefort, comte, emmental, gruyere, camembert, brie, raclette, reblochon, chevre, buche de chevre, ricotta, burrata, halloumi'],
  oeuf: ['charcuterie', 'oeuf'],

  legume: ['fruits_legumes', 'legume, carotte, tomate, tomate cerise, oignon, echalote, cebette, ail, pomme de terre, patate, patate douce, courgette, concombre, aubergine, poivron, brocoli, chou, chou fleur, poireau, navet, radis, betterave, courge, potiron, potimarron, butternut, fenouil, celeri, endive, artichaut, asperge, haricot, haricot vert, petits pois, gingembre'],
  salade: ['fruits_legumes', 'salade, laitue, mache, roquette, mesclun, batavia, epinard'],
  champignon: ['fruits_legumes', 'champignon'],
  avocat: ['fruits_legumes', 'avocat, guacamole'],
  banane: ['fruits_legumes', 'banane'],
  pomme: ['fruits_legumes', 'pomme, poire'],
  agrume: ['fruits_legumes', 'agrume, orange, citron, clementine, mandarine, pamplemousse'],
  fruit: ['fruits_legumes', 'fruit, cerise, fraise, framboise, myrtille, raisin, kiwi, mangue, ananas, melon, pasteque, peche, nectarine, abricot, prune, figue, datte'],
  herbes: ['fruits_legumes', 'herbe, basilic, persil, coriandre, ciboulette, menthe, thym, laurier, romarin, aneth'],

  poulet: ['charcuterie', 'poulet, dinde, canard, volaille, nugget, escalope'],
  viande: ['charcuterie', 'viande, viande hachee, steak, steak hache, boeuf, porc, veau, agneau, roti, jambon, lardon, bacon, charcuterie, pate en croute, terrine, rillette, coppa, pancetta, prosciutto, foie gras'],
  saucisse: ['charcuterie', 'saucisse, saucisson, merguez, chipolata, chorizo, knack, rosette, boudin'],
  poisson: ['charcuterie', 'poisson, saumon, truite, cabillaud, colin, surimi, crevette, tarama, moule, poisson pane'],

  pain: ['epicerie', 'pain, pain de mie, baguette, brioche, croissant, biscotte, wrap, tortilla, chapelure, crouton, bun, bagel, muffin anglais'],
  farine: ['epicerie', 'farine, cereale, muesli, granola, avoine, flocon d avoine, semoule, boulgour, quinoa, maizena, fecule'],
  patisserie: ['epicerie', 'pate feuilletee, pate brisee, pate sablee, pate a pizza, pate a tarte, levure, levure chimique, levure boulangere'],
  pates: ['epicerie', 'pate, spaghetti, penne, coquillette, tagliatelle, macaroni, fusilli, farfalle, lasagne, gnocchi, raviole, ravioli, tortellini, nouille, vermicelle'],
  riz: ['epicerie', 'riz, risotto'],
  soupe: ['epicerie', 'soupe, veloute, bouillon'],
  plat: ['charcuterie', 'plat, plat cuisine, quiche, houmous, taboule, sandwich, hachi parmentier'],
  miel: ['epicerie', 'miel'],
  bocal: ['epicerie', 'conserve, sauce, sauce tomate, sauce soja, concentre de tomate, puree de tomate, pulpe de tomate, coulis de tomate, tomate pelee, tomate sechee, moutarde, ketchup, mayonnaise, condiment, pesto, cornichon, olive, capre, confiture, gelee, compote, pate a tartiner, beurre de cacahuete, puree, puree de pomme de terre, thon, sardine, maquereau, anchois, lentille, pois chiches, haricot rouge, haricot blanc, maïs, lait de coco, creme de coco, creme de marron, aide culinaire, a l huile, a l huile d olive'],
  epices: ['epicerie', 'epice, sel, poivre, curry, paprika, cumin, curcuma, cannelle, muscade, origan, herbe de provence'],
  huile: ['epicerie', 'huile, huile d olive, vinaigre, vinaigrette'],
  sucre: ['epicerie', 'sucre, sucre vanille, edulcorant'],
  chocolat: ['epicerie', 'chocolat, cacao'],
  bonbon: ['epicerie', 'bonbon, chewing gum, sucette, reglisse, guimauve'],
  biscuit: ['epicerie', 'biscuit, cookie, gouter, sable, gaufrette, barre de cereale, galette, galette de riz, petit beurre'],
  gateau: ['epicerie', 'gateau, crepe, gaufre, madeleine, muffin, tarte, donut, cake, pain d epice'],
  aperitif: ['epicerie', 'aperitif, chip, cracker, bretzel, pop corn, popcorn, tuc'],
  noix: ['epicerie', 'noix, noisette, amande, pistache, cacahuete, cajou, graine, pignon, fruit sec'],

  cafe: ['epicerie', 'cafe, dosette, capsule de cafe, expresso, espresso, filtre a cafe, chicoree, nespresso, nescafe, senseo, cappuccino'],
  the: ['epicerie', 'the, tisane, infusion, rooibos'],
  eau: ['boissons', 'eau, eau minerale, eau gazeuse'],
  soda: ['boissons', 'soda, coca, cola, limonade, boisson, tonic, the glace, boisson gazeuse'],
  jus: ['boissons', 'jus, jus de fruit, smoothie, nectar, sirop, citronnade'],
  alcool: ['boissons', 'biere, vin, rose, creme de cassis, champagne, cidre, rhum, whisky, vodka, gin, pastis, prosecco, porto'],

  pizza: ['surgeles', 'pizza'],
  frites: ['surgeles', 'frite, potatoe'],
  glace: ['surgeles', 'glace, sorbet, creme glacee, cone, esquimau, batonnet glace'],
  surgele: ['surgeles', 'surgele, glacon'],

  deodorant: ['parfumerie', 'deodorant, laque, parfum, eau de toilette'],
  savon: ['parfumerie', 'savon, gel douche, shampoing, shampooing, apre shampoing, creme solaire, creme hydratante, creme pour les mains, lait corporel, gel lavant, demaquillant, eau micellaire, mousse a raser, gel hydroalcoolique, brosse a cheveux, peigne'],
  dents: ['parfumerie', 'dentifrice, brosse a dent, bain de bouche, fil dentaire'],
  papier: ['droguerie', 'papier toilette, papier hygienique, pq, essuie tout, sopalin, mouchoir, serviette en papier'],
  bebe: ['parfumerie', 'couche, couche culotte, lait infantile, petit pot, lingette bebe, liniment'],
  pharmacie: ['parfumerie', 'pansement, doliprane, paracetamol, coton, coton tige, serum physiologique, desinfectant, serviette hygienique, tampon, rasoir'],

  lessive: ['droguerie', 'lessive, adoucissant, adoucisseur, detachant, javel, eau de javel'],
  vaisselle: ['droguerie', 'liquide vaisselle, lave vaisselle, liquide de rincage, sel regenerant'],
  eponge: ['droguerie', 'eponge, lavette, chiffon, serpilliere, gant de menage'],
  menage: ['droguerie', 'nettoyant, lingette, balai, detartrant, degraissant, desodorisant, vinaigre blanc, bicarbonate, gel wc, bloc wc, brosse wc, brosse toilette'],
  poubelle: ['droguerie', 'sac poubelle, poubelle'],
  sac: ['maison', 'sac, cabas, sac congelation, sac de congelation, papier cadeau'],
  pile: ['maison', 'pile'],
  ampoule: ['maison', 'ampoule'],
  feu: ['maison', 'briquet, allumette, allume feu, bougie, charbon de bois, recharge gaz, gaz'],
  animal: ['autre', 'litiere, croquette, patee, chat, chien'],
  stylo: ['maison', 'stylo, crayon, feutre, cahier'],
  maison: ['maison', 'papier aluminium, aluminium, film alimentaire, film etirable, papier cuisson, papier sulfurise'],
};

/** Quand aucun mot n'est reconnu. « autre » est aussi l'icône que pose le serveur (recevoir_ajouts). */
export const SECOURS: Record<CleRayon, NomIcone> = {
  fruits_legumes: 'legume', pls: 'creme', charcuterie: 'viande', boissons: 'jus', epicerie: 'bocal',
  droguerie: 'menage', parfumerie: 'savon', maison: 'maison', surgeles: 'surgele', autre: 'autre',
};

/** « Pâté » et « pâtes » ne diffèrent que par un accent, que la suite retire. */
export const distinguerPate = (s: string, par = 'terrine') => s.replace(/(?<!\p{L})pâtés?(?!\p{L})/giu, par);

const singulier = (s: string) => phraseSiri(distinguerPate(s)).split(' ').map(m => m.length > 3 ? m.replace(/[sx]$/, '') : m).join(' ');
const MOTS = new Map<string, readonly [NomIcone, CleRayon]>();
for (const [icone, [rayon, mots]] of Object.entries(ICONES_DES_MOTS) as [NomIcone, readonly [CleRayon, string]][])
  for (const mot of mots.split(',')) MOTS.set(singulier(mot), [icone, rayon]);

/** L'expression la plus longue l'emporte, puis la première : en français, le produit vient avant son parfum. */
function trouver(texte: string) {
  const mots = singulier(texte).split(' ');
  for (let n = Math.min(5, mots.length); n > 0; n--)
    for (let i = 0; i + n <= mots.length; i++) {
      const trouve = MOTS.get(mots.slice(i, i + n).join(' '));
      if (trouve) return trouve;
    }
}

export const mangeable = (r: CleRayon) => !['droguerie', 'parfumerie', 'maison'].includes(r);
/** Alimentaire ou non ; `null` quand le rayon ne le dit pas. */
const mange = (r: CleRayon) => r === 'autre' ? null : mangeable(r);

/** L'icône d'un texte, sauf si le rayon la contredit : un gel WC au citron n'est pas un agrume. */
export function iconeConnue(texte: string, rayon: CleRayon = 'autre'): NomIcone | undefined {
  const t = trouver(texte);
  if (!t) return undefined;
  const a = mange(t[1]), b = mange(rayon);
  return a !== null && b !== null && a !== b ? undefined : t[0];
}

export const rayonCourant = (texte: string): CleRayon => trouver(texte)?.[1] ?? 'autre';

export const iconeDe = (type: string | null, rayon: CleRayon): NomIcone => (type && iconeConnue(type, rayon)) || SECOURS[rayon];
