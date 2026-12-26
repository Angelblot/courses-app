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
