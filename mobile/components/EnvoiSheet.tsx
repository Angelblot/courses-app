import {useState} from 'react';
import {View} from 'react-native';
import {router} from 'expo-router';
import {useWizard} from '../contexts/WizardContext';
import {envoiExiste} from '../lib/cart-jobs';
import {Feuille} from './Feuille';
import {Action,ui} from './MaisonUI';
import {Notice} from './design';

// Reprise des installations qui avaient un envoi incertain avant la V4.
// Ne jamais reconstituer un ancien panier à partir de la liste d’aujourd’hui.
export function EnvoiSheet({visible,onFermer,onNonRecu}:{visible:boolean;onFermer:()=>void;
  /** Ouverte depuis Drive : on y reste, et un parcours en cours garde son étape. */
  onNonRecu?:()=>void}){
  const w=useWizard();
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  async function check(){
    const id=w.envoiEnDoute;
    if(!id||busy)return;
    setBusy(true);
    try{
      const exists=await envoiExiste(id);
      if(exists===null){setError(true);return;}
      w.retenirEnvoi();
      if(!onNonRecu)w.allerEtape();
      onFermer();
      if(exists)router.push({pathname:'/suivi/envoye',params:{id}});
      else if(onNonRecu)onNonRecu();
      else router.dismissTo('/drive');
    }catch{setError(true);}
    finally{setBusy(false);}
  }
  return <Feuille visible={visible} onFermer={onFermer} nom="Vérifier l’envoi">
    <View style={[ui.footer,{paddingBottom:42,borderRadius:24}]}>
      <Notice title="Envoi à vérifier" warning detail={error?'Connexion indisponible. Réessaie au retour du réseau.':'Vérifie si ton panier a été reçu avant de préparer un autre envoi.'}/>
      <Action disabled={busy} onPress={check}>{busy?'Vérification…':'Vérifier cet envoi'}</Action>
      <Action secondary disabled={busy} onPress={onFermer}>Plus tard</Action>
    </View>
  </Feuille>;
}
