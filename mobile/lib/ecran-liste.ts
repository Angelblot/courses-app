import { plusRecente } from './dates-ajout.ts';
import { RAYONS } from './rayons.ts';
import { normaliserNom } from './session-courses.ts';
import { creerLibelles, type Libelles } from './ticket.ts';
import type { Etat } from '../contexts/WizardContext';
import type { Product } from '../stores/products';
import type { LigneMaison } from './liste-maison.ts';

export type SectionListe = { cle: string; titre: string; groupe: boolean; lignes: LigneMaison[] };

// Ces trois rayons se suivent en magasin et comptent peu de produits chacun.
const MAISON = new Set<string>(['droguerie', 'parfumerie', 'maison']);
const RANGEES = RAYONS.filter(r => !MAISON.has(r.cle) || r.cle === 'droguerie')
  .map(r => r.cle === 'droguerie' ? { cle: 'maison', titre: 'Maison et hygiène' } : { cle: r.cle as string, titre: r.label });
const SANS_CATALOGUE = creerLibelles([]);

/** Les groupes Siri d'abord, puis les rayons. L'ordre reçu est gardé : un produit pris ne bouge pas. */
export function sections(lignes: LigneMaison[], manques: Etat['manques'], libelles: Libelles = SANS_CATALOGUE): SectionListe[] {
  const groupes = new Map<string, SectionListe>(), rayons = new Map<string, LigneMaison[]>();
  for (const l of lignes) {
    const label = manques?.[l.key]?.groupLabel?.trim();
    if (label) {
      const cle = `groupe:${normaliserNom(label)}`;
      if (!groupes.has(cle)) groupes.set(cle, { cle, titre: label.charAt(0).toLocaleUpperCase('fr') + label.slice(1), groupe: true, lignes: [] });
      groupes.get(cle)!.lignes.push(l);
      continue;
    }
    const { rayon } = libelles.ligne(l), cle = MAISON.has(rayon) ? 'maison' : RAYONS.some(r => r.cle === rayon) ? rayon : 'autre';
    rayons.set(cle, [...rayons.get(cle) ?? [], l]);
  }
  return [...groupes.values(), ...RANGEES.flatMap(r => rayons.has(r.cle) ? [{ ...r, groupe: false, lignes: rayons.get(r.cle)! }] : [])];
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 8 produits notés depuis le 1er décembre » : ce qui reste à acheter, et la plus ancienne date connue. */
export function resume(lignes: LigneMaison[], manques: Etat['manques']): string {
  const acheter = lignes.filter(l => !l.owned), n = acheter.length, s = n > 1 ? 's' : '';
  if (!n) return lignes.length ? 'Tout est pris' : '';
  // plusRecente rend undefined pour une date illisible : elle ne compte pas.
  const dates = acheter.flatMap(l => [l.key, ...l.absorbees ?? []]).map(k => plusRecente(manques?.[k]?.ajouteLe)).filter(d => d !== undefined).map(d => Date.parse(d));
  if (!dates.length) return `${n} produit${s} à acheter`;
  const d = new Date(Math.min(...dates)), jour = d.getDate();
  return `${n} produit${s} noté${s} depuis le ${jour === 1 ? '1er' : jour} ${MOIS[d.getMonth()]}`;
}

/** Une adresse peut demander la liste du foyer (widget, Siri), jamais au milieu d'un parcours ou d'un envoi à vérifier. */
export function listeAOuvrir(demande: string | undefined, e: Pick<Etat, 'activeList' | 'sessionEtape' | 'envoiEnDoute'>): string | null {
  return demande === 'main' && (e.activeList ?? 'main') !== 'main' && !e.sessionEtape && !e.envoiEnDoute ? demande : null;
}

/** Les lignes que vise un nom retapé (ou un produit précis). Une note neuve l'emporte sur le même produit déjà pris. */
export function lignesDuNom(lignes: LigneMaison[], nom: string, id?: string): LigneMaison[] {
  const cle = normaliserNom(nom), memes = lignes.filter(l => id ? l.product_id === id : !!cle && normaliserNom(l.name) === cle);
  const aAcheter = memes.filter(l => !l.owned);
  return aAcheter.length === 1 ? aAcheter : memes;
}

/** Un parcours commencé passe avant une commande en cours. */
export function boutonPrincipal(e: Pick<Etat, 'sessionEtape' | 'order'>): { libelle: string; vers: 'parcours' | 'drive' } {
  if (e.sessionEtape) return { libelle: 'Reprendre mes courses', vers: 'parcours' };
  return e.order ? { libelle: 'Suivre mon drive', vers: 'drive' } : { libelle: 'Préparer mes courses', vers: 'parcours' };
}

const nombre = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const mesure = (n: number, unite?: string) => `${nombre(n)}${unite && unite !== 'unité' ? ` ${unite}` : ''}`;

/** Un nombre d'articles, sauf pour un produit vendu au poids. Sans fiche ou à préciser, l'unité est celle de la recette : on la tait. */
export const quantiteLisible = (l: LigneMaison) => mesure(l.totalQuantity, l.aPreciser || l.key.startsWith('ingredient:') ? undefined : l.unit);

type Conditionnement = Pick<Product, 'grammage_g' | 'volume_ml'>;
export function contenance(p?: Conditionnement): string {
  const [n, petite, grande] = p?.grammage_g ? [p.grammage_g, 'g', 'kg'] : p?.volume_ml ? [p.volume_ml, 'ml', 'L'] : [0, '', ''];
  return !n ? '' : n >= 1000 ? mesure(n / 1000, grande) : mesure(n, petite);
}

/** La deuxième ligne : la fiche exacte. Si le titre la dit déjà, la marque et la contenance. */
export function detailLigne(l: LigneMaison, titre: string, p?: Conditionnement & Pick<Product, 'brand'>): string {
  if (normaliserNom(l.name) !== normaliserNom(titre)) return l.name;
  return [p?.brand, contenance(p)].filter(Boolean).join(', ') || (l.product_id ? '' : l.besoin ?? '');
}

/** La ligne en une phrase pour VoiceOver. « Pris » suit le nom : c'est ce qui change la décision. */
export const annonceLigne = (l: LigneMaison, titre: string, detail: string) =>
  [titre, l.owned && 'pris', detail, `quantité ${quantiteLisible(l)}`].filter(Boolean).join(', ');

const ORIGINES: Record<string, string> = { Siri: 'Ajouté via Siri', Widget: 'Ajouté depuis le widget', Rappels: 'Repris de Rappels', Noté: 'Noté dans la liste', Habitudes: 'Dans tes habitudes' };
const NOTES: Record<string, string> = { siri: 'Siri', widget: 'Widget', rappels: 'Rappels' };

/** D'où vient le besoin : chaque repas avec sa quantité, puis le chemin des notes. */
export function provenances(l: LigneMaison, manques: Etat['manques']): string[] {
  // Une source « extra » par note : celle de la ligne, puis les notes absorbées, dans le même ordre.
  const notes = [...l.key.startsWith('extra:') ? [l.key] : [], ...l.absorbees ?? []];
  const repas = new Map<string, { label: string; qty: number; unit?: string }>(), autres = new Set<string>();
  for (const { type, label, qty, unit } of l.sources) {
    if (type === 'recipe') { const cle = JSON.stringify([label, unit]); repas.set(cle, { label, unit, qty: (repas.get(cle)?.qty ?? 0) + qty }); continue; }
    const cle = type === 'extra' ? notes.shift() ?? l.key : l.key;
    const origine = label === 'Noté' ? NOTES[manques?.[cle]?.source ?? ''] ?? label : label;
    autres.add(ORIGINES[origine] ?? origine);
  }
  return [...[...repas.values()].map(r => `${mesure(r.qty, r.unit)} pour ${r.label}`), ...autres];
}
