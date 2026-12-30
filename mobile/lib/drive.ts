import type {ItemPanier} from './consolidation';
import type {LigneMaison} from './liste-maison';
import type {LigneResultat} from './compte-rendu';
import type {Etat} from '../contexts/WizardContext';

export const shops=['carrefour','leclerc'] as const;
export type Shop=typeof shops[number];
export type Order={
  id:string; shop:Shop; listId:string; items:ItemPanier[];
  keys:string[]; pending?:boolean;
};
type Prices=Map<string,{prix:number;jour?:string}>;
export function invoiceDates(rows:Row[],prices:Prices){
  const dates=rows.flatMap(row=>{
    const day=row.product_id&&prices.get(row.product_id)?.jour;
    return day&&/^\d{4}-\d{2}-\d{2}$/.test(day)?[day]:[];
  }).sort();
  if(!dates.length)return '';
  const format=(day:string)=>day.split('-').reverse().join('/');
  return dates[0]===dates.at(-1)?'Facture du '+format(dates[0]):
    'Factures du '+format(dates[0])+' au '+format(dates.at(-1)!);
}
type Row=Pick<LigneMaison,'product_id'|'totalQuantity'>;

export function estimate(rows:Row[],prices?:Prices){
  let cents=0,count=0;
  for(const row of rows){
    const value=row.product_id?prices?.get(row.product_id)?.prix:undefined;
    if(value===undefined||!Number.isFinite(value))continue;
    cents+=Math.round(row.totalQuantity*value*100);
    count++;
  }
  return {count,amount:(cents/100).toFixed(2).replace('.',',')+' €'};
}

export function compare(rows:Row[],prices:Record<string,Prices>){
  const common=rows.filter(r=>r.product_id&&shops.every(k=>prices[k]?.has(r.product_id!)));
  return shops.map(shop=>({shop,common:estimate(common,prices[shop]),known:estimate(rows,prices[shop])}));
}

/** Pourquoi une ligne ne part pas au drive. « hors drive » est un choix : rien à y préciser. */
export const raisonExclusion=(l:Pick<LigneMaison,'product_id'|'aPreciser'>,produits:Set<string>)=>
  !l.product_id?'à associer':l.aPreciser?'quantité à préciser':!produits.has(l.product_id)?'fiche indisponible':'hors drive';

/** Ce que l'utilisateur confirme en payant : une note redemandée entre-temps change sa date, donc l'empreinte. */
export const empreintePaiement=(active:string,orderId:string|undefined,payees:Pick<LigneMaison,'key'|'absorbees'>[],manques:Etat['manques'])=>
  JSON.stringify([active,orderId,payees.map(l=>[l.key,l.absorbees,[l.key,...l.absorbees??[]].map(k=>manques?.[k]?.ajouteLe)])]);

// Only reconcile unambiguous matches on the original list, after explicit confirmation.
export function received(order:Order,active:string,rows:LigneMaison[],results:LigneResultat[]){
  if(order.listId!==active)return [];
  return order.items.flatMap((item,i)=>{
    const row=rows.find(r=>r.key===order.keys[i]);
    if(!row||row.owned||!item.product_id||row.product_id!==item.product_id||row.totalQuantity!==item.quantity)return [];
    const matches=results.filter(r=>r.product_id?r.product_id===item.product_id:
      r.item===item.name&&order.items.filter(x=>x.name===item.name).length===1);
    const [result]=matches;
    if(matches.length!==1||!result.ok||result.retireSeulement||result.retrait)return [];
    if(result.ean&&item.ean13&&result.ean!==item.ean13)return [];
    if(result.label&&result.label!==item.name&&(!item.ean13||item.ean13!==result.ean))return [];
    return (result.quantity??item.quantity)===item.quantity?[row.key]:[];
  });
}
