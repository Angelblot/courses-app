import { Coche } from '../../../../components/Coche';
import { RetourDuo } from '../../../../components/RetourDuo';
import { mealDelta, pantryKey, produitIngredient } from '../../../../lib/liste-maison';
import { usePersonnesFoyer } from '../../../../stores/foyer';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
      if(r.ok){if(w.selectedRecipes[recette.id])w.toggleRecette(recette.id,recette.servings_default);retour();}
      else {setErreurAction(r.erreur??'Suppression impossible. Réessaie.');setSuppression(false);}
    } catch {setErreurAction('Suppression impossible. Vérifie ta connexion.');setSuppression(false);} finally {setBusy(false);}
  }
  const n=parts??(id?w.selectedRecipes[id]:undefined)??personnesFoyer??recette?.servings_default??2;
  const choisi=!!recette&&w.selectedRecipes[recette.id]!=null;
  const aJour=choisi&&w.selectedRecipes[recette!.id]===n&&
    Object.entries(stock).every(([key,v])=>!!w.lignePossedees[key]===v);
  const delta=recette&&!aJour?mealDelta(w,recipes,produits,recette,n,stock):[];
  const {height,fontScale}=useWindowDimensions();
  const pin=!!split&&height>=560&&fontScale<=1.2;
  const [toutVoir,setToutVoir]=useState(false);
  const keys=recette?.ingredients.map(i=>pantryKey(recette.id,i.id))??[];
  const included=keys.filter(key=>!(stock[key]??w.lignePossedees[key])).length;
  const minutes=(recette?.prep_minutes??0)+(recette?.cook_minutes??0);
  return <SafeAreaView edges={close?[]:['top','left','right']} style={rs.page}>
    {(!split||!recette)&&<View style={[rs.bar,split&&{paddingVertical:0}]}>
      {split?<Text style={ui.section}>Recette</Text>:<Pressable accessibilityRole="button" accessibilityLabel={depuis==='accueil'?'Revenir à l’accueil':'Revenir aux recettes'} onPress={retour} style={rs.back}><Feather name="chevron-left" size={21} color={colors.accent}/><Text style={ui.link}>{depuis==='accueil'?'Accueil':'Recettes'}</Text></Pressable>}
      {recette&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>router.push(`/recettes/${recette.id}/modifier`)}><Feather name="edit-2" size={16} color={colors.accent}/><Text style={ui.link}>Modifier</Text></Pressable>}
    </View>}
    {!recette?<View style={rs.body}>{chargement?<ActivityIndicator color={colors.accent}/>:<><Text style={rs.title}>{erreur?'Impossible de charger la recette':'Recette introuvable'}</Text><Text style={rs.text}>{erreur??'Elle a peut-être été supprimée.'}</Text><Action secondary onPress={recharger}>Réessayer</Action></>}</View>:<>
      <ScrollView stickyHeaderIndices={pin?[0]:[]} contentContainerStyle={[rs.body,{paddingTop:0,gap:split?6:12}]}>
        <View style={{gap:split?6:12,paddingTop:split?10:0,backgroundColor:colors.bg}}>
        <View style={{flexDirection:split?'row':'column',alignItems:split?'center':'stretch',gap:12}}>
          {!split&&<Photo recipe name={recette.name} url={recette.image_url} style={{width:'100%',height:156,borderRadius:18}}/>}
          <View style={[{gap:4},split&&{flex:1}]}>
            <Text accessibilityRole="header" style={split?rs.section:rs.title}>{recette.name}</Text>
            {minutes>0&&<View style={ui.row}><Feather name="clock" size={15} color={colors.accent}/><Text style={ui.detail}>{minutes} min au total</Text></View>}
          </View>
          {split&&<Pressable accessibilityRole="button" accessibilityLabel="Modifier la recette" style={ui.iconButton} onPress={()=>router.push(`/recettes/${recette.id}/modifier`)}><Feather name="edit-2" size={20} color={colors.accent}/></Pressable>}
        </View>
        <View style={[rs.row,{paddingHorizontal:14,paddingVertical:8,backgroundColor:colors.surface,borderRadius:18}]}>
          <Text style={ui.productName}>{n} personne{n>1?'s':''}</Text>
          <Portions value={n} onChange={v=>{setParts(v);setAvis('');}}/>
        </View>
        <View style={rs.row}>
          <Text style={ui.section}>Ingrédients · {included}/{keys.length}</Text>
          {keys.length>1&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>{
            setStock(Object.fromEntries(keys.map(key=>[key,included===keys.length])));
            setAvis('');
          }}><Text style={ui.link}>{included===keys.length?'Tout décocher':'Tout cocher'}</Text></Pressable>}
        </View>
        </View>
        {!split&&<Text style={ui.detail}>Décoche ce que tu as déjà. Touche un nom pour choisir le produit.</Text>}
        <View style={{backgroundColor:colors.surface,borderRadius:18,paddingRight:12}}>{recette.ingredients.map(ing=>{
          const produit=produitIngredient(ing,produits,w.choixProduits);
          const key=pantryKey(recette.id,ing.id);
          const skip=stock[key]??w.lignePossedees[key]??false;
          return <View key={ing.id} style={{flexDirection:'row',alignItems:'center'}}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={`Inclure ${ing.name}`} accessibilityState={{checked:!skip}}
              style={ui.iconButton} onPress={()=>{setStock(prev=>({...prev,[key]:!skip}));setAvis('');}}>
              <Coche checked={!skip}/>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${ing.name}, ${formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}. Choisir le produit`} onPress={()=>setCible({id:ing.id,nom:ing.name})} {...appuiLongFiche(produit)} style={[rs.ingredient,{flex:1},split&&{paddingVertical:5,gap:8,minHeight:48}]}>
            <Photo name={ing.name} url={produit?.image_url} style={{width:36,height:36,borderRadius:8}}/>
            {split?<><Text style={[ui.productName,{flex:1},skip&&{color:colors.textMuted}]}>{ing.name}</Text>
              <Text style={[ui.link,{maxWidth:'40%'}]}>{skip?'Déjà là':formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}</Text>
            </>:<>
            <View style={{flex:1,gap:3}}>
              <Text style={[ui.productName,skip&&{color:colors.textMuted}]}>{ing.name}</Text>
              {skip?<Text style={ui.detail}>À la maison</Text>:<>
                <Text style={ui.link}>{formatIngredientQty(quantitePourParts(ing.quantity_per_serving,n),ing.unit)}</Text>
                {!!produit&&produit.name!==ing.name&&<Text style={ui.detail}>{produit.name}</Text>}
              </>}
            </View>
            </>}
            <Feather name="chevron-right" size={18} color={colors.accent}/>
          </Pressable></View>;
        })}{!recette.ingredients.length&&<Text style={rs.text}>Ajoute les ingrédients en modifiant cette recette pour préparer ta liste.</Text>}</View>
        {split&&<Text style={ui.detail}>Décoche ce que tu as déjà. Touche un ingrédient pour choisir le produit.</Text>}
        {!aJour&&!!recette.ingredients.length&&<View style={ui.notice}>
          <Text style={ui.productName}>{delta.length?'À ajouter ou compléter':'Aucun produit supplémentaire'}</Text>
          {(toutVoir?delta:delta.slice(0,3)).map((item,i)=><Text key={i} style={ui.subtitle}>• {item.name}</Text>)}
          {delta.length>3&&<Pressable accessibilityRole="button" accessibilityState={{expanded:toutVoir}} style={rs.back} onPress={()=>setToutVoir(v=>!v)}>
            <Text style={ui.link}>{toutVoir?'Réduire':'Voir les '+delta.length+' produits'}</Text>
          </Pressable>}
        </View>}
        <ReperesRecette prep={recette.prep_minutes} cuisson={recette.cook_minutes} kcal={recette.kcal_per_serving}/>
        {!!recette.description&&<View style={{gap:10}}><Text style={rs.section}>À propos de cette recette</Text><Text style={[rs.text,{color:colors.text,lineHeight:26}]}>{recette.description}</Text></View>}
        {!!avis&&<Text accessibilityLiveRegion="polite" style={ui.link}>{avis}</Text>}
        {!!erreurAction&&<Text accessibilityLiveRegion="polite" style={ui.error}>{erreurAction}</Text>}
        {choisi&&<Pressable accessibilityRole="button" style={rs.back} onPress={()=>{w.toggleRecette(recette.id,recette.servings_default);setStock({});setAvis('Ce repas a été retiré de ton menu.');}}><Feather name="minus-circle" size={17} color={colors.accent}/><Text style={ui.link}>Retirer de mes repas</Text></Pressable>}
        <Pressable accessibilityRole="button" onPress={()=>setSuppression(true)} style={rs.back}><Feather name="trash-2" size={16} color={colors.textMuted}/><Text style={rs.text}>Supprimer la recette…</Text></Pressable>
      </ScrollView>
      <View style={rs.footer}><View style={[rs.footInner,split&&{paddingVertical:8}]}>
        {!split&&!aJour&&delta.length>0&&<Text accessibilityLiveRegion="polite" style={ui.detail}>{delta.length} produit{delta.length>1?'s':''} à ajouter ou compléter</Text>}
        <Action disabled={!recette.ingredients.length} onPress={()=>{if(aJour)router.navigate('/ma-liste');else{w.setParts(recette.id,n,stock);setStock({});setAvis('Repas enregistré. Ta liste est à jour.');}}}>{aJour?'Voir ma liste de courses':choisi?`Mettre à jour pour ${n} personne${n>1?'s':''}` :delta.length?(split?'Ajouter à ma liste · '+delta.length:'Ajouter à ma liste'):'Enregistrer le repas'}</Action>
      </View></View>
    </>}
    <Modal visible={!!cible} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setCible(null)}><SelecteurIngredient onChoisir={rattacher} onFermer={()=>setCible(null)}/></Modal>
    <Modal visible={suppression} transparent animationType="fade" onRequestClose={()=>!busy&&setSuppression(false)}><View style={rs.sheet}><View style={rs.dialog}><Text style={rs.section}>Supprimer cette recette ?</Text><Text style={rs.text}>La recette et ses ingrédients seront supprimés. Cette action est définitive.</Text><Action disabled={busy} onPress={supprimer}>{busy?'Suppression…':'Supprimer définitivement'}</Action><Action disabled={busy} secondary onPress={()=>setSuppression(false)}>Garder la recette</Action></View></View></Modal>
  {!split&&<RetourDuo onBack={retour} inset={false}/>}
  </SafeAreaView>;
}
