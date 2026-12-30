import { memeContenu, project } from './liste-partagee.ts';
import type { Etat } from '../contexts/WizardContext';
import type { LigneTicket } from './ticket.ts';

export type Demande = { foyer: string; revision: string; lignes: LigneTicket[] };

/** La liste d'ici diffère-t-elle de la dernière version commune du foyer ? */
export function modifsLocales(e: Etat): boolean {
  // Une liste que le partage refuse ne se synchronise pas : elle compte comme modifiée.
  try { return !memeContenu(project(e), e.sharing?.base); } catch { return true; }
}

/** Le foyer et la révision dont le ticket peut être publié. `pret` : catalogue et recettes lus sans erreur. */
export function aPublier(e: Etat, pret: boolean): { foyer: string; revision: string } | null {
  const { household, revision } = e.sharing ?? {};
  return pret && household && revision && !modifsLocales(e) ? { foyer: household, revision } : null;
}

/**
 * Produits et recettes demandés par la liste mais absents d'ici : créés sur un autre appareil depuis la
 * dernière lecture, ou supprimés. Publier avant de relire remplacerait un bon ticket par un incomplet.
 */
export function inconnus(e: Etat, produits: { id: string }[], recettes: { id: string }[]): string {
  const connus = new Set([...produits, ...recettes].map(x => x.id));
  return [...Object.keys(e.quotidien).filter(id => e.quotidien[id] === 'needed'), ...Object.keys(e.selectedRecipes).filter(id => e.selectedRecipes[id] >= 1)]
    .filter(id => !connus.has(id)).sort().join();
}

const liste = (d: Demande) => `${d.foyer}:${d.revision}`;
const texte = (d: Demande) => liste(d) + JSON.stringify(d.lignes);

/**
 * Envoie le dernier ticket proposé, un envoi à la fois : deux envois croisés pourraient laisser
 * l'ancien au serveur. Après un échec ou un refus, la même révision attend le retour au premier plan.
 */
export function creerPublieur({ publier, resynchroniser, visible }: {
  /** Faux si la révision n'est plus celle de la liste. */
  publier: (d: Demande) => Promise<boolean>; resynchroniser: () => void; visible: () => boolean;
}) {
  let voulu: Demande | null = null, publie = '', bloquee = '', enVol = false, revenu = false, ferme = false;
  let attente: ReturnType<typeof setTimeout> | undefined;
  const programmer = () => { clearTimeout(attente); if (voulu && !ferme) attente = setTimeout(envoyer, 350); };
  async function envoyer() {
    const d = voulu;
    if (!d || ferme || enVol || !visible() || liste(d) === bloquee || texte(d) === publie) return;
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
    fermer() { ferme = true; clearTimeout(attente); },
  };
}
