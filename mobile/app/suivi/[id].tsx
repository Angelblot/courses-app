import { Repere } from '../../components/Repere';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '../../components/design/Text';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EtatVide } from '../../components/EtatVide';
import { useSuiviTravail, useTravailActif } from '../../stores/suivi';
import { libelleEtat, libelleDrive, resume } from '../../lib/suivi-libelles.ts';
import { estClos } from '../../lib/suivi-bandeau.ts';
import { colors, radius, spacing } from '../../lib/theme';
import { bilanParDrive, nomDrive, raison, siteDrive, type BilanDrive, type LigneResultat, type Ton } from '../../lib/compte-rendu.ts';
import { Photo } from '../../components/MaisonUI';
import { useProducts } from '../../stores/products';
import { useOffresTravail, useRemplacements } from '../../stores/remplacements';
import { compteMiseAJour, itemsDeMiseAJour, retraitSeul } from '../../lib/remplacement.ts';
import { envoyerListe } from '../../lib/cart-jobs';
import { nouvelIdEnvoi } from '../../lib/id-envoi';
import { RemplacerSheet } from '../../components/RemplacerSheet';
import type { Travail } from '../../stores/suivi';

export default function SuiviTravail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { travail, chargement } = useSuiviTravail(id ?? null);
  const { acquitte } = useTravailActif();

  // Ouvrir le bilan d'un travail clos l'acquitte : c'est ce geste qui fait
  // disparaître le bandeau. Un travail encore en cours n'est pas acquitté —
  // il reste à signaler tant qu'il tourne.
  useEffect(() => {
    if (travail && estClos(travail.status)) acquitte(travail.id);
  }, [travail, acquitte]);

  if (chargement && !travail) {
    return <SafeAreaView style={s.centre}><ActivityIndicator color={colors.accent} />
      <Pressable accessibilityRole="button" style={s.bouton} onPress={()=>router.dismissTo('/')}>
        <Text style={s.boutonTexte}>Retour</Text>
      </Pressable></SafeAreaView>;
  }

  if (!travail) {
    return (
      <SafeAreaView style={s.centre}>
        <EtatVide titre="Suivi introuvable">
          Ce remplissage n&apos;existe plus, ou appartient à un autre compte.
        </EtatVide>
        <Pressable style={s.bouton} onPress={() => router.dismissTo('/')}>
          <Text style={s.boutonTexte}>Retour</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const parDrive = bilanParDrive(travail.results).filter(b => b.total > 0 || b.retires.length > 0);
  // Variante B validée : un onglet par drive, ce qui manque avec sa raison et son geste.
  // Le compte rendu vaut pour un remplissage fini, ou en pause (résultats partiels) ;
  // pendant qu'il tourne, l'écran d'avancement reste.
  if (parDrive.length && (travail.status === 'done' || travail.status === 'needs_action')) return <CompteRendu travail={travail} parDrive={parDrive} onTerminer={() => router.dismissTo('/')} onEnvoye={(params) => router.push({ pathname: '/suivi/envoye', params })} />;

  const bilan = travail.results ?? null;
  const manquants = bilan
    ? Object.entries(bilan).flatMap(([drive, lignes]) =>
        (lignes ?? []).filter((l) => !l.ok).map((l) => ({ drive, ...l })))
    : [];

  return (
    <SafeAreaView style={s.ecran}>
      <ScrollView contentContainerStyle={s.corps}>
        <Repere icon="shopping-cart" title={libelleEtat(travail.status)} detail={resume(travail)}
          progress={travail.progress?.total && travail.progress.fait != null ? travail.progress.fait/travail.progress.total:undefined}/>


        {manquants.length > 0 && (
          <View style={s.manquants}>
            <Text style={s.manquantsTitre}>
              {`${manquants.length} produit${manquants.length > 1 ? 's' : ''} non ajouté${manquants.length > 1 ? 's' : ''}`}
            </Text>
            {manquants.map((m, i) => (
              <Text key={`${m.drive}-${i}`} style={s.manquant} numberOfLines={2}>
                {`${m.item} — ${libelleDrive(m.drive)}`}
              </Text>
            ))}
          </View>
        )}

      </ScrollView>
      <Pressable accessibilityRole="button" style={s.bouton} onPress={() => router.dismissTo('/')}>
        <Text style={s.boutonTexte}>Terminer</Text>
      </Pressable>
    </SafeAreaView>
  );
}

/** « 1 remplacement et 2 échanges choisis » : ce qui attend la mise à jour du panier. */
function resumeChangements(nr: number, ne: number): string {
  const parts = [nr ? `${nr} remplacement${nr > 1 ? 's' : ''}` : '', ne ? `${ne} échange${ne > 1 ? 's' : ''}` : ''].filter(Boolean);
  return `${parts.join(' et ')} choisi${nr + ne > 1 ? 's' : ''}`;
}

const TONS: Record<Ton, { fond: string; texte: string }> = {
  danger: { fond: colors.dangerSoft, texte: colors.danger },
  attention: { fond: colors.attentionSoft, texte: colors.attentionText },
  neutre: { fond: colors.off, texte: colors.textMuted },
};

function CompteRendu({ travail, parDrive, onTerminer, onEnvoye }: { travail: Travail; parDrive: BilanDrive[]; onTerminer: () => void;
  onEnvoye: (params: { id: string; n: string; drives: string; heure: string }) => void }) {
  const [drive, setDrive] = useState(parDrive[0].drive), [voirAjoutes, setVoirAjoutes] = useState(false);
  const [aRemplacer, setARemplacer] = useState<LigneResultat | null>(null), [envoi, setEnvoi] = useState(false), [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const { produits, recharger } = useProducts(), insets = useSafeAreaInsets();
  const { offres: offresVues } = useOffresTravail(travail.id);
  const { remplacements, choisir, oublier, oublierDrive } = useRemplacements(travail.id);
  // Gardé jusqu'au succès : un nouvel essai après une réponse perdue ne crée pas de doublon.
  const idEnvoi = useRef<string | null>(null);
  const b = parDrive.find(x => x.drive === drive) ?? parDrive[0];
  const drives = parDrive.map(x => x.drive);
  const parId = useMemo(() => new Map(produits.map(p => [p.id, p.image_url])), [produits]);
  const parNom = useMemo(() => new Map(produits.map(p => [p.name.toLowerCase(), p.image_url])), [produits]);
  const image = (l: LigneResultat & { product_id?: string | null }) => (l.product_id ? parId.get(l.product_id) : undefined) ?? parNom.get(l.item.toLowerCase());
  const n = b.ajoutes.length, m = b.manquants.length;
  const enPause = travail.status === 'needs_action';
  // Le produit d'origine d'une ligne, et les noms sous lesquels l'extension l'a cherché.
  const origine = (item: string) => (travail.items ?? []).find(x => x.name === item);
  const remplaces = remplacements[b.drive] ?? {};
  const nomsManquants = b.manquants.map(l => l.item);
  const { remplacements: nr, echanges: ne } = compteMiseAJour(remplaces, nomsManquants, b.ajoutes.map(l => l.item));
  const changements = nr + ne;
  async function envoyerRemplacements() {
    if (envoi || !changements) return;
    setEnvoi(true); setErreurEnvoi(null);
    // La quantité d'origine vient de la liste envoyée, ajustée au format du remplaçant.
    const origines = Object.fromEntries([...b.manquants, ...b.ajoutes].map(l => [l.item, origine(l.item) ?? { quantity: l.quantity ?? 1 }]));
    // Les échanges portent le produit à retirer : l'extension l'enlève avant d'ajouter l'autre.
    const items = itemsDeMiseAJour(remplaces, nomsManquants, b.ajoutes, origines);
    const id = idEnvoi.current ??= nouvelIdEnvoi();
    let res: { ok: boolean; erreur?: string };
    try { res = await envoyerListe(items, [b.drive], id, { annulerAnciennes: false }); }
    catch { res = { ok: false }; }
    finally { setEnvoi(false); }
    if (!res.ok) { setErreurEnvoi(res.erreur ?? 'Impossible d’envoyer pour le moment. Réessaie.'); return; }
    idEnvoi.current = null;
    oublierDrive(b.drive);
    onEnvoye({ id, n: String(items.length), drives: b.drive, heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) });
  }
  // Sans manque, ou avec un échange choisi, la liste montre d'emblée ce qui est au panier.
  const ajoutesVisibles = voirAjoutes || !m || ne > 0;
  return (
    <SafeAreaView style={s.ecran} edges={['top','left','right']}>
      <ScrollView contentContainerStyle={c.corps}>
        <Pressable accessibilityRole="button" onPress={onTerminer} hitSlop={8} style={c.retour}>
          <Feather name="chevron-left" size={20} color={colors.accent} /><Text style={c.retourTexte}>Accueil</Text>
        </Pressable>
        <Repere icon="shopping-bag" title={`${n} ajouté${n>1?'s':''} sur ${n+m}`}
          progress={n+m?n/(n+m):undefined} detail={m?`${m} à vérifier chez ${libelleDrive(b.drive)}`:'Valide la commande sur le site du drive.'}/>
        {/* Toujours là, même pour un seul drive : c'est ce qui dit de quel panier on parle. */}
        <View style={c.segments} accessibilityRole="tablist">
          {parDrive.map(x => {
            const actif = x.drive === b.drive;
            return <Pressable key={x.drive} accessibilityRole="tab" accessibilityState={{ selected: actif }} aria-selected={actif}
              accessibilityLabel={`${nomDrive(x.drive)}, ${x.ajoutes.length} sur ${x.total} au panier`}
              onPress={() => { setDrive(x.drive); setVoirAjoutes(false); }} style={[c.segment, actif && c.segmentActif]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[c.segmentTexte, actif && c.segmentTexteActif]}>{nomDrive(x.drive)} · {x.ajoutes.length}/{x.total}</Text>
            </Pressable>;
          })}
        </View>
        {enPause ? <View style={[c.bandeau, c.bandeauPause]} accessible accessibilityLiveRegion="polite"
          accessibilityLabel={`En pause. ${travail.error ?? 'Une vérification t’attend sur ton ordinateur.'} ${n} produit${n > 1 ? 's' : ''} déjà au panier.`}>
          <Feather name="pause-circle" size={26} color={colors.attentionText} />
          <View style={{ flex: 1 }}>
            <Text style={[c.bandeauTitre, { color: colors.attentionText }]}>En pause</Text>
            <Text style={[c.bandeauSous, { color: colors.attentionText, opacity: 1 }]}>{travail.error ?? 'Une vérification t’attend sur ton ordinateur.'} Le compte rendu se complètera à la reprise.</Text>
          </View>
        </View> : <View style={[c.bandeau, c.bandeauColonne]}><View style={c.bandeauLigne} accessible accessibilityLabel={`${n} produit${n > 1 ? 's' : ''} au panier ${nomDrive(b.drive)}. ${m ? `${m} non ajouté${m > 1 ? 's' : ''}. ` : ''}${changements ? `${resumeChangements(nr, ne)}. ` : ''}À payer sur ${siteDrive(b.drive)}.`}>
          <Feather name="shopping-cart" size={26} color={colors.accentContrast} />
          <View style={{ flex: 1 }}>
            <Text style={c.bandeauTitre}>{n} produit{n > 1 ? 's' : ''} au panier</Text>
            <Text style={c.bandeauSous} numberOfLines={2}>{m ? `${m} non ajouté${m > 1 ? 's' : ''} · ` : ''}{changements ? `${resumeChangements(nr, ne)} · ` : ''}à payer sur {siteDrive(b.drive)}</Text>
          </View>
        </View>
        {/* Variante A : un seul geste envoie les remplacements et les échanges choisis. */}
        {changements > 0 && <Pressable accessibilityRole="button" accessibilityLabel={envoi ? 'Envoi en cours' : `Mettre à jour le panier, ${resumeChangements(nr, ne)}`} disabled={envoi} accessibilityState={{ disabled: envoi }} onPress={() => { void envoyerRemplacements(); }}
          accessibilityHint={`L’extension met à jour le panier ${nomDrive(b.drive)}, Chrome ouvert`} style={c.relancer}>
          {envoi ? <ActivityIndicator color={colors.accent} /> : <><Feather name="refresh-cw" size={16} color={colors.accent} />
            <Text style={c.relancerTexte}>Mettre à jour le panier · {changements}</Text></>}
        </Pressable>}
        </View>}
        {!!erreurEnvoi && <Text accessibilityLiveRegion="polite" style={c.erreur}>{erreurEnvoi}</Text>}
        {m > 0 && <>
          <View style={c.entete}>
            <Text style={c.enteteTexte}>NON AJOUTÉS · {m}</Text>
            {n > 0 && !ne && <Pressable accessibilityRole="button" accessibilityState={{ expanded: voirAjoutes }} onPress={() => setVoirAjoutes(!voirAjoutes)} hitSlop={8} style={c.cible}>
              <Text style={c.lien}>{voirAjoutes ? 'Masquer les ajoutés' : `Voir les ${n} ajoutés`}</Text>
            </Pressable>}
          </View>
          {b.manquants.map((l, i) => {
            const r = raison(l, b.drive, drives), ton = TONS[r.ton], cle = `${b.drive}-m-${i}`, rp = remplaces[l.item];
            const prix = rp?.prix != null ? ` · ${rp.prix.toFixed(2).replace('.', ',')} €` : '';
            return <Pressable key={cle} accessibilityRole="button" onPress={() => setARemplacer(l)}
              accessibilityLabel={rp ? `${l.item}, remplacé par ${rp.nom}${prix}. Changer` : `${l.item}. ${r.libelle}. Remplacer`}
              style={({ pressed }) => [c.ligne, pressed && { opacity: 0.85 }]}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Photo name={rp?.nom ?? l.item} url={rp?.image_url ?? image(l)} style={c.photo} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[c.nom, rp && c.nomBarre]} numberOfLines={2}>{l.item}</Text>
                {rp ? <View style={c.remplace}><Feather name="check" size={12} color={colors.accent} /><Text style={c.remplaceTexte} numberOfLines={2}>{rp.nom}{prix}</Text></View>
                  : <View style={[c.pastille, { backgroundColor: ton.fond }]}><Text style={[c.pastilleTexte, { color: ton.texte }]}>{r.libelle}</Text></View>}
              </View>
              <View style={c.action}><Text style={[c.lien, rp && { color: colors.textMuted }]}>{rp ? 'Changer' : 'Remplacer'}</Text>{!rp && <Feather name="chevron-right" size={16} color={colors.accent} />}</View>
            </Pressable>;
          })}
        </>}
        {ajoutesVisibles && n > 0 && <>
          <Text style={[c.enteteTexte, { marginTop: m ? spacing.md : 0 }]}>AU PANIER · {n}</Text>
          {b.ajoutes.map((l, i) => {
            const ex = remplaces[l.item], libelle = (l.label ?? l.item).replace(/\s+/g, ' ');
            const prix = ex?.prix != null ? ` · ${ex.prix.toFixed(2).replace('.', ',')} €` : '';
            const q = (l.quantity ?? 1) > 1 ? `, ${l.quantity} au panier` : ', au panier';
            return <Pressable key={`${b.drive}-a-${i}`} accessibilityRole="button" onPress={() => setARemplacer(l)}
              accessibilityLabel={ex ? (ex.retirerSeulement ? `${libelle}, sera retiré du panier. Changer` : `${libelle}, sera échangé contre ${ex.nom}${prix}. Changer`) : `${l.item}${q}. Échanger`}
              style={({ pressed }) => [c.ligne, !!ex && c.ligneEchange, pressed && { opacity: 0.85 }]}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Photo name={ex && !ex.retirerSeulement ? ex.nom : l.item} url={ex && !ex.retirerSeulement ? ex.image_url : image(l)} style={c.photo} /></View>
              <View style={{ flex: 1 }}>
                {ex ? <>
                  <Text style={[c.nom, c.nomBarre]} numberOfLines={2}>{libelle}</Text>
                  {ex.retirerSeulement
                    ? <View style={c.remplace}><Feather name="minus-circle" size={12} color={colors.danger} /><Text style={[c.remplaceTexte, { color: colors.danger }]}>Sera retiré du panier</Text></View>
                    : <View style={c.remplace}><Feather name="repeat" size={12} color={colors.accent} /><Text style={c.remplaceTexte} numberOfLines={2}>{ex.nom}{prix}</Text></View>}
                </> : <>
                  <Text style={c.nom} numberOfLines={2}>{l.item}</Text>
                  {!!l.label && l.label.toLowerCase() !== l.item.toLowerCase() && <Text style={c.detail} numberOfLines={1}>{libelle}</Text>}
                  {l.retrait && (l.retrait.ok
                    ? (l.retrait.quantityRemoved ?? 0) > 0 && <Text style={c.detail} numberOfLines={2}>À la place de {l.retrait.label}</Text>
                    : <Text style={[c.detail, { color: colors.danger }]} numberOfLines={2}>{l.retrait.label} est resté au panier : retire-le sur {siteDrive(b.drive)}</Text>)}
                </>}
              </View>
              {!ex && (l.quantity ?? 1) > 1 && <Text style={c.quantite}>× {l.quantity}</Text>}
              <View style={c.action}><Text style={[c.lien, !!ex && { color: colors.textMuted }]}>{ex ? 'Changer' : 'Échanger'}</Text></View>
            </Pressable>;
          })}
        </>}
        {b.retires.length > 0 && <>
          <Text style={[c.enteteTexte, { marginTop: spacing.md }]}>RETIRÉS DU PANIER · {b.retires.length}</Text>
          {b.retires.map((l, i) => <View key={`${b.drive}-r-${i}`} style={c.ligne} accessible accessibilityLabel={`${l.retrait?.label ?? l.item}, retiré du panier`}>
            <Photo name={l.item} url={image(l)} style={c.photo} />
            <Text style={[c.nom, c.nomBarre, { flex: 1 }]} numberOfLines={2}>{(l.retrait?.label ?? l.item).replace(/\s+/g, ' ')}</Text>
            <Feather name="minus-circle" size={18} color={colors.textMuted} />
          </View>)}
        </>}
      </ScrollView>
      <View style={[c.pied, { paddingBottom: Math.max(16, insets.bottom + 4) }]}>
        <Pressable accessibilityRole="button" style={c.terminer} onPress={onTerminer}><Text style={s.boutonTexte}>Terminer</Text></Pressable>
      </View>
      <RemplacerSheet visible={!!aRemplacer} onFermer={() => setARemplacer(null)} drive={b.drive} drives={drives} ligne={aRemplacer}
        offresVues={offresVues} produits={produits} origineId={aRemplacer ? origine(aRemplacer.item)?.product_id ?? null : null}
        recherches={aRemplacer ? [aRemplacer.item, ...(origine(aRemplacer.item)?.alternatives ?? []).map(x => x.name)] : []}
        actuel={aRemplacer ? remplaces[aRemplacer.item] : undefined}
        auPanier={aRemplacer?.ok ? { libelle: (aRemplacer.label ?? aRemplacer.item).replace(/\s+/g, ' '), quantity: aRemplacer.quantity ?? 1 } : undefined}
        onRetirerSeul={() => { if (aRemplacer) choisir(b.drive, aRemplacer.item, retraitSeul(aRemplacer.item)); setARemplacer(null); }}
        onChoisi={(rp) => { if (aRemplacer) choisir(b.drive, aRemplacer.item, rp); setARemplacer(null); recharger(); }}
        onRetirer={() => { if (aRemplacer) oublier(b.drive, aRemplacer.item); setARemplacer(null); }} />
    </SafeAreaView>
  );
}

const c = StyleSheet.create({
  corps: { padding: spacing.lg, paddingTop: spacing.sm, gap: 10, paddingBottom: spacing.xl },
  retour: { flexDirection: 'row', alignItems: 'center', minHeight: 44, alignSelf: 'flex-start', marginLeft: -6 },
  retourTexte: { fontSize: 16, color: colors.accent },
  titre: { fontSize: 27, fontWeight: '700', color: colors.text, letterSpacing: -0.6, marginBottom: 2 },
  segments: { flexDirection: 'row', backgroundColor: colors.off, borderRadius: 12, padding: 3 },
  segment: { flex: 1, minHeight: 44, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentActif: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(38,51,32,0.12)' },
  segmentTexte: { fontSize: 14, fontWeight: '600', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  segmentTexteActif: { color: colors.text, fontWeight: '700' },
  bandeau: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.accent, borderRadius: 16, padding: 16 },
  bandeauTitre: { fontSize: 20, fontWeight: '800', color: colors.accentContrast, letterSpacing: -0.3 },
  bandeauPause: { backgroundColor: colors.attentionSoft },
  bandeauSous: { fontSize: 13, color: colors.accentContrast, opacity: 0.88, marginTop: 2 },
  erreur: { fontSize: 14, color: colors.danger, lineHeight: 20 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  enteteTexte: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted },
  lien: { fontSize: 13, fontWeight: '600', color: colors.accent },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, minHeight: 60 },
  photo: { width: 40, height: 40, borderRadius: 10 },
  nom: { fontSize: 14, fontWeight: '600', color: colors.text },
  detail: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  pastille: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  pastilleOuverte: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.off },
  pastilleTexte: { fontSize: 11, fontWeight: '700' },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 4 },
  cible: { minHeight: 44, justifyContent: 'center' },
  nomBarre: { color: colors.textMuted, textDecorationLine: 'line-through' },
  ligneEchange: { borderWidth: 1, borderColor: colors.accent },
  remplace: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  remplaceTexte: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.accent },
  bandeauColonne: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  bandeauLigne: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  relancer: { minHeight: 46, borderRadius: 10, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  relancerTexte: { fontSize: 15, fontWeight: '700', color: colors.accent },
  quantite: { fontSize: 13, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  pied: { padding: 16, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  terminer: { backgroundColor: colors.accent, borderRadius: 12, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
});

const s = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: colors.bg },
  centre: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.bg, gap: spacing.md, padding: spacing.xl,
  },
  corps: {
    flexGrow: 1, alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, gap: spacing.sm,
  },
  titre: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center' },
  resume: { fontSize: 15, color: colors.textMuted, textAlign: 'center', lineHeight: 21 },
  manquants: {
    alignSelf: 'stretch', marginTop: spacing.lg, gap: spacing.xs,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.lg,
  },
  manquantsTitre: { fontSize: 13, fontWeight: '700', color: colors.danger },
  manquant: { fontSize: 14, color: colors.text },
  bouton: {
    backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.lg,
    alignItems: 'center', marginTop: spacing.lg, alignSelf: 'stretch',
  },
  boutonTexte: { color: colors.accentContrast, fontWeight: '700', fontSize: 16 },
});
