import {PaneBackground} from './design/PaneBackground';
import {ds,IconButton,Stepper,useLayout} from './design';
import { AssocierSiri } from './AssocierSiri';
import { Coche } from './Coche';
import {Listes} from './Listes';
import {estimate} from '../lib/drive';
import {useDerniersPrix} from '../stores/historique';
import { useState } from 'react';
import { Text } from './design/Text';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {useWizard} from '../contexts/WizardContext';
import { useMaison } from '../contexts/useMaison';
import { RAYONS } from '../lib/rayons';
import { colors } from '../lib/theme';

import { AjoutDirect } from "./AjoutDirect";
import { Action, ui, useAnnulation } from './MaisonUI';

export function Progression({ total, remaining }: { total: number; remaining: number }) {
  const taken = total - remaining;
  return <View style={{gap:10}}>
    <View style={ui.sectionRow}>
      <Text style={ui.productName}>{remaining} à acheter</Text>
      <Text style={ui.detail}>{taken} sur {total} pris</Text>
    </View>
    <View style={styles.track}><View style={{height:7,backgroundColor:colors.accent,width:total ? `${100*taken/total}%` : 0}}/></View>
  </View>;
}

export default function ListeCuisine(){
  const w=useWizard();
  return <Contents key={w.activeList??'main'}/>;
}

function Contents(){
  const maison=useMaison();
  const {w,p,lignes,acheter,loading,erreur,stale}=maison;
  const {prix}=useDerniersPrix();
  const total=estimate(acheter,prix);
  const [taken,setTaken]=useState(false);
  const undo=useAnnulation();
  const [linkKey,setLinkKey]=useState<string|null>(null);
  const target=lignes.find(l=>l.key===linkKey);
  const {width,height,fontScale}=useWindowDimensions();
  const {left,right,top,bottom}=useSafeAreaInsets();
  const pinHeader=height-top-bottom>=480 && fontScale<1.4;
  const {panes,gutter,gap}=useLayout();
  const byGroup=new Map<string,typeof lignes>();
  for(const l of acheter){
    const label=w.manques?.[l.key]?.groupLabel;
    if(label)byGroup.set(label,[...byGroup.get(label)??[],l]);
  }
  const groups=[
    ...Array.from(byGroup,([label,items])=>({label,items,cle:'groupe:'+label})),
    ...RAYONS.map(group=>({...group,items:acheter.filter(l=>l.rayon===group.cle&&!w.manques?.[l.key]?.groupLabel)}))
  ].filter(group=>group.items.length);
  const basket=lignes.filter(l=>l.owned);
  if(taken&&basket.length)groups.push({...RAYONS[0],items:basket,label:'Dans le panier',cle:'panier'});
  const empty=!loading&&!erreur&&!lignes.length;
  function change(l:typeof lignes[number],delta:number){
    const next=Math.max(0,Math.ceil(l.totalQuantity)+delta);
    const key=next ? l.quantityKey??l.key : l.key;
    const previous=w.ligneQuantites[key];
    w.modifierLigne(key,next);
    undo.proposer(l.name+(next?' · quantité modifiée':' retiré'),()=>w.restaurerLigne(key,previous));
  }

  const quick=<AjoutDirect rows={!!panes} onAdded={()=>setTaken(false)} maison={maison} undo={undo} increment={l=>change(l,1)}/>;
  return <SafeAreaView edges={['top','left','right']} style={ui.screen}>
    <PaneBackground/>
    <View style={{flex:1,flexDirection:'row'}}>
    <View style={panes?{width:panes.first}:{flex:1}}>
    <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" stickyHeaderIndices={pinHeader?[0]:[]}>
    <View style={[styles.header,{paddingHorizontal:gutter}]}>
      <View style={[ui.sectionRow,{flexWrap:"wrap"}]}>
        <Listes/>
        <IconButton icon="plus" label="Ajouter un produit" onPress={()=>router.push('/ajout')}/>
      </View>
      {!empty&&<Progression total={lignes.length} remaining={acheter.length}/>}
      {(!w.sharing||w.problem)&&<Pressable accessibilityRole="button" onPress={()=>w.sharing?w.syncNow():router.push('/siri')}
        style={[ui.row,{minHeight:44}]}>
        <Feather name={w.sharing?'refresh-cw':'smartphone'} size={17} color={colors.accent}/>
        <Text style={[w.problem?ui.error:ui.link,{flex:1}]}>{w.sharing?'Synchronisation en attente · Réessayer'+(w.lastSync?' · Dernière lecture '+new Date(w.lastSync).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''):
          w.problem?'Connexion au foyer en attente':'Liste locale · Partager avec le foyer'}</Text>
        <Feather name="chevron-right" size={16} color={colors.accent}/>
      </Pressable>}
    </View>
    <View style={[styles.body,{paddingHorizontal:gutter,gap}]}>
      {!!(erreur||w.sauvegardeErreur)&&<Text style={ui.error}>{erreur||w.sauvegardeErreur}</Text>}
      {stale&&!loading&&<Text style={ui.error}>Une recette manque. Ouvre Modifier pour vérifier la liste.</Text>}
      {empty&&panes&&<View style={[styles.card,{padding:22,gap:16}]}>
        <Feather name="shopping-bag" size={34} color={colors.accent}/>
        <Text style={ui.section}>Ta liste est vide</Text>
        <Text style={ui.subtitle}>Ajoute un article à droite ou pars d’une recette pour retrouver ici les ingrédients par rayon.</Text>
        <Action onPress={()=>router.navigate('/recettes')}>Choisir un repas</Action>
        <Action secondary onPress={()=>router.push('/siri')}>Ajouter avec Siri</Action>
      </View>}
      {!panes&&empty&&<>
        {empty&&<Text style={ui.section}>Ta liste est vide</Text>}
        {quick}
      </>}
      {!groups.length&&!empty&&<Text style={ui.subtitle}>{loading?'Chargement…':lignes.length?'Tout est pris !':'Rien à prendre pour le moment.'}</Text>}
      <View style={styles.grid}>
        {groups.map(group=><View key={group.cle} style={{width:'100%',gap:8}}>
          <Text accessibilityRole="header" style={ui.section}>{group.label}  <Text style={ui.detail}>{group.items.length}</Text></Text>
          <View style={styles.card}>
            {group.items.map((l,i)=><View key={l.key} style={i>0&&styles.border}><View style={styles.line}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{checked:l.owned}}
              onPress={()=>{
                w.possederLigne(l.key,!l.owned);
                undo.proposer(l.owned?'Remis à prendre':'Produit coché',()=>w.possederLigne(l.key,l.owned));
              }} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}>
              <Coche checked={l.owned}/>
              <View style={{flex:1}}>
                <Text style={[ui.productName,l.owned&&{textDecorationLine:'line-through'}]}>{l.name}</Text>
                {l.owned&&w.manques?.[l.key]?.groupLabel
                  ? <Text style={ui.detail}>Groupe « {w.manques[l.key].groupLabel} »</Text>
                  : (w.manques?.[l.key]?.source==='siri'||l.sources.some(x=>x.label==='Siri'))&&<Text style={ui.detail}>Ajouté via Siri</Text>}
                {l.aPreciser&&<Text style={ui.detail}>À préciser dans Modifier</Text>}
                {l.unit!=='unité'&&!l.aPreciser&&<Text style={ui.detail}>{l.unit}</Text>}
              </View>
              </Pressable>
              {l.owned||l.aPreciser?<Text style={ui.productName}>× {l.totalQuantity}</Text>:
                <Stepper value={l.totalQuantity} min={0} max={999} label={l.name} onChange={next=>change(l,next-l.totalQuantity)}/>}
            </View>
            {!l.owned&&l.key.startsWith('extra:')&&w.manques?.[l.key]&&
              <Pressable accessibilityRole="button" accessibilityLabel={'Associer '+l.name+' à un produit'}
                style={{minHeight:44,justifyContent:'center',paddingLeft:32}} onPress={()=>setLinkKey(l.key)}>
                <Text style={ui.link}>Associer à un produit</Text>
              </Pressable>}
            </View>)}
          </View>
        </View>)}
      </View>
      {basket.length>0&&<Action secondary onPress={()=>setTaken(!taken)}>{taken?'Masquer les articles cochés':'Dans le panier · '+basket.length}</Action>}
      {!empty&&<Action secondary onPress={()=>router.push('/liste')}>Modifier et vérifier la liste</Action>}
      <Action secondary onPress={()=>router.navigate('/favoris')}>Mes produits</Action>
    </View>
    </ScrollView>
    {!!(acheter.length||w.order)&&<View style={{paddingHorizontal:gutter,paddingVertical:10,gap:8,flexDirection:fontScale>1.2||(panes?.first??width-left-right)<360?'column':'row',alignItems:'center',justifyContent:'space-between'}}>
      {!!total.count&&<View><Text style={ui.detail}>Estimation{total.count!==acheter.length?' '+total.count+'/'+acheter.length:''}</Text><Text style={ds.subtitle}>{total.amount}</Text></View>}
      <View style={total.count&&fontScale<=1.2&&(panes?.first??width-left-right)>=360?{flexShrink:1}:{width:'100%'}}>
        <Action onPress={()=>router.navigate('/drive')}>{w.order?'Suivre mon drive':'Préparer le drive  →'}</Action>
      </View>
    </View>}
    </View>
    {panes&&<View style={ds.pane}><ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{padding:gutter,gap}}>
      {quick}
    </ScrollView>
    <View style={{paddingHorizontal:gutter,paddingVertical:10}}>
      <Action secondary onPress={()=>router.push('/scan?destination=liste&manque=1')}>Scanner un produit</Action>
    </View></View>}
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

  </SafeAreaView>;
}

const styles=StyleSheet.create({
  header:{backgroundColor:colors.bg,paddingHorizontal:20,paddingTop:8,paddingBottom:6,gap:12},
  track:{backgroundColor:colors.accentSoft,height:7,borderRadius:6,overflow:'hidden'},
  body:{padding:20,paddingTop:12,gap:20},
  button:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:12,borderRadius:24},
  plus:{backgroundColor:colors.accent,width:44,height:44,borderRadius:22,justifyContent:'center',alignItems:'center'},
  selected:{backgroundColor:colors.accentSoft},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:13},
  card:{backgroundColor:colors.surface,borderRadius:20,paddingHorizontal:14},
  line:{flexDirection:'row',alignItems:'center',minHeight:60,paddingVertical:6,gap:10},
  border:{borderTopColor:colors.border,borderTopWidth:StyleSheet.hairlineWidth},
});
