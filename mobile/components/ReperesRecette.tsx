import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { reperesRecette } from '../lib/recettes-affichage';
import { colors } from '../lib/theme';

export function ReperesRecette({prep, cuisson, kcal}: {
  prep?: number | null; cuisson?: number | null; kcal?: number | null;
}) {
  const reperes = reperesRecette(prep, cuisson, kcal);
  if (!reperes.length) return null;
  return <View style={s.rangee}>
    {reperes.map(({icone,texte}) => <View key={icone} style={s.pastille} accessible accessibilityLabel={texte}>
      <Feather name={icone} size={14} color={colors.accent}/>
      <Text style={s.valeur}>{texte}</Text>
    </View>)}
  </View>;
}

const s = StyleSheet.create({
  rangee: {flexDirection:'row',flexWrap:'wrap',gap:6},
  pastille: {flexDirection:'row',alignItems:'center',maxWidth:'100%',gap:4,
    paddingHorizontal:8,paddingVertical:6,borderRadius:12,backgroundColor:colors.accentSoft},
  valeur: {flexShrink:1,fontSize:13,fontWeight:'600',color:colors.text,fontVariant:['tabular-nums']},
});
