import {useRef,type ReactNode} from 'react';
import {Animated,Pressable,StyleSheet,View} from 'react-native';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import {Feather} from '@expo/vector-icons';
import {colors} from '../lib/theme';
import {Coche} from './Coche';
import {Text} from './design/Text';

const threshold=64;

// Le geste ne modifie la liste qu'au relâchement. Le libellé reste une
// surface de glissement, seule la coche répond à une pression simple.
export function ArticleSwipe({name,checked,onChange,children}:{
  name:string;checked:boolean;onChange:(value:boolean)=>void;children:ReactNode;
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
          <Feather name={checked?'rotate-ccw':'check'} size={18} color="white"/>
          <Text style={{fontWeight:'600',color:'white',fontSize:12}}>{checked?'Remettre':'Pris'}</Text>
        </View>
      </Animated.View>
      <Animated.View style={{transform:[{translateX:x}],backgroundColor:colors.surface,
        flexDirection:'row',alignItems:'center',minHeight:60,paddingVertical:6,paddingRight:10,gap:6}}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{checked}} aria-checked={checked}
          accessibilityHint={checked?'Remettre à acheter':'Marquer comme pris'}
          onPress={()=>onChange(!checked)} style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
          <Coche checked={checked}/>
        </Pressable>
        {children}
      </Animated.View>
    </View>
  </GestureDetector>;
}
