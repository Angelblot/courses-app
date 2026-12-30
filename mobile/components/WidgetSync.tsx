import { TicketSync } from './TicketSync';
import {primary,importPrimary} from '../lib/foyer';
import { catalogueSiri } from '../lib/siri';
import { kitchenRows } from '../lib/duo';
import { listeMaison } from '../lib/liste-maison';
import { creerLibelles, ticketDe } from '../lib/ticket';
import { inconnus, modifsLocales } from '../lib/ticket-partage';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { AppState, Image } from 'react-native';
import { usePathname } from 'expo-router';
import { useProducts } from '../stores/products';
import { useRecipes } from '../stores/recipes';
import type { Etat } from '../contexts/WizardContext';
import { nativeInbox } from '../lib/native-inbox';
import { photoSecours } from '../lib/photos-maison';
import { rattacherSiri, widgetProducts } from '../lib/widget-products';

/** Never put the session in the widget: a local snapshot and thumbnails. Its own token can only add and read the ticket (useEnvoiDirect). */
export function WidgetSync({ account, state, writes, rattacher, syncNow, lastSync }: { account: string; state: Etat; writes: MutableRefObject<Promise<void>>; rattacher: (maj: (e: Etat) => Etat) => void; syncNow: () => void; lastSync?: number }) {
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
  const lu = !p.chargement && !r.chargement && !p.erreur && !r.erreur;
  // Un produit ou une recette créé sur un autre appareil : relire une fois avant de publier le ticket.
  const absents = useMemo(() => inconnus(target, p.produits, r.recettes), [target, p.produits, r.recettes]);
  const [relus, setRelus] = useState('');
  useEffect(() => {
    if (!lu || absents === relus) return;
    setRelus(absents);
    if (absents) { void p.recharger(); void r.recharger(); }
  }, [lu, absents, relus, p.recharger, r.recharger]);
  const libelles = useMemo(() => creerLibelles(p.produits), [p.produits]);
  const voice = useMemo(() => catalogueSiri(p.produits, libelles), [p.produits, libelles]);
  const lignes = useMemo(() => listeMaison(target, r.recettes, p.produits), [target, r.recettes, p.produits]);
  const ticket = useMemo(() => ticketDe(lignes, target.manques, libelles), [lignes, target, libelles]);
  const payload = useMemo(() => ({
    voice,
    kitchen: kitchenRows(lignes, target),
    products: widgetProducts(target, p.produits, r.recettes, libelles).map(p => ({...p,
      imageURL: p.imageURL || (photoSecours(p.name) ? Image.resolveAssetSource(photoSecours(p.name)).uri : null),
    })), imported: state.importsExternes ?? [],
    ticket: { lignes: ticket, partage: !!state.sharing, nonSynchronise: !!state.sharing && modifsLocales(state) },
  }), [voice, lignes, ticket, target, state, p.produits, r.recettes, libelles]);
  // Chaque lecture du foyer (6 s) change `lastSync` : seul un quart d'heure écoulé vaut un nouveau dépôt.
  const lecture = useRef(lastSync), quart = lastSync ? Math.floor(lastSync / 900_000) : null;
  useEffect(() => { lecture.current = lastSync; }, [lastSync]);
  useEffect(() => {
    if (!lu) return;
    let active = true;
    const timer = setTimeout(() => {
      // Commit the very same snapshot before clearing widget receipts.
      writes.current = writes.current.then(async () => {
        if (!active) return;
        const storage = (await import('@react-native-async-storage/async-storage')).default;
        await storage.setItem(`tablee-maison-v1:${account}`, JSON.stringify(state));
        if (active) await nativeInbox?.syncProducts(account, JSON.stringify({ ...payload, ticket: { ...payload.ticket, luLe: lecture.current ?? null } }));
      }).catch(() => { /* Preserve the last working widget and retry on foreground. */ });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [account, payload, state, lu, quart, writes]);
  return <TicketSync state={state} lignes={ticket} pret={lu && absents === relus} syncNow={syncNow} />;
}
