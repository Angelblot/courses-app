import type { Commande } from './commandes.ts';

export function facturesParMois(commandes: Pick<Commande,'jour'|'source'|'total'>[]) {
  const sommes = new Map<string, number>();
  for (const {jour, source, total} of commandes) {
    if (source !== 'facture' || total == null || !Number.isFinite(total)) continue;
    const mois = jour.slice(0,7);
    sommes.set(mois, (sommes.get(mois) ?? 0) + Math.round(total * 100));
  }
  return [...sommes.keys()].sort().reverse().map(mois => ({mois, euros: sommes.get(mois)! / 100}));
}
