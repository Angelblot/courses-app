import { Repere } from '../Repere';
import { doublonsPossibles, manquesAPreciser } from '../../lib/session-courses';
import { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMaison } from '../../contexts/useMaison';
import { construireItems, separerAilleurs } from '../../lib/consolidation';
import { envoyerListe } from '../../lib/cart-jobs';
import { nouvelIdEnvoi } from '../../lib/id-envoi';
import { Action, ui } from '../MaisonUI';
export function EtapeGeneration(){
 const {w,acheter,loading,erreur:loadError,stale,p,r}=useMaison();
 const [sending,setSending]=useState(false),[error,setError]=useState<string|null>(null);const lock=useRef(false),idEnvoi=useRef(nouvelIdEnvoi());
 const aVerifier=doublonsPossibles(acheter,w.doublonsValides,w.distincts).length>0||manquesAPreciser(w,p.produits.map(x=>x.id)).length>0;
 const disabled=aVerifier||loading||!!loadError||stale||!acheter.length||acheter.some(l=>l.aPreciser)||!w.drives.length||sending;
 async function send(){if(disabled||lock.current)return;lock.current=true;setSending(true);setError(null);try{const result=await envoyerListe(construireItems(separerAilleurs(acheter,p.produits).drive,p.produits),w.drives,idEnvoi.current);if(result.ok&&result.id){const ailleurs=separerAilleurs(acheter,p.produits).ailleurs;w.reinitialiser();for(const l of ailleurs)if(l.product_id)w.ajouterProduitListe(l.product_id,/^unit|^pi/i.test(l.unit??'')?l.totalQuantity:1,false);router.dismissTo('/');router.push(`/suivi/${result.id}`);}else setError(result.erreur??'L’envoi n’a pas abouti. Réessaie.');}catch{setError('Connexion interrompue. Vérifie le suivi avant de réessayer.');}finally{lock.current=false;setSending(false);}}
 return <ScrollView contentContainerStyle={ui.content}>
 <Repere icon="shopping-cart" title="Choisir une enseigne" detail={`${separerAilleurs(acheter,p.produits).drive.length} produits à rechercher · ${w.drives.length} drive(s) sélectionné(s)`}/>
 {loadError&&<><Text style={ui.error}>{loadError}</Text><Action secondary onPress={()=>{p.recharger();r.recharger();}}>Réessayer le chargement</Action></>}
 {['carrefour','leclerc'].map(d=><Action key={d} disabled={sending} secondary={!w.drives.includes(d)} onPress={()=>w.basculerDrive(d)}>{w.drives.includes(d)?'✓ ':''}{d==='carrefour'?'Carrefour':'E.Leclerc'}</Action>)}
 <View style={ui.notice}><Text style={ui.productName}>Envoi sans paiement</Text><Text style={ui.subtitle}>Ouvre Chrome sur ton ordinateur avec le même compte. L’extension prépare le panier, puis tu vérifies et paies sur le site du drive.</Text></View>
 {(aVerifier||stale||acheter.some(l=>l.aPreciser))&&<Text style={ui.error}>Retourne dans ta liste pour vérifier les manques, doublons et conditionnements signalés.</Text>}
 {error&&<Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}{sending&&<ActivityIndicator/>}
 <Action disabled={disabled} onPress={send}>{sending?'Envoi en cours…':'Envoyer à mon ordinateur'}</Action><Action disabled={sending} secondary onPress={()=>router.canGoBack()?router.back():router.replace('/wizard/recap')}>Modifier ma liste</Action>
 </ScrollView>
}
