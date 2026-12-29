import {useState} from 'react';
import { Text } from './design/Text';
import {Pressable,ScrollView,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {Feather} from '@expo/vector-icons';
import {useWizard} from '../contexts/WizardContext';
import {nouvelIdEnvoi} from '../lib/id-envoi';
import {colors} from '../lib/theme';
import {Feuille} from './Feuille';
import {Action,ui} from './MaisonUI';

export function Listes(){
  const w=useWizard();
  const [open,setOpen]=useState(false),[name,setName]=useState('');
  const current=w.activeList??'main';
  const lists:Record<string,{name:string}>=w.shelves??{main:{name:'Cette semaine'}};
  const locked=!!(w.sessionEtape||w.envoiEnDoute);
  const close=()=>{setOpen(false);setName('');};
  return <>
    <View style={[ui.row,{flex:1,minHeight:48}]}>
      <Text accessibilityRole="header" style={[ui.title,{flex:1}]} numberOfLines={2}>
        {current==='main'&&Object.keys(lists).length===1?'Ma liste':lists[current]?.name??'Ma liste'}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Mes listes" onPress={()=>setOpen(true)}
        style={[ui.row,{minHeight:44,paddingHorizontal:8}]}>
        <Feather name="list" size={17} color={colors.accent}/>
        <Text style={ui.link}>Mes listes</Text>
      </Pressable>
    </View>
    <Feuille visible={open} clavier fondCliquable nom="Mes listes" onFermer={close}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{backgroundColor:colors.surface,borderRadius:24}} contentContainerStyle={{padding:24,gap:12,paddingBottom:48}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={ui.sectionRow} onPress={close}>
          <Text style={ui.title}>Mes listes</Text><Feather name="x" size={24}/>
        </Pressable>
        <Text style={ui.detail}>{w.sharing?'Listes du foyer · Chaque appareil choisit sa liste active.':'Listes sur cet appareil'}</Text>
        <Text style={ui.link}>« Cette semaine » est la liste principale de Siri, des rappels et du widget.</Text>
        {locked&&<Text style={ui.detail}>Termine la préparation en cours pour changer de liste.</Text>}
        {Object.entries(lists).map(([id,list])=><Action key={id} disabled={locked} secondary={current!==id} onPress={()=>{w.chooseList(id);close();}}>{list.name}</Action>)}
        <TextInput value={name} onChangeText={setName} placeholder="Nom de la nouvelle liste" maxLength={50} style={ui.input}/>
        <Action disabled={locked||!name.trim()||Object.values(lists).some(l=>l.name.toLowerCase()===name.trim().toLowerCase())}
          onPress={()=>{w.chooseList(nouvelIdEnvoi(),name);close();}}>Créer une liste</Action>
        {([['Mes commandes','/commandes'],['Tableau de bord','/accueil'],['Siri et partage','/siri'],['Mon compte','/compte']] as const).map(([label,url])=>
          <Pressable key={url} accessibilityRole="button" onPress={()=>{close();router.push(url);}} style={[ui.sectionRow,{minHeight:46}]}>
            <Text style={ui.link}>{label}</Text><Feather name="chevron-right" size={20} color={colors.accent}/>
          </Pressable>)}
      </ScrollView>
    </Feuille>
  </>;
}
