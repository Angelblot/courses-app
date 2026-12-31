import type {ReactNode} from 'react';
import {StyleSheet,View} from 'react-native';
import {colors} from '../lib/theme';
import type {NomIcone} from '../lib/glyphes';
import {Icone} from './design/Icone';
import {Text} from './design/Text';
import {ui} from './MaisonUI';

// Couleurs du ticket : ios/TableeWidget/TicketVue.swift.
const PRODUITS:[NomIcone,string,string][]=[['cafe','#F8E3B8','#65420E'],['lait','#DCE8F2','#23435C'],['legume','#D9EBCB','#28501F'],['eponge','#E3DDF0','#46366B']];

function Ticket({page=1,children}:{page?:number;children?:ReactNode}) {
  return <View style={s.ticket}>
    <View style={s.fente}/>
    <View style={s.papier}>{children??PRODUITS.map(([nom,fond,trait])=>
      <View key={nom} style={s.produit}>
        <View style={[s.icone,{backgroundColor:fond}]}><Icone nom={nom} size={9} color={trait}/></View>
        <View style={s.nom}/>
      </View>)}</View>
    <View style={s.points}>{[1,2,3].map(n=><View key={n} style={[s.point,n!==page&&{opacity:.42}]}/>)}</View>
  </View>;
}

function Etape({numero,titre,dessin,children}:{numero:number;titre:string;dessin:ReactNode;children:ReactNode}) {
  return <View style={s.etape}>
    <View style={s.tete}>
      <View style={s.dessin} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{dessin}</View>
      <Text style={[ui.productName,{flex:1}]}>{numero}. {titre}</Text>
    </View>
    <Text style={s.texte}>{children}</Text>
  </View>;
}

/** La liste en plusieurs pages qu'on fait glisser : iOS ne laisse que l'utilisateur composer une pile. */
export function AidePile() {
  return <View style={s.carte}>
    <Text accessibilityRole="header" style={ui.section}>Ta liste sur l’écran d’accueil</Text>
    <Text style={s.texte}>Le widget « Ma liste » montre huit produits par page au format moyen. Empile trois tickets, puis glisse vers le haut pour passer à la suite.</Text>
    <Etape numero={1} titre="Empile trois tickets" dessin={<>
      <View style={[s.derriere,{top:0,left:18,right:18,opacity:.3}]}/>
      <View style={[s.derriere,{top:6,left:9,right:9,opacity:.55}]}/>
      <View style={{marginTop:12}}><Ticket/></View>
    </>}>Pars d’une pile de widgets déjà posée. Touche-la longuement et choisis le format moyen. Touche-la encore longuement, puis « Modifier la pile ». Touche +, choisis Courses, puis « Ma liste », trois fois. Retire enfin les autres widgets de la pile.</Etape>
    <Etape numero={2} titre="Donne une page à chacun" dessin={<Ticket page={2}>
      <View style={s.choix}><Text allowFontScaling={false} style={s.choixTexte}>Page 2</Text><Icone nom="coche" size={13} color={colors.accent}/></View>
    </Ticket>}>Touche longuement un ticket, puis Modifier « Ma liste ». Choisis Page 1 pour le premier, Page 2 pour le deuxième, Page 3 pour le dernier.</Etape>
    <Etape numero={3} titre="Garde les pages en place" dessin={<View style={s.reglages}>{[46,38].map(largeur=>
      <View key={largeur} style={s.reglage}>
        <View style={[s.libelle,{width:largeur}]}/>
        <View style={s.interrupteur}><View style={s.bouton}/></View>
      </View>)}</View>}>Dans « Modifier la pile », désactive « Rotation intelligente » et « Suggestions de widgets ». Sinon, iOS change de page tout seul.</Etape>
  </View>;
}

const s=StyleSheet.create({
  carte:{backgroundColor:colors.surface,borderRadius:18,padding:16,gap:16},
  texte:{fontSize:15,lineHeight:22,color:colors.text},
  etape:{gap:8},
  tete:{flexDirection:'row',alignItems:'center',gap:14},
  dessin:{width:112},
  derriere:{position:'absolute',height:30,borderRadius:10,backgroundColor:colors.accent},
  ticket:{height:62,borderRadius:11,overflow:'hidden',backgroundColor:colors.accent,paddingTop:13,paddingHorizontal:7},
  fente:{position:'absolute',top:10,left:4,right:4,height:5,borderRadius:3,backgroundColor:'#0F3324'},
  papier:{flex:1,backgroundColor:'#FFFDF6',flexDirection:'row',flexWrap:'wrap',alignContent:'center',paddingHorizontal:5,rowGap:4},
  produit:{width:'50%',flexDirection:'row',alignItems:'center',gap:3},
  icone:{width:14,height:14,borderRadius:4,alignItems:'center',justifyContent:'center'},
  nom:{height:4,flex:1,maxWidth:22,borderRadius:2,backgroundColor:colors.border},
  libelle:{height:4,borderRadius:2,backgroundColor:colors.traitControle},
  points:{position:'absolute',right:2,top:26,gap:2},
  point:{width:3,height:3,borderRadius:2,backgroundColor:colors.accentContrast},
  choix:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
  choixTexte:{fontSize:13,fontWeight:'600',color:colors.text},
  reglages:{borderRadius:11,backgroundColor:colors.bg,paddingHorizontal:10,paddingVertical:9,gap:8},
  reglage:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  interrupteur:{width:30,height:18,borderRadius:9,padding:2,backgroundColor:colors.border},
  bouton:{width:14,height:14,borderRadius:7,backgroundColor:colors.surface},
});
