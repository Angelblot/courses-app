import { z } from 'zod';
import type { Etat } from '../contexts/WizardContext';
import { RAYONS, type CleRayon } from './rayons.ts';
import { manquesDuBrouillon, type Manque } from './session-courses.ts';
import { dater, plusRecente } from './dates-ajout.ts';

const id = z.string().min(1).max(1024).refine(k=>!Object.hasOwn(Object.prototype,k) && k!=='prototype');
const number = z.number().finite().nonnegative();
const extra = z.object({
  distinct:z.boolean().optional(), id, name:z.string().min(1), unit:z.string(), quantity:number,
  rayon:z.custom<CleRayon>(r=>RAYONS.some(g=>g.cle===r)),
});
const manque = z.object({
  groupLabel:z.string().min(1).max(120).optional(),
  name:z.string(), source:z.enum(['widget','siri','rappels','manuel','precedent']), valide:z.boolean().optional(),
  // Dans la note, jamais à la racine : elle est stricte, une ancienne app rejetterait la liste.
  ajouteLe:z.string().max(40).optional().catch(undefined),
});

// Accept only the fields needed to reconstruct listeMaison. Never share
// session progress, local receipts, drive selection or reminder settings.
const fields = z.object({
  selectedRecipes:z.record(id,number), quotidien:z.record(id,z.enum(['needed','have'])),
  quotidienQty:z.record(id,number), ligneQuantites:z.record(id,number),
  lignePossedees:z.record(id,z.boolean()), choixProduits:z.record(id,id),
  enPlus:z.record(id,number), manques:z.record(id,manque), extras:z.record(id,extra),
}).strict();
type Content=z.infer<typeof fields>;
const valid=(x:Content)=>Object.entries(x.extras).every(([key,v])=>key===v.id);
const shelf=z.record(id,z.object({name:z.string().trim().min(1).max(50),content:fields.refine(valid)}).strict());
export type Shelf=z.infer<typeof shelf>;
export const sharedSchema=fields.extend({lists:shelf.refine(v=>!v.main).optional()}).refine(valid);
export type Draft = z.infer<typeof sharedSchema>;
export type Sharing = { household:string; base?:Draft; revision?:string };

export function project(s:Etat):Draft {
  const current=fields.parse({
    selectedRecipes:s.selectedRecipes, quotidien:s.quotidien, quotidienQty:s.quotidienQty,
    ligneQuantites:s.ligneQuantites, lignePossedees:s.lignePossedees, choixProduits:s.choixProduits,
    enPlus:s.enPlus??{}, manques:manquesDuBrouillon(s),
    extras:Object.fromEntries(s.extras.map(x=>[x.id,x])),
  });
  const {main,...lists}=s.shelves??{};
  if(s.activeList && s.activeList!=='main' && lists[s.activeList] && main){
    lists[s.activeList]={...lists[s.activeList],content:current};
    return sharedSchema.parse({...main.content,lists});
  }
  return sharedSchema.parse(Object.keys(lists).length?{...current,lists}:current);
}

export function restore(s:Etat,{lists,...main}:Draft,key:string):Etat{
  const activeList=lists?.[key]?key:'main';
  const content=lists?.[activeList]?.content??main;
  return {...s,activeList,shelves:lists?{main:{name:'Cette semaine',content:main},...lists}:undefined,
    ...content,extras:Object.values(content.extras)};
}

export function switchList(s:Etat,key:string,name?:string):Etat{
  if(s.sessionEtape || s.envoiEnDoute)return s;
  const draft=project(s);
  if(name?.trim() && key!=='main'&&!draft.lists?.[key]){
    const content=fields.parse(Object.fromEntries(Object.keys(fields.shape).map(k=>[k,{}])));
    draft.lists={...draft.lists,[key]:{name:name.trim().slice(0,50),content}};
  }
  if(key!=='main'&&!draft.lists?.[key])return s;
  return restore({...s,habitudesVues:{},doublonsValides:[],derniereReprise:undefined,
    ingredientsSansProduit:[],distincts:[]},draft,key);
}

// Notre note l'emporte, à la date la plus récente. Si ailleurs la date n'a pas
// bougé, la nôtre fait foi : une annulation peut la faire reculer.
function reunir(before:Manque|undefined,mine:Manque,theirs:Manque|undefined):Manque{
  if(!theirs || before&&before.ajouteLe===theirs.ajouteLe)return mine;
  return dater(mine,mine.ajouteLe,theirs.ajouteLe);
}

/** Fusion d'une seule note : la même règle que merge, qui l'applique à chaque clé. */
export function fusionnerNote(before:Manque|undefined,mine:Manque|undefined,theirs:Manque|undefined){
  return JSON.stringify(before)===JSON.stringify(mine)?theirs:mine&&reunir(before,mine,theirs);
}

// Redemandé sans que l'autre le sache : une note plus récente que toutes celles qu'il connaissait.
const renote=(now:Manque|undefined,...connues:(Manque|undefined)[])=>!!now && connues.every(n=>!n ||
  !!now.ajouteLe && now.ajouteLe!==n.ajouteLe && plusRecente(n.ajouteLe,now.ajouteLe)===now.ajouteLe);

// Three-way merge by item. Keep changes from other devices except on the
// exact keys edited here since our last successful sync.
export function merge(base:Draft|undefined, local:Draft, remote:Draft):Draft {
  const result:Record<string,unknown>={};
  for(const field of Object.keys(fields.shape) as (keyof Content)[]){
    const previous=base?.[field]??{}, now=local[field];
    const next:Record<string,unknown>={...remote[field]};
    for(const key of new Set([...Object.keys(previous),...Object.keys(now)])){
      if(JSON.stringify(previous[key])===JSON.stringify(now[key]))continue;
      if(Object.hasOwn(now,key))next[key]=field==='manques'
        ?reunir(base?.manques[key],local.manques[key],remote.manques[key]):now[key];
      else delete next[key];
    }
    result[field]=next;
  }
  const lists={...remote.lists};
  for(const [key,value] of Object.entries(local.lists??{})){
    const other=lists[key];
    lists[key]=other?{name:other.name,content:merge(base?.lists?.[key]?.content,value.content,other.content)}:value;
  }
  if(Object.keys(lists).length)result.lists=lists;
  const combined=sharedSchema.parse(result);
  // Retiré sur un appareil pendant qu'il était renoté sur l'autre : rien ne dit lequel
  // des deux est venu en dernier. Dans le doute, le produit reste dans la liste.
  if(base)for(const [key,n] of Object.entries(combined.ligneQuantites)){
    if(n!==0||base.ligneQuantites[key]===0)continue;
    const ici=local.ligneQuantites[key]===0;
    if(ici===(remote.ligneQuantites[key]===0))continue;
    const [retrait,autre]=ici?[local,remote]:[remote,local];
    if(!renote(autre.manques[key],base.manques[key],retrait.manques[key]))continue;
    // La quantité de celui qui l'a renoté, s'il en avait réglé une.
    if(autre.ligneQuantites[key]===undefined)delete combined.ligneQuantites[key];
    else combined.ligneQuantites[key]=autre.ligneQuantites[key];
  }
  // De même pour un achat coché sur un appareil pendant qu'il était renoté sur l'autre.
  if(base)for(const [key,pris] of Object.entries(combined.lignePossedees)){
    if(!pris||base.lignePossedees[key])continue;
    const ici=!!local.lignePossedees[key];
    if(ici===!!remote.lignePossedees[key])continue;
    const [coche,autre]=ici?[local,remote]:[remote,local];
    if(!renote(autre.manques[key],base.manques[key],coche.manques[key]))continue;
    combined.lignePossedees[key]=false;
    const id=key.replace(/^produit:/,'');
    if(combined.quotidien[id]==='have'&&autre.quotidien[id]==='needed')combined.quotidien[id]='needed';
  }
  if(!base){
    // Lors du premier rattachement, une ancienne suppression sur un appareil
    // ne doit pas masquer un achat encore demandé sur l'autre.
    for(const id of Object.keys(combined.quotidien)){
      const key='produit:'+id;
      const active=[remote,local].filter(d=>d.quotidien[id]==='needed' &&
        !d.lignePossedees[key] && d.ligneQuantites[key]!==0);
      if(!active.length)continue;
      combined.quotidien[id]='needed';
      if(combined.lignePossedees[key])delete combined.lignePossedees[key];
      const qty=Math.max(...active.map(d=>d.ligneQuantites[key]??d.quotidienQty[id]??1));
      if(combined.ligneQuantites[key]!==undefined)combined.ligneQuantites[key]=qty;
      if(combined.quotidienQty[id]!==undefined)combined.quotidienQty[id]=qty;
      const group=active.find(d=>d.manques[key]?.groupLabel);
      if(group)combined.manques[key]=dater(group.manques[key],group.manques[key].ajouteLe,combined.manques[key]?.ajouteLe);
    }
  }
  return combined;
}

// Postgres ne garde pas l'ordre des clés.
const trie=(x:unknown)=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:1)):v);
export const memeContenu=(a:unknown,b:unknown)=>trie(a)===trie(b);

/** Faut-il reprendre ici le résultat de la fusion ? Oui aussi à révision égale : une ancienne
 * version de l'app a pu retenir cette révision en retirant les dates d'ajout. */
export const aReprendre=(sent:Draft,merged:Draft,version:string,revision?:string)=>
  version!==revision||!memeContenu(sent,merged);

export function accept(s:Etat, sent:Draft, saved:Draft, revision:string):Etat {
  if(!s.sharing)return s;
  // Include local edits made while the network request was running.
  const merged=merge(sent,project(s),saved);
  return {...restore(s,merged,s.activeList??'main'),
    sharing:{household:s.sharing.household,base:saved,revision}};
}

/**
 * Annule un abandon : `avant` et `apres` l'encadrent, `s` est l'état actuel. Ce qui a changé depuis, ici ou
 * au foyer, l'emporte ; le reste redevient comme avant. Sans quoi un produit reçu entre-temps manquerait à la
 * liste rétablie, et la fusion suivante le retirerait pour tout le foyer.
 */
export function annulerAbandon(avant:Etat,apres:Etat,s:Etat):Etat {
  const contenu=[...Object.keys(fields.shape),'activeList','shelves'] as (keyof Etat)[];
  const autres=(Object.keys(s) as (keyof Etat)[]).filter(k=>!contenu.includes(k)&&s[k]!==apres[k]);
  const retabli:Etat={...avant,...Object.fromEntries(autres.map(k=>[k,s[k]]))};
  if(contenu.every(k=>s[k]===apres[k]))return retabli;
  // Une liste que le partage refuse ne se fusionne pas : mieux vaut garder ce qui a suivi l'abandon.
  try{
    const base=project(apres),actuel=project(s);
    if(memeContenu(base,actuel))return retabli;
    return restore(retabli,merge(base,actuel,project(avant)),avant.activeList??'main');
  }catch{return s;}
}

// Une liste privée existante ne doit pas être publiée silencieusement
// à d'autres membres lors de la mise à jour.
export function rattachement(s:Etat,userId:string,members:{household_id:string;user_id:string|null}[]){
  const household=members.find(m=>m.user_id===userId)?.household_id;
  if(!household || s.sharing || s.partageRefuse || members.some(m=>m.household_id!==household))return null;
  const existing=Object.values(project(s)).some(map=>Object.keys(map).length>0);
  return {household,confirm:existing&&members.some(m=>m.user_id!==userId)};
}
