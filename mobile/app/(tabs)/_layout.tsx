import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { BandeauSuivi } from '../../components/BandeauSuivi';
import { colors } from '../../lib/theme';

/**
 * Les quatre onglets. Tout écran ouvert depuis l'un d'eux (Mes
 * produits, une commande, l'assistant…) vit dans la pile racine, au-dessus :
 * revenir en arrière y ramène à l'écran précédent, pas au premier onglet.
 */
export default function TabsLayout() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1 }}>
    <Tabs backBehavior="history" screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.textMuted, tabBarActiveBackgroundColor: colors.accentSoft,
      tabBarLabelPosition: 'below-icon', tabBarItemStyle: { borderRadius: 28, overflow: 'hidden' },
      tabBarStyle: {
        display: path.endsWith('/modifier') ? 'none' : 'flex',
        backgroundColor: colors.surface, borderTopWidth: 0,
        width: '94%', maxWidth: 540, alignSelf: 'center', height: 64,
        borderRadius: 32, padding: 5, paddingBottom: 5,
        marginBottom: Math.max(8, insets.bottom), marginTop: 4,
        boxShadow: '0 4px 16px rgba(38,51,32,0.12)',
      },
    }}>
    <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarAccessibilityLabel: 'Accueil', tabBarIcon: ({ color, size }) => <Feather name="home" color={color} size={size} /> }} />
    <Tabs.Screen name="recettes" options={{ title: 'Recettes', tabBarAccessibilityLabel: 'Recettes', tabBarIcon: ({ color, size }) => <Feather name="book-open" color={color} size={size} /> }} />
    <Tabs.Screen name="ma-liste" options={{ title: 'Ma liste', tabBarIcon: ({ color, size }) => <Feather name="check-square" color={color} size={size} /> }} />
    <Tabs.Screen name="compte" options={{ title: 'Réglages', tabBarAccessibilityLabel: 'Réglages', tabBarIcon: ({ color, size }) => <Feather name="settings" color={color} size={size} /> }} />
  </Tabs><BandeauSuivi /></View>;
}
