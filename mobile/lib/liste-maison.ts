import { normaliserNom } from './session-courses.ts';
import type { Etat } from '../contexts/WizardContext';
import type { Product } from '../stores/products';
import type { Recipe } from '../stores/recipes';
import type { LigneConsolidee } from './consolidation.ts';
import { normalizeProductType } from './typology.ts';
import { quantiteNormalisee, convertToProductQty, estPetiteMesure } from './unites.ts';
import { rayonDepuisLibelle } from './rayons.ts';
export type LigneMaison = LigneConsolidee & { owned: boolean; quantityKey?: string; aPreciser: boolean; choixKey?: string; candidats: Product[]; besoin?: string;
  /** Les ingrédients de recette dont vient la ligne : les relier à un produit vaut pour les fois suivantes. */
  ingredientIds?: string[];
  /** La part des repas, dans l'unité du produit : Habitudes la montre, et l'on ajoute en plus. */
  quantiteRepas?: number;
  /** Clés des notes de même nom réunies à cette ligne : leur date d'ajout compte pour elle. */
  absorbees?: string[]; };
// Shared with the household using the existing ownership map. A pantry
// choice belongs to one recipe ingredient, never to the entire product.
export const pantryKey = (recipe:string, ingredient:string) => `stock:${recipe}:${ingredient}`;

// La fiche montre la même référence que la liste, même avant le choix manuel.
function candidatsIngredient(ing:Recipe['ingredients'][number],produits:Product[],type:ReturnType<typeof normalizeProductType>){
  return produits.filter(p=>p.id===ing.product_id || (type && p.product_type===type) ||
    p.name.toLowerCase()===ing.name.toLowerCase())
    .sort((a,b)=>Number(b.id===ing.product_id)-Number(a.id===ing.product_id));
}

export function produitIngredient(ing:Recipe['ingredients'][number],produits:Product[],choix:Etat['choixProduits']){
  const type=normalizeProductType(ing.name);
  const unit=quantiteNormalisee(ing.quantity_per_serving,ing.unit)?.famille??ing.unit;
  const id=choix[`${type??ing.name.trim().toLowerCase()}::${unit}`];
  return id?produits.find(p=>p.id===id):candidatsIngredient(ing,produits,type)[0];
}

/** Choisit le produit d'un ingrédient. Un ancien retrait ou un ancien « pris » de ce produit cacherait le besoin :
    ils sont levés. Une quantité réglée à la main au-dessus de zéro est gardée. */
export function choisirPour<T extends Pick<Etat, 'choixProduits' | 'ligneQuantites' | 'lignePossedees'>>(e: T, cleGroupe: string, produitId: string): T {
  const key = `produit:${produitId}`, ligneQuantites = { ...e.ligneQuantites };
  if (ligneQuantites[key] === 0) delete ligneQuantites[key];
  return { ...e, choixProduits: { ...e.choixProduits, [cleGroupe]: produitId }, ligneQuantites,
    lignePossedees: { ...e.lignePossedees, [key]: false } };
}

/** De quoi agir sur une ligne entière : elle et les notes qu'elle a absorbées. */
export type Entiere = Pick<LigneMaison, 'key' | 'absorbees'>;

/** Retire la ligne et les notes qu'elle a absorbées. Une note de même nom sans retrait à elle est donc une demande neuve. */
export const retirerLigne = <T extends Pick<Etat, 'ligneQuantites'>>(e: T, l: Entiere): T =>
  ({ ...e, ligneQuantites: { ...e.ligneQuantites, ...Object.fromEntries(cles(l).map(k => [k, 0])) } });

const cles = (l: Entiere) => [l.key, ...l.absorbees ?? []];
function remettre<V>(table: Record<string, V>, l: Entiere, avant: Record<string, V>) {
  const suite = { ...table };
  for (const k of cles(l)) { if (avant[k] === undefined) delete suite[k]; else suite[k] = avant[k]; }
  return suite;
}
/** Annule ce retrait : chaque clé retrouve sa quantité d'avant. */
export const remettreLigne = <T extends Pick<Etat, 'ligneQuantites'>>(e: T, l: Entiere, avant: Etat['ligneQuantites']): T =>
  ({ ...e, ligneQuantites: remettre(e.ligneQuantites, l, avant) });

/** Marque la ligne et ses notes absorbées comme prises, ou les remet à acheter. */
export const possederLigne = <T extends Pick<Etat, 'lignePossedees'>>(e: T, l: Entiere, pris: boolean): T =>
  ({ ...e, lignePossedees: { ...e.lignePossedees, ...Object.fromEntries(cles(l).map(k => [k, pris])) } });
/** Annule ce choix : chaque clé retrouve son état d'avant. */
export const remettrePossession = <T extends Pick<Etat, 'lignePossedees'>>(e: T, l: Entiere, avant: Etat['lignePossedees']): T =>
  ({ ...e, lignePossedees: remettre(e.lignePossedees, l, avant) });

/** La quantité d'une note associée à un produit. Déjà à acheter : la plus grande des deux. Déjà pris : c'est un besoin neuf. */
export const quantiteAssociee = (lignes: LigneMaison[], produitId: string, quantite: number) =>
  Math.max(quantite, lignes.find(l => l.product_id === produitId && !l.owned)?.totalQuantity ?? 0);

export function listeMaison(e: Etat, recettes: Recipe[], produits: Product[]): LigneMaison[] {
  const lignes = new Map<string, LigneMaison>();
  const groupes = new Map<string, { nom: string; qty: number; unit: string; candidats: Product[]; sources: LigneConsolidee['sources']; rayon: string; ids: string[];
    /** Que des cuillères ou des pincées, dans la même unité d'origine : on la garde pour l'affichage. */
    petites: { qty: number; unit: string } | null }>();
  for (const recette of recettes) {
    const parts = e.selectedRecipes[recette.id];
    if (!parts || parts < 1) continue;
    for (const ing of recette.ingredients) {
      if (ing.id && e.lignePossedees?.[pantryKey(recette.id,ing.id)]) continue;
      const q = ing.quantity_per_serving * parts;
      const normal = quantiteNormalisee(q, ing.unit);
      const type = normalizeProductType(ing.name);
      const unit = normal?.famille ?? ing.unit;
      const key = `${type ?? ing.name.trim().toLowerCase()}::${unit}`;
      const candidats = candidatsIngredient(ing,produits,type);
      let g = groupes.get(key);
      const petite = estPetiteMesure(ing.unit);
      if (!g) { g = { nom: ing.name, qty: 0, unit, candidats, sources: [], rayon: ing.rayon, ids: [], petites: petite ? { qty: 0, unit: ing.unit.trim() } : null }; groupes.set(key,g); }
      if (g.petites) g.petites = petite && g.petites.unit === ing.unit.trim() ? { ...g.petites, qty: g.petites.qty + q } : null;
      if (ing.id) g.ids.push(ing.id);
      g.qty += normal?.valeur ?? q;
      g.sources.push({ type: 'recipe', label: recette.name, qty: q, unit: ing.unit });
    }
  }
  for (const [choixKey,g] of groupes) {
    const id = e.choixProduits[choixKey];
    const produit = id ? produits.find(p=>p.id===id) : g.candidats[0];
    const conversion = produit ? convertToProductQty(g.qty,g.unit,produit) : null;
    const valide = conversion && conversion.qty > 0;
    const key = produit ? `produit:${produit.id}` : `ingredient:${choixKey}`;
    // « 2 pour les recettes » : l'unité n'est dite que si c'est une mesure (g, cl…).
    // Une cuillère se dit en cuillères : « 60 g » d'huile ne parle à personne.
    const besoin = g.petites ? `${g.petites.qty.toLocaleString('fr-FR')} ${g.petites.unit} pour les recettes`
      : `${g.qty.toLocaleString('fr-FR')} ${g.unit === 'unité' ? '' : `${g.unit} `}pour les recettes`;
    // Sans conditionnement connu, une petite mesure vaut un article : jamais à préciser.
    const parDefaut = g.unit === 'unité' ? g.qty : 1;
    const ligne: LigneMaison = { key, choixKey, name: produit?.name ?? g.nom, unit: produit?.unit ?? g.unit,
      totalQuantity: valide ? conversion.qty : parDefaut,
      product_id: produit?.id ?? null, ean13: produit?.ean13 ?? null,
      rayon: rayonDepuisLibelle(produit?.category ?? g.rayon), sources: g.sources,
      owned: !!produit && e.quotidien[produit.id] === 'have',
      aPreciser: !valide && g.unit !== 'unité' && !g.petites, candidats: g.candidats, besoin, ingredientIds: g.ids,
      quantiteRepas: valide ? conversion.qty : parDefaut,
    };
    const existante = lignes.get(key);
    if (existante) { existante.totalQuantity += ligne.totalQuantity; existante.quantiteRepas = (existante.quantiteRepas ?? 0) + (ligne.quantiteRepas ?? 0); existante.sources.push(...ligne.sources); existante.aPreciser ||= ligne.aPreciser; }
    else lignes.set(key,ligne);
  }
  for (const [id,statut] of Object.entries(e.quotidien)) {
    const key = `produit:${id}`, qty = e.quotidienQty[id] ?? 1;
    const note = e.manques?.[key];
    // A shared voice receipt can arrive before this device loads its catalogue.
    const p = produits.find(p=>p.id===id) ?? (note?.name && (note.source==='siri' || note.groupLabel || note.source==='widget' || note.source==='rappels' || (note.source==='manuel' && note.name!=='Produit enregistré'))
      ? {name:note.name,unit:'unité',ean13:null,category:null} : undefined);
    if (!p) continue;
    const existante = lignes.get(key);
    if (existante) { if (statut === 'have') existante.owned = true;
      else existante.totalQuantity = Math.max(existante.totalQuantity,qty);
      existante.sources.push({type:'quotidien',label:e.manques?.[key]?.source==='widget'?'Widget':e.manques?.[key]?.source==='siri'?'Siri':e.manques?.[key]?'Noté':e.habitudesVues?.[id]?'Habitudes':'Produit ajouté',qty});
      continue;
    }
    lignes.set(key,{key,name:p.name,unit:p.unit,totalQuantity:qty,product_id:id,ean13:p.ean13,rayon:rayonDepuisLibelle(p.category),sources:[{type:'quotidien',label:e.manques?.[key]?.source==='widget'?'Widget':e.manques?.[key]?.source==='siri'?'Siri':e.manques?.[key]?'Noté':e.habitudesVues?.[id]?'Habitudes':'Produit ajouté',qty}],owned:statut==='have',aPreciser:false,candidats:[]});
  }
  for (const extra of e.extras) {
    const key = `extra:${extra.id}`;
    // Une ligne retirée n'absorbe rien : la note disparaîtrait avec elle. Une ligne prise n'absorbe que
    // les notes prises avec elle : une autre est un besoin neuf.
    const matches = [...lignes.values()].filter(l=>e.ligneQuantites[l.key]!==0&&(e.lignePossedees[l.key]??l.owned)===!!e.lignePossedees[key]&&normaliserNom(l.name)===normaliserNom(extra.name)&&l.unit===extra.unit&&e.ligneQuantites[key]!==0);
    if (matches.length===1) {
      const l=matches[0]; l.totalQuantity=Math.max(l.totalQuantity,e.ligneQuantites[key]??extra.quantity);
      l.sources.push({type:'extra',label:extra.id.startsWith('siri-')?'Siri':'Noté',qty:extra.quantity}); (l.absorbees??=[]).push(key); continue;
    }
    lignes.set(key,{key,name:extra.name,unit:extra.unit,totalQuantity:extra.quantity,product_id:null,ean13:null,rayon:extra.rayon,sources:[{type:'extra',label:'Noté',qty:extra.quantity}],owned:false,aPreciser:false,candidats:[]});
  }
  return [...lignes.values()].map(l=>{
    // Un produit pris par les repas suit les recettes : seul un retrait (0) s'impose,
    // et ce qu'on a ajouté en plus s'additionne à leur part.
    const brut = e.ligneQuantites?.[l.key], repas = !!l.quantiteRepas && !!l.product_id;

    const enPlus = repas ? e.enPlus?.[l.product_id!] ?? 0 : 0;
    // A manual package count applies only to the same computed meal need.
    // Keep the normal line key for removals, Siri and the household stock.
    const quantityKey=repas ? `portion:${l.key}:${l.totalQuantity+enPlus}` : l.key;
    const q=brut===0 ? 0 : e.ligneQuantites?.[quantityKey];
    return {...l, quantityKey, totalQuantity:q ?? l.totalQuantity + enPlus, owned:e.lignePossedees?.[l.key] ?? l.owned,
      // Une quantité explicitement confirmée est le nombre de conditionnements à acheter.
      unit:q != null && l.aPreciser ? 'unité' : l.unit,
      aPreciser:q == null && l.aPreciser};
  }).filter(l=>l.totalQuantity>0).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}

// Compare consolidated shopping quantities (including packaging), not raw grams.
export function mealDelta(state:Etat, recipes:Recipe[], products:Product[], recipe:Recipe,
  servings:number, stock:Record<string,boolean>) {
  const all=[...recipes.filter(r=>r.id!==recipe.id),recipe];
  const before=listeMaison(state,all,products);
  const after=listeMaison({...state,selectedRecipes:{...state.selectedRecipes,[recipe.id]:servings},
    lignePossedees:{...state.lignePossedees,...stock}},all,products);
  return after.filter(l=>!l.owned && l.totalQuantity>(before.find(b=>b.key===l.key)?.totalQuantity??0));
}
