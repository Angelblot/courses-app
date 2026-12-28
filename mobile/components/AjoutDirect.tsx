import { cleSiri, phrasesCatalogue } from '../lib/siri';
import { useMemo, useState } from 'react';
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
  const [notice,setNotice]=useState('');
  const groups=useMemo(()=>phrasesCatalogue(p.produits),[p.produits]);
  const existing=lignes.map(l=>normaliserNom(l.name));
  const frequent=suggestionsFrequentes(w.extrasFrequents??{},existing);
  const groupsToShow=[...groups.values()].filter(g=>g.items.length>1)
    .map(g=>({name:g.phrase,productId:undefined,count:0}));
  const options=[...groupsToShow,...frequent.filter(f=>(groups.get(cleSiri(f.name))?.items.length??0)<2)]
    .filter(f=>!groups.get(cleSiri(f.name))?.items.every(x=>lignes.some(l=>l.product_id===x.id&&!l.owned))).slice(0,6);
  for(const product of p.produits){
    if(options.length>=6)break;
    if(product.favorite&&!existing.includes(normaliserNom(product.name))&&!options.some(x=>x.productId===product.id))
      options.push({name:product.name,productId:product.id,count:0});
  }
  function add(raw:string,id?:string){
    const name=raw.trim(), key=normaliserNom(name);
    if(!name)return;
    setNotice('');
    const group=groups.get(cleSiri(name));
    if(group){
      const before=group.items.map(x=>({id:x.id,value:instantaneHabitude(w,x.id)}));
      const count=group.items.filter(x=>!lignes.some(l=>l.product_id===x.id&&!l.owned)).length;
      setText('');
      onAdded();
      if(!count){setNotice('Déjà dans la liste');return;}
      w.ajouterSelection(group,1);
      w.retenirExtra({name:group.phrase});
      undo.proposer(count===1?'1 référence ajoutée':count+' références ajoutées',
        ()=>before.forEach(x=>w.annulerHabituel(x.id,x.value)));
      return;
    }
    const matches=lignes.filter(l=>id?l.product_id===id:!!key&&normaliserNom(l.name)===key);
    const products=p.produits.filter(x=>id?x.id===id:!!key&&normaliserNom(x.name)===key);
    setText('');
    onAdded();
    if(matches.length===1&&!matches[0].owned&&!matches[0].aPreciser){
      increment(matches[0]);
      return;
    }
    if(matches.length){
      router.push({pathname:'/ajout',params:{name}});
      return;
    }
    const productId=products.length===1?products[0].id:undefined;
    if(productId){
      const before=instantaneHabitude(w,productId);
      w.ajouterProduitListe(productId,1,true,products[0].name);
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
      <TextInput value={text} onChangeText={v=>{setNotice('');setText(v);}} maxLength={100} style={[ui.input,{flex:1,minWidth:0}]}
        placeholder="Ajouter un produit…" accessibilityLabel="Nom du produit" returnKeyType="done" onSubmitEditing={()=>add(text)}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Ajouter à ma liste" disabled={!text.trim()}
        onPress={()=>add(text)} style={[ui.avatar,{width:46,height:46,opacity:text.trim()?1:0.48}]}>
        <Feather name="plus" color="white" size={22}/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Scanner un produit" style={ui.iconButton}
        onPress={()=>router.push('/scan?destination=liste&manque=1')}>
        <Feather name="maximize" color={colors.accent} size={22}/>
      </Pressable>
    </View>
    {!!notice&&<Text accessibilityLiveRegion="polite" style={ui.detail}>{notice}</Text>}
    {rows&&options.length>0&&<Text style={ui.detail}>Tes achats habituels</Text>}
    {!!options.length&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
      {options.map(o=>{
        const group=groups.get(cleSiri(o.name));
        const product=!group&&p.produits.find(x=>x.id===o.productId);

        const label=group&&group.items.length>1?o.name+' · '+group.items.length+' références':o.name;
        return <Pressable key={o.name+o.productId} accessibilityRole="button" accessibilityLabel={'Ajouter '+label}
        onPress={()=>add(o.name,o.productId)} style={{maxWidth:'100%',width:rows?'100%':undefined,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,minHeight:44,borderRadius:16,backgroundColor:rows?colors.bg:colors.accentSoft}}>
        {rows?<>{product&&product.image_url?<Photo name={product.name} url={product.image_url} style={{width:36,height:36}}/>:
            <Feather name={group?'layers':'package'} size={22} color={colors.accent}/>}
          <Text numberOfLines={2} style={[ui.productName,{flex:1,paddingVertical:8}]}>{label}</Text>
          <Feather name="plus-circle" size={22} color={colors.accent}/></>:<>
        <Feather name="plus" size={16} color={colors.accent}/><Text numberOfLines={2} style={[ui.link,{flexShrink:1}]}>{label}</Text>
        </>}
      </Pressable>})}
    </View>}
  </View>;
}
