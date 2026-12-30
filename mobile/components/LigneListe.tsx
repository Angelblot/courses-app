import {StyleSheet,View,useWindowDimensions} from 'react-native';
import {detailLigne,quantiteLisible} from '../lib/ecran-liste';
import {GLYPHES,type NomIcone} from '../lib/glyphes';
import type {LigneMaison} from '../lib/liste-maison';
import {colors} from '../lib/theme';
import type {Libelle} from '../lib/ticket';
import type {Product} from '../stores/products';
import {ArticleSwipe} from './ArticleSwipe';
import {Icone} from './design/Icone';
import {Text} from './design/Text';
import {appuiLongFiche} from './FicheAppuiLong';
import {Photo,ui} from './MaisonUI';

/** Une note libre qui attend son produit. Une fois prise, il n'y a plus rien à choisir. */
export const aChoisir=(l:LigneMaison)=>l.key.startsWith('extra:')&&!l.owned;

/** Une ligne de la liste. Dans un groupe Siri, la section dit déjà « Café » : la ligne porte le nom de sa fiche. */
export function LigneListe({ligne:l,libelle,groupe,produit,onOuvrir,onAssocier,onPris}:{
  ligne:LigneMaison;libelle:Libelle;groupe:boolean;
  /** La fiche du catalogue : sa photo, sa marque, son aperçu. */
  produit?:Product;
  onOuvrir:()=>void;onAssocier:()=>void;onPris:(pris:boolean)=>void;
}){
  const grand=useWindowDimensions().fontScale>1.3;
  const note=aChoisir(l),titre=groupe?l.name:libelle.nom,quantite=quantiteLisible(l);
  const alerte=note?'Choisir le produit':l.aPreciser?'Conditionnement à préciser':'';
  const detail=alerte||detailLigne(l,titre,produit);
  const icone=libelle.icone in GLYPHES?libelle.icone as NomIcone:'autre';
  return <ArticleSwipe label={[titre,detail,`quantité ${quantite}`,l.owned&&'pris'].filter(Boolean).join(', ')}
    checked={l.owned} onChange={onPris} onOuvrir={note?onAssocier:onOuvrir} appui={appuiLongFiche(produit)}>
    {note?<View style={[s.photo,s.recherche]}><Icone nom="recherche" size={22} color={colors.attentionText}/></View>
      :<Photo name={l.name} url={produit?.image_url} icone={icone} style={s.photo}/>}
    <View style={{flex:1}}>
      <Text numberOfLines={grand?undefined:groupe?3:2} style={[s.titre,l.owned&&s.pris]}>{titre}</Text>
      {!!detail&&<Text numberOfLines={grand?3:1} style={[s.detail,!!alerte&&{color:colors.attentionText}]}>{detail}</Text>}
    </View>
    {(!note||l.totalQuantity>1)&&<Text style={s.quantite}>{quantite}</Text>}
    {note&&<Icone nom="chevron" color={colors.attentionText}/>}
  </ArticleSwipe>;
}

const s=StyleSheet.create({
  photo:{width:50,height:50,borderRadius:10},
  recherche:{alignItems:'center',justifyContent:'center',backgroundColor:colors.attentionSoft},
  titre:{...ui.productName,fontSize:17,lineHeight:23},
  detail:{...ui.detail,marginTop:0},
  pris:{textDecorationLine:'line-through',color:colors.textMuted},
  quantite:{fontSize:15,fontWeight:'600',color:colors.textMuted,fontVariant:['tabular-nums']},
});
