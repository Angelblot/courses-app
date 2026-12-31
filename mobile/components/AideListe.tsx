import {StyleSheet,View} from 'react-native';
import {colors} from '../lib/theme';
import type {NomIcone} from '../lib/glyphes';
import {Icone} from './design/Icone';
import {Text} from './design/Text';
import {ui} from './MaisonUI';

const GESTES:[NomIcone,string][]=[
  ['bas','Si la liste a plusieurs pages, touche une flèche, ou la liste, pour voir la suite sans ouvrir l’app. Au bout de cinq minutes, le widget revient au début.'],
  ['liste','Touche le titre, en haut, pour ouvrir ta liste dans Courses.'],
  ['ajouter','Touche + pour noter un produit.'],
];

/** Les gestes du widget « Ma liste » : iOS n'y laisse pas défiler avec le doigt. */
export function AideListe() {
  return <View style={s.carte}>
    <Text accessibilityRole="header" style={ui.section}>Ta liste sur l’écran d’accueil</Text>
    <Text style={s.texte}>Ajoute le widget Courses « Ma liste ». Les grands formats rangent la liste par rayon ; les autres montrent les derniers ajouts d’abord.</Text>
    {GESTES.map(([icone,texte])=><View key={icone} style={s.geste}>
      <View style={s.disque}><Icone nom={icone} size={20} color={colors.accentContrast}/></View>
      <Text style={[s.texte,{flex:1}]}>{texte}</Text>
    </View>)}
  </View>;
}

const s=StyleSheet.create({
  carte:{backgroundColor:colors.surface,borderRadius:18,padding:16,gap:16},
  texte:{fontSize:15,lineHeight:22,color:colors.text},
  geste:{flexDirection:'row',alignItems:'center',gap:12},
  disque:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:colors.accent},
});
