import {useRef,useState} from 'react';
import {Alert,Image,Linking,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {useMaison} from '../../contexts/useMaison';
import {useWizard} from '../../contexts/WizardContext';
import {Action,Photo,ui} from '../../components/MaisonUI';
import {Coche} from '../../components/Coche';
import {colors} from '../../lib/theme';
import {bookPanes} from '../../lib/duo';
import {compare,received,type Shop,type Order} from '../../lib/drive-v4';
import {construireItems,separerAilleurs} from '../../lib/consolidation';
import {envoiExiste,envoyerListe} from '../../lib/cart-jobs';
import {nouvelIdEnvoi} from '../../lib/id-envoi';
import {libelleDrive,libelleEtat,resume,etapesEnvoi} from '../../lib/suivi-libelles';
import {useDerniersPrix} from '../../stores/historique';
import {useSuiviTravail} from '../../stores/suivi';

export default function Drive(){
  const w=useWizard();
  return <Screen key={w.activeList??'main'}/>;
}

function Screen(){
  const {w,p,acheter,loading,erreur,stale}=useMaison();
  const {parDrive}=useDerniersPrix();
  const {width,height,fontScale}=useWindowDimensions(), {left,right}=useSafeAreaInsets();
  const panes=bookPanes(width,height,fontScale,left,right);
  const [skip,setSkip]=useState<string[]>([]);
  const [shop,setShop]=useState<Shop>();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  const active=w.activeList??'main',order=w.order;
  const {travail,chargement}=useSuiviTravail(order?.id??null);
  const job=travail?.id===order?.id?travail:null;
  const eligible=separerAilleurs(acheter,p.produits).drive.filter(l=>!l.aPreciser&&l.product_id&&p.produits.some(x=>x.id===l.product_id));
  const selected=eligible.filter(l=>!skip.includes(l.key));
  const offers=compare(selected,parDrive);
  const price=offers.find(o=>o.shop===shop)?.known;
  const results=order?job?.results?.[order.shop]??[]:[];
  const done=job?.status==='done';
  const keys=order&&done?received(order,active,acheter,results):[];

  async function send(snapshot:Order){
    if(lock.current)return;
    lock.current=true;
    setBusy(true);setError('');
    w.saveOrder({...snapshot,pending:true});
    try{
      const answer=await envoyerListe(snapshot.items,[snapshot.shop],snapshot.id,{annulerAnciennes:false});
      if(!answer.ok)throw Error();
      w.saveOrder({...snapshot,pending:false});
    }catch{
      const found=await envoiExiste(snapshot.id).catch(()=>null);
      if(found)w.saveOrder({...snapshot,pending:false});
      else {
        if(found===false)w.saveOrder();
        setError(found===false?'Envoi non reçu. Vérifie ta connexion et ton compte.':'Envoi incertain. Réessaie avec le même panier pour éviter un doublon.');
      }
    }finally{lock.current=false;setBusy(false);}
  }
  function finish(paid:boolean){
    Alert.alert(paid?'Commande payée ?':'Quitter le suivi ?',
      paid?keys.length+' article(s) confirmé(s) et inchangé(s) seront cochés. Vérifie les remplacements dans ta liste.':'Tous les articles restent dans ta liste. Le panier du magasin reste intact.',
      [{text:'Annuler',style:'cancel'},{text:paid?'Confirmer le paiement':'Fermer',onPress:()=>{
        if(paid)keys.forEach(k=>w.possederLigne(k,true));
        w.saveOrder();setSkip([]);setShop(undefined);setError('');router.navigate('/ma-liste');
      }}]);
  }

  const basket=<>
    <View style={ui.sectionRow}><Text style={ui.title}>Mon drive</Text>
      <Pressable accessibilityRole="button" style={ui.iconButton} onPress={()=>router.push('/commandes')}><Text style={ui.link}>Historique</Text></Pressable>
    </View>
    <View style={s.hero}>
      <View style={ui.row}><View style={{flex:1,gap:8}}>
      <Text style={{color:'#e4efd7',fontSize:15}}>{order?(order.pending&&!job?'ENVOI À VÉRIFIER · ':'PANIER ENVOYÉ · ')+libelleDrive(order.shop):w.shelves?.[active]?.name??'Cette semaine'}</Text>
      <Text style={[ui.section,{color:'white'}]}>{order?order.items.length+' références':selected.length+' sur '+acheter.length+' à envoyer'}</Text>
      {!order&&!!price?.count&&<Text style={[ui.title,{color:'white'}]}>{price.amount}</Text>}
      {!order&&!!price?.count&&<Text style={{color:'white'}}>Estimation sur {price.count}/{selected.length} références</Text>}
      </View><Image source={require('../../assets/drive-v4.png')} style={{width:84,height:76}}/></View>
      <Text style={{color:'white',fontSize:16}}>{order?'Les prochains ajouts restent sur ta liste.':'Décoche ce que tu préfères acheter en magasin.'}</Text>
    </View>
    {!order&&<>
      {!!(erreur||stale)&&<Text style={ui.error}>{erreur||'Une recette manque. Vérifie ta liste.'}</Text>}
      {eligible.length<acheter.length&&<Text style={ui.detail}>{acheter.length-eligible.length} article(s) hors drive ou à préciser resteront sur la liste.</Text>}
      {!eligible.length&&<Action onPress={()=>router.navigate('/ma-liste')}>Compléter ma liste</Action>}
      {eligible.map(l=><View key={l.key} style={s.line}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!skip.includes(l.key)}}
          style={[ui.row,{flex:1,minHeight:48}]} onPress={()=>setSkip(prev=>prev.includes(l.key)?prev.filter(k=>k!==l.key):[...prev,l.key])}>
          <Coche checked={!skip.includes(l.key)}/>
          <Photo name={l.name} url={p.produits.find(x=>x.id===l.product_id)?.image_url} style={{width:38,height:38}}/>
          <Text style={[ui.productName,{flex:1}]}>{l.name}</Text>
        </Pressable>
        {[-1,1].map(n=><View key={n} style={{flexDirection:'row',alignItems:'center'}}>
          {n===1&&<Text style={ui.productName}>{l.totalQuantity}</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel={(n===1?'Augmenter ':'Diminuer ')+l.name}
            disabled={n<0&&l.totalQuantity<=1} style={ui.iconButton} onPress={()=>w.modifierLigne(l.quantityKey??l.key,Math.max(1,l.totalQuantity+n))}>
            <Text style={ui.section}>{n===1?'+':'−'}</Text>
          </Pressable>
        </View>)}
      </View>)}
      {!!acheter.length&&<Action secondary onPress={()=>router.push('/liste')}>Préciser les produits</Action>}
    </>}
  </>;
  const follow=order?<View style={s.card}>
    <Text style={ui.section}>{job?libelleEtat(job.status):busy?'Envoi en cours…':'Vérification de l’envoi…'}</Text>
    {job&&job.status!=='cancelled'&&etapesEnvoi(job.status).map((state,i)=><View key={i} style={ui.row}>
      <Coche checked={state==='fait'}/>
      <Text style={[ui.productName,{flex:1},state==='avenir'&&{color:colors.textMuted}]}>{['Liste transmise','Extension Chrome','Remplissage du panier'][i]}</Text>
    </View>)}
    {job&&<Text style={ui.subtitle}>{done?results.filter(r=>r.ok).length+' résultat(s) positif(s). Vérifie les quantités avant de payer.':resume(job)}</Text>}
    {!job&&!busy&&!chargement&&<>{order.pending?<Action onPress={()=>send(order)}>Réessayer le même envoi</Action>:<Text style={ui.detail}>Suivi indisponible. Reconnexion automatique.</Text>}</>}
    {job&&<Action secondary onPress={()=>router.push(done?{pathname:'/suivi/[id]',params:{id:order.id}}:{pathname:'/suivi/envoye',params:{id:order.id}})}>{done?'Voir le bilan et remplacer':'Détails du suivi'}</Action>}
    {done&&<>
      {results.some(x=>!x.ok)&&<Text style={ui.error}>Des produits manquent. Consulte le bilan avant de payer.</Text>}
      <Action onPress={()=>Linking.openURL(order.shop==='carrefour'?'https://www.carrefour.fr/':'https://www.leclercdrive.fr/').catch(()=>setError('Impossible d’ouvrir le site du drive.'))}>Vérifier et payer chez {libelleDrive(order.shop)}</Action>
      {active===order.listId?<Action secondary onPress={()=>finish(true)}>J’ai payé · cocher {keys.length} article(s)</Action>:
        <Action secondary onPress={()=>router.navigate('/ma-liste')}>Revenir à la liste « {w.shelves?.[order.listId]?.name??'Cette semaine'} »</Action>}
    </>}
    {job&&['done','cancelled','failed'].includes(job.status)&&<Action secondary onPress={()=>finish(false)}>Fermer sans cocher</Action>}
  </View>:null;
  const comparison=!order&&!!selected.length&&<>
    <Text style={ui.section}>Choisir un drive</Text>
    <Text style={ui.detail}>Prix de tes dernières factures, hors frais. {offers[0].common.count?'Comparaison sur '+offers[0].common.count+' références communes.':'Aucune référence avec un prix dans les deux enseignes.'}</Text>
    {offers.map(o=><Pressable key={o.shop} accessibilityRole="radio" accessibilityState={{checked:shop===o.shop}} onPress={()=>setShop(o.shop)}
      style={[s.card,shop===o.shop&&{borderColor:colors.accent,backgroundColor:colors.accentSoft}]}>
      <View style={ui.sectionRow}><Text style={ui.section}>{libelleDrive(o.shop)}</Text><Coche checked={shop===o.shop}/></View>
      {!!o.common.count&&<Text style={ui.productName}>{o.common.amount} à produits identiques</Text>}
      <Text style={ui.detail}>{o.known.count?o.known.amount+' estimés sur '+o.known.count+'/'+selected.length+' références':'Prix inconnus'}</Text>
    </Pressable>)}
    <Text style={ui.detail}>L’extension Chrome remplira le panier sur ton ordinateur. Aucun paiement automatique.</Text>
  </>;
  const submit=!order&&!!selected.length&&<Action disabled={!shop||busy||loading||!!erreur||stale||!!w.envoiEnDoute}
    onPress={()=>shop&&send({id:nouvelIdEnvoi(),shop,listId:active,keys:selected.map(l=>l.key),items:construireItems(selected,p.produits)})}>
    {shop?'Envoyer à '+libelleDrive(shop):'Sélectionne une enseigne'}</Action>;
  const snapshot=order?.items.map((item,i)=><View key={i} style={s.line}>
    <Photo name={item.name} url={p.produits.find(x=>x.id===item.product_id)?.image_url} style={{width:44,height:44}}/>
    <Text style={[ui.productName,{flex:1}]}>{item.name}</Text><Text style={ui.link}>× {item.quantity}</Text>
  </View>);
  const actions=<>{follow}{comparison}{!!error&&<Text style={ui.error}>{error}</Text>}</>;
  return <SafeAreaView edges={['top','left','right']} style={[ui.screen,{flexDirection:'row'}]}>
    <ScrollView style={panes?{width:panes.first,flexGrow:0}:{flex:1}} contentContainerStyle={s.body}>
      {basket}{!panes&&actions}{snapshot}{!panes&&submit}
    </ScrollView>
    {panes&&<View style={{flex:1,borderLeftWidth:1,borderColor:colors.border}}>
      <ScrollView contentContainerStyle={s.body}>{actions}{!order&&!selected.length&&<Text style={ui.subtitle}>Sélectionne des articles à gauche pour comparer les drives.</Text>}</ScrollView>
      <View style={{padding:14}}>{submit}</View>
    </View>}
  </SafeAreaView>;
}

const s=StyleSheet.create({
  body:{padding:18,gap:12},
  hero:{padding:20,borderRadius:22,gap:8,backgroundColor:colors.accent},
  card:{padding:16,borderRadius:20,gap:14,backgroundColor:colors.surface,borderWidth:2,borderColor:'transparent'},
  line:{padding:10,borderRadius:16,backgroundColor:colors.surface,flexDirection:'row',alignItems:'center',gap:4},
});
