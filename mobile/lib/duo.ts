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
    ...(state.manques?.[l.key]?.groupLabel ? {groupLabel:state.manques[l.key].groupLabel} : {}),
    detail: l.unit && l.unit !== 'unité' ? `${l.totalQuantity} ${l.unit}` : `× ${l.totalQuantity}`,
    siri: state.manques?.[l.key]?.source === 'siri' || l.sources.some(x=>x.label==='Siri'),
  }));
}

/** Match the picker's side margins and 10 pt gaps after rotation. */
export function mealGrid(width:number,fontScale:number,count:number,gutter=20) {
  const capacity=fontScale>=1.4?1:width>=900?4:width>=700?3:width>=360?2:1;
  const columns=Math.min(Math.max(1,count),capacity);
  const tileWidth=Math.max(1,Math.floor((width-2*gutter-10*(columns-1))/columns));
  return {columns,tileWidth};
}

// The tall one-sided Duo layout leaves room below the status cluster.
// Limit the menu to the lower half. Do not assume a particular orientation.
export function portraitMenu(width:number,height:number,fontScale:number,
  insets:{left:number;right:number;top:number;bottom:number}) {
  const {left,right,top,bottom}=insets;
  const strip=Math.max(left,right);
  const gap=Math.max(16,bottom);
  // La place demandée reste celle de quatre onglets : le menu paraît dans les mêmes fenêtres qu'avant.
  const room=4*55+8;
  if (width>=height || width-left-right<340 || fontScale>1.1 ||
      strip<80 || Math.min(left,right)>12 || height-gap-room<Math.max(300,(height+top)/2)) {
    return null;
  }
  return {side:right>left?'right' as const:'left' as const,
    offset:Math.round((strip-68)/2),bottom:gap,width:68,height:3*55+8};
}

// A narrow portrait window with a lateral system area. Unlike the navigation
// rail, this control stays inside the usable width, even with large text.
export function exteriorScreen(width:number,height:number,edges:{left:number;right:number}) {
  return height>width && width-edges.left-edges.right<600 && Math.abs(edges.right-edges.left)>=40;
}

// Les marges système peuvent être toutes du même côté. Les retirer après
// la division conserve la charnière au milieu de la fenêtre.
export function bookPanes(width:number,height:number,fontScale:number,left:number,right:number) {
  if(width>=1024&&height>=720&&fontScale<=1.3&&!left&&!right){
    const first=Math.round((width-108)*536/1086);
    return {first,second:width-108-first};
  }
  const first=width/2-left, second=width/2-right;
  return twoPanes(first+second,height,fontScale)&&Math.min(first,second)>=300*Math.max(1,fontScale)
    ? {first,second} : null;
}

export function bookMenu(width:number,height:number,fontScale:number,
  edges:{left:number;right:number;top:number;bottom:number}) {
  const {left,right,top,bottom}=edges;
  const strip=Math.max(left,right);
  const gap=Math.max(16,bottom);
  const room=height-gap-Math.max(166,top+128);
  if(width<=height||strip<76||Math.min(left,right)>12||fontScale>1.1||room<264||
    !bookPanes(width,height,fontScale,left,right))return null;
  return {side:right>left?'right' as const:'left' as const,
    offset:Math.round((strip-68)/2),bottom:gap,width:68,height:Math.min(room,180)};
}

// Seule la fiche de droite peut descendre sous le menu latéral.
// La liste peut défiler jusqu'au bord, avec de l'espace après la dernière ligne.
export function recipeFrame(width:number,height:number,fontScale:number,
  edges:{left:number;right:number;top:number;bottom:number}) {
  const rail=bookMenu(width,height,fontScale,edges);
  if(!rail)return null;
  return {
    foot:Math.max(10,edges.bottom-20),
    photo:Math.max(72,Math.min(94,Math.floor((height-edges.top-284)/4))),
  };
}

// Les écrans appliquent les marges système une seule fois, à la racine.
// La même mesure alimente le rendu React Native et les hôtes SwiftUI.
export function layoutMetrics(width:number,height:number,fontScale:number,
  edges:{left:number;right:number;top:number;bottom:number}) {
  const {left,right}=edges;
  const panes=bookPanes(width,height,fontScale,left,right);
  const closed=exteriorScreen(width,height,edges);
  const pad=width>=1024&&height>=720&&fontScale<=1.3&&!left&&!right;
  const gutter=pad?24:closed?12:panes?10:16;
  const available=width-left-right;
  return {
    panes,pad,closed,gutter,gap:pad?17:closed?10:13,
    compact:height<=690&&fontScale<=1.2,
    primaryWidth:Math.max(1,(panes?.first??available)-2*gutter),
    secondaryWidth:Math.max(1,(panes?.second??available)-2*gutter),
  };
}
