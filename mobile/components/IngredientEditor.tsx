import {PaneScroll} from './design/PaneScroll';
import {useState} from 'react';
import {Keyboard,Pressable,TextInput,View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {SelecteurIngredient,type ChoixIngredient} from './SelecteurIngredient';
import {Action,Photo,ui} from './MaisonUI';
import {ds,IconButton,Section} from './design';
import {Text} from './design/Text';
import {colors} from '../lib/theme';
import {UNITES,type IngredientBrouillon} from '../lib/recette-brouillon';
import {totalForPeople} from '../lib/portions';
import type {Product} from '../stores/products';

export type Row=IngredientBrouillon & {key:number;id:string};

export function IngredientEditor({row,parts,products,close,apply,remove}:{
  row?:Row;parts:number;products:Product[];close:()=>void;
  apply:(next:IngredientBrouillon)=>void;remove:()=>void;
}){
  const [item,setItem]=useState<ChoixIngredient|undefined>(row);
  const [search,setSearch]=useState(!row);
  const [unit,setUnit]=useState(row?.unit??'unité');
  const [amount,setAmount]=useState(row?totalForPeople(String(row.quantity_per_serving),parts):'');
  const [error,setError]=useState(false);
  const product=products.find(p=>p.id===item?.product_id);
  const units=Array.from(new Set([...UNITES,unit]));
  if(search||!item)return <SelecteurIngredient embedded titre={item?'Remplacer l’ingrédient':'Ajouter un ingrédient'}
    verbe="Choisir" onFermer={()=>item?setSearch(false):close()} onChoisir={choice=>{
      Keyboard.dismiss();
      if(!item)setUnit(choice.unit);
      setItem(choice);
      setSearch(false);
    }}/>;
  function confirm(){
    const total=Number(amount.trim().replace(',','.'));
    if(!item||!Number.isFinite(total)||total<=0){setError(true);return;}
    // Une simple correction de nom doit préserver la précision initiale.
    const unchanged=row&&amount===totalForPeople(String(row.quantity_per_serving),parts);
    apply({...item,unit,quantity_per_serving:unchanged?row.quantity_per_serving:total/parts});
  }
  return <PaneScroll keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    automaticallyAdjustKeyboardInsets={false} contentContainerStyle={{paddingVertical:18,gap:16}}>
    <View style={ds.section}>
      <Text style={[ds.subtitle,{flex:1}]}>{row?'Modifier l’ingrédient':'Nouvel ingrédient'}</Text>
      <IconButton label="Annuler les changements" icon="x" onPress={close}/>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Remplacer l’ingrédient" style={ds.row}
      onPress={()=>{Keyboard.dismiss();setSearch(true);}}>
      <Photo name={item.name} url={product?.image_url} style={{width:54,height:54}}/>
      <View style={{flex:1,gap:5}}><Text style={ds.name}>{item.name}</Text><Text style={ui.link}>Changer de produit</Text></View>
      <Feather name="repeat" color={colors.accent} size={19}/>
    </Pressable>
    <View style={{gap:8}}>
      <Text style={ds.name}>Quantité pour {parts} personne{parts>1?'s':''}</Text>
      <View style={[ds.input,ui.row,{paddingVertical:0}]}>
        <TextInput value={amount} onChangeText={v=>{setAmount(v);setError(false);}} placeholder="Ex. 250"
          accessibilityLabel="Quantité totale" keyboardType="decimal-pad" maxLength={14}
          style={{flex:1,minWidth:0,fontSize:21,color:colors.text,minHeight:52}}/>
        <Text style={ui.link}>{unit}</Text>
        <IconButton label="Masquer le clavier" icon="chevron-down" onPress={Keyboard.dismiss}/>
      </View>
      {error&&<Text accessibilityLiveRegion="assertive" style={ui.error}>Indique une quantité supérieure à zéro.</Text>}
    </View>
    <Section title="Unité"/>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
      {units.map(u=><Pressable key={u} accessibilityRole="button" accessibilityState={{selected:u===unit}}
        onPress={()=>{Keyboard.dismiss();setUnit(u);}}
        style={{minWidth:46,minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:13,
          borderRadius:14,backgroundColor:u===unit?colors.accent:colors.surface}}>
        <Text style={[ui.link,u===unit&&{color:'white'}]}>{u}</Text>
      </Pressable>)}
    </View>
    <Action onPress={confirm}>{row?'Valider les changements':'Ajouter à la recette'}</Action>
    {row&&<Pressable accessibilityRole="button" onPress={remove} style={[ui.row,{minHeight:44,justifyContent:'center'}]}>
      <Feather name="trash-2" size={17} color={colors.danger}/><Text style={[ui.link,{color:colors.danger}]}>Retirer cet ingrédient</Text>
    </Pressable>}
  </PaneScroll>;
}
