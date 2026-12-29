import { Text } from '../design/Text';
import {ScrollView} from 'react-native';
import {router} from 'expo-router';
import {useWizard} from '../../contexts/WizardContext';
import {shops} from '../../lib/drive';
import {libelleDrive} from '../../lib/suivi-libelles';
import {useExtension} from '../../stores/extension';
import {EtatExtension} from '../EtatExtension';
import {Action,ui} from '../MaisonUI';
import {Cell,Section} from '../design';

export function EtapeGeneration(){
  const w=useWizard(), extension=useExtension();
  return <ScrollView contentContainerStyle={ui.content}>
    <EtatExtension etat={extension} attendu="remplissage"/>
    <Section title="Enseigne préférée"/>
    {shops.map(shop=><Cell key={shop} icon="shopping-bag" title={libelleDrive(shop)}
      selected={w.drives[0]===shop} onPress={()=>{
        for(const current of w.drives)if(current!==shop)w.basculerDrive(current);
        if(!w.drives.includes(shop))w.basculerDrive(shop);
      }}/>)}
    <Text style={ui.detail}>Ce choix est enregistré sur cet appareil. Tu pourras changer de drive avant chaque envoi.</Text>
    <Cell icon="link" title="Vérifier les liens produits" onPress={()=>router.push('/liens')}/>
    <Action onPress={()=>router.canGoBack()?router.back():router.replace('/compte')}>Terminé</Action>
  </ScrollView>;
}
