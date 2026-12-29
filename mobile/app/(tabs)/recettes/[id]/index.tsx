import {recipeFrame} from '../../../../lib/duo';
import {IconButton,ds} from '../../../../components/design';
import { Coche } from '../../../../components/Coche';
import { RetourDuo } from '../../../../components/RetourDuo';
import { mealDelta, pantryKey, produitIngredient } from '../../../../lib/liste-maison';
import { usePersonnesFoyer } from '../../../../stores/foyer';
import { useCallback, useEffect, useState } from 'react';
import { Text } from '../../../../components/design/Text';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Action, Photo, ui } from '../../../../components/MaisonUI';
import { appuiLongFiche } from '../../../../components/FicheAppuiLong';
import { Portions, rs } from '../../../../components/RecipeUI';
import { SelecteurIngredient, type ChoixIngredient } from '../../../../components/SelecteurIngredient';
import { useRecipes, type Recipe, useRecette, supprimerRecette, rattacherIngredient } from '../../../../stores/recipes';
import { useProducts } from '../../../../stores/products';
import { useWizard } from '../../../../contexts/WizardContext';
import { quantitePourParts } from '../../../../lib/recettes-affichage';
import { ReperesRecette } from '../../../../components/ReperesRecette';
import { formatIngredientQty } from '../../../../lib/unites';
import { colors } from '../../../../lib/theme';

export default function DetailRecette() {
  const {id}=useLocalSearchParams<{id:string}>();
  const {recettes}=useRecipes();
  return <FicheRecette id={id} recipes={recettes}/>;
}

export function FicheRecette({id,close,split,recipes}:{id:string;recipes:Recipe[];close?:()=>void;split?:boolean}) {
  const {depuis}=useLocalSearchParams<{id:string;depuis?:string}>(), router=useRouter();
  // Ouverte depuis l'accueil : on y revient, et l'onglet Recettes retrouve sa liste.
  const retour=()=>{if(close)return close();if(depuis==='accueil'){router.dismissTo('/recettes');router.navigate('/');}else if(router.canGoBack())router.back();else router.replace('/recettes');};
  const {recette,chargement,erreur,recharger}=useRecette(id), {produits}=useProducts(), w=useWizard();
  const personnesFoyer=usePersonnesFoyer();
  const [parts,setParts]=useState<number|null>(null),[avis,setAvis]=useState('');
  const [erreurAction,setErreurAction]=useState(''),[suppression,setSuppression]=useState(false),[busy,setBusy]=useState(false);
  const [cible,setCible]=useState<{id:string;nom:string}|null>(null);
  const [stock,setStock]=useState<Record<string,boolean>>({});
  useEffect(()=>{setStock({});setParts(null);setAvis('');setErreurAction('');},[id]);
  useFocusEffect(useCallback(()=>{recharger();},[recharger]));
  async function rattacher(choix:ChoixIngredient) {
    if(!cible)return;
    const ing=cible;setCible(null);setErreurAction('');
    const r=await rattacherIngredient(ing.id,choix.product_id,choix.rayon);
    if(r.ok)recharger();else setErreurAction(r.erreur??'Impossible de choisir ce produit. Réessaie.');
  }
  async function supprimer() {
    if(busy||!recette)return;setBusy(true);
    try {
      const r=await supprimerRecette(recette.id);
      if(r.ok){setSuppression(false);if(w.selectedRecipes[recette.id])w.toggleRecette(recette.id,recette.servings_default);retour();}
      else {setErreurAction(r.erreur??'Suppression impossible. Réessaie.');setSuppression(false);}
    } catch {setErreurAction('Suppression impossible. Vérifie ta connexion.');setSuppression(false);} finally {setBusy(false);}
  }
  const n=parts??(id?w.selectedRecipes[id]:undefined)??personnesFoyer??recette?.servings_default??2;
  const choisi=!!recette&&w.selectedRecipes[recette.id]!=null;
  const aJour=choisi&&w.selectedRecipes[recette!.id]===n&&
    Object.entries(stock).every(([key,v])=>!!w.lignePossedees[key]===v);
  const delta=recette&&!aJour?mealDelta(w,recipes,produits,recette,n,stock):[];
  const {width,height,fontScale}=useWindowDimensions();
  const edges=useSafeAreaInsets(), {bottom}=edges;
  const frame=split?recipeFrame(width,height,fontScale,edges):null;
  const extra=frame?.extra??0;
  const [about,setAbout]=useState(false);
  const [viewport,setViewport]=useState(0);
  const [header,setHeader]=useState(0);
  // Conserver au moins trois lignes visibles, même sur une fiche au titre long.
  const pin=!!split&&header>0&&viewport-header>=192&&fontScale<=1.2;
  // Le bloc fixe peut utiliser la largeur au-dessus du rail. Les lignes qui
  // défilent restent toujours à côté des boutons, quelle que soit leur position.
  const expand=pin&&frame&&header+8<frame.railTop?extra:0;
  const keys=recette?.ingredients.map(i=>pantryKey(recette.id,i.id))??[];
  const included=keys.filter(key=>!(stock[key]??w.lignePossedees[key])).length;
  if(cible)return <SafeAreaView edges={close?[]:['top','left','right']} style={[rs.page,split&&{backgroundColor:colors.pane,marginRight:extra,marginBottom:frame?bottom:0}]}>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
      <SelecteurIngredient embedded titre="Choisir le produit" verbe="Choisir" requeteInitiale={cible.nom}
        onChoisir={choice=>{Keyboard.dismiss();void rattacher(choice);}} onFermer={()=>setCible(null)}/>
    </KeyboardAvoidingView>
  </SafeAreaView>;
  return <SafeAreaView edges={close?[]:['top','left','right']} style={[rs.page,split&&{backgroundColor:colors.pane}]}>
    {(!split||!recette)&&<View style={[rs.bar,split&&{paddingVertical:0}]}>
      {split?<Text style={ui.section}>Recette</Text>:<Pressable accessibilityRole="button" accessibilityLabel={depuis==='accueil'?'Revenir à l’accueil':'Revenir aux recettes'} onPress={retour} style={rs.back}><Feather name="chevron-left" size={21} color={colors.accent}/><Text style={ui.link}>{depuis==='accueil'?'Accueil':'Recettes'}</Text></Pressable>}
      {recette&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>router.push(`/recettes/${recette.id}/modifier`)}><Feather name="edit-2" size={16} color={colors.accent}/><Text style={ui.link}>Modifier</Text></Pressable>}
    </View>}
    {!recette?<View style={[rs.body,{paddingRight:extra+18}]}>{chargement?<ActivityIndicator color={colors.accent}/>:<><Text style={rs.title}>{erreur?'Impossible de charger la recette':'Recette introuvable'}</Text><Text style={rs.text}>{erreur??'Elle a peut-être été supprimée.'}</Text><Action secondary onPress={recharger}>Réessayer</Action></>}</View>:<>
      <ScrollView onLayout={e=>setViewport(e.nativeEvent.layout.height)} stickyHeaderIndices={pin?[0]:[]} contentContainerStyle={[rs.body,frame&&{paddingLeft:9,paddingRight:extra+8},{paddingTop:0,gap:split?8:13}]}>
        <View onLayout={e=>setHeader(e.nativeEvent.layout.height)} style={{paddingTop:split?10:0,backgroundColor:split?colors.pane:colors.bg}}>
        <View style={ds.section}>
          <Text accessibilityRole="header" style={[ds.title,{flex:1}]}>{recette.name}</Text>
          {split&&<IconButton icon="edit-2" label="Modifier la recette" onPress={()=>router.push(`/recettes/${recette.id}/modifier`)}/>}
        </View>
        <View style={{marginVertical:frame?8:12,marginRight:-expand}}><Photo recipe name={recette.name} url={recette.image_url} style={{width:'100%',height:split&&height<720?76:146,borderRadius:20}}/></View>
        <View style={{marginRight:-expand}}>
        <ReperesRecette prep={recette.prep_minutes} cuisson={recette.cook_minutes} kcal={recette.kcal_per_serving}/>
        <View style={[rs.row,{marginVertical:frame?8:12,paddingHorizontal:14,paddingVertical:8,backgroundColor:colors.surface,borderRadius:18}]}>
          <Text style={ui.productName}>{n} personne{n>1?'s':''}</Text>
          <Portions value={n} onChange={v=>{setParts(v);setAvis('');}}/>
        </View>
        </View>
        <View style={[rs.row,{flexWrap:'wrap',paddingBottom:5}]}>
          <Text style={ui.section}>Ingrédients · {included}/{keys.length}</Text>
          {keys.length>1&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>{
            setStock(Object.fromEntries(keys.map(key=>[key,included===keys.length])));
            setAvis('');
          }}><Text style={ui.link}>{included===keys.length?'Tout décocher':'Tout cocher'}</Text></Pressable>}
        </View>
        </View>
        {!split&&<Text style={ui.detail}>Décoche ce que tu as déjà. Touche un nom pour choisir le produit.</Text>}
        <View style={{backgroundColor:colors.surface,borderRadius:18,paddingLeft:12}}>{recette.ingredients.map(ing=>{
          const produit=produitIngredient(ing,produits,w.choixProduits);
          const key=pantryKey(recette.id,ing.id);
          const skip=stock[key]??w.lignePossedees[key]??false;
          return <View key={ing.id} style={{flexDirection:'row',alignItems:'center'}}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${ing.name}, ${formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}. Choisir le produit`} onPress={()=>setCible({id:ing.id,nom:ing.name})} {...appuiLongFiche(produit)} style={[rs.ingredient,{flex:1},{paddingVertical:10,gap:10,minHeight:64}]}>
            <Photo name={produit?.name || ing.name} url={produit?.image_url} style={{width:44,height:44,borderRadius:12,flexShrink:0}}/>
            {split?<><Text style={[ui.productName,{flex:1,fontSize:17,lineHeight:22},skip&&{color:colors.textMuted}]}>{ing.name}</Text>
              <Text style={[ui.link,{maxWidth:'40%',fontSize:15}]}>{skip?'Déjà là':formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}</Text>
            </>:<>
            <View style={{flex:1,gap:3}}>
              <Text style={[ui.productName,{fontSize:17,lineHeight:22},skip&&{color:colors.textMuted}]}>{ing.name}</Text>
              {skip?<Text style={ui.detail}>À la maison</Text>:<>
                <Text style={ui.link}>{formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}</Text>
                {!!produit&&produit.name!==ing.name&&<Text style={ui.detail}>{produit.name}</Text>}
              </>}
            </View>
            </>}
            </Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={`Inclure ${ing.name}`} accessibilityState={{checked:!skip}}
              style={ui.iconButton} onPress={()=>{setStock(prev=>({...prev,[key]:!skip}));setAvis('');}}>
              <Coche checked={!skip}/>
            </Pressable>
</View>;
        })}{!recette.ingredients.length&&<Text style={rs.text}>Ajoute les ingrédients en modifiant cette recette pour préparer ta liste.</Text>}</View>
        {split&&<Text style={ui.detail}>Décoche ce que tu as déjà. Touche un ingrédient pour choisir le produit.</Text>}
        {!!recette.description&&<View style={{gap:10}}><Pressable accessibilityRole="button" accessibilityState={{expanded:about}} style={ui.sectionRow} onPress={()=>setAbout(!about)}><Text style={rs.section}>À propos de cette recette</Text><Feather name={about?'chevron-up':'chevron-down'} size={22} color={colors.accent}/></Pressable>{about&&<Text style={[rs.text,{color:colors.text,lineHeight:26}]}>{recette.description}</Text>}</View>}
        {!!avis&&<Text accessibilityLiveRegion="polite" style={ui.link}>{avis}</Text>}
        {!!erreurAction&&<Text accessibilityLiveRegion="polite" style={ui.error}>{erreurAction}</Text>}
        {choisi&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>{w.toggleRecette(recette.id,recette.servings_default);setStock({});setAvis('Ce repas a été retiré de ton menu.');}}><Feather name="minus-circle" size={17} color={colors.accent}/><Text style={ui.link}>Retirer de mes repas</Text></Pressable>}
        <Pressable accessibilityRole="button" onPress={()=>setSuppression(true)}
          style={({pressed})=>[ui.button,{marginTop:12,backgroundColor:colors.dangerSoft,flexDirection:'row',gap:10,opacity:pressed ? 0.7 : 1}]}>
          <Feather name="trash-2" size={18} color={colors.danger}/>
          <Text style={[ui.buttonText,{color:colors.danger,flexShrink:1}]}>Supprimer la recette</Text>
        </Pressable>
      </ScrollView>
      <View style={[rs.footer,{marginRight:extra,backgroundColor:split?colors.pane:colors.bg,borderTopWidth:0}]}><View style={[rs.footInner,{paddingTop:8,paddingHorizontal:frame?9:16,paddingBottom:frame?.foot??(split&&bottom>=12?0:6)}]}>
        <Action disabled={!recette.ingredients.length} onPress={()=>{if(aJour)router.navigate('/ma-liste');else{w.setParts(recette.id,n,stock);setStock({});setAvis('Repas enregistré. Ta liste est à jour.');}}}>{aJour?'Voir ma liste de courses':choisi?`Mettre à jour pour ${n} personne${n>1?'s':''}` :delta.length?'Ajouter à ma liste · '+delta.length:'Enregistrer le repas'}</Action>
      </View></View>
    </>}

    <Modal visible={suppression} transparent animationType="fade" onRequestClose={()=>!busy&&setSuppression(false)}>
      <View style={rs.sheet}>
        <ScrollView style={{maxHeight:'100%',flexGrow:0,width:'100%'}} contentContainerStyle={rs.dialog}>
          <Text accessibilityRole="header" style={rs.section}>Supprimer « {recette?.name} » ?</Text>
          <Text style={rs.text}>La recette et ses ingrédients seront supprimés définitivement.</Text>
          <Action disabled={busy} secondary onPress={()=>setSuppression(false)}>Garder la recette</Action>
          <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{busy,disabled:busy}}
            onPress={supprimer} style={({pressed})=>[ui.button,{backgroundColor:colors.danger,opacity:pressed||busy ? 0.7 : 1}]}>
            <Text style={ui.buttonText}>{busy?'Suppression…':'Supprimer définitivement'}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  {!split&&<RetourDuo onBack={retour} inset={false}/>}
  </SafeAreaView>;
}
