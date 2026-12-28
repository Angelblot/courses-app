import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../lib/theme';

// L’état et la zone tactile appartiennent au bouton parent.
export function Coche({checked}:{checked:boolean}) {
  return <View pointerEvents="none" style={{
    width:24,height:24,borderRadius:8,alignItems:'center',justifyContent:'center',
    borderWidth:checked?0:1.5,borderColor:colors.traitControle,
    backgroundColor:checked?colors.accent:colors.surface,
  }}>
    {checked&&<Feather name="check" size={18} color={colors.accentContrast}/>}
  </View>;
}
