import {ds} from './design';
import type { ComponentProps, ReactNode } from 'react';
import { Text } from './design/Text';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../lib/theme';

type Icone = ComponentProps<typeof Feather>['name'];

/** Un groupe de lignes façon Réglages d'iPhone : intitulé, puis une carte blanche. */
export function Groupe({ titre, children }: { titre: string; children: ReactNode }) {
  return <View style={s.groupe}>
    <Text style={s.titre} accessibilityRole="header">{titre}</Text>
    <View style={s.carte}>{children}</View>
  </View>;
}

/**
 * Une ligne de réglage : pastille d'icône colorée, libellé, valeur ou
 * contrôle à droite. Avec `onPress`, toute la ligne se touche et porte un
 * chevron, sauf une action (« Se déconnecter »), qui n'ouvre pas d'écran.
 */
export function Ligne({ icone, teinte, libelle, valeur, onPress, danger, derniere, children }: {
  icone: Icone; teinte: string; libelle: string; valeur?: string | number; onPress?: () => void;
  danger?: boolean; derniere?: boolean; children?: ReactNode;
}) {
  const contenu = <>
    <View style={[s.pastille, { backgroundColor: danger?colors.dangerSoft:colors.accentSoft }]}><Feather name={icone} size={19} color={danger?colors.danger:colors.accent} /></View>
    <Text style={[s.libelle, danger && { color: colors.danger }]} numberOfLines={3}>{libelle}</Text>
    {children}
    {valeur != null && valeur !== '' && <Text style={s.valeur} numberOfLines={3}>{valeur}</Text>}
    {onPress && !danger && <Feather name="chevron-right" size={18} color={colors.traitControle} />}
  </>;
  const style = [s.ligne, !derniere && s.separee];
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={valeur != null && valeur !== '' ? `${libelle}, ${valeur}` : libelle} onPress={onPress} style={({ pressed }) => [...style, pressed && { backgroundColor: colors.bg }]}>{contenu}</Pressable>
    : <View style={style}>{contenu}</View>;
}

const s = StyleSheet.create({
  groupe: { gap: 6 },
  titre: ds.subtitle,
  carte: { backgroundColor: colors.surface, borderRadius: 20, overflow: 'hidden' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 6 },
  separee: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pastille: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  libelle: { ...ds.name,flex:1 },
  valeur: { fontSize: 15, color: colors.textMuted, maxWidth: '45%' },
});
