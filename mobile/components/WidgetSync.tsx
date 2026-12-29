import {primary,importPrimary} from '../lib/foyer';
import { catalogueSiri } from '../lib/siri';
import { kitchenRows } from '../lib/duo';
import { listeMaison } from '../lib/liste-maison';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { AppState, Image } from 'react-native';
import { usePathname } from 'expo-router';
import { useProducts } from '../stores/products';
import { useRecipes } from '../stores/recipes';
import type { Etat } from '../contexts/WizardContext';
import { nativeInbox } from '../lib/native-inbox';
import { photoSecours } from '../lib/photos-maison';
import { rattacherSiri, widgetProducts } from '../lib/widget-products';

/** Never put the session in the widget: a local snapshot and thumbnails. Its own token can only add (useEnvoiDirect). */
export function WidgetSync({ account, state, writes, rattacher }: { account: string; state: Etat; writes: MutableRefObject<Promise<void>>; rattacher: (maj: (e: Etat) => Etat) => void }) {
  const p = useProducts(), r = useRecipes(), path = usePathname();
  const target=useMemo(()=>primary(state),[state]);
  const lastPath = useRef(path);
  useEffect(() => {
    if (lastPath.current !== path) { void p.recharger(); void r.recharger(); lastPath.current = path; }
    const sub = AppState.addEventListener('change', value => { if (value === 'active') { void p.recharger(); void r.recharger(); } });
    return () => sub.remove();
  }, [path, p.recharger, r.recharger]);
  // Un besoin dit à Siri rejoint la référence de son type dès que le catalogue est là.
  useEffect(() => {
    if (p.chargement || !p.produits.length) return;
    if (rattacherSiri(target, p.produits) !== target) rattacher(e => importPrimary(e,s=>rattacherSiri(s,p.produits)));
  }, [target, p.produits, p.chargement, rattacher]);
  const payload = useMemo(() => JSON.stringify({
    voice: catalogueSiri(p.produits),
    kitchen: kitchenRows(listeMaison(target, r.recettes, p.produits), target),
    products: widgetProducts(target, p.produits, r.recettes).map(p => ({...p,
      imageURL: p.imageURL || (photoSecours(p.name) ? Image.resolveAssetSource(photoSecours(p.name)).uri : null),
    })), imported: state.importsExternes ?? [],
  }), [target, state.importsExternes, p.produits, r.recettes]);
  useEffect(() => {
    if (p.chargement || r.chargement || p.erreur || r.erreur) return;
    let active = true;
    const timer = setTimeout(() => {
      // Commit the very same snapshot before clearing widget receipts.
      writes.current = writes.current.then(async () => {
        if (!active) return;
        const storage = (await import('@react-native-async-storage/async-storage')).default;
        await storage.setItem(`tablee-maison-v1:${account}`, JSON.stringify(state));
        if (active) await nativeInbox?.syncProducts(account, payload);
      }).catch(() => { /* Preserve the last working widget and retry on foreground. */ });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [account, payload, state, p.chargement, r.chargement, p.erreur, r.erreur, writes]);
  return null;
}
