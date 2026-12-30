import { phraseSiri, references, type ProduitClasse } from './references.ts';
import type { Libelle } from './ticket.ts';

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

/**
 * Ce que l'on demande à voix haute, au naturel. Siri ne reconnaît en une seule
 * phrase que des noms déclarés d'avance : sans eux, « ajoute du lait » lui fait
 * demander quel produit ajouter.
 */
export const MOTS_COURANTS = [
  'lait','œufs','beurre','pain','café','eau','fromage','yaourts','crème fraîche','jambon','pâtes','riz','sucre','farine','sel','poivre',
  'huile',"huile d'olive",'vinaigre','moutarde','tomates','salade','carottes','oignons','ail','pommes de terre','courgettes','concombre',
  'poivrons','champignons','citrons','bananes','pommes','oranges','fraises','avocats','poulet','viande hachée','steaks hachés','saumon',
  'thon','lardons','saucisses','pizza','frites','glaces','biscuits','chocolat','céréales','confiture','miel','thé','jus de fruits',
  "jus d'orange",'bière','vin','sirop','chips','sauce tomate','ketchup','mayonnaise','papier toilette','sopalin','essuie-tout','mouchoirs',
  'sacs poubelle','lessive','adoucissant','liquide vaisselle','éponges','savon','gel douche','shampoing','dentifrice','couches','piles',
];
export const racine = (s:string) => cleSiri(s).replace(/[sx]$/, '');

/** « biere » s'écrit « bière » dans le nom d'une fiche : Siri apprend cette forme-là. */
export function motDuType(type:string,products:ProduitClasse[]) {
  const n=type.split(' ').length, cle=racine(type);
  for (const p of products) {
    const mots=p.name.split(/\s+/);
    for (let i=0;i+n<=mots.length;i++) {
      const mot=mots.slice(i,i+n).join(' ');
      if(racine(mot)===cle) return mot.toLowerCase().replace(/[^\p{L}\p{N}]+$/u,'');
    }
  }
  return type;
}

/** Ce que le ticket affichera d'un ajout fait par Siri ou le widget. Facultatif : les versions installées l'ignorent. */
export type ChampsTicket = { court?: string; icone?: string; rayon?: string };
export const champsTicket = (l?: Libelle): ChampsTicket => l ? { court: l.nom, icone: l.icone, rayon: l.rayon } : {};

/**
 * Les noms que Siri apprend, les plus utiles d'abord : une expression choisie,
 * les mots courants, les types du catalogue, enfin les noms de fiches assez
 * courts pour être dits. Siri retient environ mille phrases, tournure par
 * tournure (TableeShortcuts) : trop de noms fait perdre « … dans Courses ».
 * Un mot désigne une fiche si elle est seule de ce type ; sinon il reste un
 * libellé libre (`libre:`), car un type ne choisit jamais une marque ni un lot.
 */
export function catalogueSiri<P extends ProduitClasse>(products:P[],libelles?:{produit(p:P):Libelle;note(texte:string):Libelle}) {
  const groups=phrasesCatalogue(products), refs=references(products);
  const member=({id,name}:ProduitClasse)=>({id,name});
  // Comme ticketDe : seul un groupe de plusieurs produits porte le nom dit à voix haute.
  const ticket=(mot:string,fiches:P[])=>champsTicket(!libelles?undefined:!fiches.length?libelles.note(mot)
    :{...libelles.produit(fiches[0]),...(fiches.length>1?{nom:libelles.note(mot).nom}:{})});
  const entries=[...groups].map(([key,g])=>({
    id:'phrase:'+key,name:g.phrase,members:g.items.map(member),synonyms:[] as string[],...ticket(g.phrase,g.items),
  }));
  const connus=new Set([...groups.keys()].map(racine));
  const parType=new Map<string,P[]>();
  for (const p of refs) if(p.product_type&&!p.siri_sans_type) {
    const cle=racine(p.product_type);
    parType.set(cle,[...(parType.get(cle)??[]),p]);
  }
  const ajouter=(mot:string)=>{
    const cle=racine(mot);
    if(!cle||connus.has(cle))return;
    connus.add(cle);
    const exacts=refs.filter(p=>racine(p.name)===cle);
    const fiches=exacts.length===1?exacts:parType.get(cle)??[];
    entries.push(fiches.length===1?{id:'mot:'+cle,name:mot,members:[member(fiches[0])],synonyms:[],...ticket(mot,fiches)}
      :{id:'libre:'+mot,name:mot,members:[],synonyms:[],...ticket(mot,[])});
  };
  MOTS_COURANTS.forEach(ajouter);
  for (const fiches of parType.values()) ajouter(motDuType(fiches[0].product_type!,fiches));
  for (const p of refs) {
    const cle=racine(p.name);
    // Personne ne dicte « Lait bio Bio Village Bouteille Demi-écrémé UHT - 1L ».
    if(connus.has(cle)||p.name.trim().split(/\s+/).length>3)continue;
    connus.add(cle);
    entries.push({id:p.id,name:p.name,members:[member(p)],synonyms:[],...ticket(p.name,[p])});
  }
  return entries;
}
