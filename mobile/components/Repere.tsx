import type { ComponentProps } from 'react';
import { Text } from './design/Text';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../lib/theme';

type Icon = ComponentProps<typeof Feather>['name'];

export function Repere({icon,title,detail,progress,onPress}:{
  icon:Icon; title:string; detail?:string; progress?:number; onPress?:()=>void;
}) {
  const panel=<View style={{backgroundColor:colors.accentSoft,padding:16,borderRadius:18,gap:12}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <View style={{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface}}>
        <Feather name={icon} size={21} color={colors.accent}/>
      </View>
      <View style={{flex:1,gap:4}}>
        <Text style={{fontWeight:'700',fontSize:18,color:colors.text}}>{title}</Text>
        {!!detail&&<Text style={{color:colors.textMuted,fontSize:14,lineHeight:20}}>{detail}</Text>}
      </View>
      {onPress&&<Feather name="chevron-right" size={18} color={colors.accent}/>}
    </View>
    {progress!=null&&<View style={{backgroundColor:colors.surface,borderRadius:5,overflow:'hidden'}}>
      <View style={{height:6,width:`${Math.min(1,Math.max(0,progress))*100}%`,backgroundColor:colors.accent}}/>
    </View>}
  </View>;
  return onPress?<Pressable accessibilityRole="button" onPress={onPress}>{panel}</Pressable>:panel;
}

export function Choice({title,selected,press,fill}:{
  title:string; selected:boolean; press:()=>void; fill?:boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={press}
    style={{flex:fill?1:undefined,alignItems:'center',paddingHorizontal:fill?4:14,minHeight:44,borderRadius:22,justifyContent:'center',
      backgroundColor:selected?colors.accent:colors.accentSoft}}>
    <Text style={{fontWeight:'600',color:selected?'white':colors.accent}}>{title}</Text>
  </Pressable>;
}
