import {useState} from 'react';
import {Icone} from './design/Icone';
import { Text } from './design/Text';
import {Alert,Pressable,ScrollView,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {useWizard} from '../contexts/WizardContext';
import {nouvelIdEnvoi} from '../lib/id-envoi';
import {colors} from '../lib/theme';
import {ds} from './design';
import {Feuille} from './Feuille';
import {Action,ui} from './MaisonUI';

/** L'en-tête de la liste : son titre, son résumé, et la feuille « Mes listes », qui mène au compte. */
export function Listes({resume}:{resume:string}){
  const w=useWizard();
  const [open,setOpen]=useState(false),[name,setName]=useState('');
  const current=w.activeList??'main';
  const lists:Record<string,{name:string}>=w.shelves??{main:{name:'Cette semaine'}};
  const locked=!!(w.sessionEtape||w.envoiEnDoute);
  const close=()=>{setOpen(false);setName('');};
  const vider=()=>Alert.alert('Vider cette liste ?','Les recettes et les favoris de ton catalogue seront conservés.',[
    {text:'Annuler',style:'cancel'},{text:'Vider la liste',style:'destructive',onPress:()=>{w.reinitialiser();close();}},
  ]);
  return <>
    <View style={[ui.row,{gap:12}]}>
      <View style={{flex:1,gap:3}}>
        <Text accessibilityRole="header" style={[ui.heading,{fontSize:30,lineHeight:36}]} numberOfLines={2}>
          {current!=='main'&&lists[current]?.name||'Ce qui manque'}
        </Text>
        {!!resume&&<Text style={[ui.subtitle,{lineHeight:20}]}>{resume}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Compte et foyer" accessibilityHint="Ouvre Mes listes" onPress={()=>setOpen(true)}
        style={({pressed})=>[ds.icon,pressed&&{opacity:.7}]}>
        <Icone nom="compte" size={22} color={colors.accent}/>
      </Pressable>
    </View>
    <Feuille visible={open} clavier fondCliquable nom="Mes listes" onFermer={close}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{backgroundColor:colors.surface,borderRadius:24}} contentContainerStyle={{padding:24,gap:12,paddingBottom:48}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={ui.sectionRow} onPress={close}>
          <Text style={ui.title}>Mes listes</Text><Icone nom="fermer" size={24}/>
        </Pressable>
        <Text style={ui.detail}>{w.sharing?'Listes du foyer · Chaque appareil choisit sa liste active.':'Listes sur cet appareil'}</Text>
        <Text style={ui.link}>« Cette semaine » est la liste principale de Siri, des rappels et du widget.</Text>
        {locked&&<Text style={ui.detail}>Termine la préparation en cours pour changer de liste ou la vider.</Text>}
        {Object.entries(lists).map(([id,list])=><Action key={id} disabled={locked} secondary={current!==id} onPress={()=>{w.chooseList(id);close();}}>{list.name}</Action>)}
        <TextInput value={name} onChangeText={setName} placeholder="Nom de la nouvelle liste" maxLength={50} style={ui.input}/>
        <Action disabled={locked||!name.trim()||Object.values(lists).some(l=>l.name.toLowerCase()===name.trim().toLowerCase())}
          onPress={()=>{w.chooseList(nouvelIdEnvoi(),name);close();}}>Créer une liste</Action>
        {([['Mes commandes','/commandes'],['Tableau de bord','/accueil'],['Siri et partage','/siri'],['Mon compte','/compte']] as const).map(([label,url])=>
          <Pressable key={url} accessibilityRole="button" onPress={()=>{close();router.push(url);}} style={[ui.sectionRow,{minHeight:46}]}>
            <Text style={ui.link}>{label}</Text><Icone nom="chevron" color={colors.accent}/>
          </Pressable>)}
        <Pressable accessibilityRole="button" accessibilityState={{disabled:locked}} disabled={locked} onPress={vider}
          style={[ui.row,{minHeight:46}]}>
          <Icone nom="corbeille" color={locked?colors.offText:colors.danger}/>
          <Text style={[ui.link,{color:locked?colors.offText:colors.danger}]}>Vider la liste</Text>
        </Pressable>
      </ScrollView>
    </Feuille>
  </>;
}
