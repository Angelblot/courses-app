/**
 * Relève le nom court, le rayon et l'icône de chaque fiche, pour relecture.
 *
 *   node scripts/noms-ticket.mjs <fiches.json>
 *
 * Le fichier est un tableau de fiches : id, name, brand, category, product_type,
 * phrases_siri. Ni lui ni ce relevé n'entrent dans le dépôt.
 */
import { readFileSync } from 'node:fs';
import { creerLibelles } from '../lib/ticket.ts';

const fichier = process.argv[2];
if (!fichier) {
  console.error('Usage : node scripts/noms-ticket.mjs <fiches.json>');
  process.exit(1);
}
const fiches = JSON.parse(readFileSync(fichier, 'utf8'));
const libelles = creerLibelles(fiches);
console.log('type | nom court | rayon | icône | fiche');
for (const p of fiches) {
  const { nom, rayon, icone } = libelles.produit(p);
  console.log([p.product_type ?? '', nom, rayon, icone, p.name].join(' | '));
}
