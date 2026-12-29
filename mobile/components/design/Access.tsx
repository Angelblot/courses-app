import type {ReactNode} from 'react';
import {ImageBackground,ScrollView,View} from 'react-native';
import {ds,useLayout} from './index';
import {Text} from './Text';

export function Access({title,detail,children}:{title:string;detail:string;children:ReactNode}){
  const {panes,pad,gutter,gap}=useLayout();
  const cover=<ImageBackground source={require('../../assets/tablee/grocery-banner.webp')}
    style={{height:panes?'100%':148,borderRadius:22,overflow:'hidden',justifyContent:'flex-end'}}>
    <View style={{backgroundColor:'#12382cc9',padding:20,gap:6}}>
      <Text style={[ds.title,{color:'white'}]}>{title}</Text>
      <Text style={[ds.detail,{color:'white'}]}>{detail}</Text>
    </View>
  </ImageBackground>;
  return <View style={{flex:1,flexDirection:'row'}}>
    {panes&&<View style={{width:panes.first+(pad?54:0),padding:gutter}}>{cover}</View>}
    <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}}
      contentContainerStyle={{flexGrow:1,width:'100%',maxWidth:510,alignSelf:'center',justifyContent:'center',padding:gutter,gap}}>
      {!panes&&cover}
      <View style={{gap:10,padding:20,borderRadius:22,backgroundColor:'white'}}>{children}</View>
    </ScrollView>
  </View>;
}
