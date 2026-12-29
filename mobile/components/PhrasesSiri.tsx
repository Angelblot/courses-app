import { Coche } from './Coche';
import { useState } from 'react';
import { Text } from './design/Text';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useProducts, enregistrerReglages } from '../stores/products';
import { cleSiri, ecrirePhrase, phrasesCatalogue } from '../lib/siri';
import { colors } from '../lib/theme';
import { Action, Photo, ui } from './MaisonUI';

export function PhrasesSiri() {
  const {produits,chargement,erreur,recharger}=useProducts();
  const [phrase,setPhrase]=useState('');
  const [query,setQuery]=useState('');
  const [draft,setDraft]=useState<Set<string>|null>(null);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const groups=phrasesCatalogue(produits);
  const key=cleSiri(phrase);
  const existing=groups.get(key);
  const selected=draft??new Set(existing?.items.map(p=>p.id));
  const edits=ecrirePhrase(phrase,selected,produits);
  const search=cleSiri(query||phrase);
  const matches=produits.filter(p=>!selected.has(p.id)&&cleSiri(p.name+' '+(p.brand??'')+' '+(p.product_type??'')).includes(search));
  const rows=[...produits.filter(p=>selected.has(p.id)),...matches.slice(0,8)];

  function choose(value:string) {
    setPhrase(value);setQuery('');setDraft(null);setMessage('');
  }
  async function save() {
    setSaving(true);
    try {
      const result=await enregistrerReglages(edits);
      await recharger();
      if(result.ok) {
        setDraft(null);
        setMessage(selected.size?'Enregistré. Essaie « Ajoute '+phrase.trim()+' dans Courses ».':'Association retirée.');
      } else setMessage('Enregistrement incomplet. Vérifie les produits et réessaie.');
    } catch {setMessage('Vérifie ta connexion et réessaie.');}
    finally {setSaving(false);}
  }
  return <View style={{gap:12,padding:16,borderRadius:18,backgroundColor:colors.surface}}>
    <Text accessibilityRole="header" style={ui.section}>Une phrase, plusieurs produits</Text>
    <Text style={ui.subtitle}>Écris « café » puis coche les cafés à acheter ensemble. Cette association est enregistrée dans le catalogue du foyer.</Text>
    {[...groups.values()].filter(g=>g.items.length>1).map(g=>
      <Pressable key={g.phrase} disabled={saving} accessibilityRole="button" onPress={()=>choose(g.phrase)} style={[ui.row,{minHeight:44}]}>
        <Text style={[ui.link,{flex:1}]}>{g.phrase} · {g.items.length} produits</Text>
        <Feather name="edit-2" size={18} color={colors.accent}/>
      </Pressable>)}
    <TextInput style={ui.input} editable={!saving} accessibilityLabel="Expression à dire à Siri" placeholder="Ex. café" maxLength={70} value={phrase} onChangeText={choose}/>
    {!!erreur&&<><Text style={ui.error}>{erreur}</Text><Action secondary onPress={recharger}>Réessayer</Action></>}
    {!!key&&!erreur&&<>
      <Text style={ui.link}>« Ajoute {phrase.trim()} dans Courses »</Text>
      <TextInput style={ui.input} editable={!saving} accessibilityLabel="Chercher dans tous les produits" placeholder="Chercher un autre produit…" value={query} onChangeText={setQuery}/>
      {rows.map(p=>{
        const checked=selected.has(p.id);
        return <Pressable key={p.id} accessibilityRole="checkbox" accessibilityState={{checked}} disabled={saving}
          onPress={()=>{
            const next=new Set(selected);
            if(checked)next.delete(p.id);else next.add(p.id);
            setDraft(next);setMessage('');
          }} style={[ui.row,{minHeight:52}]}>
          <Coche checked={checked}/>
          <Photo name={p.name} url={p.image_url} style={{width:40,height:40}}/>
          <View style={{flex:1}}><Text style={ui.productName}>{p.name}</Text>
            {!!p.brand&&<Text style={ui.detail}>{p.brand}</Text>}</View>
        </Pressable>;
      })}
      {!rows.length&&!chargement&&<Text style={ui.detail}>Aucun résultat. Essaie la marque ou le nom du produit.</Text>}
      {matches.length>8&&<Text style={ui.detail}>Précise ta recherche pour voir les autres produits.</Text>}
      <Action disabled={saving||chargement||!edits.length} onPress={()=>{
        if(selected.size)void save();
        else Alert.alert('Retirer cette association ?',phrase,[{text:'Annuler'},{text:'Retirer',onPress:()=>void save()}]);
      }}>{saving?'Enregistrement…':!selected.size&&existing?'Retirer cette association':'Enregistrer · '+selected.size+' produit'+(selected.size>1?'s':'')}</Action>
      {!!message&&<Text accessibilityLiveRegion="polite" style={ui.detail}>{message}</Text>}
    </>}
  </View>;
}
