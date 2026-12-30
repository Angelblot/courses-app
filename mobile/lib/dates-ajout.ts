import type { Etat } from '../contexts/WizardContext';
import { manquesDuBrouillon, type Manque } from './session-courses.ts';

/** Même forme que le serveur : UTC, à la seconde. Swift refuse les millisecondes par défaut. */
export const maintenantIso = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');

// Même filtre que private.date_ajout : Date.parse seul lirait « 1 » comme une année.
const instant = (d?: string) => d && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/.test(d) ? Date.parse(d) : NaN;

/** La plus récente des deux dates. Une date illisible compte comme absente. */
export function plusRecente(a?: string, b?: string): string | undefined {
  const ta = instant(a), tb = instant(b);
  if (Number.isNaN(ta)) return Number.isNaN(tb) ? undefined : b;
  return tb > ta ? b : a;
}

/** La note, à la plus récente des deux dates ; sans date lisible, elle n'en porte pas. */
export function dater({ ajouteLe: _, ...note }: Manque, a?: string, b?: string): Manque {
  const quand = plusRecente(a, b);
  return { ...note, ...(quand ? { ajouteLe: quand } : {}) };
}

/** Un produit redemandé remonte en tête s'il a une note. On n'en crée pas : un besoin de repas reste sans date. */
export function redater(e: Etat, key: string, quand: string): Etat {
  const manques = manquesDuBrouillon(e), note = manques[key];
  if (!note) return e;
  const date = plusRecente(note.ajouteLe, quand);
  return date === note.ajouteLe || !date ? e : { ...e, manques: { ...manques, [key]: { ...note, ajouteLe: date } } };
}
