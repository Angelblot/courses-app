import {PaneScroll,PaneBar} from '../../../components/design/PaneScroll';
import {PaneBackground} from '../../../components/design/PaneBackground';
import {IconButton,useLayout} from '../../../components/design';
import { Coche } from '../../../components/Coche';
import { collectionsRepas, tempsCarte } from '../../../lib/recettes-affichage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Choice } from '../../../components/Repere';
import { FicheRecette } from './[id]/index';
import { mealGrid, recipeFrame } from '../../../lib/duo';
import { useState, useCallback, useEffect, useRef } from 'react';
import { Text } from '../../../components/design/Text';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useRecipes } from '../../../stores/recipes';
import { useWizard } from '../../../contexts/WizardContext';
import { usePersonnesFoyer } from '../../../stores/foyer';
import { Photo, Action, Head, ui } from '../../../components/MaisonUI';
import { AjoutRecetteSheet } from '../../../components/AjoutRecetteSheet';
import { ApercuRecette } from '../../../components/ApercuRecette';
import type { Recipe } from '../../../stores/recipes';
import { colors } from '../../../lib/theme';
/**
 * Choix des repas, étape « recettes » de la session de courses.
 * Hors session, l'onglet Recettes affiche la collection (voir `Collection`).
 */
function ChoixRepas({session=false}:{session?:boolean}){
 const r=useRecipes(),w=useWizard(),{width:windowWidth,fontScale}=useWindowDimensions();
 const {left,right}=useSafeAreaInsets();
 const width=windowWidth-left-right;const [query,setQuery]=useState(''),[seuls,setSeuls]=useState(false),[rapides,setRapides]=useState(false),[apercu,setApercu]=useState<Recipe|null>(null);
 useFocusEffect(useCallback(()=>{r.recharger();},[r.recharger]));
 const choisis=r.recettes.filter(r=>w.selectedRecipes[r.id]!=null);
 // Un repas choisi part pour le nombre de personnes du foyer, sinon celui de la recette.
 const personnes=usePersonnesFoyer(),portions=(rec:Recipe)=>personnes??rec.servings_default??2;
 // La pastille du pied filtre les repas choisis ; plus rien à filtrer, on revoit tout.
 useEffect(()=>{if(!choisis.length)setSeuls(false);},[choisis.length]);
 const recettes=r.recettes.filter(r=>(!seuls||w.selectedRecipes[r.id]!=null)&&r.name.toLowerCase().includes(query.toLowerCase())&&(!rapides||((r.prep_minutes??0)+(r.cook_minutes??0)>0&&(r.prep_minutes??0)+(r.cook_minutes??0)<=30)));
 const {gutter}=useLayout();
 const {columns,tileWidth:largeur}=mealGrid(width,fontScale,recettes.length,gutter);
 // Taille en points, pas en pourcentage + aspectRatio : dans une rangée qui
 // passe à la ligne, iOS réservait la place des tuiles mais les dessinait
 // hautes de 0 (constaté le 01/10/2026, React Native 0.86).
 const tuile={width:largeur,height:Math.round(columns>1?largeur*1.08:Math.min(320,largeur/1.5))};
 return <SafeAreaView edges={session?['left','right']:['top','left','right']} style={ui.screen}><PaneScroll contentContainerStyle={ui.content}>
 <Head title="Choisir les repas" avatar={false}/>
 {seuls&&<View style={ui.sectionRow}><Text style={ui.productName}>{choisis.length} repas choisi{choisis.length>1?'s':''}</Text><Pressable accessibilityRole="button" onPress={()=>setSeuls(false)} style={ui.iconButton}><Text style={ui.link}>Tout voir</Text></Pressable></View>}
 <TextInput value={query} onChangeText={setQuery} style={ui.input} placeholder="Recette ou ingrédient…" accessibilityLabel="Chercher une recette"/>
 {!seuls&&<View style={ui.sectionRow}><Pressable accessibilityRole="checkbox" accessibilityState={{checked:rapides}} aria-checked={rapides} onPress={()=>setRapides(!rapides)} style={{minHeight:44,padding:12,borderRadius:22,backgroundColor:rapides?colors.accent:colors.accentSoft,borderWidth:1,borderColor:rapides?colors.accent:colors.traitControle}}><Text style={{color:rapides?'white':'#20583E'}}>30 min ou moins</Text></Pressable><Text style={ui.detail}>{recettes.length} recette{recettes.length>1?'s':''}</Text></View>}
 {r.chargement&&<ActivityIndicator/>}{r.erreur&&<><Text style={ui.error}>{r.erreur}</Text><Action secondary onPress={r.recharger}>Réessayer</Action></>}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{recettes.map(rec=>{const parts=w.selectedRecipes[rec.id],temps=tempsCarte(rec);return <View key={rec.id} style={[t.tuile,tuile]}>
  {/* La tuile ouvre l'aperçu ; le bouton rond du coin choisit ou retire. */}
  <Pressable accessibilityRole="button" accessibilityLabel={`Voir la recette ${rec.name}, ${temps}`} onPress={()=>session?setApercu(rec):router.push(`/recettes/${rec.id}`)} style={({pressed})=>[StyleSheet.absoluteFill,pressed&&{opacity:.9}]}>
   <Photo recipe name={rec.name} url={rec.image_url} style={t.photo}/>
   <View style={t.voile} pointerEvents="none">{VOILE.map((o,k)=><View key={k} style={{flex:1,backgroundColor:`rgba(20,28,16,${o})`}}/>)}</View>
   <View style={t.legende} pointerEvents="none"><Text style={t.nom} numberOfLines={2}>{rec.name}</Text><Text style={t.meta}>{temps}</Text></View>
   {!!parts&&<View style={t.pers} pointerEvents="none"><Text style={t.persTexte}>{parts} pers.</Text></View>}
  </Pressable>
  {!!parts&&<View style={t.contour} pointerEvents="none"/>}
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!parts}} aria-checked={!!parts} accessibilityLabel={`Choisir ${rec.name}`} hitSlop={6} onPress={()=>w.toggleRecette(rec.id,portions(rec))} style={({pressed})=>[t.rond,parts?t.rondOn:null,pressed&&{opacity:.85}]}><Feather name={parts?'check':'plus'} size={18} color={parts?colors.accentContrast:colors.accent}/></Pressable>
 </View>})}</View>
 {!r.chargement&&!r.erreur&&!recettes.length&&<View style={ui.notice}><Text style={ui.productName}>Aucune recette trouvée.</Text><Text style={ui.subtitle}>Essaie un autre nom ou enlève le filtre de durée.</Text></View>}
 <View style={ui.sectionRow}><Text style={ui.detail}>Compléter ma collection</Text><Pressable accessibilityRole="button" style={ui.iconButton} onPress={()=>router.push('/nouvelle-recette')}><Text style={ui.link}>Créer</Text></Pressable><Pressable accessibilityRole="button" style={ui.iconButton} onPress={()=>router.push('/importer-recette')}><Text style={ui.link}>Importer</Text></Pressable></View>
 </PaneScroll><PaneBar style={[ui.footer,ui.row,{gap:8}]}>
 {choisis.length>0&&<Pressable accessibilityRole="button" accessibilityLabel={`${choisis.length} repas choisi${choisis.length>1?'s':''}, ${seuls?'tout voir':'ne voir qu’eux'}`} accessibilityState={{selected:seuls}} onPress={()=>setSeuls(!seuls)} style={({pressed})=>[f.pastille,seuls&&f.pastilleOn,pressed&&{opacity:.7}]}><View style={ui.row}>{choisis.slice(0,2).map((rec,i)=><Photo key={rec.id} recipe name={rec.name} url={rec.image_url} style={[f.vignette,i>0&&{marginLeft:-18}]}/>)}</View><Text style={[ui.link,seuls&&{color:colors.accentContrast}]}>{choisis.length} repas</Text></Pressable>}
 <View style={{flex:1}}><Action onPress={()=>router.push(session?'/wizard/recap':'/wizard/recettes')}>{session?'Voir le bilan':'Préparer mes courses'}</Action></View></PaneBar>
 <ApercuRecette recette={apercu} parts={apercu?w.selectedRecipes[apercu.id]:undefined} onFermer={()=>setApercu(null)} onBasculer={()=>apercu&&w.toggleRecette(apercu.id,portions(apercu))} onParts={n=>apercu&&w.setParts(apercu.id,n)}/></SafeAreaView>
}

/**
 * Onglet Recettes : la collection. On la parcourt, on en ouvre une, on en
 * ajoute. Le choix des repas se fait dans la session de courses et sur la
 * fiche d'une recette, jamais depuis cette grille.
 */
function Collection(){
 const {compte}=useWizard();
 return <Bibliotheque key={compte} compte={compte}/>;
}

function Bibliotheque({compte}:{compte:string|null}){
 const storageKey=compte?'recettes-favorites:'+compte:null;
 const [favorites,setFavorites]=useState<string[]|null>(null);
 const [saving,setSaving]=useState(false);
 const [failure,setFailure]=useState('');
 useEffect(()=>{
   if(!storageKey)return;
   let active=true;
   AsyncStorage.getItem(storageKey).then(value=>{
     const list:unknown=value?JSON.parse(value):[];
     if(!Array.isArray(list)||!list.every(id=>typeof id==='string'))throw Error();
     if(active)setFavorites(list);
   }).catch(()=>{if(active)setFailure('Favoris indisponibles sur cet appareil.');});
   return ()=>{active=false;};
 },[storageKey]);
 async function toggle(id:string){
   if(!storageKey||!favorites||saving)return;
   const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];
   setSaving(true);
   try {
     await AsyncStorage.setItem(storageKey,JSON.stringify(next));
     setFavorites(next);
     setFailure('');
   } catch {setFailure('Impossible de modifier tes favoris. Réessaie.');}
   finally {setSaving(false);}
 }
 const r=useRecipes(),{width,height,fontScale}=useWindowDimensions();
 const w=useWizard(), [mode,setMode]=useState<'all'|'planned'|'favorites'>('all');
 const {left,right}=useSafeAreaInsets();
 const {panes,primary}=useLayout();
 const wide=!!panes;
 const [selected,select]=useState<string|null>(null);
 const [query,setQuery]=useState(''),[rapides,setRapides]=useState(false),[ajout,setAjout]=useState(false);
 // `/recettes?vue=repas` ouvre « Mes repas ». Effacé, le paramètre resservira au prochain lien.
 const {vue}=useLocalSearchParams<{vue?:string}>();
 useFocusEffect(useCallback(()=>{
   if(vue!=='repas')return;
   setMode('planned');setQuery('');setRapides(false);select(null);
   router.setParams({vue:undefined});
 },[vue]));
 useFocusEffect(useCallback(()=>{r.recharger();},[r.recharger]));
 const [az,setAz]=useState(false);
 const groups=collectionsRepas(r.recettes.filter(rec=>mode==='all'||(mode==='planned'?
   !!w.selectedRecipes[rec.id]:favorites?.includes(rec.id))),query,rapides,az);
 const recettes=groups.flatMap(g=>g.items);
 const pin=height>=560&&fontScale<=1.2;
 const scroll=useRef<ScrollView>(null);
 useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[mode,query,rapides,az]);
 const vide=!r.chargement&&!r.erreur&&r.recettes.length===0;
 const [filters,setFilters]=useState(false);
 const plus=<IconButton icon="plus" label="Ajouter une recette" onPress={()=>setAjout(true)}/>;
 const edges=useSafeAreaInsets();
 const frame=recipeFrame(width,height,fontScale,edges);
 const narrow=(panes?.first??width-left-right)<390;
 const modes=[{value:'all',title:'Toutes'},...(favorites?[{value:'favorites' as const,title:'Favoris'}]:[]),{value:'planned',title:'Mes repas'}] as const;
 const current=recettes.find(x=>x.id===selected)??(wide?recettes[0]:undefined);
 // Keep the detail component mounted while changing window width.
 useFocusEffect(useCallback(()=>{
   if(wide||!current)return;
   const sub=BackHandler.addEventListener('hardwareBackPress',()=>{select(null);return true;});
   return ()=>sub.remove();
 },[wide,current]));
 return <SafeAreaView edges={['top','left','right']} style={[ui.screen,{flexDirection:'row'}]}>
    <PaneBackground/>
 <PaneScroll ref={scroll} stickyHeaderIndices={pin?[0]:[]} style={{...primary,display:!wide&&current?'none':'flex'}} keyboardShouldPersistTaps="handled" contentContainerStyle={[ui.content,{paddingTop:0,gap:6,paddingBottom:Math.max(40,edges.bottom+10)}]}>
  <View style={{backgroundColor:colors.bg,paddingTop:14,paddingBottom:8}}>
    <View style={ui.sectionRow}><Text style={[ui.title,{flex:1}]} accessibilityRole="header">Mes recettes</Text>{plus}</View>
    {!vide&&<>
      <View style={[c.recherche,{marginTop:12}]}>
        <View style={c.champ}>
          <Feather name="search" size={17} color={colors.textMuted}/>
          <TextInput value={query} onChangeText={setQuery} style={c.saisie} placeholder="Recette ou ingrédient…" placeholderTextColor={colors.textMuted} accessibilityLabel="Chercher une recette" returnKeyType="search"/>
        </View>
      </View>
      <View style={c.tabs}>
        {modes.map(({value,title})=><Pressable key={value} accessibilityRole="button"
          accessibilityState={{selected:mode===value}} onPress={()=>setMode(value)} style={c.hit}>
          <View style={[c.pill,mode===value&&c.filtreActif]}>
            <Text style={[c.tabText,mode===value&&{color:'white'}]}>{title}</Text>
          </View>
        </Pressable>)}
        <Pressable accessibilityRole="button" accessibilityLabel="Filtrer les recettes"
          accessibilityState={{expanded:filters,selected:az||rapides}} onPress={()=>setFilters(v=>!v)}
          style={[c.hit,{marginLeft:'auto',paddingHorizontal:6,flexDirection:'row',gap:6}]}>
          <Feather name="sliders" size={16} color={colors.accent}/>
          <Text style={c.tabText}>{rapides||az?'Filtres · '+(Number(rapides)+Number(az)):'Filtrer'}</Text>
        </Pressable>
      </View>
    </>}
  {!vide&&filters&&<View style={ui.row}>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:rapides}} aria-checked={rapides} accessibilityLabel="30 minutes ou moins" onPress={()=>setRapides(!rapides)} style={[c.filtre,rapides&&c.filtreActif]}><Feather name="clock" size={15} color={rapides?'white':colors.accent}/><Text style={[c.filtreTexte,rapides&&{color:'white'}]}>30 min</Text></Pressable>
    <Choice title="A → Z" selected={az} press={()=>setAz(v=>!v)}/>  </View>}
  </View>
  {!!failure&&<Text accessibilityLiveRegion="polite" style={ui.error}>{failure}</Text>}
  {r.chargement&&!r.recettes.length&&<ActivityIndicator/>}
  {r.erreur&&<><Text style={ui.error}>{r.erreur}</Text><Action secondary onPress={r.recharger}>Réessayer</Action></>}
  {vide&&<View style={[ui.notice,{gap:10}]}><Text style={ui.productName}>Ta collection commence ici</Text><Text style={ui.subtitle}>Photographie une fiche, colle le lien d'une recette ou écris-la à la main.</Text><Action onPress={()=>setAjout(true)}>Ajouter une recette</Action></View>}
  {groups.map(group=><View key={group.title} style={{gap:frame?7:11,marginBottom:12}}>
    <View style={ui.sectionRow}>
      <Text accessibilityRole="header" style={[ui.section,{flex:1}]}>{group.title}</Text>
      <Text style={ui.detail}>{group.items.length}</Text>
    </View>
    {group.items.map((rec)=>{
      const favorite=!!favorites?.includes(rec.id), active=current?.id===rec.id;

      const info=tempsCarte(rec),parts=w.selectedRecipes[rec.id];
      return <View key={rec.id} style={[c.carte,active&&{backgroundColor:colors.accentSoft}]}>
        <Pressable accessibilityRole="button" accessibilityState={{selected:active}} accessibilityLabel={'Voir la recette '+rec.name+', '+info}
          onPress={()=>select(rec.id)} style={({pressed})=>[{flexDirection:'row',alignItems:'center',padding:frame?6:8,gap:12,paddingRight:favorites?54:10},pressed&&{opacity:.83}]}>
          <Photo recipe name={rec.name} url={rec.image_url} style={{width:narrow?88:112,height:frame?.photo??(narrow?82:94),borderRadius:15}}/>
          <View style={{flex:1,gap:8}}>
            <Text numberOfLines={3} style={c.recipeTitle}>{rec.name}</Text>
            <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
              {!!parts&&<Coche checked/>}
              <Text style={[ui.detail,{flex:1,fontSize:14}]}>{info}</Text>
            </View>
          </View>
        </Pressable>
        {active&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:18,borderWidth:2,borderColor:colors.accent}]}/>}
        {favorites&&<Pressable accessibilityRole="button" accessibilityState={{selected:favorite,disabled:saving}}
          accessibilityLabel={(favorite?'Retirer des favoris, ':'Ajouter aux favoris, ')+rec.name}
          disabled={saving} onPress={()=>void toggle(rec.id)}
          style={[ui.iconButton,{position:'absolute',top:'50%',marginTop:-22,right:8,borderRadius:22,backgroundColor:favorite?colors.accent:'transparent'}]}>
          <Feather name="heart" size={20} color={favorite?'white':colors.accent}/>
        </Pressable>}
      </View>;
    })}
  </View>)}
  {!r.chargement&&!r.erreur&&!vide&&!recettes.length&&<View style={ui.notice}><Text style={ui.productName}>Aucune recette trouvée</Text><Text style={ui.subtitle}>{mode==='favorites'?'Touche le cœur d’une recette pour la retrouver ici.':'Essaie un autre nom ou enlève les filtres.'}</Text><Action secondary onPress={()=>{setQuery('');setRapides(false);setMode('all');}}>Voir toutes les recettes</Action></View>}
 </PaneScroll>
 {current&&<View style={{flex:1,backgroundColor:wide?colors.pane:colors.bg}}>
   <FicheRecette recipes={r.recettes} key={current.id} id={current.id} split={wide} close={()=>{select(null);r.recharger();}}/>
 </View>}
 <AjoutRecetteSheet visible={ajout} onFermer={()=>setAjout(false)}/></SafeAreaView>;
}

export default function Recettes({session=false}:{session?:boolean}){
 return session?<ChoixRepas session/>:<Collection/>;
}

// Dégradé du bas de la tuile, en fines bandes : lisible sur toutes les photos, sans palier visible.
const VOILE=Array.from({length:16},(_,k)=>+(0.76*Math.pow(k/15,1.6)).toFixed(3));
/**
 * Tuile d'une recette à choisir : la photo d'abord, le nom posé dessus.
 * Choisie, elle prend un contour vert, une coche et le nombre de personnes.
 */
const t=StyleSheet.create({
 tuile:{borderRadius:16,overflow:'hidden',backgroundColor:colors.accentSoft},
 photo:{width:'100%',height:'100%',borderRadius:0},
 voile:{position:'absolute',left:0,right:0,bottom:0,height:'58%'},
 legende:{position:'absolute',left:10,right:10,bottom:10,gap:2},
 nom:{color:'white',fontSize:15,fontWeight:'700',lineHeight:19},
 meta:{color:'white',fontSize:12,fontWeight:'500'},
 pers:{position:'absolute',top:10,left:10,backgroundColor:'rgba(255,255,255,.95)',borderRadius:12,paddingHorizontal:8,paddingVertical:3},
 persTexte:{fontSize:12,fontWeight:'700',color:colors.text,fontVariant:['tabular-nums']},
 contour:{position:'absolute',top:0,left:0,right:0,bottom:0,borderRadius:16,borderWidth:2,borderColor:colors.accent},
 rond:{position:'absolute',top:6,right:6,width:44,height:44,borderRadius:22,backgroundColor:'white',alignItems:'center',justifyContent:'center',shadowColor:'#141C10',shadowOpacity:.22,shadowRadius:6,shadowOffset:{width:0,height:2},elevation:3},
 rondOn:{backgroundColor:colors.accent,borderWidth:2,borderColor:'white'},
});
/** Pied de l'étape Repas : la pastille des repas choisis, puis l'étape suivante. */
const f=StyleSheet.create({
 pastilleOn:{backgroundColor:colors.accent},
 pastille:{minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,borderRadius:12,borderWidth:1.5,borderColor:colors.accent},
 vignette:{width:26,height:26,borderRadius:13,borderWidth:2,borderColor:colors.surface},
});

const c=StyleSheet.create({
 tabs:{marginTop:9,flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:4},
 hit:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},
 pill:{minHeight:32,paddingHorizontal:11,paddingVertical:6,justifyContent:'center',backgroundColor:colors.accentSoft,borderRadius:18},
 tabText:{fontSize:13,fontWeight:'600',color:colors.accent},
 recipeTitle:{fontSize:18,lineHeight:23,fontWeight:'700',letterSpacing:-.35,color:colors.text},
 recherche:{flexDirection:'row',alignItems:'center',gap:8},
 champ:{flex:1,flexDirection:'row',alignItems:'center',gap:8,minHeight:46,paddingHorizontal:14,borderRadius:15,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.traitControle},
 saisie:{flex:1,fontSize:16,color:colors.text,paddingVertical:10},
 filtre:{flexDirection:'row',alignItems:'center',gap:6,minHeight:46,paddingHorizontal:14,borderRadius:15,backgroundColor:colors.accentSoft,borderWidth:1,borderColor:colors.traitControle},
 filtreActif:{backgroundColor:colors.accent,borderColor:colors.accent},
 filtreTexte:{fontSize:14,fontWeight:'600',color:colors.accent},
 grille:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12},
 carte:{backgroundColor:colors.surface,borderRadius:18,overflow:'hidden'},
 corps:{padding:12,gap:6},
});
