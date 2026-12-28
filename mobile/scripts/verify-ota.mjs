// Ne pas envoyer un export incomplet (bundle Hermes, photos ou polices manquants).
import {readFileSync, statSync} from 'node:fs';
import {resolve, sep} from 'node:path';

const dir = resolve(process.argv[2]);
const metadata = JSON.parse(readFileSync(resolve(dir,'metadata.json'),'utf8'));
const ios = metadata.fileMetadata?.ios;
if (!ios?.bundle?.endsWith('.hbc') || !Array.isArray(ios.assets) || !ios.assets.length)
  throw new Error('Export iOS invalide.');
for (const path of [ios.bundle, ...ios.assets.map(asset=>asset.path)]) {
  const full = resolve(dir,path);
  if (!full.startsWith(dir+sep)) throw new Error('Chemin hors export.');
  const stat = statSync(full);
  if (!stat.isFile() || !stat.size) throw new Error('Fichier absent ou vide : '+path);
}
console.log('Bundle Hermes et '+ios.assets.length+' ressources iOS présents.');
