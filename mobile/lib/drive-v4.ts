import type {ItemPanier} from './consolidation';
import type {LigneMaison} from './liste-maison';
import type {LigneResultat} from './compte-rendu';

export const shops=['carrefour','leclerc'] as const;
export type Shop=typeof shops[number];
export type Order={
  id:string; shop:Shop; listId:string; items:ItemPanier[];
  keys:string[]; pending?:boolean;
};
type Prices=Map<string,{prix:number}>;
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

// Only reconcile unambiguous matches on the original list, after explicit confirmation.
export function received(order:Order,active:string,rows:LigneMaison[],results:LigneResultat[]){
  if(order.listId!==active)return [];
  return order.items.flatMap((item,i)=>{
    const row=rows.find(r=>r.key===order.keys[i]);
    if(!row||row.owned||!item.product_id||row.product_id!==item.product_id||row.totalQuantity!==item.quantity)return [];
    const matches=results.filter(r=>r.product_id?r.product_id===item.product_id:
      r.item===item.name&&order.items.filter(x=>x.name===item.name).length===1);
    const [result]=matches;
    return matches.length===1&&result.ok&&!result.retireSeulement&&
      (result.quantity??item.quantity)===item.quantity?[row.key]:[];
  });
}
