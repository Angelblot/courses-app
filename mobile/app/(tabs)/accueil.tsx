import { Coche } from '../../components/Coche';
import { Repere } from '../../components/Repere';
import { Progression } from '../../components/ListeCuisine';
import { bookPanes } from '../../lib/duo';

import { useEffect, useMemo } from 'react';
import { Text } from '../../components/design/Text';
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../../lib/theme';
import { useMaison } from '../../contexts/useMaison';
import { Action, Photo, ui, useAnnulation } from '../../components/MaisonUI';
import { SESSION_STEPS } from '../../lib/session-courses';
import { usePistes } from '../../stores/pistes';
import { useCommandes } from '../../stores/commandes';
import { usePrenom } from '../../stores/profil';
import { ENSEIGNES } from '../../lib/commandes';
import { dateLongue, phraseSaison, resumeBudget, saison, salutation, type Saison } from '../../lib/accueil';

/** Une image d'ambiance par saison, générée une fois (les produits gardent leurs vraies photos). */
const IMAGES: Record<Saison, number> = {
  hiver: require('../../assets/accueil/hiver.jpg'),
  printemps: require('../../assets/accueil/printemps.jpg'),
  ete: require('../../assets/accueil/ete.jpg'),
  automne: require('../../assets/accueil/automne.jpg'),
};
const euros = (v: number) => `${v.toFixed(2).replace('.', ',')} €`;
const jour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export default function Maison() {
  const { w, r, p, erreur, lignes, acheter, loading } = useMaison(), { commandes } = useCommandes(), { prenom } = usePrenom();
  const insets = useSafeAreaInsets(), { width, height, fontScale } = useWindowDimensions();
  const annulation = useAnnulation();
  const maintenant = new Date();
  // Des pistes d'économie ou de meilleure note : un rappel discret, une ligne.
  const { pistes } = usePistes(w.compte), gainAn = pistes.reduce((t, x) => t + Math.max(0, x.economieAn ?? 0), 0);
  // Des courses abandonnées depuis la pause s'annulent ici, quelques secondes.
  useEffect(() => { if (!w.abandonEnAttente) return; annulation.proposer('Courses abandonnées. Tes manques restent notés.', w.annulerAbandon); w.oublierAbandon(); }, [w.abandonEnAttente]);

  const derniere = commandes.find(c => c.total != null);
  const budget = useMemo(() => resumeBudget(commandes), [commandes]);
  // Les recettes changent chaque jour : on tourne dans la liste.
  const recettes = useMemo(() => {
    const avecPhoto = r.recettes.filter(x => x.image_url);
    if (!avecPhoto.length) return [];
    const debut = Math.floor(Date.now() / 86400000) % avecPhoto.length;
    return [...avecPhoto.slice(debut), ...avecPhoto.slice(0, debut)].slice(0, 8);
  }, [r.recettes]);
  const etape = w.sessionEtape ? SESSION_STEPS.find(x => x.cle === w.sessionEtape)?.label : null;
  const panes = bookPanes(width,height,fontScale,insets.left,insets.right);
  const wide=!!panes;
  const repas=r.recettes.find(rec=>w.selectedRecipes[rec.id]>0);
  const largeur = panes?.first ?? (width-insets.left-insets.right);
  const empty = !loading && !erreur && !lignes.length;
  const vocal = acheter.find(l => w.manques?.[l.key]?.source === 'siri' || l.sources.some(x=>x.label==='Siri'));
  const pic = budget ? Math.max(...budget.points) : 0, creux = budget ? Math.min(...budget.points) : 0;

  const preview=<View>
        {acheter.slice(0,wide?4:2).map(l=><Pressable accessibilityRole="checkbox" accessibilityState={{checked:false}}
          key={l.key} style={[ui.row,{minHeight:48}]} onPress={()=>{
            w.possederLigne(l.key,true);
            annulation.proposer('Produit coché',()=>w.possederLigne(l.key,false));
          }}>
          <Coche checked={false}/>
          <Photo name={l.name} url={p.produits.find(product=>product.id===l.product_id)?.image_url} style={{width:34,height:34,borderRadius:9}}/>
          <Text style={[ui.productName,{flex:1}]} numberOfLines={2}>{l.name}</Text>
          <Text style={ui.detail}>{l.aPreciser?'À préciser':l.unit==='unité'?`× ${l.totalQuantity}`:`${l.totalQuantity} ${l.unit}`}</Text>
        </Pressable>)}
  </View>;
  const courses=<View>
      <View style={a.hero}>
        <Image source={IMAGES[saison(maintenant)]} accessibilityIgnoresInvertColors style={[a.image,{width:largeur,height:largeur*1.5,top:-largeur*.64}]} />
        <View style={a.accroche}>
          <Text style={a.date}>{dateLongue(maintenant)}</Text>
          <Text style={a.bonjour} accessibilityRole="header">{salutation(maintenant,prenom)}</Text>
          {wide&&<Text style={a.saison}>{phraseSaison(maintenant)}</Text>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Réglages" style={[ui.avatar,{margin:12}]} onPress={()=>router.navigate('/compte')}>
          <Feather name="user" size={21} color="white"/>
        </Pressable>
      </View>
        <View style={a.carte}>
          <View style={ui.sectionRow}>
            <Text style={a.titre}>Ma liste</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Configurer Siri et le widget cuisine"
              style={[ui.row,{minHeight:44}]} onPress={()=>router.push('/siri')}>
              <Feather name="mic" size={17} color={colors.accent}/><Text style={ui.link}>Siri</Text>
            </Pressable>
          </View>
          {empty?<Text style={ui.subtitle}>Commence par un produit ou une recette.</Text>:loading&&!lignes.length?<Text style={ui.detail}>Chargement…</Text>:<Progression total={lignes.length} remaining={acheter.length}/>}
          {!wide&&acheter.length>0&&preview}
          {vocal&&<Text style={ui.detail}>Ajouté via Siri · {vocal.name}</Text>}
          {empty?<Action onPress={()=>router.push('/ajout')}>Ajouter un produit</Action>
            :<Action onPress={()=>router.navigate('/ma-liste')}>{acheter.length?'Voir toute la liste':'Voir ma liste'}</Action>}
        </View>
        <View style={{flexDirection:'row',margin:16,gap:8,flexWrap:'wrap'}}>
          {([
            ['plus','Ajouter','/ajout'],
            ['maximize','Scanner','/scan?destination=liste&manque=1'],
            ['home','Cuisine','/cuisine'],
          ] as const).filter(([, ,path])=>!empty||path!=='/ajout').map(([icon,label,path])=><Pressable key={label} accessibilityRole="button"
            onPress={()=>router.push(path)} style={{flexGrow:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:48,paddingHorizontal:6,borderRadius:18,backgroundColor:colors.accentSoft}}>
            <Feather name={icon} size={18} color={colors.accent}/><Text style={ui.link}>{label}</Text>
          </Pressable>)}
        </View>
      <View style={a.carte}>
        <Text style={a.date}>{etape ? 'Tes courses sont en cours' : 'Tes prochaines courses'}</Text>
        {etape ? <Text style={a.ligne}>Reprends à l’étape « {etape} ». Tes choix sont conservés.</Text>
          : derniere && <View style={a.rangee}>
            <Feather name="clock" size={16} color={colors.textMuted} />
            <Text style={[a.ligne, { flex: 1 }]}>Dernière : <Text style={a.fort}>{jour(derniere.jour)}</Text>{derniere.drives.length ? ` chez ${derniere.drives.map(d => ENSEIGNES[d] ?? d).join(' et ')}` : ''}, <Text style={a.fort}>{euros(derniere.total!)}</Text></Text>
          </View>}
        <Action secondary={!etape} onPress={() => { w.demarrerSession(); router.navigate(`/wizard/${w.sessionEtape ?? 'recettes'}`); }}>{etape ? 'Reprendre mes courses' : 'Préparer mes courses'}</Action>
      </View>
      {!!erreur && <View style={a.marge}><Text style={ui.error}>{erreur}</Text></View>}
      {!!w.sauvegardeErreur && <View style={a.marge}><Text style={ui.error}>{w.sauvegardeErreur}</Text></View>}

      {budget && <Pressable accessibilityRole="button" onPress={() => router.push('/commandes')}
        accessibilityLabel={`${budget.moyenne} euros par commande en moyenne sur tes ${budget.sur} dernières${budget.evolution != null ? `, ${budget.evolution > 0 ? 'plus' : 'moins'} ${Math.abs(Math.round(budget.evolution * 100))} % que les précédentes` : ''}. Voir mes commandes`}
        style={({ pressed }) => [a.budget, pressed && { opacity: .85 }]}>
        <View style={{ flex: 1 }}>
          <Text style={a.montant}>{budget.moyenne} €</Text>
          <Text style={a.detail}>par commande en moyenne{budget.evolution != null && budget.evolution !== 0 ? ' · ' : ''}{budget.evolution != null && budget.evolution !== 0 && <Text style={{ color: budget.evolution < 0 ? '#2F6B2F' : colors.danger, fontWeight: '700' }}>{budget.evolution > 0 ? '+' : '−'}{Math.abs(Math.round(budget.evolution * 100))} %</Text>}</Text>
        </View>
        {/* Les dernières commandes en petites barres, la plus récente en vert. */}
        <View style={a.barres} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {budget.points.map((v, i) => <View key={i} style={[a.barre, { height: 12 + (pic > creux ? (v - creux) / (pic - creux) : 1) * 24 }, i === budget.points.length - 1 && { backgroundColor: colors.accent }]} />)}
        </View>
      </Pressable>}

      {pistes.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`${pistes.length} piste${pistes.length > 1 ? 's' : ''}${gainAn >= 1 ? `, environ ${gainAn} euros par an` : ''}. Voir`} onPress={() => router.push('/pistes')} style={({ pressed }) => [a.pistes, pressed && { opacity: .85 }]}>
        <Feather name="trending-down" size={18} color="#2F6B2F" />
        <Text style={[a.ligne, { flex: 1, color: colors.text }]}><Text style={a.fort}>{pistes.length} piste{pistes.length > 1 ? 's' : ''}</Text> {gainAn >= 1 ? `pour environ ${gainAn} € par an` : 'pour tes prochaines courses'}</Text>
        <Feather name="chevron-right" size={18} color={colors.textMuted} />
      </Pressable>}
  </View>;
  const cards=recettes.map(x => { const temps = (x.prep_minutes ?? 0) + (x.cook_minutes ?? 0);
            const detail = [temps ? `${temps} min` : '', x.servings_default ? `${x.servings_default} pers.` : ''].filter(Boolean).join(' · ');
            return <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Voir la recette ${x.name}${detail ? `, ${detail}` : ''}`} onPress={() => router.push({ pathname: '/recettes/[id]', params: { id: x.id, depuis: 'accueil' } }, { withAnchor: true })}
              style={({ pressed }) => [a.recette,wide&&{width:"48%"}, pressed && { opacity: .85 }]}>
              <Photo name={x.name} url={x.image_url} recipe style={[a.photo,wide&&{width:'100%',height:Math.round(((panes?.second??360)-32)*.36)}]} />
              <Text style={a.nom} numberOfLines={2}>{x.name}</Text>
              {!!detail && <Text style={a.detail}>{detail}</Text>}
            </Pressable>; });
  const ideas=<View>
      {repas&&<View style={{marginHorizontal:16,marginBottom:14}}>
        <Repere icon="book-open" title={repas.name} detail={`Repas prévu · ${w.selectedRecipes[repas.id]} pers.`}
          onPress={()=>router.push({pathname:'/recettes/[id]',params:{id:repas.id,depuis:'accueil'}})}/>
      </View>}
      {wide&&acheter.length>0&&<View style={a.carte}>
        <View style={ui.sectionRow}>
          <Text style={a.titre}>À prendre</Text>
          <Pressable accessibilityRole="button" style={ui.iconButton} onPress={()=>router.navigate('/ma-liste')}>
            <Text style={ui.link}>Tout voir</Text>
          </Pressable>
        </View>
        {preview}
      </View>}
      {recettes.length > 0 && <>
        <View style={[a.entete,wide&&!acheter.length&&{paddingTop:0}]}>
          <Text style={a.titre} accessibilityRole="header">Idées repas</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Voir toutes les recettes" onPress={() => router.navigate('/recettes')} style={{minHeight:44,justifyContent:"center"}}><Text style={ui.link}>Recettes</Text></Pressable>
        </View>
        {wide?<View style={[a.carrousel,{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',columnGap:0,rowGap:18}]}>{cards}</View>
          :<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.carrousel}>{cards}</ScrollView>}

      </>}

  </View>;
  return <View style={[ui.screen,{paddingLeft:insets.left,paddingRight:insets.right,paddingTop:insets.top}]}>
    {panes?<View style={{flex:1,flexDirection:'row'}}>
      <ScrollView style={{width:panes.first,flexGrow:0,flexShrink:0}} contentContainerStyle={{paddingBottom:24}}>{courses}</ScrollView>
      <ScrollView style={{flex:1}} contentContainerStyle={{paddingTop:12,paddingBottom:24}}>{ideas}</ScrollView>
    </View>:<ScrollView contentContainerStyle={{paddingBottom:24}}>{courses}{ideas}</ScrollView>}
    {annulation.toastPied}
  </View>;
}

const a = StyleSheet.create({
  hero: {margin:16,marginTop:12,borderRadius:22,flexDirection:'row',justifyContent:'space-between',overflow:'hidden', backgroundColor: '#EFEAE0' },
  image: { position: 'absolute', right: 0 },
  accroche: { padding:16,gap:4,flexShrink:1,backgroundColor:'#F6F7F1EB',borderTopRightRadius:22,borderBottomRightRadius:22 },
  date: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: colors.textMuted, textTransform: 'uppercase' },
  bonjour: { fontSize: 27, fontWeight: '800', letterSpacing: -0.8, color: colors.text },
  saison: { fontSize: 15, lineHeight: 21, color: '#4A5244', maxWidth: 280 },
  carte: { marginHorizontal: 16, padding: 16, gap: 12, borderRadius: 22, backgroundColor: colors.surface, boxShadow: '0 4px 16px rgba(38,51,32,0.06)' },
  rangee: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ligne: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  fort: { fontWeight: '600', color: colors.text },
  marge: { paddingHorizontal: 16, paddingTop: 10 },
  entete: { flexDirection: 'row', alignItems: 'center', flexWrap:'wrap', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 10 },
  titre: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  carrousel: { gap: 12, paddingHorizontal: 16 },
  recette: { width: 150, gap: 4 },
  photo: { width: 150, height: 112, borderRadius: 14 },
  nom: { fontSize: 14, fontWeight: '600', lineHeight: 18, color: colors.text },
  detail: { fontSize: 12, color: colors.textMuted },
  budget: { marginTop: 16, marginHorizontal: 16, padding: 16, borderRadius: 18, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 12 },
  montant: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: colors.text, fontVariant: ['tabular-nums'] },
  barres: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 36 },
  barre: { width: 8, borderRadius: 3, backgroundColor: '#DCE5D2' },
  pistes: { marginTop: 10, marginHorizontal: 16, paddingHorizontal: 14, minHeight: 52, borderRadius: 16, backgroundColor: '#EEF4E8', flexDirection: 'row', alignItems: 'center', gap: 10 },
});
