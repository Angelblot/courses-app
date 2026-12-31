import { memeContenu, project } from './liste-partagee.ts';
import type { Etat } from '../contexts/WizardContext';
import type { LigneTicket } from './ticket.ts';

export type Demande = { foyer: string; revision: string; lignes: LigneTicket[] };

/** La liste d'ici diffère-t-elle de la dernière version commune du foyer ? */
export function modifsLocales(e: Etat): boolean {
  // Une liste que le partage refuse ne se synchronise pas : elle compte comme modifiée.
  try { return !memeContenu(project(e), e.sharing?.base); } catch { return true; }
}

/**
 * La liste peut-elle partir maintenant ? En quittant l'app, iOS n'accorde que quelques secondes : seule une
 * modification part, une fois (`tentee` : l'état du dernier essai). `inactive` survient aussi sans quitter
 * l'app, pour le centre de contrôle ou un appel : on attend de savoir.
 */
export const aEnvoyer = (phase: string | null, e: Etat, tentee?: Etat): boolean =>
  phase === 'active' || (phase === 'background' && e !== tentee && modifsLocales(e));

/** Le foyer et la révision dont le ticket peut être publié. `pret` : catalogue et recettes lus sans erreur. */
export function aPublier(e: Etat, pret: boolean): { foyer: string; revision: string } | null {
  const { household, revision } = e.sharing ?? {};
  return pret && household && revision && !modifsLocales(e) ? { foyer: household, revision } : null;
}

/** Produits et recettes que la liste demande. */
export const demandes = (e: Etat): string[] => [
  ...Object.keys(e.quotidien).filter(id => e.quotidien[id] === 'needed'),
  ...Object.keys(e.selectedRecipes).filter(id => e.selectedRecipes[id] >= 1),
];

/** Ceux que le catalogue et les recettes lus ici ne connaissent pas : créés ailleurs depuis, ou supprimés. */
export function inconnus(e: Etat, produits: { id: string }[], recettes: { id: string }[]): string[] {
  const connus = new Set([...produits, ...recettes].map(x => x.id));
  return demandes(e).filter(id => !connus.has(id));
}

/** La révision lue au serveur, si un autre que cet appareil l'a écrite. */
export const ecriteAilleurs = (lue?: string, connue?: string): string | null =>
  lue && lue !== connue ? lue : null;

/** Ce à quoi une lecture du catalogue et des recettes doit répondre. `ailleurs` : dernière révision écrite par un autre. */
export type Besoin = { ailleurs: string; revision?: string; demandes: string[] };

/**
 * Relire, publier, déposer : ce que permettent les données en mémoire. `couvert` est le besoin au départ de la
 * dernière lecture : partie avant une révision, elle a pu manquer une fiche ou une recette modifiée avec elle.
 * `confirmes` : les demandes de la dernière lecture réussie. Ce qui y manque est supprimé, rien ne sert de l'attendre.
 */
export function etatLecture({ enCours, erreur, dejaLu, besoin, couvert, confirmes, absents }: {
  enCours: boolean; erreur: boolean; dejaLu: boolean; besoin: Besoin; couvert: Besoin; confirmes: string[]; absents: string[];
}) {
  const lu = !enCours && !erreur;
  // Après un échec, chaque nouvelle révision vaut un essai, même écrite ici : la relecture reste due.
  const due = besoin.ailleurs !== couvert.ailleurs
    || (erreur ? besoin.revision !== couvert.revision : absents.some(id => !couvert.demandes.includes(id)));
  return { relire: !enCours && due, pret: lu && !due, deposer: lu || (dejaLu && absents.every(id => confirmes.includes(id))) };
}

const liste = (d: Demande) => `${d.foyer}:${d.revision}`;
const texte = (d: Demande) => liste(d) + JSON.stringify(d.lignes);

/**
 * Envoie le dernier ticket proposé, un envoi à la fois : deux envois croisés pourraient laisser
 * l'ancien au serveur. Après un échec ou un refus, la même révision attend le retour au premier plan.
 * En arrière-plan, rien n'attend : iOS suspend l'app en quelques secondes.
 */
export function creerPublieur({ publier, resynchroniser, phase }: {
  /** Faux si la révision n'est plus celle de la liste. */
  publier: (d: Demande) => Promise<boolean>; resynchroniser: () => void; phase: () => string | null;
}) {
  let voulu: Demande | null = null, publie = '', bloquee = '', enVol = false, revenu = false, ferme = false;
  let attente: ReturnType<typeof setTimeout> | undefined;
  const programmer = () => {
    clearTimeout(attente);
    if (!voulu || ferme) return;
    if (phase() === 'background') void envoyer(); else attente = setTimeout(envoyer, 350);
  };
  async function envoyer() {
    const d = voulu;
    if (!d || ferme || enVol || !['active', 'background'].includes(phase() ?? '') || liste(d) === bloquee || texte(d) === publie) return;
    enVol = true; revenu = false;
    // Hors ligne, ou fonction pas encore installée sur le serveur : rien à dire à l'écran.
    const reponse = await publier(d).catch(() => null);
    enVol = false;
    if (ferme) return;
    if (reponse) publie = texte(d);
    else if (!revenu) bloquee = liste(d);
    if (reponse === false && voulu && liste(voulu) === liste(d)) resynchroniser();
    programmer();
  }
  return {
    /** `null` : rien à publier pour l'instant. */
    proposer(d: Demande | null) { voulu = d; programmer(); },
    /** Retour au premier plan : ce qui avait échoué a droit à un nouvel essai. */
    reprendre() { bloquee = ''; revenu = true; programmer(); },
    /** Passage en arrière-plan : ce qui attendait part aussitôt. */
    partir: programmer,
    fermer() { ferme = true; clearTimeout(attente); },
  };
}
