import {type ComponentProps,type ReactNode} from 'react';
import {Pressable,StyleSheet,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Feather} from '@expo/vector-icons';
import {layoutMetrics} from '../../lib/duo';
import type {NomIcone} from '../../lib/glyphes';
import {colors} from '../../lib/theme';
import {Coche} from '../Coche';
import {Icone} from './Icone';
import {Text} from './Text';

type Icon=ComponentProps<typeof Feather>['name'];
export function useLayout(){
  const {width,height,fontScale}=useWindowDimensions();
  const edges=useSafeAreaInsets();
  const metrics=layoutMetrics(width,height,fontScale,edges);
  const {gutter,panes}=metrics;
  const inset={paddingLeft:gutter,paddingRight:gutter};
  // Tout est écrit dans les deux cas : replié app ouverte, l'iPhone Duo gardait la largeur du volet déplié.
  const primary=panes?{width:panes.first,flexGrow:0,flexShrink:0,flexBasis:'auto' as const}
    :{width:'auto' as const,flexGrow:1,flexShrink:1,flexBasis:0};
  return {...metrics,inset,primary};
}

export function IconButton({icon,signe,label,onPress,disabled}:{label:string;onPress:()=>void;disabled?:boolean}&(
  {icon:Icon;signe?:never}|/** Hugeicons, sur les écrans déjà repris. */{signe:NomIcone;icon?:never})){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    style={({pressed})=>[ds.icon,{opacity:disabled?.45:pressed?.7:1}]} onPress={onPress}>
    {signe?<Icone nom={signe} size={22} color={colors.accent}/>:<Feather name={icon} size={21} color={colors.accent}/>}
  </Pressable>;
}

export function Section({title,action}:{title:string;action?:ReactNode}){
  return <View style={ds.section}><Text accessibilityRole="header" style={ds.subtitle}>{title}</Text>{action}</View>;
}

export function Cell({title,icon,detail,selected,onPress,trailing}:{title:string;icon?:Icon;detail?:string;selected?:boolean;onPress?:()=>void;trailing?:ReactNode}){
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress?'button':undefined}
    accessibilityState={selected===undefined?undefined:{selected}}
    style={({pressed})=>[ds.row,selected&&ds.selected,pressed&&{opacity:.7}]}>
    {icon&&<View style={ds.tile}><Feather name={icon} color={colors.accent} size={21}/></View>}
    <View style={{flex:1}}><Text style={ds.name}>{title}</Text>{!!detail&&<Text style={ds.detail}>{detail}</Text>}</View>
    {trailing??(selected!==undefined?<Coche checked={selected}/>:onPress?<Feather name="chevron-right" size={18} color={colors.accent}/>:null)}
  </Pressable>;
}

export function Notice({title,detail,warning=false}:{title:string;detail:string;warning?:boolean}){
  return <View style={[ds.notice,warning&&{backgroundColor:colors.attentionSoft}]}>
    <Text style={[ds.name,warning&&{color:colors.attentionText}]}>{title}</Text>
    <Text style={[ds.detail,warning&&{color:colors.attentionText}]}>{detail}</Text>
  </View>;
}

export function Stepper({value,label,min=1,max=99,onChange,disabled=false}:{
  value:number;label:string;min?:number;max?:number;onChange:(n:number)=>void;disabled?:boolean;
}){
  const button=(delta:number)=><Pressable accessibilityRole="button"
    accessibilityLabel={(delta<0?'Diminuer ':'Augmenter ')+label}
    disabled={disabled||value+delta<min||value+delta>max}
    style={ds.hit} onPress={()=>onChange(value+delta)}>
    <Icone nom={delta<0?'moins':'ajouter'} size={18} color={colors.accent}/>
  </Pressable>;
  return <View style={ds.step}>{button(-1)}<Text style={ds.name}>{value}</Text>{button(1)}</View>;
}

const hit={width:44,height:44,alignItems:'center',justifyContent:'center'} as const;
export const ds=StyleSheet.create({
  hit,icon:{...hit,borderRadius:22,backgroundColor:colors.surface},
  tile:{...hit,width:40,height:40,backgroundColor:'#edf3e6',borderRadius:13},
  title:{fontSize:26,lineHeight:30,fontWeight:'700',letterSpacing:-1.1,color:colors.text},
  subtitle:{fontSize:18,fontWeight:'700',letterSpacing:-.6,color:colors.text,flexShrink:1},
  section:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,minHeight:24},
  name:{fontSize:15,fontWeight:'600',color:colors.text,letterSpacing:-.24},
  detail:{fontSize:13,lineHeight:18,color:colors.textMuted,marginTop:3},
  row:{flexDirection:'row',alignItems:'center',minHeight:60,paddingHorizontal:12,paddingVertical:8,gap:11,borderRadius:20,backgroundColor:colors.surface},
  selected:{backgroundColor:'#e2edda',borderColor:'#42704e',borderWidth:2},
  notice:{backgroundColor:'#e2eddc',padding:16,borderRadius:20},
  step:{flexDirection:'row',alignItems:'center',borderRadius:15,backgroundColor:'#eef3eb'},
  pane:{flex:1,backgroundColor:colors.pane},
  button:{backgroundColor:colors.accent,minHeight:50,borderRadius:17,paddingHorizontal:11,paddingVertical:10,alignItems:'center',justifyContent:'center'},
  input:{minHeight:48,paddingHorizontal:14,paddingVertical:11,borderRadius:15,borderWidth:1,borderColor:'#d1d9cf',color:colors.text,backgroundColor:colors.surface,fontSize:15},
});
