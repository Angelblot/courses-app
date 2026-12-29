import type {ReactNode} from 'react';
import {ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ds,useLayout} from './index';

// Sur une pile hors onglets, l’iPad ne réserve pas de rail de navigation.
export function Spread({first,second,intro,firstFooter,standalone=false}:{first:ReactNode;second:ReactNode;intro?:ReactNode;firstFooter?:ReactNode;standalone?:boolean}){
  const {panes,pad,gutter,gap}=useLayout();
  const edges=useSafeAreaInsets();
  const extra=standalone&&intro&&panes&&edges.right>=76&&edges.left<=12?edges.right:0;
  const content={padding:gutter,paddingBottom:36,gap};
  if(!panes)return <><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
    {first}{intro}{second}
  </ScrollView>{firstFooter}</>;
  return <View style={{flex:1,flexDirection:'row'}}>
    <View style={{width:panes.first+(standalone&&pad?54:0)}}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>{first}</ScrollView>
      {firstFooter}
    </View>
    <View style={[ds.pane,{marginRight:-extra}]}>
      {!!extra&&<View style={{padding:12,paddingRight:extra+8,minHeight:132}}>{intro}</View>}
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={[content,extra?{paddingHorizontal:12,paddingTop:0}:null]}>
        {!extra&&intro}{second}
      </ScrollView>
    </View>
  </View>;
}
