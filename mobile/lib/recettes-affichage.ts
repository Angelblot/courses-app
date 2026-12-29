/**
 * Calculs d'affichage des recettes : mise à l'échelle, aplat de couleur,
 * filtrage du catalogue.
 *
 * Aucun import de React ni de Supabase : ces fonctions doivent rester
 * exécutables sous `node --test`.
 */

/** Nombre de teintes dans `colors.aplats`. */
const NB_APLATS = 6;

/**
 * Quantité d'un ingrédient pour un nombre de parts donné.
 *
 * Un nombre de parts nul ou négatif rend 0 : mieux vaut n'afficher aucune
 * quantité qu'une quantité négative, qui remonterait telle quelle jusqu'au
 * panier.
 */
export function quantitePourParts(quantiteParPart: number, parts: number): number {
  if (!Number.isFinite(quantiteParPart) || !Number.isFinite(parts)) return 0;
  if (parts <= 0) return 0;
  return quantiteParPart * parts;
}

/** Première lettre du nom, en majuscule. `?` si le nom est vide. */
export function initiale(nom: string): string {
  const n = (nom ?? '').trim();
  return n.length > 0 ? n[0].toLocaleUpperCase('fr-FR') : '?';
}

/**
 * Indice de teinte pour une recette sans photo.
 *
 * Dérivé du nom plutôt que stocké : la même recette garde la même couleur d'un
 * affichage à l'autre, sans colonne supplémentaire ni migration.
 */
export function indiceAplat(nom: string): number {
  let somme = 0;
  for (const c of nom ?? '') somme = (somme + c.codePointAt(0)!) % 100_000;
  return somme % NB_APLATS;
}

const sansAccents = (s: string) =>
  (s ?? '').toLowerCase().normalize('NFD')
    // Points de code plutôt que caractères littéraux : ces marques sont
    // invisibles dans un éditeur et se perdent au copier-coller.
    .replace(/[\u0300-\u036F]/g, '');

/**
 * Filtre le catalogue sur le nom et la marque.
 *
 * Tous les mots de la requête doivent apparaître, dans n'importe quel ordre :
 * « fraiche epaisse » trouve « Crème Fraîche Épaisse », ce qu'une recherche de
 * sous-chaîne exacte manquerait.
 */
export function filtrerCatalogue<T extends { name: string; brand?: string | null }>(
  produits: T[],
  requete: string,
): T[] {
  const mots = sansAccents(requete).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return produits;
  return produits.filter((p) => {
    const foin = sansAccents(`${p.name} ${p.brand ?? ''}`);
    return mots.every((m) => foin.includes(m));
  });
}

/**
 * Durée lisible : « 9 min », « 1 h », « 1 h 07 ».
 *
 * Rend `null` pour une durée absente ou nulle. Zéro minute de cuisson est une
 * donnée vraie — la recette n'en demande pas — mais « 0 min » à l'écran
 * n'apprend rien : c'est à l'appelant de ne rien montrer.
 */
export function formatDuree(minutes: number | null | undefined): string | null {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return null;
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const heures = Math.floor(m / 60);
  const reste = m % 60;
  return reste === 0 ? `${heures} h` : `${heures} h ${String(reste).padStart(2, '0')}`;
}

type CarteRecette = {
  name:string; ingredients:{name:string}[]; prep_minutes?:number|null; cook_minutes?:number|null;
};
export function minutesRecette(r:CarteRecette){
  return (r.prep_minutes??0)+(r.cook_minutes??0);
}

// Une durée absente ne prouve ni une cuisson nulle ni un temps total.
export function tempsCarte({prep_minutes:prep,cook_minutes:cuisson}:Pick<CarteRecette,'prep_minutes'|'cook_minutes'>){
  const duree=formatDuree(prep), feu=formatDuree(cuisson);
  if(cuisson===0)return duree ? duree+' · Sans cuisson' : 'Sans cuisson';
  if(!feu)return duree ? 'Prépa '+duree+' · Cuisson non précisée' : 'Durée non précisée';
  if(!duree&&prep!==0)return 'Cuisson '+feu;
  return formatDuree((prep??0)+cuisson!)+' dont '+feu+' de cuisson';
}

export function collectionsRepas<R extends CarteRecette>(rows:R[],query:string,rapides:boolean,az:boolean) {
  const clean=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe');
  const words=clean(query).trim().split(/\s+/);
  const titles=az?['De A à Z']:['En 15 min ou moins','De 16 à 30 min','Plus de 30 min','Sans durée indiquée'];
  const groups=titles.map(title=>({title,items:[] as R[]}));
  for(const rec of rows){
    const t=minutesRecette(rec);
    if(rapides&&(!t||t>30))continue;
    const haystack=clean([rec.name,...rec.ingredients.map(i=>i.name)].join(' '));
    if(!words.every(word=>haystack.includes(word)))continue;
    groups[az?0:!t?3:t<=15?0:t<=30?1:2].items.push(rec);
  }
  for(const group of groups)group.items.sort((a,b)=>
    (!az&&minutesRecette(a)-minutesRecette(b))||a.name.localeCompare(b.name,'fr'));
  return groups.filter(g=>g.items.length);
}

export function reperesRecette(prep?:number|null, cuisson?:number|null, kcal?:number|null) {
  const reperes: {icone:'clock'|'thermometer'|'zap'; texte:string}[] = [];
  const preparation = formatDuree(prep), duree = formatDuree(cuisson);
  if (preparation) reperes.push({icone:'clock',texte:'Prépa '+preparation});
  if (cuisson === 0) reperes.push({icone:'thermometer',texte:'Sans cuisson'});
  else if (duree) reperes.push({icone:'thermometer',texte:'Cuisson '+duree});
  if (kcal && kcal > 0) reperes.push({icone:'zap',texte:kcal+' kcal / pers.'});
  return reperes;
}
