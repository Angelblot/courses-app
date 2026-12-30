import { View } from 'react-native';
import { Icone } from './design/Icone';
import { colors } from '../lib/theme';

// L’état et la zone tactile appartiennent au bouton parent.
export function Coche({checked}:{checked:boolean}) {
  return <View pointerEvents="none" style={{
    width:24,height:24,borderRadius:12,flexShrink:0,alignItems:'center',justifyContent:'center',
    borderWidth:checked?0:2,borderColor:colors.traitControle,
    backgroundColor:checked?colors.accent:colors.surface,
  }}>
    {checked&&<Icone nom="coche" size={19} color={colors.accentContrast}/>}
  </View>;
}
