import { useEffect } from 'react';
import { AppState } from 'react-native';
import { nativeInbox } from '../lib/native-inbox';
import { supabase } from '../lib/supabase';

/**
 * Autorise Siri et le widget de cet appareil à déposer leurs ajouts dans la
 * liste du foyer, tant qu'elle est partagée. Une liste privée n'envoie rien.
 */
export function useEnvoiDirect(account: string | null, household: string | undefined, ready: boolean) {
  useEffect(() => {
    // Une version installée plus ancienne n'a pas ces méthodes : les ajouts attendent l'ouverture, comme avant.
    const inbox = nativeInbox;
    if (!ready || !account || !inbox?.preparerEnvoi) return;
    let active = true, running = false, done = false;
    async function regler() {
      if (!active || running || done || AppState.currentState !== 'active') return;
      running = true;
      try {
        await inbox!.setSession(account);
        if (!active) return;
        if (household) {
          const p_empreinte = await inbox!.preparerEnvoi!(account!);
          const { error } = await supabase.rpc('enregistrer_jeton_ajout', { p_empreinte, p_foyer: household });
          if (error) throw error;
          if (!active) return;
          await inbox!.activerEnvoi!(account!, process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!);
        } else {
          const p_empreinte = await inbox!.arreterEnvoi!();
          if (p_empreinte) await supabase.rpc('retirer_jeton_ajout', { p_empreinte });
        }
        done = true;
      } catch { /* Réessayé au prochain retour dans l'app ; les ajouts restent repris à l'ouverture. */ }
      finally { running = false; }
    }
    void regler();
    const sub = AppState.addEventListener('change', status => { if (status === 'active') void regler(); });
    return () => { active = false; sub.remove(); };
  }, [account, household, ready]);
}
