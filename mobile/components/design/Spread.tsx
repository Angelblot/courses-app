import type {ReactNode} from 'react';
import {View} from 'react-native';
import {PaneScroll} from './PaneScroll';
import {ds,useLayout} from './index';

// Les deux volets défilent indépendamment de la navigation.
export function Spread({first,second,intro,firstFooter}:{first:ReactNode;second:ReactNode;intro?:ReactNode;firstFooter?:ReactNode}){
  const {panes,primary}=useLayout();
  const content={paddingBottom:36};
  if(!panes)return <><PaneScroll keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
    {first}{intro}{second}
  </PaneScroll>{firstFooter}</>;
  return <View style={{flex:1,flexDirection:'row'}}>
    <View style={primary}>
      <PaneScroll keyboardShouldPersistTaps="handled" contentContainerStyle={content}>{first}</PaneScroll>
      {firstFooter}
    </View>
    <View style={ds.pane}>
      <PaneScroll keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={content}>
        {intro}{second}
      </PaneScroll>
    </View>
  </View>;
}
