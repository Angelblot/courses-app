import {Navigation,TabletRail} from '../../components/Navigation';
import {PaneBackground} from '../../components/design/PaneBackground';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBar } from 'expo-router/js-tabs';
import { bookMenu, portraitMenu } from '../../lib/duo';
import { View, useWindowDimensions } from 'react-native';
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
    {tablet&&<TabletRail active={path.split('/')[1]} open={name=>router.navigate(`/${name}`)}/>}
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
          {menu&&!tablet&&<Navigation rail={menu} active={props.state.routes[props.state.index].name}
            hold={name=>{
              const route=props.state.routes.find(r=>r.name===name);
              if(route)props.navigation.emit({type:'tabLongPress',target:route.key});
            }}
            open={name=>{
              const route=props.state.routes.find(r=>r.name===name);
              if(!route)return;
              const event=props.navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
              if(!event.defaultPrevented&&route!==props.state.routes[props.state.index])props.navigation.navigate(name,route.params);
            }}/>}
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
