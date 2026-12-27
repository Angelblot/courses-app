import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { useMaison } from '../contexts/useMaison';
import { instantaneHabitude, normaliserNom } from '../lib/session-courses';
import { suggestionsFrequentes } from '../lib/extras-frequents';
import { colors } from '../lib/theme';
import { Photo, ui, type useAnnulation } from './MaisonUI';

export function AjoutDirect({maison,undo,increment,onAdded,rows=false}:{
  rows?:boolean;
  onAdded:()=>void;
  maison:ReturnType<typeof useMaison>;
  undo:ReturnType<typeof useAnnulation>;
  increment:(line:ReturnType<typeof useMaison>['lignes'][number])=>void;
}) {
  const {w,p,lignes}=maison;
  const [text,setText]=useState('');
  const existing=lignes.map(l=>normaliserNom(l.name));
  const options=suggestionsFrequentes(w.extrasFrequents??{},existing);
  for(const product of p.produits){
    if(options.length>=6)break;
    if(product.favorite&&!existing.includes(normaliserNom(product.name))&&!options.some(x=>x.productId===product.id))
      options.push({name:product.name,productId:product.id,count:0});
  }
  function add(raw:string,id?:string){
    const name=raw.trim(), key=normaliserNom(name);
    if(!name||maison.loading)return;
    const matches=lignes.filter(l=>id?l.product_id===id:!!key&&normaliserNom(l.name)===key);
    const products=p.produits.filter(x=>id?x.id===id:!!key&&normaliserNom(x.name)===key);
    setText('');
    onAdded();
    if(matches.length===1&&!matches[0].owned&&!matches[0].aPreciser){
      increment(matches[0]);
      return;
    }
    if(matches.length||products.length>1){
      router.push({pathname:'/ajout',params:{name}});
      return;
    }
    const productId=products[0]?.id;
    if(productId){
      const before=instantaneHabitude(w,productId);
      w.ajouterProduitListe(productId,1,true);
      undo.proposer(name+' ajouté',()=>w.annulerHabituel(productId,before));
    }else{
      const extra=w.ajouterExtra({name,quantity:1,unit:'unité',rayon:'autre'},true);
      undo.proposer(name+' ajouté',()=>w.retirerExtra(extra));
    }
    w.retenirExtra({name,productId});
  }
  return <View style={{gap:12,backgroundColor:'white',padding:14,borderRadius:20}}>
    <Text style={ui.section}>Ajout rapide</Text>
    <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
      <TextInput value={text} onChangeText={setText} maxLength={100} style={[ui.input,{flex:1,minWidth:0}]}
        placeholder="Ajouter un produit…" accessibilityLabel="Nom du produit" returnKeyType="done" onSubmitEditing={()=>add(text)}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Ajouter à ma liste" disabled={!text.trim()||maison.loading}
        onPress={()=>add(text)} style={[ui.avatar,{width:46,height:46,opacity:text.trim()?1:0.48}]}>
        <Feather name="plus" color="white" size={22}/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Scanner un produit" style={ui.iconButton}
        onPress={()=>router.push('/scan?destination=liste&manque=1')}>
        <Feather name="maximize" color={colors.accent} size={22}/>
      </Pressable>
    </View>
    {rows&&options.length>0&&<Text style={ui.detail}>Tes achats habituels</Text>}
    {!!options.length&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
      {options.map(o=><Pressable key={o.name+o.productId} accessibilityRole="button" accessibilityLabel={'Ajouter '+o.name}
        onPress={()=>add(o.name,o.productId)} style={{maxWidth:'100%',width:rows?'100%':undefined,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,minHeight:44,borderRadius:16,backgroundColor:rows?colors.bg:colors.accentSoft}}>
        {rows?<><Photo name={o.name} url={p.produits.find(x=>x.id===o.productId)?.image_url} style={{width:36,height:36}}/>
          <Text numberOfLines={2} style={[ui.productName,{flex:1,paddingVertical:8}]}>{o.name}</Text>
          <Feather name="plus-circle" size={22} color={colors.accent}/></>:<>
        <Feather name="plus" size={16} color={colors.accent}/><Text numberOfLines={2} style={[ui.link,{flexShrink:1}]}>{o.name}</Text>
        </>}
      </Pressable>)}
    </View>}
  </View>;
}
