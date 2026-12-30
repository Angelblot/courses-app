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

/** Pour un type, les mots de la fiche qui disent mieux le produit, écrits comme on les affiche. */
const PRECISIONS = new Map(Object.entries({
  pate: ['Pâtes', 'Spaghetti', 'Penne', 'Coquillettes', 'Tagliatelles', 'Macaroni', 'Fusilli', 'Farfalle', 'Gnocchi', 'Ravioles', 'Tortellini',
    'Pâte feuilletée', 'Pâte brisée', 'Pâte sablée', 'Pâte à pizza', 'Pâte à tartiner', 'Muffins'],
  'gel douche': ['Gel douche', 'Après-shampoing', 'Shampoing', 'Savon noir', 'Savon'],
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
  source: ['Eau de source'],
  steak: ['Steaks hachés'],
  gazeuse: ['Eau gazeuse'],
  javel: ['Gel WC', 'Eau de javel'],
  'fromage rape': ['Fromage râpé', 'Emmental râpé', 'Gruyère râpé', 'Comté', 'Emmental', 'Gruyère'],
  fromage: ['Fromage blanc', 'Feta', 'Cheddar', 'Gorgonzola'],
  yaourt: ['Fromage blanc', 'Petits suisses', 'Skyr'],
  'creme liquide': ['Crème fraîche'],
  oignon: ['Échalotes', 'Cébettes'],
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

/**
 * Un produit ne prend le nom de son type que si rien, dans sa fiche, n'annonce un autre
 * besoin : dans le doute, deux lignes plutôt qu'une, car un produit caché ne s'achète pas.
 */
const liste = (s: string) => new Set(s.trim().split(/\s+/).map(m => singulier(m)));
const singulier = (m: string) => m.length > 3 ? m.replace(/[sx]$/, '') : m;
/** Ce qui peut précéder le type sans être le produit : « capsules de café », « filets de poulet ». */
const CONTENANTS = liste('capsule dosette sachet tranche botte barquette bouteille brique paquet pot boite lot pack bio de d du des');
const DECOUPES = liste('filet cuisse blanc escalope pave aiguillette emince haut pilon dos');
/** Un de ces mots change ce qu'on achète, à la différence d'une marque ou d'une variété. */
const CHANGENT = liste(`
  gazeuse petillante bebe enfant junior infantile croissance desinfectant desinfectante demaquillant demaquillante nettoyant nettoyante
  homme femme wc vaisselle antipelliculaire laine rechargeable jetable reutilisable plantain mimosa guacamole grelot vichy ribot fermente stevia
  burger pita naan bagnat grille grillee toaste surprise dauphine duchesse rissolee sautee piemontaise composee cesar nicoise macedoine
  concentre concassee pelee sechee confit confite farci farcie marine marinee pane panee fume fumee roti rotie cru crue cuit cuite rape rapee frit frite
  soluble instantane decafeine glace roux morceau gelifiant souffle cantonais gluant balsamique regenerant sec seche surgele
  vegetal vegetale vegetarien vegan tortilla aperitif patissier dessert cuisine menager menagere culotte bouton humide magique metallique
  liquide light zero dur brouille hot azyme perdu micro curry basquaise persille maternise clarifie`);
/** Un goût fait un autre aliment ; hors alimentaire, ce n'est qu'un parfum. */
const GOUTS = liste('chocolat chocolate vanille fraise framboise citron peche caramel cafe menthe pistache noisette amande coco soja avoine miel');
const COULEURS = liste('blanc blanche noir noire rouge rose vert verte jaune blond blonde brun brune ambree corail');
/** Après « de », « à », « en »… : une origine ou un emballage, pas un autre produit. */
const NEUTRES = liste('dijon guerande paris camargue bretagne normandie france table ble fleur grain bouteille brique sachet tube spray stick vrac barquette puree four vapeur plein air poule plat fromage');
/** Entre le type et son complément : « lait demi-écrémé en poudre ». */
const DISCRETS = liste('demi ecreme entier uht frais fraiche bio doux sel nature complet extra fin fine pur moulu naturelle');
const ARTICLES = new Set(['l', 'la', 'le', 'les']), PREPOSITIONS = new Set(['de', 'd', 'du', 'des', 'a', 'au', 'aux', 'en', 'pour']);
const SANS = new Set(['gluten', 'lactose', 'alcool']), PARFUM = new Set(['saveur', 'gout', 'parfum', 'sans', 'avec', 'zero']);
/** Réunis pour l'instant, quels que soient leur couleur, leur origine ou leur lait. */
const REUNIS = new Set(['fromage', 'vin']);
const HUILES = liste('tournesol colza friture arachide pepin'), EN_POUDRE = new Set(['sucre', 'lessive']);

/** Un mot comparable, et le rang du mot de la fiche dont il vient : « d'amande » en donne deux. */
type Mot = { mot: string; brut: number };
// « Shampooing » et « shampoing » sont le même mot.
const plat = (s: string) => phraseSiri(s).replace(/shampooing/g, 'shampoing');
const decouper = (bruts: string[]): Mot[] => bruts.flatMap((b, brut) => plat(b).split(' ').filter(Boolean).map(mot => ({ mot, brut })));

/** Où commence `cherche` s'il est en tête, contenants et découpes passés ; sinon -1. */
function enTete(cherche: string, mots: Mot[]): number {
  const voulus = plat(cherche).split(' '), viande = ['poulet', 'viande', 'poisson'].includes(iconeConnue(cherche) ?? '');
  // « Pâtes » et « pâte » sont deux produits.
  const egal = (a: string, b?: string) => a === b || (cherche !== 'Pâtes' && b !== undefined && singulier(a) === singulier(b));
  for (let i = 0; i < mots.length; i++) {
    if (voulus.every((v, k) => egal(v, mots[i + k]?.mot))) return i;
    const m = singulier(mots[i].mot);
    if (!/^\d+$/.test(m) && !CONTENANTS.has(m) && !(viande && DECOUPES.has(m))) return -1;
  }
  return -1;
}

/** Les mots, après le type, qui en font un autre besoin : « en poudre », « au chocolat », « gazeuse ». Deux au plus, et « sans gluten » toujours. */
function changement(type: string, suite: Mot[], mange: boolean): Mot[] {
  const t = singulier(plat(type)), garde: Mot[][] = [];
  const sans = mange ? suite.findIndex((x, i) => x.mot === 'sans' && SANS.has(suite[i + 1]?.mot)) : -1;
  const fini = () => [...garde.slice(0, 2).flat(), ...(sans >= 0 ? suite.slice(sans, sans + 2) : [])];
  let proche = true;
  for (let j = 0; j < suite.length; j++) {
    const m = singulier(suite[j].mot);
    if (REUNIS.has(t) || j === sans || (sans >= 0 && j === sans + 1)) continue;
    if (CHANGENT.has(m) || (mange && (GOUTS.has(m) || COULEURS.has(m)) && t !== 'poulet')) { garde.push([suite[j]]); continue; }
    if (PARFUM.has(suite[j].mot)) break;
    if (PREPOSITIONS.has(suite[j].mot)) {
      let k = j + 1;
      while (k < suite.length && ARTICLES.has(suite[k].mot)) k++;
      const nom = suite[k] && singulier(suite[k].mot);
      if (!nom) break;
      const neutre = NEUTRES.has(nom) || (t === 'huile' && HUILES.has(nom)) || (nom === 'poudre' && EN_POUDRE.has(t))
        // Une lessive « à la lavande » reste de la lessive.
        || (!mange && ['a', 'au', 'aux'].includes(m));
      if (!neutre && (proche || m === 'pour' || nom === 'poudre')) {
        const debut = j;
        if (['de', 'd'].includes(suite[k + 1]?.mot)) k = Math.min(k + 2, suite.length - 1);
        garde.push(suite.slice(debut, k + 1));
      }
      j = k;
    } else if (!DISCRETS.has(m) && !/^\d+$/.test(m)) proche = false;
  }
  return fini();
}

const majuscule = (s: string) => { const t = s.trim().replace(/\s+/g, ' '); return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1); };
// Le serveur refuse un ticket trop lourd, et coupe lui-même les noms dictés à 120.
const borner = (s: string) => [...s].slice(0, 120).join('');

const NOMBRE = String.raw`\d+(?:[.,]\d+)?`;
const CONTENANCES = [
  String.raw`(?:lot|bo[iî]te|paquet|pack|sachet|carton)s?\s+de\s+\d+`,
  String.raw`(?:x\s*)?${NOMBRE}(?:\s*[x×]\s*${NOMBRE})*\s*(?:kg|mg|g|gr|cl|ml|l|litres?|m|cm|mm|m²|%|°|pi[eè]ces?|pcs|unit[eé]s?|rouleaux|lavages?|doses?|dosettes?|capsules?|pastilles?|tablettes?|sachets?|feuilles?|tranches?|parts?|personnes?)`,
  String.raw`[x×]\s*\d+`, String.raw`\d+\s*[x×]`, String.raw`n°\s*\d+`, String.raw`\d+\s+en\s+\d+`,
].map(m => new RegExp(String.raw`(?<![\p{L}\d])${m}(?![\p{L}\d])`, 'giu'));
// Un nom coupé ne finit pas sur « à » ni sur « de ».
const LIAISON = new Set(['a', 'au', 'aux', 'de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'en', 'et', 'pour', 'avec', 'sans', 'sur', 'tout', 'pur', 'pure', '']);

const cleMot = (s: string) => phraseSiri(s).replace(/ /g, '');

/** Les mots de la fiche, sans marque ni contenance. */
function motsDeFiche({ name, brand }: Pick<Product, 'name' | 'brand'>): string[] {
  const entier = CONTENANCES.reduce((s, r) => s.replace(r, ' '), name).split(/[\s,;:()/+®™]+/).filter(m => /[\p{L}\d]/u.test(m));
  const suite = [...entier];
  for (const marque of (brand ?? '').split(',').map(cleMot).filter(Boolean)) for (let i = 0; i < suite.length; i++)
    // « L'Oréal Paris » : la fiche et la marque ne se découpent pas pareil, on compare sans les espaces.
    for (let n = 1; i + n <= suite.length && n <= 5; n++)
      if (cleMot(suite.slice(i, i + n).join(' ')) === marque) { suite.splice(i--, n); break; }
  // « Coca-Cola zéro sucres » : la marque est ici le nom du produit.
  return suite.length && !PARFUM.has(phraseSiri(suite[0])) ? suite : entier;
}

const minuscules = (s: string) => s === s.toUpperCase() ? s.toLocaleLowerCase('fr') : s;

function nomDeFiche(p: Product): string {
  const mots = motsDeFiche(p);
  // On coupe à « saveur » ou à « sans », sauf quand la suite change le besoin.
  const parfum = mots.findIndex((m, i) => i > 0 && PARFUM.has(phraseSiri(m)) && phraseSiri(m) !== 'zero' && !SANS.has(phraseSiri(mots[i + 1] ?? '')));
  let fin = Math.min(3, parfum > 0 ? parfum : mots.length);
  // « Purée de pommes de terre », « sauce pour pâtes au pesto » : un complément va jusqu'au bout, à cinq mots près.
  const lie = (i: number) => PREPOSITIONS.has(phraseSiri(mots[i] ?? '')) || ARTICLES.has(phraseSiri(mots[i] ?? ''));
  if (phraseSiri(mots[fin] ?? '') === 'sans' && fin !== parfum) fin += 2;
  while (fin < Math.min(5, mots.length) && fin !== parfum && (lie(fin - 1) || lie(fin))) fin++;
  const court = mots.slice(0, fin);
  while (court.length && (LIAISON.has(phraseSiri(court[court.length - 1])) || /^\d+$/.test(court[court.length - 1]))) court.pop();
  return minuscules(court.join(' ') || p.name);
}

// Mêmes besoins, autres mots. Une clé est une `racine` : sans accents, ni espaces, ni pluriel final.
const SYNONYMES: Record<string, string> = { eaumineralegazeuse: 'eaugazeuse', eaumineralepetillante: 'eaugazeuse', eaugazeusepetillante: 'eaugazeuse', eaupetillante: 'eaugazeuse', sopalin: 'essuietout', pommesdeterre: 'pommedeterre', shampooing: 'shampoing', papierhygienique: 'papiertoilette', pq: 'papiertoilette' };
const cleDe = (nom: string) => { const r = racine(distinguerPate(nom, 'pate viande')); return SYNONYMES[r] ?? (r || nom.toLowerCase()); };

export function creerLibelles(produits: Product[]): Libelles {
  const parId = new Map(produits.map(p => [p.id, p])), parType = new Map<string, Product[]>(), faits = new Map<string, Libelle>();
  const typeDe = (p: Product) => phraseSiri(p.product_type ?? normalizeProductType(p.name, null, { repli: false }) ?? '');
  for (const p of produits) { const t = typeDe(p); if (t) parType.set(t, [...(parType.get(t) ?? []), p]); }

  const ecrire = (p: Product, type: string) => MOTS_COURANTS.find(m => racine(m) === racine(type)) ?? MOTS_COURANTS.find(m => cleDe(m) === cleDe(type))
    ?? motDuType(p.product_type?.trim() || type, parType.get(type) ?? [p]);
  /** Le nom d'après le type, ou rien si seule la fiche dit ce qu'est le produit. */
  const nomDuType = (p: Product, type: string, rayon: CleRayon): string | undefined => {
    // Des capsules de lessive ne sont pas du café.
    if (!type || (iconeConnue(type) && !iconeConnue(type, rayon))) return undefined;
    const bruts = motsDeFiche(p), mots = decouper(bruts);
    const precis = PRECISIONS.get(racine(type))?.find(x => enTete(x, mots) >= 0), tete = precis ?? type, debut = enTete(tete, mots);
    if (debut >= 0 && (precis || !EXCLUS.has(racine(type)))) {
      const fin = debut + plat(tete).split(' ').length, autre = changement(precis && !REUNIS.has(type) ? precis : type, mots.slice(fin), mangeable(rayon));
      if (!autre.length) return precis ?? ecrire(p, type);
      const rangs = [...mots.slice(debut, fin), ...autre].map(m => m.brut);
      return minuscules([...new Set(rangs)].map(i => bruts[i]).join(' '));
    }
    if (debut >= 0 || EXCLUS.has(racine(type)) || enTete(type, mots) >= 0) return undefined;
    // Le type n'est pas en tête. S'il vient du nom, il y désigne un ingrédient ou un bout de mot (« bœuf » contient
    // « œuf ») ; « Nescafé » et « capsules » sont les seuls à dire autrement leur produit.
    if (type === 'cafe') return [undefined, 'cafe'].includes(iconeConnue(bruts.join(' '))) ? 'Café' : undefined;
    if (phraseSiri(normalizeProductType(p.name) ?? '') === type) return undefined;
    // Sinon il vient de la catégorie ou d'un choix, et en sait plus que le nom : « Menthe verte » est un sirop.
    if (['sirop', 'jus'].includes(type)) return `${type} ${nomDeFiche(p).toLocaleLowerCase('fr')}`;
    return ['fromage', 'vin', 'biere'].includes(type) && iconeConnue(p.name) === undefined ? ecrire(p, type) : undefined;
  };
  const produit = (p: Product): Libelle => {
    const fait = faits.get(p.id);
    if (fait && parId.get(p.id) === p) return fait;
    const rayon = rayonDepuisLibelle(p.category), duType = nomDuType(p, typeDe(p), rayon);
    const nom = borner(majuscule(duType ?? nomDeFiche(p)).replace(/^oeuf/i, 'Œuf'));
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
  const rayonParCle = compter(p => [cleDe(typeDe(p)), cleDe(produit(p).nom)]), rayonParType = compter(p => [typeDe(p)]);
  const rayonNote = (texte: string): CleRayon => {
    const type = phraseSiri(normalizeProductType(texte) ?? ''), mots = decouper(texte.split(/\s+/)), debut = type ? enTete(type, mots) : -1;
    // « Sauce tomate » n'est pas une tomate, ni « lait en poudre » du lait : leur rayon ne se déduit pas du type.
    const simple = debut >= 0 && !EXCLUS.has(racine(type)) && !PRECISIONS.get(racine(type))?.some(x => enTete(x, mots) >= 0)
      && !changement(type, mots.slice(debut + type.split(' ').length), true).length;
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
