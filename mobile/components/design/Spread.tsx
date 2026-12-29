import type {ReactNode} from 'react';
import {ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ds,useLayout} from './index';

// Les deux volets défilent indépendamment de la navigation.
export function Spread({first,second,intro,firstFooter}:{first:ReactNode;second:ReactNode;intro?:ReactNode;firstFooter?:ReactNode}){
  const {panes,gutter,gap}=useLayout();
  const edges=useSafeAreaInsets();
  const side=Math.max(edges.left,edges.right)>=40;
  const content={padding:gutter,paddingBottom:36,gap};
  if(!panes)return <><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
    {first}{intro}{second}
  </ScrollView>{firstFooter}</>;
  return <View style={{flex:1,flexDirection:'row'}}>
    <View style={{width:panes.first}}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>{first}</ScrollView>
      {firstFooter}
    </View>
    <View style={ds.pane}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={[content,side?{paddingHorizontal:10,paddingTop:12}:null]}>
        {intro}{second}
      </ScrollView>
    </View>
  </View>;
}
