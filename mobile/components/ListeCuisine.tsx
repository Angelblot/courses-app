import {PaneBackground} from './design/PaneBackground';
import {PaneBar,PaneScroll} from './design/PaneScroll';
import {ds,useLayout} from './design';
import {Icone} from './design/Icone';
import { AssocierSiri } from './AssocierSiri';
import {FicheLigne} from './FicheLigne';
import {iconeLigne,LigneListe} from './LigneListe';
import {Listes} from './Listes';
import {useEffect,useMemo,useState} from 'react';
import { Text } from './design/Text';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {useWizard} from '../contexts/WizardContext';
import { useMaison } from '../contexts/useMaison';
import {boutonPrincipal,resume,sections} from '../lib/ecran-liste';
import {manquesDuBrouillon} from '../lib/session-courses';
import {creerLibelles} from '../lib/ticket';
import { colors } from '../lib/theme';

import { AjoutDirect } from "./AjoutDirect";
import { Action, ui, useAnnulation } from './MaisonUI';

/** Sert encore au tableau de bord. */
export function Progression({ total, remaining }: { total: number; remaining: number }) {
  const taken = total - remaining;
  return <View style={{gap:10}}>
    <View style={ui.sectionRow}>
      <Text style={ui.productName}>{remaining} à acheter</Text>
      <Text style={ui.detail}>{taken} sur {total} pris</Text>
    </View>
    <View style={styles.track}><View style={{height:7,backgroundColor:colors.accent,width:total ? `${100*taken/total}%` : 0}}/></View>
  </View>;
}

export default function ListeCuisine(){
  const w=useWizard();
  return <Contents key={w.activeList??'main'}/>;
}

function Contents(){
  const maison=useMaison();
  const {w,p,r,lignes,loading,erreur,stale}=maison;

  const undo=useAnnulation();
  // Abandonner un parcours ramène ici : c'est ici qu'on l'annule, quelques secondes.
  useEffect(()=>{
    if(!w.abandonEnAttente)return;
    undo.proposer('Courses abandonnées. Tes manques restent notés.',w.annulerAbandon);
    w.oublierAbandon();
  },[w.abandonEnAttente]);

  const manques=useMemo(()=>manquesDuBrouillon(w),[w]);
  // Une dizaine de millisecondes pour tout le catalogue : seulement quand il change.
  const libelles=useMemo(()=>creerLibelles(p.produits),[p.produits]);
  const produits=useMemo(()=>new Map(p.produits.map(x=>[x.id,x])),[p.produits]);
  const groupes=useMemo(()=>sections(lignes,manques,libelles),[lignes,manques,libelles]);
  const fiche=(l?:typeof lignes[number])=>l?.product_id?produits.get(l.product_id):undefined;

  const [linkKey,setLinkKey]=useState<string|null>(null),[ouverte,setOuverte]=useState<string|null>(null);
  const target=lignes.find(l=>l.key===linkKey),detail=lignes.find(l=>l.key===ouverte);
  // Une ligne partie ferme sa feuille pour de bon : annuler le retrait ne doit pas la rouvrir.
  useEffect(()=>{if(linkKey&&!target)setLinkKey(null);},[linkKey,target]);
  useEffect(()=>{if(ouverte&&!detail)setOuverte(null);},[ouverte,detail]);

  const {height,fontScale}=useWindowDimensions();
  const {top,bottom}=useSafeAreaInsets();
  const pinHeader=height-top-bottom>=480 && fontScale<1.4;
  const {panes,primary,inset,gap}=useLayout();
  const empty=!loading&&!erreur&&!lignes.length;
  const principal=boutonPrincipal(w);
  function increment(l:typeof lignes[number]){
    const key=l.quantityKey??l.key,previous=w.ligneQuantites[key];
    w.modifierLigne(key,Math.ceil(l.totalQuantity)+1);
    undo.proposer(l.name+' · quantité modifiée',()=>w.restaurerLigne(key,previous));
  }
  function lancer(){
    if(principal.vers==='drive'){router.navigate('/drive');return;}
    w.demarrerSession();
    router.navigate(`/wizard/${w.sessionEtape??'recettes'}`);
  }

  const quick=<AjoutDirect rows={!!panes} maison={maison} undo={undo} increment={increment}/>;
  return <SafeAreaView edges={['top','left','right']} style={ui.screen}>
    <PaneBackground/>
    <View style={{flex:1,flexDirection:'row'}}>
    <View style={primary}>
    <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" stickyHeaderIndices={pinHeader?[0]:[]}>
    <View style={[styles.header,inset]}>
      <Listes resume={resume(lignes,manques)}/>
      {(!w.sharing||w.problem)&&<Pressable accessibilityRole="button" onPress={()=>w.sharing?w.syncNow():router.push('/siri')}
        style={[ui.row,{minHeight:44}]}>
        <Text style={[w.problem?ui.error:ui.link,{flex:1}]}>{w.sharing?'Synchronisation en attente · Réessayer'+(w.lastSync?' · Dernière lecture '+new Date(w.lastSync).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''):
          w.problem?'Connexion au foyer en attente':'Liste locale · Partager avec le foyer'}</Text>
        <Icone nom="chevron" size={18} color={w.problem?colors.danger:colors.accent}/>
      </Pressable>}
    </View>
    <View style={[styles.body,inset,{gap}]}>
      {!!erreur&&<><Text style={ui.error}>{erreur}</Text>
        <Action secondary onPress={()=>{void p.recharger();void r.recharger();}}>Réessayer</Action></>}
      {!!w.sauvegardeErreur&&<Text style={ui.error}>{w.sauvegardeErreur}</Text>}
      {/* Sans les recettes, on ne sait pas lesquelles ont disparu : pas de retrait proposé sur une erreur. */}
      {stale&&!loading&&!erreur&&<View style={[ui.notice,{gap:12}]}>
        <Text style={ui.error}>Une recette de ta liste n’est plus disponible.</Text>
        <Action secondary onPress={()=>Object.keys(w.selectedRecipes).filter(id=>!r.recettes.some(x=>x.id===id)).forEach(id=>w.toggleRecette(id,2))}>Retirer les recettes indisponibles</Action>
      </View>}
      {!lignes.length&&loading&&<Text style={ui.subtitle}>Chargement…</Text>}
      {empty&&<>
        <Text style={ui.subtitle}>Ta liste est vide : ajoute un produit, ou pars d’un repas.</Text>
        {!panes&&quick}
        <Action secondary onPress={()=>router.navigate('/recettes')}>Choisir un repas</Action>
      </>}
      {groupes.map(g=><View key={g.cle} style={{gap:7}}>
        <Text accessibilityRole="header" style={styles.rayon}>{g.titre}</Text>
        <View style={styles.card}>
          {g.lignes.map((l,i)=><View key={l.key} style={i>0&&styles.border}>
            <LigneListe ligne={l} libelle={libelles.ligne(l)} groupe={g.groupe} produit={fiche(l)}
              onOuvrir={()=>setOuverte(l.key)} onAssocier={()=>setLinkKey(l.key)} onPris={value=>w.possederLigne(l.key,value)}/>
          </View>)}
        </View>
      </View>)}
      {!!lignes.length&&<Text style={ui.detail}>Glisse à droite pour marquer comme pris, à gauche pour remettre.</Text>}
    </View>
    </ScrollView>
    <PaneBar style={styles.pied}>
      {!panes&&<Pressable accessibilityRole="button" accessibilityLabel="Ajouter un produit" onPress={()=>router.push('/ajout')}
        style={({pressed})=>[styles.plus,pressed&&{opacity:.7}]}><Icone nom="ajouter" size={24} color={colors.accent}/></Pressable>}
      <View style={{flex:1}}><Action grand onPress={lancer}>{principal.libelle}</Action></View>
    </PaneBar>
    </View>
    {panes&&<View style={ds.pane}><PaneScroll style={{flex:1}}>
      {quick}
    </PaneScroll>
    <PaneBar>
      <Action secondary onPress={()=>router.push('/scan?destination=liste&manque=1')}>Scanner un produit</Action>
    </PaneBar></View>}
    </View>
    {target&&<AssocierSiri visible nom={target.name} produits={p.produits} onFermer={()=>setLinkKey(null)}
      onNote={()=>{w.validerManque(target.key,target.totalQuantity);setLinkKey(null);}}
      // iOS n'ouvre pas une feuille pendant que l'autre se ferme.
      onModifier={()=>{setLinkKey(null);setTimeout(()=>setOuverte(target.key),350);}}
      onAssocie={id=>{
        // Même pris, ce produit peut porter une quantité réglée à la main : elle est gardée.
        const already=lignes.find(l=>l.product_id===id);
        w.validerManque(target.key,Math.max(target.totalQuantity,already?.totalQuantity??0),id);
        setLinkKey(null);
        void p.recharger();
      }}/>}
    <FicheLigne ligne={detail} produit={fiche(detail)} icone={detail&&iconeLigne(libelles.ligne(detail))} onFermer={()=>setOuverte(null)} onSuivre={setOuverte} undo={undo}/>
    {undo.toastPied}

  </SafeAreaView>;
}

const styles=StyleSheet.create({
  header:{backgroundColor:colors.bg,paddingTop:8,paddingBottom:6,gap:4},
  track:{backgroundColor:colors.accentSoft,height:7,borderRadius:6,overflow:'hidden'},
  body:{paddingBottom:20,paddingTop:7},
  rayon:{fontSize:15,lineHeight:20,fontWeight:'700',color:colors.accent},
  card:{backgroundColor:colors.surface,borderRadius:18,overflow:'hidden'},
  border:{borderTopColor:colors.border,borderTopWidth:StyleSheet.hairlineWidth},
  pied:{flexDirection:'row',alignItems:'center',gap:10,paddingTop:12,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.border},
  plus:{width:54,height:54,borderRadius:16,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},
});
