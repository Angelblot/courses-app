import {useRef,type ReactNode} from 'react';
import {Animated,Pressable,StyleSheet,View} from 'react-native';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import {colors} from '../lib/theme';
import type {appuiLongFiche} from './FicheAppuiLong';
import {Icone} from './design/Icone';
import {Text} from './design/Text';

const threshold=64;

// Le geste ne modifie la liste qu'au relâchement. Un toucher ouvre la ligne ;
// VoiceOver, qui ne glisse pas, a la même décision en action.
export function ArticleSwipe({label,indication,checked,onChange,onOuvrir,appui,children}:{
  /** Toute la ligne en une phrase, pour VoiceOver. */
  label:string;
  /** Ce que fait un toucher, dit avant l'appui long. */
  indication:string;checked:boolean;onChange:(value:boolean)=>void;onOuvrir:()=>void;
  /** L'appui long qui montre l'aperçu du produit, quand la ligne en désigne un. */
  appui?:ReturnType<typeof appuiLongFiche>;children:ReactNode;
}){
  const x=useRef(new Animated.Value(0)).current;
  const direction=checked?-1:1;
  const gesture=Gesture.Pan().runOnJS(true).activeOffsetX([-14,14]).failOffsetY([-10,10])
    .onStart(()=>x.stopAnimation())
    .onUpdate(e=>x.setValue(direction*Math.max(0,Math.min(96,direction*e.translationX))))
    .onEnd((e,success)=>{
      if(success&&direction*e.translationX>=threshold&&Math.abs(e.translationY)<Math.abs(e.translationX)/2)
        onChange(!checked);
    })
    .onFinalize(()=>Animated.timing(x,{toValue:0,duration:150,useNativeDriver:false}).start());
  return <GestureDetector gesture={gesture} touchAction="pan-y">
    <View collapsable={false} style={{overflow:'hidden'}}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill,{justifyContent:'center',alignItems:checked?'flex-end':'flex-start',
          backgroundColor:colors.accent,opacity:x.interpolate({inputRange:[-threshold,0,threshold],outputRange:[1,0,1],extrapolate:'clamp'})}]}>
        <View style={{width:threshold,alignItems:'center',gap:2}}>
          <Icone nom={checked?'liste':'coche'} size={20} color={colors.accentContrast}/>
          <Text style={{fontWeight:'600',color:colors.accentContrast,fontSize:12}}>{checked?'Remettre':'Pris'}</Text>
        </View>
      </Animated.View>
      <Animated.View style={{transform:[{translateX:x}],backgroundColor:colors.surface}}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} {...appui} onPress={onOuvrir}
          accessibilityHint={[indication,appui?.accessibilityHint].filter(Boolean).join('. ')}
          accessibilityActions={[{name:'pris',label:checked?'Remettre dans la liste':'Marquer comme pris'}]}
          onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='pris')onChange(!checked);}}
          style={({pressed})=>[s.ligne,pressed&&{backgroundColor:colors.bg}]}>
          {children}
        </Pressable>
      </Animated.View>
    </View>
  </GestureDetector>;
}

const s=StyleSheet.create({
  ligne:{flexDirection:'row',alignItems:'center',gap:12,minHeight:64,paddingVertical:7,paddingLeft:10,paddingRight:14},
});
