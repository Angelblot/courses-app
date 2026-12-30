import type {ReactNode} from 'react';
import {Pressable,View,useWindowDimensions} from 'react-native';
import {router} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {bookMenu,portraitMenu} from '../lib/duo';
import {colors} from '../lib/theme';
import {Icone} from './design/Icone';
import {Text} from './design/Text';

export const destinations=[
  ['ma-liste','Liste','liste'],
  ['recettes','Recettes','recettes'],
  ['drive','Drive','drive'],
] as const;
type Destination=typeof destinations[number][0];
/** Le rang est dit ici : la barre d'Expo compterait aussi les écrans sans onglet. */
export const annonceOnglet=(name:Destination)=>{
  const i=destinations.findIndex(d=>d[0]===name);
  return `${destinations[i][1]}, onglet ${i+1} sur ${destinations.length}`;
};
type Rail=NonNullable<ReturnType<typeof bookMenu>>;

export function Navigation({rail,active,open,hold}:{
  rail?:Rail|null;active?:string;open:(name:Destination)=>void;hold?:(name:Destination)=>void;
}){
  const edges=useSafeAreaInsets();
  return <View role="tablist" style={[{justifyContent:'space-around',padding:4,borderRadius:24,
    backgroundColor:colors.surface,boxShadow:'0 4px 16px rgba(38,51,32,0.12)'},
    rail?{position:'absolute',[rail.side]:rail.offset,bottom:rail.bottom,width:rail.width,height:rail.height,zIndex:2}:
    {flexDirection:'row',alignSelf:'center',width:'94%',maxWidth:540,marginTop:8,marginBottom:Math.max(8,edges.bottom)}]}>
    {destinations.map(([name,label,icon])=>{
      const selected=active===name,color=selected?colors.accent:colors.textMuted;
      return <Pressable key={name} accessibilityRole="tab" accessibilityState={{selected}} accessibilityLabel={annonceOnglet(name)}
        onLongPress={hold?()=>hold(name):undefined} onPress={()=>open(name)}
        style={[{alignItems:'center',justifyContent:'center',gap:4,borderRadius:12,
          backgroundColor:selected?colors.accentSoft:'transparent'},rail?{height:(rail.height-8)/destinations.length}:{flex:1,minHeight:52}]}>
        <Icone nom={icon} size={23} color={color}/>
        <Text style={{color,fontSize:11,fontWeight:'600'}}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function TabletRail({active,open}:{active:string;open:(name:Destination|'compte')=>void}){
  const insets=useSafeAreaInsets();
  return <View style={{width:108,backgroundColor:'#e9efe2',justifyContent:'center',alignItems:'center'}}>
      <View role="tablist" style={{padding:5,borderRadius:24,backgroundColor:'white',gap:4}}>
        {destinations.map(([name,label,icon])=>{
          const url=('/'+name) as `/${typeof name}`;
          const selected=active===name;
          return <Pressable key={url} accessibilityLabel={annonceOnglet(name)} accessibilityRole="tab" accessibilityState={{selected}}
            onPress={()=>open(name)} style={{width:74,minHeight:72,alignItems:'center',justifyContent:'center',gap:4,borderRadius:12,backgroundColor:selected?'#deecd7':'white'}}>
            <Icone nom={icon} size={25} color={colors.accent}/>
            <Text style={{fontWeight:'600',fontSize:13,color:colors.text}}>{label}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Réglages" onPress={()=>open('compte')}
        style={{position:'absolute',bottom:Math.max(28,insets.bottom),width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:'white'}}>
        <Icone nom="compte" size={24} color={colors.accent}/>
      </Pressable>
    </View>;
}

// Les pages empilées conservent leur historique et leur geste de retour.
// Les modales, l'authentification et l'assistant ont leur propre sortie.
const parents:Record<string,Destination>={
  siri:'ma-liste',membres:'ma-liste',favoris:'ma-liste',habitudes:'ma-liste',liste:'ma-liste',
  ajout:'ma-liste',manques:'ma-liste',commandes:'drive',suivi:'drive',liens:'drive',pistes:'drive',
  'nouvelle-recette':'recettes','importer-recette':'recettes',
};
export function SectionScreen({name,children}:{name:string;children:ReactNode}){
  const edges=useSafeAreaInsets();
  const {width,height,fontScale}=useWindowDimensions();
  const tablet=width>=1024&&height>=720&&fontScale<=1.3&&!edges.left&&!edges.right;
  const rail=bookMenu(width,height,fontScale,edges)??portraitMenu(width,height,fontScale,edges);
  if(!parents[name])return <>{children}</>;
  const open=(dest:Destination|'compte')=>router.dismissTo(`/${dest}`);
  return <View style={{flex:1,backgroundColor:colors.bg,flexDirection:tablet?'row':'column'}}>
    {tablet&&<TabletRail key="tablet" active={parents[name]} open={open}/>}
    <View key="body" style={{flex:1}}>{children}</View>
    {!tablet&&<Navigation rail={rail} active={parents[name]} open={open}/>}
  </View>;
}
