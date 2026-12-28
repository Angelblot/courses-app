import { phraseSiri, references, type ProduitClasse } from './references.ts';

export const cleSiri = (s:string) => phraseSiri(s).replace(/^(?:du |de la |de l |des |un |une |le |la |l )/, '').replace(/ /g,'');

export function phrasesCatalogue<P extends ProduitClasse>(products:P[]) {
  const groups = new Map<string,{phrase:string;items:P[]}>();
  for (const p of products) for (const phrase of p.phrases_siri ?? []) {
    const key=cleSiri(phrase);
    if(!key) continue;
    const group=groups.get(key) ?? {phrase,items:[] as P[]};
    if(!group.items.some(x=>x.id===p.id)) group.items.push(p);
    groups.set(key,group);
  }
  return groups;
}

export function ecrirePhrase(phrase:string,ids:Set<string>,products:ProduitClasse[]) {
  const key=cleSiri(phrase);
  if(!key)return [];
  return products.flatMap(p=>{
    const current=p.phrases_siri??[];
    const kept=current.filter(s=>cleSiri(s)!==key);
    if(ids.has(p.id)===(kept.length!==current.length))return [];
    return [{id:p.id,phrases_siri:ids.has(p.id)?[...kept,phrase.trim().toLowerCase()]:kept}];
  });
}

// Une entité par expression explicite. Les types automatiques ne créent jamais de lots.
export function catalogueSiri(products:ProduitClasse[]) {
  const groups=phrasesCatalogue(products);
  const member=({id,name}:ProduitClasse)=>({id,name});
  const entries=[...groups].map(([key,g])=>({
    id:'phrase:'+key,name:g.phrase,members:g.items.map(member),synonyms:[] as string[],
  }));
  for (const p of references(products)) {
    if(groups.has(cleSiri(p.name)))continue;
    const type=p.product_type;
    entries.push({id:p.id,name:p.name,members:[member(p)],
      synonyms:type&&!p.siri_sans_type&&!groups.has(cleSiri(type))?[type]:[]});
  }
  return entries;
}
