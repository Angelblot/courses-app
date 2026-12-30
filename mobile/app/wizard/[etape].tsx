import { RetourDuo } from '../../components/RetourDuo';
import { Bilan } from '../../components/Bilan';
import { useCallback } from 'react';
import { Redirect, router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BasDeLEcran, Head, ui } from '../../components/MaisonUI';
import { EtapeGeneration } from '../../components/wizard/EtapeGeneration';
import { EnteteCorrection, SessionProgress } from '../../components/SessionProgress';
import { Manques } from '../../components/Manques';
import { CORRECTIONS, SESSION_STEPS } from '../../lib/session-courses';
import { useWizard } from '../../contexts/WizardContext';
import Recettes from '../(tabs)/recettes/index';
import Habitudes from '../habitudes';
import Ajout from '../ajout';
export default function EtapeWizard(){
 const {etape}=useLocalSearchParams<{etape:string}>(),w=useWizard();
 // En session, la barre d'onglets est masquée : le pied des écrans s'arrête
 // au-dessus de la barre d'accueil de l'iPhone, prolongé en blanc jusqu'au bord.
 const basDeLEcran=<BasDeLEcran/>;
 const step=SESSION_STEPS.find(s=>s.cle===etape)?.cle,correction=CORRECTIONS.find(c=>c.cle===etape)?.cle;
 useFocusEffect(useCallback(()=>{if(step){w.demarrerSession();w.allerEtape(step);}},[step,w.demarrerSession,w.allerEtape]));
 if(etape==='generation')return <SafeAreaView edges={['top','left','right']} style={ui.screen}><View style={{padding:20,paddingBottom:0}}><Head title="Drives et Chrome" back avatar={false} onBack={()=>router.canGoBack()?router.back():router.replace('/wizard/recap')}/></View><EtapeGeneration/><RetourDuo onBack={()=>router.canGoBack()?router.back():router.replace('/wizard/recap')}/></SafeAreaView>;
 // Une correction s'ouvre depuis le bilan et y revient ; elle ne change pas l'étape.
 if(correction)return <View style={ui.screen}><EnteteCorrection/>{correction==='manques'?<Manques session/>:correction==='habitudes'?<Habitudes session/>:<Ajout session/>}{basDeLEcran}</View>;
 if(!step)return <Redirect href="/wizard/recettes"/>;
 return <View style={ui.screen}><SessionProgress step={step}/>{step==='recettes'?<Recettes session/>:<Bilan/>}{basDeLEcran}</View>;
}
