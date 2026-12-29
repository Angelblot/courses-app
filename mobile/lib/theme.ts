export const colors = {
  bg: '#F6F7F1',
  surface: '#FFFFFF',
  border: '#D5DCCF',
  traitControle: '#7E8777',
  traitPastille: '#E9E9E9',
  text: '#182F25',
  textMuted: '#57685E',
  accent: '#20583E',
  accentSoft: '#DFEAD9',
  accentContrast: '#FFFFFF',
  off: '#ECEEE9',
  offText: '#636A5E',
  attention: '#C9A227',
  attentionSoft: '#FCEACF',
  attentionText: '#7B401B',
  danger: '#B3261E',
  dangerSoft: '#F9E1D7',
  voileCamera: 'rgba(0,0,0,0.45)',
  nutriA: '#2E7D32',
  nutriB: '#76B028',
  nutriC: '#F5B700',
  nutriD: '#E67E22',
  nutriE: '#C62828',
  aplats: ['#9FB6A3', '#B0BDB1', '#DAC4AE', '#BBB9A8', '#C9AF9E', '#ACB8C9'],
  aplatsEncre: ['#1B402F', '#314943', '#6A523E', '#404337', '#533629', '#2C4363'],
} as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, card: 20, lg: 24, xl: 32, pill: 999 } as const;
export const texte = {
    section: { fontSize: 18, fontWeight: '400', lineHeight: 22 },
    carte: { fontSize: 15, fontWeight: '400', lineHeight: 20 },
    pastille: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
} as const;
