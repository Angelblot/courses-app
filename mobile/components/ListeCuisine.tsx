import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useMaison } from '../contexts/useMaison';
import { RAYONS } from '../lib/rayons';
import { colors } from '../lib/theme';
import { twoPanes } from '../lib/duo';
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

export default function ListeCuisine(){
  const {w,p,lignes,acheter,loading,erreur,stale}=useMaison();
  const [taken,setTaken]=useState(false);
  const undo=useAnnulation();
  const {width,height,fontScale}=useWindowDimensions();
  const {left,right,top,bottom}=useSafeAreaInsets();
  const pinHeader=height-top-bottom>=480 && fontScale<1.4;
  const wide=twoPanes(width-left-right,height,fontScale);
  const groups=RAYONS.map(group=>({...group,items:lignes.filter(l=>l.rayon===group.cle && l.owned===taken)}))
    .filter(group=>group.items.length);
  const empty=!loading&&!erreur&&!lignes.length;
  return <SafeAreaView edges={['top','left','right']} style={ui.screen}>
    <ScrollView stickyHeaderIndices={pinHeader?[0]:[]}>
    <View style={styles.header}>
      <View style={[ui.sectionRow,{flexWrap:"wrap"}]}>
        <Text accessibilityRole="header" style={[ui.title,{flex:1}]}>Ma liste</Text>
        {!empty&&<Pressable accessibilityRole="button" onPress={()=>router.push('/liste')} style={styles.button}>
          <Text style={ui.link}>Modifier</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Ajouter un produit" onPress={()=>router.push('/ajout')} style={styles.plus}>
          <Feather name="plus" color="white" size={23}/>
        </Pressable>
      </View>
      {!empty&&<Progression total={lignes.length} remaining={acheter.length}/>}
      {w.sharing&&w.problem&&<Text style={ui.error}>Partage en attente · Liste locale</Text>}
      {!empty&&<View style={ui.row}>
        {['À prendre','Déjà pris'].map((title,i)=><Pressable key={title} accessibilityRole="tab"
          accessibilityState={{selected:taken===!!i}} onPress={()=>setTaken(!!i)}
          style={[styles.button,{flex:1},taken===!!i&&styles.selected]}>
          <Text style={ui.link}>{title}</Text>
        </Pressable>)}
      </View>}
    </View>
    <View style={styles.body}>
      {!!(erreur||w.sauvegardeErreur)&&<Text style={ui.error}>{erreur||w.sauvegardeErreur}</Text>}
      {stale&&!loading&&<Text style={ui.error}>Une recette manque. Ouvre Modifier pour vérifier la liste.</Text>}
      {empty?<View style={[styles.card,styles.empty]}>
        <Feather name="shopping-bag" size={32} color={colors.accent}/>
        <Text style={ui.section}>Ta liste est vide</Text>
        <Action onPress={()=>router.push('/ajout')}>Ajouter un produit</Action>
        <Action secondary onPress={()=>router.push('/favoris')}>Mes produits</Action>
      </View>:!groups.length&&<Text style={ui.subtitle}>{loading?'Chargement…':taken?'Aucun produit coché.':lignes.length?'Tout est pris !':'Ajoute ton premier produit.'}</Text>}
      {!!groups.length&&<View style={styles.grid}>
        {groups.map(group=><View key={group.cle} style={{width:wide?'49%':'100%',gap:8}}>
          <Text accessibilityRole="header" style={ui.section}>{group.label}  <Text style={ui.detail}>{group.items.length}</Text></Text>
          <View style={styles.card}>
            {group.items.map((l,i)=><Pressable key={l.key} accessibilityRole="checkbox" accessibilityState={{checked:l.owned}}
              onPress={()=>{
                w.possederLigne(l.key,!l.owned);
                undo.proposer(l.owned?'Remis à prendre':'Produit coché',()=>w.possederLigne(l.key,l.owned));
              }} style={[styles.line,i>0&&styles.border]}>
              <Feather name={taken?'check-circle':'circle'} size={24} color={colors.accent}/>
              <Photo name={l.name} url={p.produits.find(x=>x.id===l.product_id)?.image_url} style={{width:40,height:40}}/>
              <View style={{flex:1}}>
                <Text style={[ui.productName,taken&&{textDecorationLine:'line-through'}]}>{l.name}</Text>
                {(w.manques?.[l.key]?.source==='siri'||l.sources.some(x=>x.label==='Siri'))&&<Text style={ui.detail}>Ajouté via Siri</Text>}
                {l.aPreciser&&<Text style={ui.detail}>À préciser dans Modifier</Text>}
              </View>
              <Text style={[ui.detail,{maxWidth:'30%'}]}>{l.totalQuantity} {l.unit}</Text>
            </Pressable>)}
          </View>
        </View>)}
      </View>}
      {!empty&&<Action secondary onPress={()=>router.push('/liste')}>Quantités et envoi au drive</Action>}
    </View>
    </ScrollView>
    {undo.toast}
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  empty:{maxWidth:440,width:'100%',alignSelf:'center',paddingVertical:24,gap:16},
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
