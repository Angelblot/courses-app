import {AppState} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { cleEcart, doitAfficher, ETATS_ACTIFS } from '../lib/suivi-bandeau.ts';
import { lireAcquittement, ecrireAcquittement } from './acquittement';
import { nomCanal } from '../lib/canal';
import type { LigneResultat } from '../lib/compte-rendu.ts';

export type Travail = {
  id: string;
  status: string;
  /** Sert à oublier un travail que l'extension n'a jamais pris en charge. */
  created_at?: string;
  progress: { drive?: string; fait?: number; total?: number } | null;
  results: Record<string, LigneResultat[]> | null;
  /** La liste envoyée (lue seulement pour un travail suivi) : le produit d'origine de chaque ligne. */
  items?: { name: string; product_id: string | null; quantity?: number; grammage_g?: number | null; volume_ml?: number | null; alternatives?: { name: string }[] }[] | null;
  error: string | null;
};

/**
 * Suit un travail de remplissage en temps réel.
 *
 * `cart_jobs` est déjà publiée dans `supabase_realtime` — vérifié le 22/08.
 * Une première lecture précède l'abonnement : sans elle, l'écran resterait
 * vide jusqu'au premier changement, qui peut ne jamais venir si le Mac a fini
 * avant qu'on regarde.
 */
export function useSuiviTravail(jobId: string | null) {
  const [travail, setTravail] = useState<Travail | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    setTravail(null);
    setChargement(!!jobId);
    if (!jobId) {
      setChargement(false);
      return;
    }
    let vivant = true;

    let revision=0,reading=false;
    const refresh=async()=>{
      if(reading||!vivant||AppState.currentState!=='active')return;
      reading=true;
      const start=revision;
      const { data, error } = await supabase
        .from('cart_jobs')
        .select('id, status, progress, results, error, created_at, items')
        .eq('id', jobId)
        .maybeSingle();
      reading=false;
      if (!vivant||start!==revision) return;
      if (error) console.error('[suivi]', error);
      if(!error)setTravail((data as Travail) ?? null);
      setChargement(false);
    };
    void refresh();
    const timer=setInterval(refresh,15000);
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});

    const canal = supabase
      .channel(nomCanal(`travail-${jobId}`))
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'cart_jobs', filter: `id=eq.${jobId}` },
        (message) => { if (vivant){revision++;setChargement(false);setTravail(message.new as Travail);} },
      )
      .subscribe();

    return () => {
      vivant = false;clearInterval(timer);sub.remove();
      supabase.removeChannel(canal);
    };
  }, [jobId]);

  return { travail, chargement };
}

/**
 * Suit le travail à signaler, quel qu'il soit.
 *
 * Distinct de `useSuiviTravail`, qui suit un travail dont on connaît déjà
 * l'identifiant : ici on ne le connaît pas, et la requête comme l'abonnement
 * en diffèrent.
 *
 * L'abonnement ne porte aucun filtre d'identifiant ; RLS garantit que seuls
 * les travaux de l'utilisateur remontent. `cart_jobs` est déjà publiée dans
 * `supabase_realtime` — vérifié le 22/08.
 */
export function useTravailActif() {
  const [travail, setTravail] = useState<Travail | null>(null);
  const [dernierAcquitte, setDernierAcquitte] = useState<string | null>(null);

  const relire = useCallback(async () => {
    const { data, error } = await supabase
      .from('cart_jobs')
      .select('id, status, progress, results, error, created_at')
      .in('status', [...ETATS_ACTIFS, 'done', 'failed'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.error('[travailActif]', error);
      return;
    }
    setTravail((data as Travail) ?? null);
  }, []);

  useEffect(() => {
    let vivant = true;
    lireAcquittement().then((v) => { if (vivant) setDernierAcquitte(v); });
    relire();

    const canal = supabase
      .channel(nomCanal('travail-actif'))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cart_jobs' },
        // On relit plutôt que de se fier à la charge de l'événement : une
        // insertion et une mise à jour n'ont pas la même forme, et le travail
        // le plus récent peut changer d'identité.
        () => { if (vivant) relire(); },
      )
      .subscribe();

    return () => {
      vivant = false;
      supabase.removeChannel(canal);
    };
  }, [relire]);

  const acquitte = useCallback(async (id: string) => {
    await ecrireAcquittement(id);
    setDernierAcquitte(id);
  }, []);

  /** Écarte le bandeau pour l'état courant, sans toucher au travail lui-même. */
  const ecarter = useCallback(async () => {
    if (!travail) return;
    const cle = cleEcart(travail);
    await ecrireAcquittement(cle);
    setDernierAcquitte(cle);
  }, [travail]);

  const aMontrer = doitAfficher(travail, dernierAcquitte) ? travail : null;
  return { travail: aMontrer, acquitte, ecarter };
}
