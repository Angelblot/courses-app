import {Text} from 'react-native';
import {isLoaded} from 'expo-font';
import {GLYPHES,type NomIcone} from '../../lib/glyphes.ts';
import {colors} from '../../lib/theme.ts';

/** Une icône Hugeicons (scripts/icones.txt). Le bouton ou la ligne qui la porte dit son nom à VoiceOver. */
export function Icone({nom,size=20,color=colors.text}:{nom:NomIcone;size?:number;color?:string}) {
  // Sans la police, le signe serait un carré barré : on garde la place, vide.
  return <Text allowFontScaling={false} accessible={false} accessibilityElementsHidden importantForAccessibility="no"
    style={{width:size,height:size,fontSize:size,lineHeight:size,textAlign:'center',color,fontFamily:'Hugeicons'}}>
    {isLoaded('Hugeicons')?GLYPHES[nom]:''}
  </Text>;
}
