import {firstConflict,resolveConflict} from '../lib/foyer';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Alert, AppState } from 'react-native';
import type { Etat } from '../contexts/WizardContext';
import { supabase } from '../lib/supabase';
import { nativeInbox } from '../lib/native-inbox';
import { useEnvoiDirect } from './useEnvoiDirect';
import { accept, aReprendre, merge, project, rattachement, sharedSchema } from '../lib/liste-partagee';
import { aEnvoyer, ecriteAilleurs } from '../lib/ticket-partage';

export function useListePartagee(state:Etat, set:Dispatch<SetStateAction<Etat>>, ready:boolean,userId:string|null) {
  const [problem,setProblem]=useState(false);
  const latest=useRef(state);
  const run=useRef<()=>void>(()=>{});
  const [syncing,setSyncing]=useState(false);
  const [lastSync,setLastSync]=useState<number>();
  // Dernière révision écrite par un autre : elle peut accompagner une fiche ou une recette modifiée.
  // Une écriture d'ici dont la réponse s'est perdue passe aussi pour celle d'un autre : une relecture de trop, sans plus.
  const [ailleurs,setAilleurs]=useState('');
  const syncNow=useCallback(()=>run.current(),[]);
  const household=state.sharing?.household;
  useEnvoiDirect(userId,household,ready);
  const share=useCallback((id?:string)=>{
    setProblem(false);setSyncing(false);setLastSync(undefined);
    set(prev=>({...prev,partageRefuse:!id,sharing:id?{household:id}:undefined}));
  },[set]);

  useEffect(()=>{
    latest.current=state;
    if(!household||!ready)return;
    // En arrière-plan, l'app peut être suspendue avant la fin de l'attente.
    if(AppState.currentState==='background'){run.current();return;}
    const timer=setTimeout(()=>run.current(),350);
    return ()=>clearTimeout(timer);
  },[state,household,ready]);

  useEffect(()=>{
    if(!ready || !userId || household || state.partageRefuse)return;
    let active=true, running=false, prompted=false;
    const controller=new AbortController();
    async function discover(){
      if(!active || running || prompted || AppState.currentState!=='active')return;
      running=true;
      try{
        const {data,error}=await supabase.from('membres_du_foyer').select('household_id,user_id')
          .abortSignal(controller.signal);
        if(!active)return;
        if(error)throw error;
        const plan=rattachement(latest.current,userId!,data??[]);
        if(!plan)return;
        const join=()=>{if(active)share(plan.household);};
        if(!plan.confirm){join();return;}
        prompted=true;
        Alert.alert('Réunir les listes du foyer ?',
          'Tes achats et repas sur cet appareil rejoindront la liste commune. Les membres du foyer pourront les consulter et les modifier.',
          [{text:'Garder ma liste privée',onPress:()=>{if(active)share();}},
           {text:'Réunir les listes',onPress:join}]);
      }catch{if(active)setProblem(true);}
      finally{running=false;}
    }
    void discover();
    const timer=setInterval(discover,30000);
    const sub=AppState.addEventListener('change',status=>{if(status==='active')void discover();});
    return ()=>{active=false;controller.abort();clearInterval(timer);sub.remove();};
  },[ready,userId,household,state.partageRefuse,share]);

  useEffect(()=>{
    if(!household||!ready)return;
    let active=true, busy=false, queued=false, resolving=false, tentee:Etat|undefined;
    const controller=new AbortController();
    async function sync(){
      if(!active||!aEnvoyer(AppState.currentState,latest.current,tentee))return;
      if(resolving)return;
      if(busy){queued=true;return;}
      setSyncing(true);
      busy=true;
      try {
        const start=latest.current;
        if(!start.sharing||start.sharing.household!==household)return;
        const {base,revision}=start.sharing;
        tentee=start;
        const sent=project(start);
        const startedAt=Date.now();
        const table=()=>supabase.from('liste_cuisine');
        const read=await table().select('revision,contenu').eq('household_id',household!)
          .abortSignal(controller.signal).maybeSingle();
        if(!active)return;
        if(read.error)throw read.error;
        const remote=read.data;
        const saved=remote?sharedSchema.parse(remote.contenu):undefined;
        const conflict=saved&&firstConflict(base,sent,saved);
        if(conflict){
          resolving=true;
          setProblem(true);
          const decide=(choice:'local'|'remote')=>{
            resolving=false;
            if(active)set(s=>s.sharing?.household===household?resolveConflict(s,conflict,choice):s);
          };
          Alert.alert('Deux quantités différentes',conflict.listName+' · '+conflict.label+'\nQuelle quantité conserver pour le foyer ?',[
            {text:'Cet appareil · '+conflict.local,onPress:()=>decide('local')},
            {text:'Foyer · '+conflict.remote,onPress:()=>decide('remote')},
          ],{cancelable:false});
          return;
        }
        const merged=saved?merge(base,sent,saved):sent;
        let version:string=remote?.revision;
        if(!saved||JSON.stringify(merged)!==JSON.stringify(saved)){
          const write=remote
            ? table().update({contenu:merged}).eq('household_id',household!).eq('revision',version)
            : table().insert({household_id:household,contenu:merged});
          const result=await write.select('revision').abortSignal(controller.signal).single();
          // A concurrent writer won. Keep our baseline and retry on next poll.
          if(result.error)throw result.error;
          version=result.data.revision;
        }
        if(!active)return;
        setProblem(false);setLastSync(Date.now());
        const neuf=aReprendre(sent,merged,version,revision);
        // Rien de neuf : la liste affichée ici contient déjà les ajouts livrés avant cette lecture.
        if(!neuf&&userId)void nativeInbox?.listeRelue?.(userId,startedAt).catch(()=>{});
        if(neuf){
          // La révision lue, pas `version` : notre propre écriture a pu recouvrir la sienne.
          setAilleurs(a=>ecriteAilleurs(remote?.revision,revision)??a);
          // A queued poll must not re-submit the pre-merge snapshot.
          if(latest.current.sharing?.household===household)
            latest.current=accept(latest.current,sent,merged,version);
          set(s=>s.sharing?.household===household?accept(s,sent,merged,version):s);
        }
      } catch {
        if(active)setProblem(true);
      } finally {
        busy=false;
        if(active)setSyncing(false);
        if(queued&&active){queued=false;void sync();}
      }
    }
    run.current=sync;
    const timer=setInterval(sync,6000);
    const sub=AppState.addEventListener('change',status=>{if(status!=='inactive')void sync();});
    return ()=>{active=false;run.current=()=>{};controller.abort();clearInterval(timer);sub.remove();};
  },[household,ready,set,userId]);
  return {share,problem,syncNow,syncing,lastSync,ailleurs};
}
