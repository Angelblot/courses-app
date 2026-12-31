import { TicketSync } from './TicketSync';
import {primary,importPrimary} from '../lib/foyer';
import { catalogueSiri } from '../lib/siri';
import { kitchenRows } from '../lib/duo';
import { listeMaison } from '../lib/liste-maison';
import { creerLibelles, ticketDe } from '../lib/ticket';
import { demandes, etatLecture, inconnus, modifsLocales, type Besoin } from '../lib/ticket-partage';
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { AppState, Image } from 'react-native';
import { usePathname } from 'expo-router';
import { useProducts } from '../stores/products';
import { useRecipes } from '../stores/recipes';
import type { Etat } from '../contexts/WizardContext';
import { nativeInbox } from '../lib/native-inbox';
import { photoSecours } from '../lib/photos-maison';
import { rattacherSiri, widgetProducts } from '../lib/widget-products';

/** Un échec vide la liste du store, pour que les écrans le disent. Le widget, lui, garde la dernière lue. */
function useDerniereLue<T>(liste: T[], chargement: boolean, erreur: string | null) {
  const [lue, setLue] = useState<T[] | null>(null);
  if (!chargement && !erreur && lue !== liste) setLue(liste);
  return { liste: erreur && !liste.length ? lue ?? liste : liste, dejaLu: !!lue };
}

/** Never put the session in the widget: a local snapshot and thumbnails. Its own token can only add and read the ticket (useEnvoiDirect). */
export function WidgetSync({ account, state, writes, rattacher, syncNow, lastSync, ailleurs }: { account: string; state: Etat; writes: MutableRefObject<Promise<void>>; rattacher: (maj: (e: Etat) => Etat) => void; syncNow: () => void; lastSync?: number; ailleurs: string }) {
  const p = useProducts(), r = useRecipes(), path = usePathname();
  const target=useMemo(()=>primary(state),[state]);
  const catalogue = useDerniereLue(p.produits, p.chargement, p.erreur), carnet = useDerniereLue(r.recettes, r.chargement, r.erreur);
  const produits = catalogue.liste, recettes = carnet.liste;
  const revision = state.sharing?.revision;
  const besoin = useMemo<Besoin>(() => ({ ailleurs, revision, demandes: demandes(target) }), [ailleurs, revision, target]);
  const dernierBesoin = useRef(besoin), [couvert, setCouvert] = useState(besoin);
  useEffect(() => { dernierBesoin.current = besoin; }, [besoin]);
  const relireTout = useCallback(() => {
    setCouvert(dernierBesoin.current);
    void p.recharger(); void r.recharger();
  }, [p.recharger, r.recharger]);
  const lastPath = useRef(path);
  useEffect(() => {
    if (lastPath.current !== path) { relireTout(); lastPath.current = path; }
    const sub = AppState.addEventListener('change', value => { if (value === 'active') relireTout(); });
    return () => sub.remove();
  }, [path, relireTout]);
  // Un besoin dit à Siri rejoint la référence de son type dès que le catalogue est là.
  useEffect(() => {
    if (p.chargement || !p.produits.length) return;
    if (rattacherSiri(target, p.produits) !== target) rattacher(e => importPrimary(e,s=>rattacherSiri(s,p.produits)));
  }, [target, p.produits, p.chargement, rattacher]);
  const absents = useMemo(() => inconnus(target, produits, recettes), [target, produits, recettes]);
  const enCours = p.chargement || r.chargement, erreur = !!(p.erreur || r.erreur);
  const [confirmes, setConfirmes] = useState<string[]>([]);
  if (!enCours && !erreur && confirmes !== couvert.demandes) setConfirmes(couvert.demandes);
  const { relire, pret, deposer } = etatLecture({
    enCours, erreur, dejaLu: catalogue.dejaLu && carnet.dejaLu, besoin, couvert, confirmes, absents,
  });
  useEffect(() => { if (relire) relireTout(); }, [relire, relireTout]);
  const libelles = useMemo(() => creerLibelles(produits), [produits]);
  const voice = useMemo(() => catalogueSiri(produits, libelles), [produits, libelles]);
  const lignes = useMemo(() => listeMaison(target, recettes, produits), [target, recettes, produits]);
  const ticket = useMemo(() => ticketDe(lignes, target.manques, libelles), [lignes, target, libelles]);
  const payload = useMemo(() => ({
    voice,
    kitchen: kitchenRows(lignes, target),
    products: widgetProducts(target, produits, recettes, libelles).map(p => ({...p,
      imageURL: p.imageURL || (photoSecours(p.name) ? Image.resolveAssetSource(photoSecours(p.name)).uri : null),
    })), imported: state.importsExternes ?? [],
    ticket: { lignes: ticket, partage: !!state.sharing, nonSynchronise: !!state.sharing && modifsLocales(state) },
  }), [voice, lignes, ticket, target, state, produits, recettes, libelles]);
  // Chaque lecture du foyer (6 s) change `lastSync` : seul un quart d'heure écoulé vaut un nouveau dépôt.
  const lecture = useRef(lastSync), quart = lastSync ? Math.floor(lastSync / 900_000) : null;
  useEffect(() => { lecture.current = lastSync; }, [lastSync]);
  useEffect(() => {
    if (!deposer) return;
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
  }, [account, payload, state, deposer, quart, writes]);
  return <TicketSync state={state} lignes={ticket} pret={pret} syncNow={syncNow} />;
}
