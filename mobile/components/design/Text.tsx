import {StyleSheet, Text as NativeText, type TextProps} from 'react-native';
import {isLoaded} from 'expo-font';

export const fonts = {
  Inter400: require('../../assets/fonts/Inter400.ttf'),
  Inter600: require('../../assets/fonts/Inter600.ttf'),
  Inter700: require('../../assets/fonts/Inter700.ttf'),
  Hugeicons: require('../../assets/fonts/Hugeicons.ttf'),
};

export function Text({style,...props}:TextProps) {
  const {fontWeight,fontFamily} = StyleSheet.flatten(style) ?? {};
  const weight = fontWeight==='bold'?700:Number(fontWeight);
  const family = weight>=700?'Inter700':weight>=500?'Inter600':'Inter400';
  const face = !fontFamily && isLoaded(family) ? {fontFamily:family,fontWeight:'normal' as const} : undefined;
  return <NativeText {...props} style={[style,face]}/>;
}
