import type {Etat} from '../contexts/WizardContext';
import type {Manque} from './session-courses.ts';
import {fusionnerNote,project,restore,type Draft} from './liste-partagee.ts';

// Siri, le widget et Rappels utilisent la même destination sur tous les appareils.
// La navigation reste locale et ne modifie jamais la destination d’un ajout en transit.
export function primary(s:Etat):Etat{
  if(!s.activeList||s.activeList==='main')return s;
  return restore({...s,habitudesVues:{}},project(s),'main');
}

export function importPrimary(s:Etat,apply:(draft:Etat)=>Etat):Etat{
  const target=primary(s), next=apply(target);
  if(target===s)return next;
  if(target===next)return s;
  return restore({...s,importsExternes:next.importsExternes},project(next),s.activeList!);
}

type QuantityField='ligneQuantites'|'quotidienQty'|'selectedRecipes'|'enPlus';
export type Conflict={list:string; note?:Manque; field:QuantityField; key:string; local:number; remote:number; label:string; listName:string};
export function firstConflict(base:Draft|undefined,local:Draft,remote:Draft):Conflict|undefined{
  if(!base)return;
  for(const list of ['main',...Object.keys(local.lists??{})]){
    const get=(draft:Draft)=>list==='main'?draft:draft.lists?.[list]?.content;
    const before=get(base),mine=get(local),other=get(remote);
    if(!mine||!other||!before)continue;
    for(const field of ['ligneQuantites','quotidienQty','selectedRecipes','enPlus'] as const){
      for(const [key,value] of Object.entries(mine[field])){
        const theirs=other[field][key],prior=before[field][key];
        if(theirs==null||theirs===value||prior===value||prior===theirs)continue;
        const productKey=key.startsWith('produit:')?key:'produit:'+key;
        const label=mine.manques[productKey]?.name??mine.extras[key.replace(/^extra:/,'')]?.name??
          (field==='selectedRecipes'?'Portions du repas':'Quantité modifiée');
        return {list,field,key,note:other.manques[key],local:value,remote:theirs,label,listName:local.lists?.[list]?.name??'Cette semaine'};
      }
    }
  }
}

// Réviser uniquement la clé arbitrée. Une nouvelle modification à distance
// après la décision déclenchera une nouvelle comparaison.
export function resolveConflict(s:Etat,c:Conflict,choice:'remote'|'local'):Etat{
  if(!s.sharing?.base)return s;
  const draft=project(s),base=projectBaseline(s.sharing.base);
  const local=c.list==='main'?draft:draft.lists?.[c.list]?.content;
  const previous=c.list==='main'?base:base.lists?.[c.list]?.content;
  if(!local||!previous||local[c.field][c.key]!==c.local)return s;
  previous[c.field][c.key]=c.remote;
  // Retrait confirmé en voyant la demande de l'autre : sa note est connue, elle ne le contredit plus.
  // Pour une autre réponse, la note suit la fusion ordinaire.
  if(c.field==='ligneQuantites'&&choice==='local'&&c.local===0&&c.note){
    const note=fusionnerNote(previous.manques[c.key],local.manques[c.key],c.note);
    if(note)local.manques[c.key]=note;
    previous.manques[c.key]=c.note;
  }
  if(choice==='remote')local[c.field][c.key]=c.remote;
  return restore({...s,sharing:{...s.sharing,base}},draft,s.activeList??'main');
}
function projectBaseline(base:Draft):Draft{
  return JSON.parse(JSON.stringify(base));
}
