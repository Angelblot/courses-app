import { z } from 'zod';
import type { Etat } from '../contexts/WizardContext';
import { RAYONS, type CleRayon } from './rayons.ts';
import { manquesDuBrouillon } from './session-courses.ts';

const id = z.string().min(1).max(1024).refine(k=>!Object.hasOwn(Object.prototype,k) && k!=='prototype');
const number = z.number().finite().nonnegative();
const extra = z.object({
  distinct:z.boolean().optional(), id, name:z.string().min(1), unit:z.string(), quantity:number,
  rayon:z.custom<CleRayon>(r=>RAYONS.some(g=>g.cle===r)),
});
const manque = z.object({
  groupLabel:z.string().min(1).max(120).optional(),
  name:z.string(), source:z.enum(['widget','siri','rappels','manuel','precedent']), valide:z.boolean().optional(),
});

// Accept only the fields needed to reconstruct listeMaison. Never share
// session progress, local receipts, drive selection or reminder settings.
export const sharedSchema = z.object({
  selectedRecipes:z.record(id,number), quotidien:z.record(id,z.enum(['needed','have'])),
  quotidienQty:z.record(id,number), ligneQuantites:z.record(id,number),
  lignePossedees:z.record(id,z.boolean()), choixProduits:z.record(id,id),
  enPlus:z.record(id,number), manques:z.record(id,manque), extras:z.record(id,extra),
}).strict().refine(x=>Object.entries(x.extras).every(([key,v])=>key===v.id));
type Draft = z.infer<typeof sharedSchema>;
export type Sharing = { household:string; base?:Draft; revision?:string };

export function project(s:Etat):Draft {
  return sharedSchema.parse({
    selectedRecipes:s.selectedRecipes, quotidien:s.quotidien, quotidienQty:s.quotidienQty,
    ligneQuantites:s.ligneQuantites, lignePossedees:s.lignePossedees, choixProduits:s.choixProduits,
    enPlus:s.enPlus??{}, manques:manquesDuBrouillon(s),
    extras:Object.fromEntries(s.extras.map(x=>[x.id,x])),
  });
}

// Three-way merge by item. Keep changes from other devices except on the
// exact keys edited here since our last successful sync.
export function merge(base:Draft|undefined, local:Draft, remote:Draft):Draft {
  const result:Record<string,unknown>={};
  for(const field of Object.keys(local) as (keyof Draft)[]){
    const previous=base?.[field]??{}, now=local[field];
    const next:Record<string,unknown>={...remote[field]};
    for(const key of new Set([...Object.keys(previous),...Object.keys(now)])){
      if(JSON.stringify(previous[key])===JSON.stringify(now[key]))continue;
      if(Object.hasOwn(now,key))next[key]=now[key];
      else delete next[key];
    }
    result[field]=next;
  }
  const combined=sharedSchema.parse(result);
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
      if(group)combined.manques[key]=group.manques[key];
    }
  }
  return combined;
}

export function accept(s:Etat, sent:Draft, saved:Draft, revision:string):Etat {
  if(!s.sharing)return s;
  // Include local edits made while the network request was running.
  const merged=merge(sent,project(s),saved);
  return {...s,...merged,extras:Object.values(merged.extras),
    sharing:{household:s.sharing.household,base:saved,revision}};
}

// Une liste privée existante ne doit pas être publiée silencieusement
// à d'autres membres lors de la mise à jour.
export function rattachement(s:Etat,userId:string,members:{household_id:string;user_id:string|null}[]){
  const household=members.find(m=>m.user_id===userId)?.household_id;
  if(!household || s.sharing || s.partageRefuse || members.some(m=>m.household_id!==household))return null;
  const existing=Object.values(project(s)).some(map=>Object.keys(map).length>0);
  return {household,confirm:existing&&members.some(m=>m.user_id!==userId)};
}
