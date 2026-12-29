import type {ReactNode} from 'react';
import {ScrollView,View} from 'react-native';
import {ds,useLayout} from './index';

// Sur une pile hors onglets, l’iPad ne réserve pas de rail de navigation.
export function Spread({first,second,standalone=false}:{first:ReactNode;second:ReactNode;standalone?:boolean}){
  const {panes,pad,gutter,gap}=useLayout();
  const content={padding:gutter,paddingBottom:36,gap};
  if(!panes)return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
    {first}{second}
  </ScrollView>;
  return <View style={{flex:1,flexDirection:'row'}}>
    <ScrollView keyboardShouldPersistTaps="handled" style={{width:panes.first+(standalone&&pad?54:0),flexGrow:0,flexShrink:0}} contentContainerStyle={content}>{first}</ScrollView>
    <ScrollView keyboardShouldPersistTaps="handled" style={ds.pane} contentContainerStyle={content}>{second}</ScrollView>
  </View>;
}
