import { AssocierSiri } from './AssocierSiri';
import { Coche } from './Coche';
import { RetourDuo } from './RetourDuo';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useMaison } from '../contexts/useMaison';
import { RAYONS } from '../lib/rayons';
import { colors } from '../lib/theme';
import { bookPanes, twoPanes } from '../lib/duo';
import { AjoutDirect } from "./AjoutDirect";
import { Action, Photo, ui, useAnnulation } from './MaisonUI';

export function Progression({ total, remaining }: { total: number; remaining: number }) {
  const taken = total - remaining;
  return <View style={{gap:10}}>
    <View style={ui.sectionRow}>
      <Text style={ui.productName}>{remaining} à prendre</Text>
      <Text style={ui.detail}>{taken} sur {total} pris</Text>
    </View>
    <View style={styles.track}><View style={{height:7,backgroundColor:colors.accent,width:total ? `${100*taken/total}%` : 0}}/></View>
  </View>;
}

export default function ListeCuisine({kitchen=false}:{kitchen?:boolean}){
  const maison=useMaison();
  const {w,p,lignes,acheter,loading,erreur,stale}=maison;
  const meals=maison.r.recettes.filter(x=>w.selectedRecipes[x.id]>0);
  const [taken,setTaken]=useState(false);
  const undo=useAnnulation();
  const [linkKey,setLinkKey]=useState<string|null>(null);
  const target=lignes.find(l=>l.key===linkKey);
  const {width,height,fontScale}=useWindowDimensions();
  const {left,right,top,bottom}=useSafeAreaInsets();
  const pinHeader=height-top-bottom>=480 && fontScale<1.4;
  const panes=kitchen?null:bookPanes(width,height,fontScale,left,right);
  const wide=kitchen?twoPanes(width-left-right,height,fontScale):!!panes;
  const groups=RAYONS.map(group=>({...group,items:lignes.filter(l=>l.rayon===group.cle && l.owned===taken)}))
    .filter(group=>group.items.length);
  const empty=!loading&&!erreur&&!lignes.length;
  const columns=!wide||!kitchen ? 1 : width-left-right>=1000*Math.max(1,fontScale) ? 3 : 2;
  const vocal=acheter.find(l=>w.manques?.[l.key]?.source==='siri'||l.sources.some(x=>x.label==='Siri'));
  function change(l:typeof lignes[number],delta:number){
    const next=Math.max(0,Math.ceil(l.totalQuantity)+delta);
    const key=next ? l.quantityKey??l.key : l.key;
    const previous=w.ligneQuantites[key];
    w.modifierLigne(key,next);
    undo.proposer(l.name+(next?' · quantité modifiée':' retiré'),()=>w.restaurerLigne(key,previous));
  }

  const quick=<AjoutDirect rows={!!panes} onAdded={()=>setTaken(false)} maison={maison} undo={undo} increment={l=>change(l,1)}/>;
  return <SafeAreaView edges={kitchen?['top','left','right','bottom']:['top','left','right']} style={ui.screen}>
    <View style={{flex:1,flexDirection:'row'}}>
    <ScrollView style={panes?{width:panes.first,flexGrow:0}:{flex:1}} keyboardShouldPersistTaps="handled" stickyHeaderIndices={pinHeader?[0]:[]}>
    <View style={styles.header}>
      <View style={[ui.sectionRow,{flexWrap:"wrap"}]}>
        {kitchen&&<Pressable accessibilityRole="button" accessibilityLabel="Fermer la cuisine" onPress={()=>router.canGoBack()?router.back():router.replace('/')} style={ui.iconButton}>
          <Feather name="chevron-left" size={24} color={colors.accent}/>
        </Pressable>}
        <Text accessibilityRole="header" style={[ui.title,{flex:1}]}>{kitchen?'Cuisine':'Ma liste'}</Text>
        {kitchen?<Text style={ui.productName}>{acheter.length} à prendre</Text>:!empty&&<Pressable accessibilityRole="button" onPress={()=>router.push('/liste')} style={styles.button}>
          <Text style={ui.link}>Modifier</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Ajouter un produit" onPress={()=>router.push('/ajout')} style={styles.plus}>
          <Feather name="plus" color="white" size={23}/>
        </Pressable>
      </View>
      {!empty&&!kitchen&&<Progression total={lignes.length} remaining={acheter.length}/>}
      <Pressable accessibilityRole="button" onPress={()=>w.sharing?w.syncNow():router.push('/siri')}
        style={[ui.row,{minHeight:44}]}>
        <Feather name={w.sharing?'refresh-cw':'smartphone'} size={17} color={colors.accent}/>
        <Text style={[w.problem?ui.error:ui.link,{flex:1}]}>{!w.sharing?'Sur cet appareil · Partager avec le foyer':
          w.problem?'Synchronisation en attente · Réessayer':
          w.lastSync?'Foyer · Dernière synchro à '+new Date(w.lastSync).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):
          w.syncing?'Connexion au foyer…':'Synchroniser le foyer'}</Text>
        <Feather name="chevron-right" size={16} color={colors.accent}/>
      </Pressable>
      {!empty&&!kitchen&&<View style={ui.row}>
        {['À prendre','Déjà pris'].map((title,i)=><Pressable key={title} accessibilityRole="tab"
          accessibilityState={{selected:taken===!!i}} onPress={()=>setTaken(!!i)}
          style={[styles.button,{flex:1},taken===!!i&&styles.selected]}>
          <Text style={ui.link}>{title} · {i?lignes.length-acheter.length:acheter.length}</Text>
        </Pressable>)}
      </View>}
    </View>
    <View style={styles.body}>
      {!!(erreur||w.sauvegardeErreur)&&<Text style={ui.error}>{erreur||w.sauvegardeErreur}</Text>}
      {stale&&!loading&&<Text style={ui.error}>Une recette manque. Ouvre Modifier pour vérifier la liste.</Text>}
      {kitchen&&<Pressable accessibilityRole="button" onPress={()=>router.push('/siri')} style={{padding:18,gap:8,backgroundColor:colors.accent,borderRadius:18}}>
        <Text style={[ui.section,{color:'white'}]}>« Siri, ajoute du café dans Courses »</Text>
        {!!vocal&&<Text style={{color:'white',fontSize:17}}>Ajouté via Siri · {vocal.name}</Text>}
      </Pressable>}
      {kitchen&&meals.length>0&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>
        {meals.map(rec=><Pressable key={rec.id} accessibilityRole="button"
          onPress={()=>router.push({pathname:'/recettes/[id]',params:{id:rec.id}})}
          style={{width:265,padding:12,backgroundColor:colors.surface,borderRadius:18,flexDirection:'row',alignItems:'center',gap:12}}>
          <Photo recipe name={rec.name} url={rec.image_url} style={{width:56,height:56,borderRadius:12}}/>
          <View style={{flex:1}}><Text style={ui.detail}>Repas prévu · {w.selectedRecipes[rec.id]} pers.</Text>
            <Text style={ui.productName} numberOfLines={2}>{rec.name}</Text></View>
        </Pressable>)}
      </ScrollView>}
      {empty&&panes&&<View style={[styles.card,{padding:22,gap:16}]}>
        <Feather name="shopping-bag" size={34} color={colors.accent}/>
        <Text style={ui.section}>Ta liste est vide</Text>
        <Text style={ui.subtitle}>Ajoute un article à droite ou pars d’une recette pour retrouver ici les ingrédients par rayon.</Text>
        <Action onPress={()=>router.navigate('/recettes')}>Choisir un repas</Action>
        <Action secondary onPress={()=>router.push('/siri')}>Ajouter avec Siri</Action>
      </View>}
      {!panes&&!kitchen&&<>
        {empty&&<Text style={ui.section}>Ta liste est vide</Text>}
        {quick}
      </>}
      {!groups.length&&(!empty||kitchen)&&<Text style={ui.subtitle}>{loading?'Chargement…':taken?'Aucun produit coché.':lignes.length?'Tout est pris !':'Rien à prendre pour le moment.'}</Text>}
      <View style={styles.grid}>
        {groups.map(group=><View key={group.cle} style={{width:columns===3?'32%':columns===2?'49%':'100%',gap:8}}>
          <Text accessibilityRole="header" style={ui.section}>{group.label}  <Text style={ui.detail}>{group.items.length}</Text></Text>
          <View style={styles.card}>
            {group.items.map((l,i)=><View key={l.key} style={i>0&&styles.border}><View style={styles.line}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{checked:l.owned}}
              onPress={()=>{
                w.possederLigne(l.key,!l.owned);
                undo.proposer(l.owned?'Remis à prendre':'Produit coché',()=>w.possederLigne(l.key,l.owned));
              }} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,minHeight:kitchen?64:48}}>
              <Coche checked={taken}/>
              {(kitchen||width-left-right>410)&&<Photo name={l.name} url={p.produits.find(x=>x.id===l.product_id)?.image_url} style={{width:40,height:40}}/>}
              <View style={{flex:1}}>
                <Text style={[ui.productName,kitchen&&{fontSize:20},taken&&{textDecorationLine:'line-through'}]}>{l.name}</Text>
                {w.manques?.[l.key]?.groupLabel
                  ? <Text style={ui.detail}>Groupe « {w.manques[l.key].groupLabel} »</Text>
                  : (w.manques?.[l.key]?.source==='siri'||l.sources.some(x=>x.label==='Siri'))&&<Text style={ui.detail}>Ajouté via Siri</Text>}
                {l.aPreciser&&<Text style={ui.detail}>À préciser dans Modifier</Text>}
                {l.unit!=='unité'&&!l.aPreciser&&<Text style={ui.detail}>{l.unit}</Text>}
              </View>
              </Pressable>
              {kitchen||taken||l.aPreciser?<Text style={ui.productName}>× {l.totalQuantity}</Text>:
                <View style={ui.row}>
                  {[-1,1].map(d=><View key={d} style={{flexDirection:'row',alignItems:'center'}}>
                    {d===1&&<Text style={ui.productName}>{l.totalQuantity}</Text>}
                    <Pressable accessibilityRole="button" accessibilityLabel={(d===1?'Augmenter ':'Diminuer ')+l.name}
                      style={ui.iconButton} onPress={()=>change(l,d)}>
                      <Feather name={d===1?'plus':'minus'} size={19} color={colors.accent}/>
                    </Pressable>
                  </View>)}
                </View>}
            </View>
            {!taken&&l.key.startsWith('extra:')&&w.manques?.[l.key]&&
              <Pressable accessibilityRole="button" accessibilityLabel={'Associer '+l.name+' à un produit'}
                style={{minHeight:44,justifyContent:'center',paddingLeft:32}} onPress={()=>setLinkKey(l.key)}>
                <Text style={ui.link}>Associer à un produit</Text>
              </Pressable>}
            </View>)}
          </View>
        </View>)}
      </View>
      {kitchen?<Action secondary onPress={()=>router.dismissTo('/ma-liste')}>Modifier la liste</Action>:
        <Action secondary onPress={()=>router.push(empty?'/produits':'/liste')}>{empty?'Mes produits':'Quantités et envoi au drive'}</Action>}
    </View>
    </ScrollView>
    {panes&&<ScrollView keyboardShouldPersistTaps="handled" style={{flex:1,borderLeftWidth:1,borderColor:colors.border}} contentContainerStyle={styles.body}>
      {quick}
      {!empty&&<Action secondary onPress={()=>router.navigate('/recettes')}>Ajouter un repas</Action>}
    </ScrollView>}
    </View>
    {target&&<AssocierSiri visible nom={target.name} produits={p.produits} onFermer={()=>setLinkKey(null)}
      onNote={()=>{w.validerManque(target.key,target.totalQuantity);setLinkKey(null);}}
      onAssocie={id=>{
        const already=acheter.find(l=>l.product_id===id);
        w.validerManque(target.key,Math.max(target.totalQuantity,already?.totalQuantity??0),id);
        setLinkKey(null);
        void p.recharger();
      }}/>}
    {undo.toastPied}
  {kitchen&&<RetourDuo inset={false} onBack={()=>router.canGoBack()?router.back():router.replace('/')}/>}
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  header:{backgroundColor:colors.bg,paddingHorizontal:20,paddingTop:8,paddingBottom:6,gap:12},
  track:{backgroundColor:colors.accentSoft,height:7,borderRadius:6,overflow:'hidden'},
  body:{padding:20,paddingTop:12,gap:20},
  button:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:12,borderRadius:24},
  plus:{backgroundColor:colors.accent,width:44,height:44,borderRadius:22,justifyContent:'center',alignItems:'center'},
  selected:{backgroundColor:colors.accentSoft},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:20},
  card:{backgroundColor:colors.surface,borderRadius:20,paddingHorizontal:14},
  line:{flexDirection:'row',alignItems:'center',minHeight:60,paddingVertical:8,gap:10},
  border:{borderTopColor:colors.border,borderTopWidth:StyleSheet.hairlineWidth},
});
