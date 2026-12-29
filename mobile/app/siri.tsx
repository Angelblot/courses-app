import {PaneBackground} from '../components/design/PaneBackground';
import {Spread} from '../components/design/Spread';
import { PhrasesSiri } from '../components/PhrasesSiri';
import { Repere } from '../components/Repere';
import { RetourDuo } from '../components/RetourDuo';
import { useWizard } from '../contexts/WizardContext';
import { useFoyer } from '../stores/foyer';
import { Text } from '../components/design/Text';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { nativeInbox } from '../lib/native-inbox';
import { Action, Head, ui, EspaceBas } from '../components/MaisonUI';
import { colors } from '../lib/theme';
import { LiaisonRappels } from '../components/LiaisonRappels';

/** Mode d'emploi de Siri et du widget, ouvert depuis Réglages. */
export default function Siri() {
  const w = useWizard();
  const {foyer,erreur,recharger} = useFoyer();
  const retour = () => { if (router.canGoBack()) router.back(); else router.dismissTo('/compte'); };
  return <SafeAreaView edges={['top','left','right']} style={ui.screen}>
    <PaneBackground standalone/>
    <Spread standalone firstFooter={<RetourDuo onBack={retour}/>} first={<>
      <Head title="Siri et widget" back onBack={retour} avatar={false} />
      <View style={s.carte}>
        <Text style={ui.productName}>Cette semaine · Siri et widget</Text>
        <Text style={s.texte}>Sur ton iPad, ajoute le widget Courses « Ma liste · Cuisine » en très grand format. Touche-le pour retrouver tous les rayons et cocher tes achats.</Text>
        <Text style={s.texte}>Siri, Rappels et le widget utilisent toujours « Cette semaine », même si tu consultes une autre liste. Après une dictée Siri, ouvre Courses sur l’appareil qui a reçu la demande pour la transmettre.</Text>
        {!!erreur&&<><Text style={ui.error}>{erreur}</Text><Action secondary onPress={recharger}>Recharger le foyer</Action></>}
        {w.sharing ? <>
          <Text style={w.problem?ui.error:ui.detail}>{w.problem?'Synchronisation en attente. Tes changements restent sur cet appareil.':w.sharing.revision?'Partage du foyer activé.':'Connexion au foyer…'}</Text>
          {!!w.lastSync&&<Text style={ui.detail}>Dernière synchronisation · {new Date(w.lastSync).toLocaleTimeString('fr-FR')}</Text>}
          <Action disabled={w.syncing} onPress={w.syncNow}>{w.syncing?'Synchronisation…':'Synchroniser maintenant'}</Action>
          <Action secondary onPress={()=>w.share()}>Désactiver sur cet appareil</Action>
        </> : <Action secondary disabled={!foyer} onPress={()=>{
          if(foyer)Alert.alert('Partager avec '+foyer.name+' ?',
            'La liste de cet appareil, les repas, les quantités et les ajouts Siri ou Rappels seront fusionnés avec la liste du foyer. Ses membres pourront les lire, les modifier et les vider. Tu peux désactiver le partage sur cet appareil.',
            [{text:'Annuler',style:'cancel'},{text:'Partager',onPress:()=>w.share(foyer.id)}]);
        }}>Partager la liste avec le foyer</Action>}
      </View>
    </>} intro={<Repere icon="mic" title="« Siri, ajoute du café dans Courses »" detail="Dis directement le nom enregistré. Pour plusieurs cafés, choisis les produits ci-dessous."/>} second={<>
      <PhrasesSiri/>
      <Action secondary onPress={()=>router.navigate('/cuisine')}>Ouvrir l’écran Cuisine</Action>
      <View style={s.carte}>
        <View style={s.tete}><View style={[s.pastille, { backgroundColor: '#6E4F9A' }]}><Feather name="mic" size={17} color="#FFFFFF" /></View><Text style={ui.productName}>1 · Essayer une phrase</Text></View>
        {nativeInbox ? <>
          <Text style={s.texte}>Dis « Ajoute crème fraîche dans Courses » : ça marche en une phrase pour tes produits et les phrases retenues dans leur fiche.</Text>
          <Text style={[s.texte, s.discret]}>Un produit inconnu peut rester en texte libre. Si Siri affiche le catalogue, dis « Note un manque dans Courses », puis dicte le nom et confirme. Tu pourras choisir une référence plus tard.</Text>
        </> : <Text style={s.texte}>Siri est disponible dans la version iPhone et iPad, avec les raccourcis natifs. Il ne fonctionne pas dans cet aperçu web ni dans Expo Go.</Text>}
      </View>
      <LiaisonRappels />
      <View style={s.carte}>
        <View style={s.tete}><View style={[s.pastille, { backgroundColor: colors.accent }]}><Feather name="grid" size={17} color="#FFFFFF" /></View><Text style={ui.productName}>Depuis l’écran d’accueil</Text></View>
        <Text style={s.texte}>Ajoute le widget Courses « Les essentiels ». Le grand format affiche six produits habituels avec leurs photos : touche + pour en ajouter un, puis « Suivants » pour changer de sélection. La coche confirme l’enregistrement sur cet appareil.</Text>
        <Text style={s.texte}>Ouvre une première fois l’app pour que le widget connaisse tes produits.</Text>
      </View>
      <Action secondary onPress={() => router.push('/ajout')}>Essayer l’ajout rapide</Action>
    <EspaceBas /></>}/>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  corps: { padding: 16, paddingBottom: 40, gap: 14 },
  carte: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, gap: 8 },
  tete: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastille: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  texte: { fontSize: 15, lineHeight: 22, color: colors.text },
  discret: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
