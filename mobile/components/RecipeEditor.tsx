import {nouvelIdEnvoi} from '../lib/id-envoi';
import {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Keyboard,KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter} from 'expo-router';
import {useNavigation,usePreventRemove} from 'expo-router/react-navigation';
import {Feather} from '@expo/vector-icons';
import {Text} from './design/Text';
import {ds,IconButton,Notice,Section,useLayout} from './design';
import {PaneBackground} from './design/PaneBackground';
import {IngredientEditor,type Row} from './IngredientEditor';
import {Action,Photo,ui} from './MaisonUI';
import {Portions,rs} from './RecipeUI';
import {RetourDuo} from './RetourDuo';
import {useProducts} from '../stores/products';
import {creerRecette,modifierRecette,useRecette,type Recipe} from '../stores/recipes';
import {valideBrouillon,type Brouillon} from '../lib/recette-brouillon';
import {choisirPhoto,deposerPhoto} from '../lib/photo-recette';
import {totalForPeople} from '../lib/portions';
import {colors} from '../lib/theme';

export function RecipeEditor({id}:{id?:string}){
  const {recette,chargement,erreur,recharger}=useRecette(id);
  const router=useRouter();
  if(id&&recette?.id!==id)return <SafeAreaView style={rs.page}><View style={rs.body}>
    <IconButton label="Retour" icon="chevron-left" onPress={()=>router.canGoBack()?router.back():router.replace('/recettes')}/>
    {chargement?<ActivityIndicator/>:<><Text style={ui.error}>{erreur??'Recette indisponible.'}</Text>
      <Action onPress={recharger}>Réessayer</Action></>}
  </View></SafeAreaView>;
  return <Form key={id??'new'} recipe={id?recette??undefined:undefined}/>;
}

function Form({recipe}:{recipe?:Recipe}){
  const router=useRouter(), navigation=useNavigation();
  const {produits,recharger}=useProducts();
  const {panes,pad,compact,gutter,gap}=useLayout();
  const [name,setName]=useState(recipe?.name??'');
  const [parts,setParts]=useState(recipe?.servings_default??4);
  const [prep,setPrep]=useState(String(recipe?.prep_minutes??''));
  const [cook,setCook]=useState(String(recipe?.cook_minutes??''));
  const [rows,setRows]=useState<Row[]>(()=>recipe?.ingredients.map((r,key)=>({...r,key}))??[]);
  const seq=useRef(rows.length);
  const [photo,setPhoto]=useState<{base64:string}|null>(null);
  const [dialog,setDialog]=useState<'photo'|'leave'>();
  const [editing,setEditing]=useState<number|'new'>();
  const [removed,setRemoved]=useState<{row:Row;index:number}>();
  const [detail,setDetail]=useState(false);
  const [busy,setBusy]=useState(false), lock=useRef(false);
  const [error,setError]=useState(''),[warning,setWarning]=useState('');
  const [saved,setSaved]=useState(false),[leave,setLeave]=useState(false);
  const [keyboard,setKeyboard]=useState(false);
  const pending=useRef<Parameters<typeof navigation.dispatch>[0]|null>(null);
  const snapshot=JSON.stringify({name,parts,prep,cook,rows});
  const initial=useRef(snapshot);
  const dirty=!!photo||initial.current!==snapshot||editing!==undefined;
  const exit=()=>router.canGoBack()?router.back():router.replace('/recettes');
  usePreventRemove(!leave&&!saved&&(dirty||busy),({data})=>{
    if(busy)return;
    pending.current=data.action;Keyboard.dismiss();setDialog('leave');
  });
  useEffect(()=>{
    if(leave){if(pending.current)navigation.dispatch(pending.current);else exit();}
  },[leave]);
  useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboard(true));
    const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboard(false));
    return ()=>{show.remove();hide.remove();};
  },[]);
  function close(){Keyboard.dismiss();setEditing(undefined);}
  function back(){
    if(busy)return;
    Keyboard.dismiss();
    if(editing!==undefined)return close();
    if(!saved&&!panes&&detail){setDetail(false);return;}
    if(dirty&&!saved){pending.current=null;setDialog('leave');return;}
    exit();
  }
  async function pick(source:'appareil'|'bibliotheque'){
    setDialog(undefined);
    try{const p=await choisirPhoto(source);if(p)setPhoto(p);}
    catch{setError('Impossible d’ouvrir les photos. Vérifie les permissions.');}
  }
  async function save(){
    if(lock.current||editing!==undefined)return;
    Keyboard.dismiss();
    const draft:Brouillon={name,servings_default:parts,image_url:recipe?.image_url,
      prep_minutes:prep===''?null:Number(prep),cook_minutes:cook===''?null:Number(cook),
      ingredients:rows.map(({key,...row})=>row)};
    if(!name.trim()||[prep,cook].some(v=>v!==''&&(!/^\d+$/.test(v)||Number(v)>10080))){
      setDetail(false);setError(!name.trim()?'Donne un nom à ta recette.':'Indique des durées en minutes entières, de 0 à 10 080.');return;
    }
    const invalid=rows.find(i=>!(i.quantity_per_serving>0));
    if(invalid){setEditing(invalid.key);return;}
    const issue=valideBrouillon(draft);
    if(issue){setError(issue);return;}
    lock.current=true;setBusy(true);setError('');setWarning('');
    try{
      if(photo){
        const result=await deposerPhoto(photo.base64);
        if(result.ok&&result.url)draft.image_url=result.url;
        else setWarning('La nouvelle photo n’a pas pu être envoyée. Tu pourras réessayer depuis Modifier.');
      }
      const result=recipe?await modifierRecette(recipe,draft,rows):await creerRecette(draft);
      if(!result.ok){setError(result.erreur??'Enregistrement impossible. Tes saisies sont conservées.');return;}
      setSaved(true);
    }catch{setError('Connexion interrompue. Vérifie tes recettes avant de réessayer.');}
    finally{lock.current=false;setBusy(false);}
  }
  const active=rows.find(i=>i.key===editing);
  const showRight=!!panes||detail||editing!==undefined;
  const cover=photo?'data:image/jpeg;base64,'+photo.base64:recipe?.image_url;
  const header=(title:string)=><View style={ds.section}>
    <IconButton icon="chevron-left" label="Retour" onPress={back} disabled={busy}/>
    <Text style={[ds.title,{flex:1}]}>{title}</Text>
    {keyboard&&<IconButton icon="chevron-down" label="Masquer le clavier" onPress={Keyboard.dismiss}/>}
  </View>;
  const message=!!error&&<Text accessibilityLiveRegion="assertive" style={ui.error}>{error}</Text>;
  const servings=parts+' personne'+(parts===1?'':'s');
  if(saved)return <SafeAreaView style={[rs.page,panes&&{paddingRight:"50%"}]}>
    <ScrollView contentContainerStyle={[rs.body,{flexGrow:1,justifyContent:'center',maxWidth:420}]}>
      <Feather name="check-circle" size={40} color={colors.accent}/>
      <Text style={ds.title}>{recipe?'Modifications enregistrées':'Recette créée'}</Text>
      <Text style={ds.subtitle}>{name.trim()} · {servings}</Text>
      {!!warning&&<Text style={ui.error}>{warning}</Text>}
      <Action onPress={exit}>{recipe?'Voir la recette':'Retrouver mes recettes'}</Action>
    </ScrollView>
  </SafeAreaView>;
  return <SafeAreaView edges={recipe?['top','left','right']:['top','left','right','bottom']} style={rs.page}>
    <PaneBackground standalone={!recipe}/>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
      <View style={{flex:1,flexDirection:'row'}}>
        <View style={{width:panes?panes.first+(!recipe&&pad?54:0):undefined,flex:panes?undefined:1,display:!panes&&showRight?'none':'flex'}}>
          <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:gutter,gap}}>
            {header(recipe?'Modifier la recette':'Nouvelle recette')}
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={cover?'Changer la photo':'Ajouter une photo'}
              onPress={()=>{Keyboard.dismiss();if(Platform.OS==='web')void pick('bibliotheque');else setDialog('photo');}}
              style={{height:compact?123:175,backgroundColor:colors.accentSoft,borderRadius:20,overflow:'hidden',justifyContent:'center',alignItems:'center',gap:9}}>
              {cover?<><Photo recipe name={name} url={cover} style={{width:'100%',height:'100%'}}/>
                <View style={[ui.row,{position:'absolute',bottom:10,left:12,backgroundColor:colors.surface,padding:10,borderRadius:14}]}>
                  <Feather name="camera" size={16} color={colors.accent}/><Text style={ui.link}>Changer la photo</Text>
                </View></>:<><Feather name="camera" size={27} color={colors.accent}/><Text style={ui.link}>Ajouter une photo</Text></>}
            </Pressable>
            <View style={{gap:7}}>
              <Text style={ds.name}>Nom de la recette</Text>
              <TextInput accessibilityLabel="Nom de la recette" editable={!busy} maxLength={160} value={name}
                onChangeText={v=>{setName(v);setError('');}} placeholder="Ex. Gratin de courgettes" style={ds.input}/>
            </View>
            <View style={ds.row}><Feather name="users" size={19} color={colors.accent}/><Text style={[ds.name,{flex:1}]}>Personnes</Text>
              <Portions value={parts} onChange={setParts} disabled={busy||editing!==undefined}/>
            </View>
            <View style={[ui.row,{alignItems:'flex-start',flexWrap:'wrap'}]}>
              {[{label:'Préparation',value:prep,set:setPrep},{label:'Cuisson',value:cook,set:setCook}].map(f=>
                <View key={f.label} style={{flex:1,minWidth:120,gap:7}}>
                  <Text style={ds.name}>{f.label}</Text>
                  <View style={[ds.input,ui.row,{paddingVertical:0}]}>
                    <TextInput accessibilityLabel={f.label+' en minutes'} editable={!busy} keyboardType="number-pad" value={f.value}
                      onChangeText={v=>{f.set(v);setError('');}} maxLength={5} placeholder="—" style={{flex:1,minWidth:0,minHeight:48,color:colors.text,fontSize:17}}/>
                    <Text style={ds.detail}>min</Text>
                  </View>
                </View>)}
            </View>
            <Pressable accessibilityRole="checkbox" accessibilityState={{checked:cook==='0'}} disabled={busy}
              onPress={()=>{Keyboard.dismiss();setCook(cook==='0'?'':'0');setError('');}} style={[ui.row,{minHeight:44}]}>
              <Feather name={cook==='0'?'check-square':'square'} size={21} color={colors.accent}/><Text style={ui.link}>Sans cuisson</Text>
            </Pressable>
            {!!recipe?.kcal_per_serving&&<Text style={ds.detail}>{recipe.kcal_per_serving} kcal par personne</Text>}
            {!!recipe?.description&&<Notice title="Préparation" detail={recipe.description}/>}
          </ScrollView>
          {!panes&&<View style={ui.footer}>{message}<Action onPress={()=>{Keyboard.dismiss();setDetail(true);}}>Ingrédients →</Action></View>}
        </View>
        <View style={[panes?ds.pane:{flex:1},!showRight&&{display:'none'}]}>
          {editing!==undefined?<IngredientEditor row={active} parts={parts} products={produits} close={close}
            apply={item=>{
              const next={...item,key:active?.key??seq.current++,id:active?.id??nouvelIdEnvoi()};
              setRows(list=>active?list.map(i=>i.key===active.key?next:i):[...list,next]);
              setError('');close();void recharger();
            }}
            remove={()=>{
              if(active){setRemoved({row:active,index:rows.indexOf(active)});setRows(list=>list.filter(i=>i.key!==active.key));}
              close();
            }}/>
          :<>
            <View style={{paddingHorizontal:gutter,paddingTop:gutter,paddingBottom:12,gap:10}}>
              {panes?<Section title="Ingrédients" action={<Text style={ui.detail}>Pour {servings}</Text>}/>:header('Ingrédients')}
              {!panes&&<Text style={ui.detail}>{name||'Nouvelle recette'} · {servings}</Text>}
              <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{Keyboard.dismiss();setDetail(true);setEditing('new');}}
                style={[ds.button,ui.row,{backgroundColor:colors.accentSoft}]}>
                <Feather name="plus" color={colors.accent} size={19}/><Text style={ui.link}>Ajouter un ingrédient</Text>
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:gutter,gap:7,paddingBottom:12}}>
              {!rows.length&&<View style={{padding:24,backgroundColor:colors.surface,borderRadius:18,gap:12}}>
                <Feather name="shopping-bag" color={colors.accent} size={27}/>
                <Text style={ds.subtitle}>Que faut-il pour ce plat ?</Text>
                <Text style={ui.subtitle}>Choisis un produit ou saisis un nom. Indique les quantités pour {servings}.</Text>
              </View>}
              {rows.map(row=><Pressable key={row.key} accessibilityRole="button" accessibilityLabel={'Modifier '+row.name}
                style={ds.row} disabled={busy} onPress={()=>{Keyboard.dismiss();setDetail(true);setEditing(row.key);}}>
                <Photo name={row.name} url={produits.find(p=>p.id===row.product_id)?.image_url} style={{width:44,height:44}}/>
                <Text style={[ds.name,{flex:1}]}>{row.name}</Text>
                <Text style={[ui.link,{maxWidth:'35%'}]}>{totalForPeople(String(row.quantity_per_serving),parts)} {row.unit}</Text>
                <Feather name="chevron-right" color={colors.accent} size={17}/>
              </Pressable>)}
            </ScrollView>
            <View style={{paddingHorizontal:gutter,paddingVertical:8,gap:7}}>
              {removed&&<View style={rs.row}><Text style={[ds.detail,{flex:1}]}>{removed.row.name} retiré</Text>
                <Pressable accessibilityRole="button" disabled={busy} style={rs.back} onPress={()=>{
                  const next=[...rows];next.splice(removed.index,0,removed.row);setRows(next);setRemoved(undefined);
                }}><Text style={ui.link}>Annuler le retrait</Text></Pressable></View>}
              {message}
              <Action disabled={busy} onPress={save}>{busy?'Enregistrement…':recipe?'Enregistrer les modifications':'Créer la recette'}</Action>
            </View>
          </>}
        </View>
      </View>
    </KeyboardAvoidingView>
    <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={()=>setDialog(undefined)}>
      <View style={[rs.sheet,panes&&{paddingRight:"52%"}]}><ScrollView style={{maxHeight:'100%',flexGrow:0}} contentContainerStyle={rs.dialog}>
        {dialog==='photo'?<>
          <Text style={rs.section}>Photo du plat</Text>
          <Action onPress={()=>pick('bibliotheque')}>Choisir une photo</Action>
          <Action secondary onPress={()=>pick('appareil')}>Prendre une photo</Action>
          <Action secondary onPress={()=>setDialog(undefined)}>Annuler</Action>
        </>:<>
          <Text style={rs.section}>Quitter sans enregistrer ?</Text>
          <Text style={rs.text}>Les changements apportés à la recette seront perdus.</Text>
          <Action onPress={()=>setDialog(undefined)}>Continuer à modifier</Action>
          <Action secondary onPress={()=>{setDialog(undefined);setLeave(true);}}>Abandonner les modifications</Action>
        </>}
      </ScrollView></View>
    </Modal>
    {!keyboard&&editing===undefined&&<RetourDuo onBack={back} inset={false} disabled={busy}/>}
  </SafeAreaView>;
}
