import {useCallback} from 'react';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import ListeCuisine from '../../components/ListeCuisine';
import {useWizard} from '../../contexts/WizardContext';
import {listeAOuvrir} from '../../lib/ecran-liste';

export default function MaListe(){
  const w=useWizard(),{liste}=useLocalSearchParams<{liste?:string}>();
  useFocusEffect(useCallback(()=>{
    if(!liste)return;
    const id=listeAOuvrir(liste,w);
    if(id)w.chooseList(id);
    // Effacé, le paramètre change à nouveau au prochain toucher du widget.
    router.setParams({liste:undefined});
  },[liste,w]));
  return <ListeCuisine/>;
}
