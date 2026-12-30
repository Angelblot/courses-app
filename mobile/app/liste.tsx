import {useCallback} from 'react';
import {router,useFocusEffect} from 'expo-router';

/**
 * Ancienne adresse, encore ouverte par les widgets installés. Cet écran est
 * au-dessus des onglets : `Redirect` y empilerait un second jeu d'onglets,
 * `dismissTo` revient à celui qui existe.
 */
export default function AncienneListe(){
  useFocusEffect(useCallback(()=>{router.dismissTo('/ma-liste');},[]));
  return null;
}
