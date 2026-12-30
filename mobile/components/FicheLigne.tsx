import {useState} from 'react';
import {Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useWizard} from '../contexts/WizardContext';
import {contenance,provenances} from '../lib/ecran-liste';
import type {LigneMaison} from '../lib/liste-maison';
import {manquesDuBrouillon} from '../lib/session-courses';
import type {NomIcone} from '../lib/glyphes';
import {colors} from '../lib/theme';
import type {Product} from '../stores/products';
import {Stepper} from './design';
import {Icone} from './design/Icone';
import {Text} from './design/Text';
import {Feuille} from './Feuille';
import {Action,Photo,ui,type useAnnulation} from './MaisonUI';
import {ProductSuggestions,productSuggestion} from './ProductSuggestions';

/** La feuille d'une ligne : ce qui se règle sans quitter la liste. Elle se ferme quand la ligne disparaît. */
export function FicheLigne({ligne,produit,icone,onFermer,onSuivre,undo}:{
  ligne?:LigneMaison;
  produit?:Product;
  /** Sans photo, la même icône que dans la liste. */
  icone?:NomIcone;
  onFermer:()=>void;
  /** Un autre produit change la clé de la ligne : la feuille la suit. */
  onSuivre:(key:string)=>void;
  undo:ReturnType<typeof useAnnulation>;
}){
  const w=useWizard(),{bottom}=useSafeAreaInsets();
  // Le temps de redescendre, la feuille garde ce qu'elle montrait.
  const [montree,setMontree]=useState({ligne,produit,icone});
  if(ligne&&(ligne!==montree.ligne||produit!==montree.produit||icone!==montree.icone))setMontree({ligne,produit,icone});
  const {ligne:l,produit:p,icone:signe}=ligne?{ligne,produit,icone}:montree;
  if(!l)return null;

  const cle=l.quantityKey??l.key,articles=Math.ceil(l.totalQuantity),origines=provenances(l,manquesDuBrouillon(w));
  const autres=l.candidats.filter(c=>c.id!==l.product_id);
  // Pendant la descente, un second toucher agirait sur une ligne déjà réglée.
  function regler(n:number){if(ligne)w.modifierLigne(cle,n);}
  function choisir(id:string){
    // Retoucher le produit en place ne remet pas à acheter une ligne prise.
    if(!ligne?.choixKey||id===ligne.product_id)return;
    w.choisirProduit(ligne.choixKey,id);
    onSuivre(`produit:${id}`);
  }
  function retirer(l:LigneMaison){
    if(!ligne)return;
    const avant=w.ligneQuantites[l.key];
    w.modifierLigne(l.key,0);
    undo.proposer(`${l.name} retiré de ta liste`,()=>w.restaurerLigne(l.key,avant));
    onFermer();
  }
  function posseder(l:LigneMaison){
    if(!ligne)return;
    w.possederLigne(l.key,!l.owned);
    undo.proposer(l.owned?`${l.name} remis à acheter`:`${l.name} : déjà chez moi`,()=>w.possederLigne(l.key,l.owned));
    onFermer();
  }
  return <Feuille visible={!!ligne} nom={l.name} onFermer={onFermer}>
    <ScrollView accessibilityViewIsModal onAccessibilityEscape={onFermer} style={s.panneau}
      contentContainerStyle={{padding:20,paddingBottom:20+bottom,gap:18}}>
      <View style={s.entete}>
        <Photo name={l.name} url={p?.image_url} icone={signe} style={s.photo}/>
        <View style={{flex:1}}>
          <Text accessibilityRole="header" style={s.nom}>{l.name}</Text>
          {!!(p?.brand||contenance(p))&&<Text style={ui.detail}>{[p?.brand,contenance(p)].filter(Boolean).join(', ')}</Text>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onFermer} style={[ui.iconButton,{alignSelf:'flex-start'}]}>
          <Icone nom="fermer" size={22}/>
        </Pressable>
      </View>
      <View style={[ui.sectionRow,{flexWrap:'wrap'}]}>
        <Text style={ui.productName}>Quantité{l.unit!=='unité'&&!l.aPreciser&&!!l.product_id?` (${l.unit})`:''}</Text>
        <Stepper label={l.name} value={l.totalQuantity} min={0} max={999}
          onChange={n=>n>0?regler(n):retirer(l)}/>
      </View>
      {l.aPreciser&&<View style={[ui.notice,{gap:12,backgroundColor:colors.attentionSoft}]}>
        <Text style={s.alerte}>Conditionnement à préciser : {l.besoin}. Indique le nombre d’articles à acheter, puis confirme.</Text>
        <Action secondary onPress={()=>regler(l.totalQuantity)}>Confirmer {articles} article{articles>1?'s':''}</Action>
      </View>}
      {origines.length>0&&<View style={{gap:2}}>
        <Text accessibilityRole="header" style={ui.productName}>Pourquoi dans ta liste</Text>
        {origines.map((o,i)=><Text key={i} style={ui.subtitle}>{o}</Text>)}
      </View>}
      {!!l.choixKey&&(autres.length>0?<View style={{gap:4}}>
        <Text accessibilityRole="header" style={ui.productName}>Changer de produit</Text>
        {/* Sans appui long ici : l'aperçu s'ouvrirait derrière la feuille. */}
        <ProductSuggestions items={l.candidats.map(c=>({...productSuggestion(c),produitId:undefined}))} selectedId={l.product_id}
          onSelect={choisir}/>
      </View>:!l.product_id&&<Text style={ui.detail}>Aucun produit associé. Scanne ce produit pour le retrouver dans ton catalogue.</Text>)}
      <View style={{gap:8}}>
        <Action secondary onPress={()=>posseder(l)}>{l.owned?'Remettre à acheter':'Déjà chez moi'}</Action>
        <Pressable accessibilityRole="button" onPress={()=>retirer(l)} style={({pressed})=>[s.retirer,pressed&&{opacity:.7}]}>
          <Icone nom="corbeille" color={colors.danger}/><Text style={[ui.link,{color:colors.danger}]}>Retirer de la liste</Text>
        </Pressable>
      </View>
    </ScrollView>
  </Feuille>;
}

const s=StyleSheet.create({
  panneau:{width:'100%',maxWidth:640,alignSelf:'center',backgroundColor:colors.surface,borderTopLeftRadius:24,borderTopRightRadius:24},
  entete:{flexDirection:'row',alignItems:'center',gap:14},
  photo:{width:84,height:84,borderRadius:14},
  nom:{fontSize:20,lineHeight:25,fontWeight:'700',letterSpacing:-.4,color:colors.text},
  alerte:{fontSize:14,lineHeight:20,color:colors.attentionText},
  retirer:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
});
