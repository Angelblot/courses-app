import {PaneBackground} from '../../components/design/PaneBackground';
import {useState} from 'react';
import {ImageBackground,Pressable,ScrollView,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {useMaison} from '../../contexts/useMaison';
import {primary} from '../../lib/foyer';
import {listeMaison} from '../../lib/liste-maison';
import {kitchenRows} from '../../lib/duo';
import {Action,Photo,ui} from '../../components/MaisonUI';
import {Cell,IconButton,Notice,Section,ds,useLayout} from '../../components/design';
import {Text} from '../../components/design/Text';

export default function Cuisine(){
  const {w,p,r,loading,erreur}=useMaison();
  const {panes,gutter,gap,pad}=useLayout();
  const [expanded,setExpanded]=useState<string[]>([]);
  const target=primary(w);
  const items=kitchenRows(listeMaison(target,r.recettes,p.produits),target);
  const groups=new Map<string,typeof items>();
  for(const item of items){
    const key=item.groupLabel?'group:'+item.groupLabel:item.id;
    groups.set(key,[...groups.get(key)??[],item]);
  }
  const meals=r.recettes.filter(meal=>target.selectedRecipes[meal.id]);
  const locked=target!==w&&!!(w.sessionEtape||w.envoiEnDoute);
  function showMeal(id?:string){
    if(locked){router.navigate('/ma-liste');return;}
    if(target!==w)w.chooseList('main');
    if(id)router.navigate({pathname:'/recettes',params:{meal:id}});
    else router.navigate('/recettes');
  }
  function open(add:boolean){
    if(locked){router.navigate('/ma-liste');return;}
    if(target!==w)w.chooseList('main');
    router.navigate(add?'/ajout':'/ma-liste');
  }
  const ideas=<>
    <Section title="Ce soir"/>
    {meals.length===0&&<Cell icon="book-open" title="Choisir un repas" detail="Parcourir les recettes" onPress={()=>showMeal()}/>}
    {meals.map(meal=><Pressable key={meal.id} accessibilityRole="button" onPress={()=>showMeal(meal.id)} style={ds.row}>
      <Photo recipe name={meal.name} url={meal.image_url} style={{width:86,height:78,borderRadius:15}}/>
      <View style={{flex:1}}><Text style={ds.subtitle}>{meal.name}</Text><Text style={ds.detail}>{target.selectedRecipes[meal.id]} pers.</Text></View>
    </Pressable>)}
    <Section title="À la voix"/>
    <Notice title="« Siri, ajoute du café dans Courses »" detail="Les ajouts vont dans Cette semaine. Un nom inconnu reste une note libre."/>
    <Cell icon="mic" title="Régler les groupes Siri" onPress={()=>router.push('/siri')}/>
  </>;
  return <SafeAreaView edges={['top','left','right']} style={[ui.screen,{flexDirection:'row'}]}>
    <PaneBackground/>
    <View style={panes?{width:panes.first}:{flex:1}}>
      <ScrollView contentContainerStyle={{padding:gutter,gap}}>
        <View style={ds.section}><Text style={ds.title}>Dans la cuisine</Text>
          <IconButton icon="sliders" label="Réglages" onPress={()=>router.navigate('/compte')}/></View>
        <ImageBackground source={require('../../assets/tablee/grocery-banner.webp')} style={{overflow:'hidden',borderRadius:20}}>
          <View style={{minHeight:pad?204:146,padding:18,justifyContent:'flex-end',backgroundColor:'#112b1c66'}}>
            <Text style={{color:'white',fontSize:13}}>{w.problem?'Synchronisation en attente':w.lastSync?'Foyer · actualisé à '+new Date(w.lastSync).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'Liste de la cuisine'}</Text>
            <Text style={[ds.title,{color:'white'}]}>Cette semaine</Text>
          </View>
        </ImageBackground>
        {!!erreur&&<Text style={ui.error}>{erreur}</Text>}
        <Section title={loading?'Actualisation…':items.length+' à acheter'} action={<Text style={ui.link}>{groups.size} lignes</Text>}/>
        {!items.length&&!loading&&!erreur&&<Text style={ui.subtitle}>Rien à acheter pour le moment.</Text>}
        {Array.from(groups,([key,rows])=>{
          const group=rows[0].groupLabel,visible=expanded.includes(key);
          return <View key={key} style={{gap:6}}>
            {group&&<Cell icon="layers" title={group} detail={rows.length+' référence(s) · '+(visible?'Réduire':'Détailler')}
              onPress={()=>setExpanded(old=>visible?old.filter(k=>k!==key):[...old,key])}/>}
            {(!group||visible)&&rows.map(item=><View key={item.id} style={ds.row}>
              <Photo name={item.name} url={p.produits.find(x=>'produit:'+x.id===item.id)?.image_url} style={{width:44,height:44}}/>
              <Text style={[ds.name,{flex:1,fontSize:pad?20:16}]}>{item.name}</Text>
              <Text style={ui.link}>{item.detail}</Text></View>)}
          </View>;
        })}
        {!panes&&ideas}
        <Action secondary onPress={()=>open(false)}>{locked?'Terminer la préparation en cours':'Modifier la liste'}</Action>
      </ScrollView>
      <View style={ui.footer}><Action disabled={locked} onPress={()=>open(true)}>Ajouter un produit</Action></View>
    </View>
    {panes&&<View style={ds.pane}><ScrollView contentContainerStyle={{padding:gutter,gap}}>{ideas}</ScrollView>
      <View style={[ui.footer,{backgroundColor:ds.pane.backgroundColor}]}><Action secondary onPress={()=>showMeal()}>Voir les recettes</Action></View></View>}
  </SafeAreaView>;
}
