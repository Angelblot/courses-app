import {PaneBackground} from '../../components/design/PaneBackground';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import { bookMenu, portraitMenu } from '../../lib/duo';
import { Text } from '../../components/design/Text';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router, Tabs, usePathname } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { BandeauSuivi } from '../../components/BandeauSuivi';
import { colors } from '../../lib/theme';

/**
 * Les quatre onglets. Tout écran ouvert depuis l'un d'eux (Mes
 * produits, une commande, l'assistant…) vit dans la pile racine, au-dessus :
 * revenir en arrière y ramène à l'écran précédent, pas au premier onglet.
 */
const activeRadius=12;
export default function TabsLayout() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const {width,height,fontScale} = useWindowDimensions();
  const menu = bookMenu(width,height,fontScale,insets) ?? portraitMenu(width,height,fontScale,insets);
  const tablet=width>=1024&&height>=720&&fontScale<=1.3&&!insets.left&&!insets.right;
  const compact = height - insets.top - insets.bottom < 440;
  return <View style={{flex:1,backgroundColor:colors.bg,flexDirection:'row'}}>
    {tablet&&<View style={{width:108,backgroundColor:'#e9efe2',justifyContent:'center',alignItems:'center'}}>
      <View role="tablist" style={{padding:5,borderRadius:24,backgroundColor:'white',gap:4}}>
        {([['/ma-liste','Liste','check-square'],['/recettes','Recettes','book-open'],['/drive','Drive','shopping-bag'],['/cuisine','Cuisine','home']] as const).map(([url,label,icon])=>{
          const selected=path.startsWith(url);
          return <Pressable key={url} accessibilityRole="tab" accessibilityState={{selected}}
            onPress={()=>router.navigate(url)} style={{width:74,minHeight:72,alignItems:'center',justifyContent:'center',gap:4,borderRadius:activeRadius,backgroundColor:selected?'#deecd7':'white'}}>
            <Feather name={icon} size={25} color={colors.accent}/>
            <Text style={{fontWeight:'600',fontSize:13,color:colors.text}}>{label}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Réglages" onPress={()=>router.navigate('/compte')}
        style={{position:'absolute',bottom:Math.max(28,insets.bottom),width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:'white'}}>
        <Feather name="user" size={24} color={colors.accent}/>
      </Pressable>
    </View>}
    <View style={{flex:1}}>
    <Tabs initialRouteName="ma-liste" backBehavior="history"
      tabBar={props=>(
        <>
          <View style={{backgroundColor:colors.bg,paddingLeft:insets.left,paddingRight:insets.right,
            paddingBottom:path==="/recettes"&&menu&&width>height?0:menu||tablet?insets.bottom:0}}>
            {(['/ma-liste','/recettes','/drive','/cuisine','/compte'].includes(path)||path.endsWith('/modifier'))&&<PaneBackground/>}
            {path!=='/drive'&&<BandeauSuivi masquerSucces/>}
            {!menu&&!tablet&&<BottomTabBar {...props} insets={{...props.insets,left:0,right:0}}/>}
          </View>
          {/* Anchor to the navigator, independently of the tracking banner. */}
          {menu&&!tablet&&<PortraitTabs {...props} menu={menu}/>}
        </>
      )}
      screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.textMuted, tabBarActiveBackgroundColor: colors.accentSoft,
      tabBarLabelPosition: compact ? 'beside-icon' : 'below-icon', tabBarItemStyle: { borderRadius: activeRadius, overflow: 'hidden' },
      tabBarStyle: {
        backgroundColor: colors.surface, borderTopWidth: 0,
        width: '94%', maxWidth: 540, alignSelf: 'center', height: compact ? 54 : 64,
        borderRadius: 24, paddingHorizontal: 5, paddingTop: 5, paddingBottom: 5,
        marginBottom: Math.max(8, insets.bottom), marginTop: compact?10:18,
        boxShadow: '0 4px 16px rgba(38,51,32,0.12)',
      },
    }}>
    <Tabs.Screen name="ma-liste" options={{title:"Liste",tabBarIcon:({color,size})=><Feather name="check-square" color={color} size={size}/>}}/>
    <Tabs.Screen name="recettes" options={{title:"Recettes",tabBarIcon:({color,size})=><Feather name="book-open" color={color} size={size}/>}}/>
    <Tabs.Screen name="drive" options={{title:"Drive",tabBarIcon:({color,size})=><Feather name="shopping-bag" color={color} size={size}/>}}/>
    <Tabs.Screen name="cuisine" options={{title:"Cuisine",tabBarIcon:({color,size})=><Feather name="home" color={color} size={size}/>}}/>
    <Tabs.Screen name="index" options={{href:null}}/>
    <Tabs.Screen name="accueil" options={{href:null}}/>
    <Tabs.Screen name="compte" options={{href:null}}/>
    <Tabs.Screen name="produits" options={{href:null}}/>
  </Tabs></View>
  </View>;
}

function PortraitTabs({state,descriptors,navigation,menu}:BottomTabBarProps & {
  menu:NonNullable<ReturnType<typeof portraitMenu>>
}) {
  return <View role="tablist" style={{
    position:'absolute', [menu.side]:menu.offset, bottom:menu.bottom,
    justifyContent:"space-around", zIndex:2, width:menu.width, height:menu.height, paddingVertical:4, paddingHorizontal:4,
    borderRadius:24, backgroundColor:colors.surface, boxShadow:'0 4px 16px rgba(38,51,32,0.12)',
  }}>
    {state.routes.map((route,index)=>{
      if(!['ma-liste','recettes','drive','cuisine'].includes(route.name))return null;
      const {options}=descriptors[route.key];
      const focused=state.index===index;
      const color=focused?colors.accent:colors.textMuted;
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{selected:focused}}
        accessibilityLabel={options.title}
        onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})}
        onPress={()=>{
          const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
          if(!focused&&!event.defaultPrevented)navigation.navigate(route.name,route.params);
        }}
        style={{height:Math.min(84,(menu.height-8)/4),alignItems:'center',justifyContent:'center',gap:4,borderRadius:activeRadius,
          backgroundColor:focused?colors.accentSoft:'transparent'}}>
        {options.tabBarIcon?.({focused,color,size:23})}
        <Text style={{color,fontSize:11,fontWeight:'600'}}>{options.title}</Text>
      </Pressable>;
    })}
  </View>;
}
