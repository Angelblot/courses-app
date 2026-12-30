import {PaneBackground} from '../../components/design/PaneBackground';
import {ds,useLayout,Notice,Section,Stepper,IconButton} from '../../components/design';
import {EnvoiSheet} from '../../components/EnvoiSheet';
import {ReglerSheet} from '../../components/ReglerSheet';
import {EtatExtension} from '../../components/EtatExtension';
import {useExtension} from '../../stores/extension';
import {useLayoutEffect,useRef,useState} from 'react';
import { Text } from '../../components/design/Text';
import {AccessibilityInfo,Alert,Image,Linking,Pressable,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {useMaison} from '../../contexts/useMaison';
import {useWizard} from '../../contexts/WizardContext';
import {Action,Photo,ui,useAnnulation} from '../../components/MaisonUI';
import {Coche} from '../../components/Coche';
import {colors} from '../../lib/theme';
import {PaneBar,PaneScroll} from '../../components/design/PaneScroll';
import {shops,compare,empreintePaiement,raisonExclusion,received,invoiceDates,type Shop,type Order} from '../../lib/drive';
import {pointsAPreciser} from '../../lib/session-courses';
import {construireItems,separerAilleurs} from '../../lib/consolidation';
import {envoiExiste,envoyerListe} from '../../lib/cart-jobs';
import {nouvelIdEnvoi} from '../../lib/id-envoi';
import {libelleDrive,libelleEtat,resume,etapesEnvoi} from '../../lib/suivi-libelles';
import {useDerniersPrix} from '../../stores/historique';
import {preparerRecherches} from '../../stores/recherches-drive';
import {useSuiviTravail,useTravailActif} from '../../stores/suivi';

export default function Drive(){
  const w=useWizard();
  return <Screen key={w.activeList??'main'}/>;
}

function Screen(){
  const {w,p,acheter,loading,erreur,stale}=useMaison();
  const extension=useExtension();
  const {parDrive}=useDerniersPrix();
  const {panes,primary}=useLayout();
  const [skip,setSkip]=useState<string[]>([]);
  const [chosen,setShop]=useState<Shop>();
  const shop=chosen??shops.find(k=>k===w.drives[0]);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [regler,setRegler]=useState(false),[verifier,setVerifier]=useState(false),[nonRecu,setNonRecu]=useState(false);
  const undo=useAnnulation();
  const lock=useRef(false);
  const active=w.activeList??'main',order=w.order;
  const {travail,chargement}=useSuiviTravail(order?.id??null);
  const {travail:accountJob}=useTravailActif();
  const job=travail?.id===order?.id?travail:null;
  const eligible=separerAilleurs(acheter,p.produits).drive.filter(l=>!l.aPreciser&&l.product_id&&p.produits.some(x=>x.id===l.product_id));
  const catalogue=new Set(p.produits.map(x=>x.id));
  const excluded=acheter.filter(l=>!eligible.includes(l)).map(l=>({name:l.name,raison:raisonExclusion(l,catalogue)}));
  // Les mêmes points que le bilan, dans la même feuille.
  const {manques,doublons,ingredients,noms}=pointsAPreciser(w,acheter,catalogue);
  const points=manques.length+doublons.length+ingredients.length;
  const selected=eligible.filter(l=>!skip.includes(l.key));
  const offers=compare(selected,parDrive);
  const missing=selected.filter(l=>shops.some(k=>!parDrive[k]?.has(l.product_id!)));
  const price=offers.find(o=>o.shop===shop)?.known;
  const results=order?job?.results?.[order.shop]??[]:[];
  const done=job?.status==='done';
  const keys=order&&done?received(order,active,acheter,results):[];

  const payees=acheter.filter(l=>keys.includes(l.key));

  // Une liste partagée peut changer sous la boîte de confirmation native.
  const check=empreintePaiement(active,order?.id,payees,w.manques);
  const current=useRef<string|null>(null);
  useLayoutEffect(()=>{
    current.current=check;
    return ()=>{current.current=null;};
  },[check]);
  useLayoutEffect(()=>{setSkip([]);setShop(undefined);setError('');setNonRecu(false);},[active]);

  async function send(snapshot:Order){
    if(lock.current)return;
    lock.current=true;
    setBusy(true);setError('');setNonRecu(false);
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
        if(current.current!==check){
          setError('La liste a changé. Vérifie les articles avant de confirmer à nouveau.');
          return;
        }
        if(paid)payees.forEach(l=>w.possederLigne(l,true));
        w.saveOrder();setSkip([]);setShop(undefined);setError('');router.navigate('/ma-liste');
      }}]);
  }

  const summary=(
    <View style={s.hero}>
      <View style={ui.row}><View style={{flex:1,gap:8}}>
      <Text style={{color:'#e4efd7',fontSize:15}}>{order?(order.pending&&!job?'ENVOI À VÉRIFIER · ':'PANIER ENVOYÉ · ')+libelleDrive(order.shop):w.shelves?.[active]?.name??'Cette semaine'}</Text>
      <Text style={[ui.section,{color:'white'}]}>{order?order.items.length+' références':selected.length+' sur '+acheter.length+' à envoyer'}</Text>
      {!order&&!!price?.count&&<Text style={[ui.title,{color:'white'}]}>{price.amount}</Text>}
      {!order&&!!price?.count&&<Text style={{color:'white'}}>Estimation sur {price.count}/{selected.length} références</Text>}
      </View><Image source={require('../../assets/panier.png')} style={{width:84,height:76}}/></View>
      <Text style={{color:'white',fontSize:16}}>{order?'Les prochains ajouts restent sur ta liste.':'Décoche ce que tu préfères acheter en magasin.'}</Text>
    </View>
  );
  const basket=<>
    <View style={ui.sectionRow}><Text style={ui.title}>{order?'Suivi du drive':'Vérifier la liste'}</Text>
      <Pressable accessibilityRole="button" style={ui.iconButton} onPress={()=>router.push('/commandes')}><Text style={ui.link}>Historique</Text></Pressable>
    </View>
    {order&&summary}
    {!order&&accountJob&&<Pressable accessibilityRole="button" style={ds.notice} onPress={()=>router.push({pathname:'/suivi/[id]',params:{id:accountJob.id}})}>
      <Text style={ds.name}>Dernier envoi du compte · {libelleEtat(accountJob.status)}</Text>
      <Text style={ds.detail}>Consulter le suivi avant un nouvel envoi →</Text>
    </Pressable>}
    {!order&&<>
      <Section title={selected.length+' sur '+eligible.length+' pour le drive'} action={eligible.length>0&&<IconButton signe={skip.length?'case':'casecochee'} label={skip.length?'Tout sélectionner':'Tout désélectionner'} onPress={()=>setSkip(skip.length?[]:eligible.map(l=>l.key))}/>}/>
      {w.envoiEnDoute&&<Action secondary onPress={()=>setVerifier(true)}>Vérifier le dernier envoi</Action>}
      {nonRecu&&<Text style={ui.detail}>Envoi non reçu, tu peux le refaire.</Text>}
      {!!(erreur||stale)&&<Text style={ui.error}>{erreur||'Une recette manque. Vérifie ta liste.'}</Text>}
      {!!excluded.length&&<Notice warning title="Restent sur ta liste" detail={excluded.map(x=>x.name+' · '+x.raison).join('\n')}/>}
      {!acheter.length&&<Action onPress={()=>router.navigate('/ma-liste')}>Compléter ma liste</Action>}
      {eligible.map(l=><View key={l.key} style={s.line}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!skip.includes(l.key)}}
          style={[ui.row,{flex:1,minHeight:48}]} onPress={()=>setSkip(prev=>prev.includes(l.key)?prev.filter(k=>k!==l.key):[...prev,l.key])}>
          <Coche checked={!skip.includes(l.key)}/>
          <Photo name={l.name} url={p.produits.find(x=>x.id===l.product_id)?.image_url} style={{width:38,height:38}}/>
          <Text style={[ui.productName,{flex:1}]}>{l.name}</Text>
        </Pressable>
        <Stepper label={l.name} value={l.totalQuantity} max={999} onChange={n=>w.modifierLigne(l.quantityKey??l.key,n)}/>
      </View>)}
      {/* La feuille règle les noms, doublons et ingrédients ; un conditionnement ou une note gardée se règle sur sa ligne. */}
      {points>0?<Action secondary disabled={loading||!!erreur} onPress={()=>{setRegler(true);if(noms.length)void preparerRecherches(noms);}}>Préciser les produits</Action>
        :excluded.length>0&&<Action secondary onPress={()=>router.navigate('/ma-liste')}>{excluded.some(x=>x.raison!=='hors drive')?'Préciser dans ma liste':'Voir ma liste'}</Action>}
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
      {active===order.listId&&order.keys.some(key=>!keys.includes(key))&&<Notice warning title="Vérification manuelle" detail={order.items.filter((_,i)=>!keys.includes(order.keys[i])).map(x=>x.name).join(', ')+' · ces lignes ne seront pas cochées automatiquement.'}/>}
      {results.some(x=>!x.ok)&&<Text style={ui.error}>Des produits manquent. Consulte le bilan avant de payer.</Text>}
      <Action onPress={()=>Linking.openURL(order.shop==='carrefour'?'https://www.carrefour.fr/':'https://www.leclercdrive.fr/').catch(()=>setError('Impossible d’ouvrir le site du drive.'))}>Vérifier et payer chez {libelleDrive(order.shop)}</Action>
      {active===order.listId?<Action secondary onPress={()=>finish(true)}>J’ai payé · cocher {keys.length} article(s)</Action>:
        <Action secondary onPress={()=>{w.chooseList(order.listId);router.navigate('/ma-liste');}}>Revenir à la liste « {w.shelves?.[order.listId]?.name??'Cette semaine'} »</Action>}
    </>}
    {job&&['done','cancelled','failed'].includes(job.status)&&<Action secondary onPress={()=>finish(false)}>Fermer sans cocher</Action>}
  </View>:null;
  const comparison=!order&&!!selected.length&&<>
    <Text style={ui.title}>Choisir mon drive</Text>
    {summary}
    {!!missing.length&&<Notice warning title="Prix incomplets" detail={'Exclus de la comparaison · '+missing.map(l=>l.name).join(', ')}/>}
    <Text style={ui.detail}>Prix de tes dernières factures, hors frais. {offers[0].common.count?'Comparaison sur '+offers[0].common.count+' références communes.':'Aucune référence avec un prix dans les deux enseignes.'}</Text>
    {offers.map(o=><Pressable key={o.shop} accessibilityRole="radio" accessibilityState={{checked:shop===o.shop}} onPress={()=>setShop(o.shop)}
      style={[s.card,shop===o.shop&&{borderColor:colors.accent,backgroundColor:colors.accentSoft}]}>
      <View style={ui.sectionRow}><Text style={ui.section}>{libelleDrive(o.shop)}</Text><Coche checked={shop===o.shop}/></View>
      {!!o.common.count&&<Text style={ui.productName}>{o.common.amount} à produits identiques</Text>}
      <Text style={ui.detail}>{o.known.count?o.known.amount+' estimés sur '+o.known.count+'/'+selected.length+' références':'Prix inconnus'}</Text>
      {!!o.known.count&&<Text style={ui.detail}>{invoiceDates(selected,parDrive[o.shop])}</Text>}
    </Pressable>)}
    <EtatExtension etat={extension} attendu="remplissage" compact/>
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
  return <SafeAreaView edges={['top','left','right']} style={ui.screen}>
    <PaneBackground/>
    <View style={{flex:1,flexDirection:'row'}}>
    <PaneScroll style={primary}>
      {basket}{!panes&&actions}{snapshot}{!panes&&submit}
    </PaneScroll>
    {panes&&<View style={ds.pane}>
      <PaneScroll>{actions}{!order&&!selected.length&&<Notice title={eligible.length?'Choisir mon drive':acheter.length?'Aucune référence prête':'Ta liste est vide'} detail={eligible.length?'Sélectionne des articles à gauche pour comparer les drives.':acheter.length?'Associe un produit disponible en drive à chaque note à envoyer. Les autres achats restent dans ta liste.':'Ajoute un produit ou une recette pour préparer ton panier.'}/>}</PaneScroll>
      <PaneBar>{submit}</PaneBar>
    </View>}
    </View>
    {undo.toastPied}
    <ReglerSheet visible={regler} onFermer={()=>setRegler(false)} manques={manques} doublons={doublons} ingredients={ingredients} products={p.produits} onRetrait={undo.proposer} toast={undo.toastPied}/>
    <EnvoiSheet visible={verifier} onFermer={()=>setVerifier(false)} onNonRecu={()=>{
      setNonRecu(true);
      // iOS n'a pas de région live, et la feuille qui se ferme couvrirait l'annonce.
      setTimeout(()=>AccessibilityInfo.announceForAccessibility('Envoi non reçu, tu peux le refaire.'),600);
    }}/>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  hero:{padding:20,borderRadius:22,gap:8,backgroundColor:colors.accent},
  card:{padding:16,borderRadius:20,gap:14,backgroundColor:colors.surface,borderWidth:2,borderColor:'transparent'},
  line:{padding:10,borderRadius:16,backgroundColor:colors.surface,flexDirection:'row',alignItems:'center',gap:4},
});
