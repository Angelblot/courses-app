import {forwardRef} from 'react';
import {ScrollView,View,type ScrollViewProps,type ViewProps} from 'react-native';
import {useLayout} from './index';

// Le contenu et les barres fixes partagent les mêmes bords. Les écrans
// choisissent leur rythme vertical sans redéfinir la largeur des colonnes.
export const PaneScroll=forwardRef<ScrollView,ScrollViewProps>(function PaneScroll(
  {contentContainerStyle,...props},ref,
){
  const {inset,gap}=useLayout();
  return <ScrollView ref={ref} keyboardShouldPersistTaps="handled" {...props}
    contentContainerStyle={[{paddingVertical:16,gap},contentContainerStyle,inset]}/>;
});

export function PaneBar({style,...props}:ViewProps){
  const {inset}=useLayout();
  return <View {...props} style={[{paddingVertical:10},style,inset]}/>;
}
