import { plusRecente } from './dates-ajout.ts';
import { distinguerPate, iconeConnue, iconeDe, mangeable, rayonCourant } from './icones-ticket.ts';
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
  filet pave cuisse escalope tranches plat haricots fruits legumes graines nettoyant concentre brosse
  pate charcuterie condiment aperitif briquet sac lardon`.trim().split(/\s+/), 'gel douche', 'fromage rape', 'recharge gaz'].map(racine));

const singulier = (m: string) => m.length > 3 ? m.replace(/[sx]$/, '') : m;
const liste = (s: string) => new Set(s.trim().split(/\s+/).map(singulier));
// « Shampooing » et « shampoing » sont le même mot.
const forme = (s: string) => phraseSiri(s).replace(/shampooing/g, 'shampoing').split(' ').map(singulier).join(' ');

/**
 * Dans le doute, deux lignes plutôt qu'une, car un produit caché ne s'achète pas : tout mot de la
 * fiche reste dans le nom, sauf ces variétés qui ne changent pas le besoin. Partout, puis par type.
 */
const NEUTRES = liste('bio nature naturel naturelle uht tout un bouteille brique classique');
const VARIETES = new Map(Object.entries({
  cafe: 'moulu grain dosette capsule arabica espresso expresso intense intensite lungo',
  lait: 'demiecreme ecreme entier frais',
  beurre: 'doux demisel',
  riz: 'basmati long grain',
  farine: 'ble',
  sucre: 'poudre',
  sel: 'fin',
  huile: 'tournesol colza arachide friture',
  oeuf: 'frais plein air poule elevee',
  haricots: 'extra fin extrafin',
  pile: 'alcaline lr6 lr03 aa aaa',
  sac: 'lien coulissant',
  deodorant: 'bille spray stick antitranspirant protection 24h 48h 72h alcool',
  'pomme de terre': 'puree four vapeur',
  'papier toilette': 'triple double epaisseur',
  'essuie tout': 'triple double epaisseur decore',
}).map(([type, mots]) => [forme(type), liste(mots)]));
/** Réunis pour l'instant, quels que soient leur couleur, leur origine ou leur lait. Le fromage blanc est un autre produit. */
const REUNIS = new Set(['fromage', 'vin']);
/** Ce qui peut précéder le type sans être le produit : « capsules de café ». */
const CONTENANTS = liste('capsule dosette sachet botte barquette bouteille brique paquet pot boite lot pack');
/** Ces mots ne comptent pas seuls : ils suivent le sort du mot d'après. */
const LIAISON = new Set('a au aux de du des d la le les l en et ou pour avec sans sur pur pure saveur gout parfum'.split(' '));
/** Ce qu'un mot de la fiche dit, liaisons ôtées : « d'amande » donne « amande », « à » rien. */
const contenu = (brut: string) => singulier(phraseSiri(brut).split(' ').filter(m => !LIAISON.has(m)).join(''));
const chiffres = (brut: string) => /^\d+$/.test(phraseSiri(brut));

/** Début et fin du type s'il est en tête de la fiche, contenants passés. */
function enTete(type: string, bruts: string[]): [number, number] | undefined {
  const voulu = forme(type);
  for (let i = 0; i < bruts.length; i++) {
    for (let n = 1; n <= 4 && i + n <= bruts.length; n++) if (forme(bruts.slice(i, i + n).join(' ')) === voulu) return [i, i + n];
    const c = contenu(bruts[i]);
    if (c && !chiffres(bruts[i]) && !CONTENANTS.has(c) && !NEUTRES.has(c)) return undefined;
  }
}

/** Les mots à garder après `tete` : trois en tout, sans couper un complément ni perdre un « sans gluten ». */
function suite(tete: string[], reste: string[], type: string): string[] {
  const varietes = VARIETES.get(forme(type)), garde: string[] = [];
  const reuni = REUNIS.has(type) && !(type === 'fromage' && contenu(reste[0] ?? '') === 'blanc');
  let compte = reuni ? 3 : tete.filter(contenu).length, attente: string[] = [];
  for (const brut of reste) {
    const c = contenu(brut);
    if (!c || chiffres(brut)) { attente.push(brut); continue; }
    if (!NEUTRES.has(c) && !varietes?.has(c) && (compte < 3 || attente.some(m => phraseSiri(m) === 'sans'))) { garde.push(...attente, brut); compte++; }
    attente = [];
  }
  // « Couches taille 4 » : ce chiffre-là se lit avec le mot d'avant.
  if (attente.length && contenu(garde[garde.length - 1] ?? '') === 'taille') garde.push(attente[0]);
  return garde;
}

const majuscule = (s: string) => { const t = s.trim().replace(/\s+/g, ' '); return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1); };
// Le serveur refuse un ticket trop lourd, et coupe lui-même les noms dictés à 120.
const borner = (s: string) => [...s].slice(0, 120).join('');

const NOMBRE = String.raw`\d+(?:[.,]\d+)?`;
const CONTENANCES = [
  String.raw`(?:lot|bo[iî]te|paquet|pack|sachet|carton)s?\s+de\s+\d+`,
  String.raw`(?:x\s*)?${NOMBRE}(?:\s*[x×]\s*${NOMBRE})*\s*(?:kg|mg|g|gr|cl|ml|l|litres?|m|cm|mm|m²|%|°|pi[eè]ces?|pcs|unit[eé]s?|rouleaux|lavages?|doses?|dosettes?|capsules?|pastilles?|tablettes?|sachets?|feuilles?|tranches?|parts?|personnes?|cubes?)`,
  String.raw`[x×]\s*\d+`, String.raw`\d+\s*[x×]`, String.raw`n°\s*\d+`, String.raw`\d+\s+en\s+\d+`,
].map(m => new RegExp(String.raw`(?<![\p{L}\d])${m}(?!['’]?[\p{L}\d])`, 'giu'));

const cleMot = (s: string) => phraseSiri(s).replace(/ /g, '');

/** Les mots de la fiche, sans marque ni contenance. */
function motsDeFiche({ name, brand }: Pick<Product, 'name' | 'brand'>): string[] {
  const entier = CONTENANCES.reduce((s, r) => s.replace(r, ' '), name.replace(/(?<!\p{L})demi\s+(?=sel|[eé]cr[eé]m)/giu, 'demi-')).split(/[\s,;:()/+®™]+/).filter(m => /[\p{L}\d]/u.test(m));
  const mots = [...entier];
  for (const marque of (brand ?? '').split(',').map(cleMot).filter(Boolean)) for (let i = 0; i < mots.length; i++)
    // « L'Oréal Paris » : la fiche et la marque ne se découpent pas pareil, on compare sans les espaces.
    for (let n = 1; i + n <= mots.length && n <= 5; n++)
      if (cleMot(mots.slice(i, i + n).join(' ')) === marque) { mots.splice(i--, n); break; }
  // « Coca-Cola zéro sucres » : la marque est ici le nom du produit.
  return mots.length && contenu(mots[0]) && contenu(mots[0]) !== 'zero' ? mots : entier;
}

const minuscules = (s: string) => s === s.toUpperCase() ? s.toLocaleLowerCase('fr') : s;

function nomDeFiche(p: Product, type = ''): string {
  const bruts = motsDeFiche(p), n = bruts.findIndex(m => contenu(m) && !chiffres(m)) + 1, tete = bruts.slice(0, n).filter(m => !chiffres(m));
  return minuscules([...tete, ...suite(tete, n ? bruts.slice(n) : [], type)].join(' ') || p.name);
}

// Mêmes besoins, autres mots. Une clé est une `racine` : sans accents, ni espaces, ni pluriel final.
const SYNONYMES: Record<string, string> = {
  eaumineralegazeuse: 'eaugazeuse', eaumineralepetillante: 'eaugazeuse', eaugazeusepetillante: 'eaugazeuse', eaupetillante: 'eaugazeuse',
  sopalin: 'essuietout', papierhygienique: 'papiertoilette', pq: 'papiertoilette',
};
const cleDe = (nom: string) => { const r = racine(forme(distinguerPate(nom, 'pate viande'))); return SYNONYMES[r] ?? (r || nom.toLowerCase()); };

export function creerLibelles(produits: Product[]): Libelles {
  const parId = new Map(produits.map(p => [p.id, p])), parType = new Map<string, Product[]>(), faits = new Map<string, Libelle>();
  const typeDe = (p: Product) => phraseSiri(p.product_type ?? normalizeProductType(p.name, null, { repli: false }) ?? '');
  for (const p of produits) { const t = typeDe(p); if (t) parType.set(t, [...(parType.get(t) ?? []), p]); }

  const ecrire = (p: Product, type: string) => MOTS_COURANTS.find(m => racine(m) === racine(type)) ?? MOTS_COURANTS.find(m => cleDe(m) === cleDe(type))
    ?? motDuType(p.product_type?.trim() || type, parType.get(type) ?? [p]);
  /** Le nom d'après le type, ou rien si seule la fiche dit ce qu'est le produit. */
  const nomDuType = (p: Product, type: string, rayon: CleRayon): string | undefined => {
    // Des capsules de lessive ne sont pas du café.
    if (!type || EXCLUS.has(racine(type)) || (iconeConnue(type) && !iconeConnue(type, rayon))) return undefined;
    const bruts = motsDeFiche(p), place = enTete(type, bruts);
    if (place) {
      const tete = bruts.slice(...place), garde = suite(tete, bruts.slice(place[1]), type);
      return garde.length ? minuscules([...tete, ...garde].join(' ')) : ecrire(p, type);
    }
    // « Capsules espresso » : rien d'autre que des variétés du type.
    if (bruts.every(m => !contenu(m) || chiffres(m) || NEUTRES.has(contenu(m)) || VARIETES.get(forme(type))?.has(contenu(m)))) return ecrire(p, type);
    // Tiré du nom sans y être en tête, le type y désigne un ingrédient ou un bout de mot (« bœuf » contient « œuf »).
    if (phraseSiri(normalizeProductType(p.name) ?? '') === type) return undefined;
    // Sinon il vient de la catégorie ou d'un choix, et en sait plus que le nom : « Menthe verte » est un sirop.
    if (['sirop', 'jus', 'biere'].includes(type)) return `${ecrire(p, type)} ${nomDeFiche(p).toLocaleLowerCase('fr')}`;
    return REUNIS.has(type) && iconeConnue(p.name) === undefined ? ecrire(p, type) : undefined;
  };
  const produit = (p: Product): Libelle => {
    const fait = faits.get(p.id);
    if (fait && parId.get(p.id) === p) return fait;
    const rayon = rayonDepuisLibelle(p.category), duType = nomDuType(p, typeDe(p), rayon);
    const nom = borner(majuscule(duType ?? nomDeFiche(p, EXCLUS.has(racine(typeDe(p))) ? typeDe(p) : '')).replace(/^oeuf/i, 'Œuf').replace(/shampooing/i, m => m[0] + 'hampoing'));
    const libelle = { nom, rayon, icone: iconeConnue(nom, rayon) ?? (duType ? iconeConnue(typeDe(p), rayon) : undefined) ?? iconeDe(p.name, rayon) };
    if (parId.get(p.id) === p) faits.set(p.id, libelle);
    return libelle;
  };

  /** Le rayon le plus fréquent des fiches de chaque clé et de chaque type, compté une fois pour toutes les notes. */
  const compter = (cles: (p: Product) => string[]) => {
    const comptes = new Map<string, Map<CleRayon, number>>();
    for (const p of produits) {
      const r = rayonDepuisLibelle(p.category);
      if (r !== 'autre') for (const c of new Set(cles(p))) comptes.set(c, (comptes.get(c) ?? new Map<CleRayon, number>()).set(r, (comptes.get(c)?.get(r) ?? 0) + 1));
    }
    return new Map([...comptes].map(([c, n]) => [c, [...n].sort((a, b) => b[1] - a[1])[0][0]]));
  };
  const rayonParCle = compter(p => [cleDe(produit(p).nom), ...(EXCLUS.has(racine(typeDe(p))) ? [] : [cleDe(typeDe(p))])]), rayonParType = compter(p => [typeDe(p)]);
  const rayonNote = (texte: string): CleRayon => {
    const type = phraseSiri(normalizeProductType(texte) ?? ''), bruts = texte.split(/\s+/), place = type && !EXCLUS.has(racine(type)) ? enTete(type, bruts) : undefined;
    // « Sauce tomate » n'est pas une tomate, ni « lait en poudre » du lait : leur rayon ne se déduit pas du type.
    const simple = place && !suite(bruts.slice(...place), bruts.slice(place[1]), type).length;
    return rayonParCle.get(cleDe(texte)) ?? (simple ? rayonParType.get(type) : undefined) ?? rayonCourant(texte);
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
    const m = manques?.[l.key], base = libelles.ligne(l), quand = [l.key, ...(l.absorbees ?? [])].map(k => manques?.[k]?.ajouteLe).reduce(plusRecente, undefined);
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
