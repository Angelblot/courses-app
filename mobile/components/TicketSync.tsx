import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { Etat } from '../contexts/WizardContext';
import { supabase } from '../lib/supabase';
import type { LigneTicket } from '../lib/ticket';
import { aPublier, creerPublieur } from '../lib/ticket-partage';

/** Publie le ticket que lisent les widgets du foyer. Monté par WidgetSync, pour publier exactement ce qu'il dépose ici. */
export function TicketSync({ state, lignes, pret, syncNow }: { state: Etat; lignes: LigneTicket[]; pret: boolean; syncNow: () => void }) {
  const publieur = useRef<ReturnType<typeof creerPublieur> | null>(null);
  useEffect(() => {
    const p = publieur.current = creerPublieur({
      phase: () => AppState.currentState, resynchroniser: syncNow,
      publier: async ({ foyer, revision, lignes }) => {
        const { data, error } = await supabase.rpc('publier_ticket', { p_foyer: foyer, p_revision: revision, p_lignes: lignes });
        if (error) throw error;
        return data === true;
      },
    });
    const sub = AppState.addEventListener('change', s => { if (s === 'active') p.reprendre(); else if (s === 'background') p.partir(); });
    return () => { p.fermer(); sub.remove(); };
  }, [syncNow]);
  useEffect(() => {
    const cible = aPublier(state, pret);
    publieur.current?.proposer(cible && { ...cible, lignes });
  }, [state, lignes, pret, syncNow]);
  return null;
}
