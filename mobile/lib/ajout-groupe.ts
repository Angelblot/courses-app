import type { Etat } from '../contexts/WizardContext';
import { cleSiri, phrasesCatalogue } from './siri.ts';
import { manquesDuBrouillon } from './session-courses.ts';
import { dater, maintenantIso } from './dates-ajout.ts';
import type { ProduitClasse } from './references';

export type Groupe = {phrase:string; items:{id:string;name:string}[]};

export function groupePourNom(name:string, produits:ProduitClasse[]):Groupe|undefined {
  return phrasesCatalogue(produits).get(cleSiri(name));
}

// Un groupe est une sélection, pas un multiplicateur. Ne pas doubler une
// référence déjà présente, ni perdre une quantité ajustée à la main.
// `quand` à null : la demande n'a pas de date connue, on n'en invente pas.
export function ajouterGroupe(state:Etat, group:Groupe, quantity:number, source:'manuel'|'siri'|'rappels'='manuel',
  quand:string|null=maintenantIso()):Etat {
  const next={...state, quotidien:{...state.quotidien}, quotidienQty:{...state.quotidienQty},
    manques:{...manquesDuBrouillon(state)}, lignePossedees:{...state.lignePossedees},
    ligneQuantites:{...state.ligneQuantites}};
  for(const {id,name} of group.items){
    const key='produit:'+id;
    const label=group.phrase.trim().slice(0,120);
    next.manques[key]=dater({name,source,valide:false,...(group.items.length>1&&label?{groupLabel:label}:{})},
      next.manques[key]?.ajouteLe,quand??undefined);
    next.quotidien[id]='needed';
    next.quotidienQty[id]=Math.max(quantity,next.quotidienQty[id]??0);
    next.lignePossedees[key]=false;
    if(next.ligneQuantites[key]===0)delete next.ligneQuantites[key];
    else if(next.ligneQuantites[key]<quantity)next.ligneQuantites[key]=quantity;
  }
  return next;
}
