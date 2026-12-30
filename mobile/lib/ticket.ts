import { plusRecente } from './dates-ajout.ts';
import { distinguerPate, iconeConnue, iconeDe, rayonCourant } from './icones-ticket.ts';
import { rayonDepuisLibelle, type CleRayon } from './rayons.ts';
import { phraseSiri } from './references.ts';
import { MOTS_COURANTS, motDuType, racine } from './siri.ts';
import { normalizeProductType } from './typology.ts';
import type { Etat } from '../contexts/WizardContext';
import type { Product } from '../stores/products';
import type { LigneMaison } from './liste-maison.ts';

/** Une ligne du ticket partagé (private.publier_ticket). `icone` reste un texte : un autre appareil peut en connaître d'autres. */
export type LigneTicket = { cle: string; nom: string; rayon: CleRayon; icone: string; ajouteLe?: string };
export type Libelle = { nom: string; rayon: CleRayon; icone: string };
export type Libelles = { produit(p: Product): Libelle; note(texte: string): Libelle; ligne(l: LigneMaison): Libelle };

/** Types qui ne veulent rien dire seuls, ou qui couvrent trop de produits : le nom vient de la fiche. Singulier ou pluriel. */
const EXCLUS = new Set([...`
  expert pointe voir reflets liquide rouleau spray papier tablettes
  recharge lot pack boite paquet assortiment preparation melange produit poudre pastilles capsules dosettes sachets
  filtres bouteille brique bloc film feuilles gel creme sauce mousse eau minerale naturelle gazeuse source boisson
  maxi mini grand grande petit petite gros original nouveau gourmand
  filet tranches plat haricots fruits legumes graines nettoyant concentre brosse
  pate charcuterie condiment aperitif briquet sac lardon`.trim().split(/\s+/), 'gel douche', 'fromage rape', 'recharge gaz'].map(racine));

/** Pour un type, les mots de la fiche qui disent mieux le produit, écrits comme on les affiche. */
const PRECISIONS = new Map(Object.entries({
  pate: ['Pâtes', 'Spaghetti', 'Penne', 'Coquillettes', 'Tagliatelles', 'Macaroni', 'Fusilli', 'Farfalle', 'Gnocchi', 'Ravioles', 'Tortellini',
    'Pâte feuilletée', 'Pâte brisée', 'Pâte sablée', 'Pâte à pizza', 'Pâte à tartiner', 'Muffins'],
  'gel douche': ['Gel douche', 'Après-shampoing', 'Shampoing', 'Savon'],
  condiment: ['Ketchup', 'Mayonnaise'],
  charcuterie: ['Chorizo', 'Saucisson', 'Saucisses', 'Rosette', 'Coppa', 'Pancetta'],
  aperitif: ['Chips', 'Cacahuètes'],
  lardon: ['Lardons', 'Bacon'],
  sac: ['Sacs poubelle', 'Sacs congélation'],
  brosse: ['Brosses à dents'],
  liquide: ['Liquide vaisselle', 'Liquide de rinçage'],
  tablettes: ['Tablettes lave-vaisselle'],
  haricots: ['Haricots verts', 'Haricots rouges', 'Haricots blancs'],
  minerale: ['Eau minérale'],
  gazeuse: ['Eau gazeuse'],
  javel: ['Gel WC', 'Eau de javel'],
  'fromage rape': ['Fromage râpé', 'Emmental râpé', 'Gruyère râpé', 'Comté', 'Emmental', 'Gruyère'],
  fromage: ['Fromage blanc', 'Feta', 'Cheddar', 'Gorgonzola'],
  yaourt: ['Fromage blanc', 'Petits suisses', 'Skyr'],
  'creme liquide': ['Crème fraîche'],
  oignon: ['Échalotes', 'Cébettes'],
  carotte: ['Petits pois'],
  oeuf: ['Steaks hachés', 'Viande hachée'],
  tomate: ['Sauce tomate', 'Concentré de tomate', 'Purée de tomate', 'Pulpe de tomate', 'Coulis de tomate', 'Jus de tomate',
    'Tomates pelées', 'Tomates séchées', 'Tomates cerises'],
  lait: ['Lait de coco', "Lait d'amande", "Lait d'avoine", 'Lait infantile', 'Lait corporel'],
  beurre: ['Beurre de cacahuète'],
  huile: ["Huile d'olive"],
  pain: ['Pain de mie', 'Baguette', "Pain d'épices"],
  riz: ['Riz au lait', 'Galettes de riz'],
  pomme: ['Compote'],
  sucre: ['Sucre vanillé', 'Sauce soja'],
  vin: ['Vinaigre blanc'],
  cafe: ['Filtres à café'],
  salade: ['Roquette', 'Mâche'],
}).map(([type, noms]) => [racine(type), noms]));
// « Shampooing » et « shampoing » sont le même mot.
const mots = (s: string) => ` ${phraseSiri(s).replace(/shampooing/g, 'shampoing')} `;
/** La forme écrite est cherchée telle quelle : « pâte feuilletée » n'est pas « pâtes ». Au pluriel facultatif pour le reste. */
const precision = (type: string, texte: string) => PRECISIONS.get(racine(type))?.find(p => {
  const cherche = mots(p).trimEnd();
  return mots(texte).includes(cherche + ' ') || mots(texte).includes(cherche + 's ')
    || (p !== 'Pâtes' && cherche.endsWith('s') && mots(texte).includes(cherche.slice(0, -1) + ' '));
});

/**
 * Le type dit-il bien le produit ? Non s'il n'est qu'un ingrédient (« thon à l'huile ») ou
 * un bout de mot (« bœuf » contient « œuf »). S'il ne vient pas du nom mais de la catégorie
 * ou d'un choix, on le croit : « Menthe verte » est un sirop.
 */
function fiable(type: string, texte: string, rayon: CleRayon): boolean {
  // Des capsules de lessive ne sont pas du café.
  if (iconeConnue(type) && !iconeConnue(type, rayon)) return false;
  const t = racine(type), entiers = mots(texte).trim().split(' '), n = type.split(' ').length;
  const place = entiers.findIndex((_, i) => racine(entiers.slice(i, i + n).join(' ')) === t);
  if (place >= 0) return !/(?:^| )(?:a l|a la|a|au|aux|avec|sans|zero|saveur|gout|parfum)$/.test(entiers.slice(0, place).join(' '));
  // « Capsules », « Nescafé »… : le seul type que d'autres mots désignent sans risque.
  return t === 'cafe' || phraseSiri(normalizeProductType(texte) ?? '') !== type;
}

const majuscule = (s: string) => { const t = s.trim().replace(/\s+/g, ' '); return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1); };
// Le serveur refuse un ticket trop lourd, et coupe lui-même les noms dictés à 120.
const borner = (s: string) => [...s].slice(0, 120).join('');

const NOMBRE = String.raw`\d+(?:[.,]\d+)?`;
const CONTENANCES = [
  String.raw`(?:lot|bo[iî]te|paquet|pack|sachet|carton)s?\s+de\s+\d+`,
  String.raw`(?:x\s*)?${NOMBRE}(?:\s*[x×]\s*${NOMBRE})*\s*(?:kg|mg|g|gr|cl|ml|l|litres?|m|cm|mm|m²|%|°|pi[eè]ces?|pcs|unit[eé]s?|rouleaux|lavages?|doses?|dosettes?|capsules?|pastilles?|tablettes?|sachets?|feuilles?|tranches?|parts?|personnes?|œufs?|oeufs?)`,
  String.raw`[x×]\s*\d+`, String.raw`\d+\s*[x×]`, String.raw`n°\s*\d+`, String.raw`\d+\s+en\s+\d+`,
].map(m => new RegExp(String.raw`(?<![\p{L}\d])${m}(?![\p{L}\d])`, 'giu'));
// Un nom coupé ne finit pas sur « à » ni sur « de ».
const LIAISON = new Set(['a', 'au', 'aux', 'de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'en', 'et', 'pour', 'avec', 'sans', 'sur', 'tout', 'pur', 'pure', '']);
const PARFUM = new Set(['saveur', 'gout', 'parfum', 'sans', 'avec', 'zero']);

const cleMot = (s: string) => phraseSiri(s).replace(/ /g, '');

function nomDeFiche({ name, brand }: Product): string {
  const entier = CONTENANCES.reduce((s, r) => s.replace(r, ' '), name).split(/[\s,;:()/+®™]+/).filter(m => /[\p{L}\d]/u.test(m));
  const suite = [...entier];
  for (const marque of (brand ?? '').split(',').map(cleMot).filter(Boolean)) for (let i = 0; i < suite.length; i++)
    // « L'Oréal Paris » : la fiche et la marque ne se découpent pas pareil, on compare sans les espaces.
    for (let n = 1; i + n <= suite.length && n <= 5; n++)
      if (cleMot(suite.slice(i, i + n).join(' ')) === marque) { suite.splice(i--, n); break; }
  // « Coca-Cola zéro sucres » : la marque est ici le nom du produit.
  const garde = suite.length && !PARFUM.has(phraseSiri(suite[0])) ? suite : entier;
  const parfum = garde.findIndex((m, i) => i > 0 && PARFUM.has(phraseSiri(m)));
  const court = garde.slice(0, parfum > 0 ? Math.min(3, parfum) : 3);
  while (court.length && (LIAISON.has(phraseSiri(court[court.length - 1])) || /^\d+$/.test(court[court.length - 1]))) court.pop();
  const nom = court.join(' ') || name;
  return nom === nom.toUpperCase() ? nom.toLocaleLowerCase('fr') : nom;
}

// Mêmes besoins, autres mots. Une clé est une `racine` : sans accents, ni espaces, ni pluriel final.
const SYNONYMES: Record<string, string> = { sopalin: 'essuietout', pommesdeterre: 'pommedeterre', shampooing: 'shampoing', papierhygienique: 'papiertoilette', pq: 'papiertoilette' };
const cleDe = (nom: string) => { const r = racine(distinguerPate(nom)); return SYNONYMES[r] ?? (r || nom.toLowerCase()); };

export function creerLibelles(produits: Product[]): Libelles {
  const parId = new Map(produits.map(p => [p.id, p])), parType = new Map<string, Product[]>(), faits = new Map<string, Libelle>();
  const typeDe = (p: Product) => phraseSiri(p.product_type ?? normalizeProductType(p.name, null, { repli: false }) ?? '');
  for (const p of produits) { const t = typeDe(p); if (t) parType.set(t, [...(parType.get(t) ?? []), p]); }

  const nomProduit = (p: Product): string => {
    const type = typeDe(p), marque = phraseSiri(p.brand ?? '');
    // Un type tiré de la marque ne dit rien, sauf « miel » chez Lune de Miel.
    if (!type || (` ${marque} `.includes(` ${type} `) && !iconeConnue(type))) return nomDeFiche(p);
    const exclu = EXCLUS.has(racine(type)), sur = fiable(type, p.name, rayonDepuisLibelle(p.category));
    const precis = precision(type, p.name);
    // « Thon à l'huile d'olive » contient « huile d'olive » sans en être.
    if (precis && (sur || !mots(precis).startsWith(` ${type}`))) return precis;
    if (exclu || !sur) return nomDeFiche(p);
    return MOTS_COURANTS.find(m => racine(m) === racine(type)) ?? MOTS_COURANTS.find(m => cleDe(m) === cleDe(type)) ?? motDuType(p.product_type?.trim() || type, parType.get(type) ?? [p]);
  };
  const produit = (p: Product): Libelle => {
    const fait = faits.get(p.id);
    if (fait && parId.get(p.id) === p) return fait;
    const nom = borner(majuscule(nomProduit(p))), rayon = rayonDepuisLibelle(p.category), type = typeDe(p);
    const libelle = { nom, rayon, icone: iconeConnue(nom, rayon) ?? (EXCLUS.has(racine(type)) ? undefined : iconeConnue(type, rayon)) ?? iconeDe(p.name, rayon) };
    if (parId.get(p.id) === p) faits.set(p.id, libelle);
    return libelle;
  };

  /** Le rayon le plus fréquent parmi ces fiches. */
  const rayonDe = (fiches: Product[]): CleRayon | undefined => {
    const n = new Map<CleRayon, number>();
    for (const p of fiches) { const r = rayonDepuisLibelle(p.category); if (r !== 'autre') n.set(r, (n.get(r) ?? 0) + 1); }
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const rayonNote = (texte: string): CleRayon => {
    const cle = cleDe(texte), type = phraseSiri(normalizeProductType(texte) ?? '');
    return rayonDe(produits.filter(p => cleDe(typeDe(p)) === cle || cleDe(produit(p).nom) === cle))
      // « Sauce tomate » a le type « tomate » : la précision évite de la ranger avec les légumes.
      ?? (type && !EXCLUS.has(racine(type)) && !precision(type, texte) && fiable(type, texte, 'autre') ? rayonDe(parType.get(type) ?? []) : undefined)
      ?? rayonCourant(texte);
  };
  const libelleNote = (texte: string, connu: CleRayon = 'autre'): Libelle => {
    const nom = borner(majuscule(texte)), rayon = connu === 'autre' ? rayonNote(nom) : connu;
    return { nom, rayon, icone: iconeDe(nom, rayon) };
  };
  return {
    produit, note: texte => libelleNote(texte),
    ligne: l => { const p = l.product_id ? parId.get(l.product_id) : undefined; return p ? produit(p) : libelleNote(l.name, l.rayon); },
  };
}

const alphabet = new Intl.Collator('fr');
// Majorant des octets que comptera Postgres, qui ajoute des espaces entre les champs.
const octets = (l: LigneTicket) => JSON.stringify(l).replace(/[^\x00-\x7f]/g, '---').length + 20;

/** Les lignes à acheter, une par besoin, les derniers ajouts d'abord. */
export function ticketDe(lignes: LigneMaison[], manques: Etat['manques'], libelles: Libelles): LigneTicket[] {
  const besoins = new Map<string, Libelle & { cle: string; quand?: string }>();
  for (const l of lignes) {
    if (l.owned) continue;
    const m = manques?.[l.key], base = libelles.ligne(l), quand = plusRecente(m?.ajouteLe);
    const nom = m?.groupLabel ? borner(majuscule(m.groupLabel)) : base.nom, cle = cleDe(nom), deja = besoins.get(cle);
    if (!deja) { besoins.set(cle, { ...base, nom, cle, quand }); continue; }
    const recent = plusRecente(deja.quand, quand);
    // L'ajout le plus récent donne le nom ; un rayon connu l'emporte sur « Autres ».
    const sur = deja.rayon === 'autre' ? base : deja;
    besoins.set(cle, { cle, nom: recent === deja.quand ? deja.nom : nom, rayon: sur.rayon, icone: sur.icone, quand: recent });
  }
  // L'ordre suit la date exacte ; le ticket la donne à la seconde, comme le serveur.
  const instant = (x: { quand?: string }) => x.quand ? Date.parse(x.quand) : -Infinity;
  let reste = 65_000;
  return [...besoins.values()]
    .sort((a, b) => (a.quand || b.quand ? instant(b) - instant(a) : 0) || alphabet.compare(a.nom, b.nom))
    .slice(0, 200)
    .map(({ quand, cle, nom, rayon, icone }): LigneTicket => ({ cle, nom, rayon, icone,
      ...(quand ? { ajouteLe: new Date(Date.parse(quand)).toISOString().replace(/\.\d+Z$/, 'Z') } : {}) }))
    .filter(l => (reste -= octets(l)) >= 0);
}
