import type { LigneMaison } from './liste-maison';
import type { Etat } from '../contexts/WizardContext';

// Use usable points, including in Split View. A phone in short landscape
// doesn't have room for a pinned footer and a second scroll pane.
export function twoPanes(width: number, height: number, fontScale: number) {
  return width >= 720 * Math.max(1, fontScale) && height >= 480;
}

export function kitchenRows(lines: LigneMaison[], state: Pick<Etat,'manques'>) {
  return lines.filter(l => !l.owned).map(l => ({
    id: l.key, name: l.name,
    detail: l.unit && l.unit !== 'unité' ? `${l.totalQuantity} ${l.unit}` : `× ${l.totalQuantity}`,
    siri: state.manques?.[l.key]?.source === 'siri' || l.sources.some(x=>x.label==='Siri'),
  }));
}

/** Width of the SwiftUI host and its React Native press target, in points. */
export function catalogueWidth(width:number,left:number,right:number) {
  return Math.max(1, width-left-right-2*16);
}

/** Match the picker's 20 pt side margins and 10 pt gaps after rotation. */
export function mealGrid(width:number,fontScale:number,count:number) {
  const capacity=fontScale>=1.4?1:width>=900?4:width>=700?3:width>=360?2:1;
  const columns=Math.min(Math.max(1,count),capacity);
  const tileWidth=Math.max(1,Math.floor((width-40-10*(columns-1))/columns));
  return {columns,tileWidth};
}
