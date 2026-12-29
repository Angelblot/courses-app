import { Text } from './design/Text';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '../lib/theme';
import { exteriorScreen } from '../lib/duo';

// A sibling of the scroll view, never an overlay. The parent already protects
// both sides. A tab bar or a modal may also own the bottom inset.
export function RetourDuo({onBack, label='Retour', inset=true, disabled=false}:{
  onBack?:()=>void; label?:string; inset?:boolean; disabled?:boolean;
}) {
  const {width,height}=useWindowDimensions();
  const edges=useSafeAreaInsets();
  if (!exteriorScreen(width,height,edges)) return null;
  const back=onBack??(()=>router.canGoBack()?router.back():router.replace('/'));
  return <View style={{backgroundColor:colors.bg,paddingHorizontal:16,paddingTop:8,
    paddingBottom:inset?Math.max(8,edges.bottom):8,borderTopWidth:1,borderTopColor:colors.border}}>
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}}
      onPress={back} style={({pressed})=>({minHeight:50,flexDirection:'row',justifyContent:'center',
        alignItems:'center',gap:6,borderRadius:25,backgroundColor:colors.accentSoft,
        opacity:disabled?.45:pressed?.7:1})}>
      <Feather name="chevron-left" size={22} color={colors.accent}/>
      <Text style={{fontWeight:'600',fontSize:16,color:colors.accent,flexShrink:1}}>{label}</Text>
    </Pressable>
  </View>;
}
