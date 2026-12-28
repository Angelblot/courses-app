import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AppState } from 'react-native';
import type { Etat } from '../contexts/WizardContext';
import { supabase } from '../lib/supabase';
import { accept, merge, project, sharedSchema } from '../lib/liste-partagee';

export function useListePartagee(state:Etat, set:Dispatch<SetStateAction<Etat>>, ready:boolean) {
  const [problem,setProblem]=useState(false);
  const latest=useRef(state);
  const run=useRef<()=>void>(()=>{});
  const [syncing,setSyncing]=useState(false);
  const [lastSync,setLastSync]=useState<number>();
  const syncNow=useCallback(()=>run.current(),[]);
  const household=state.sharing?.household;
  const share=useCallback((id?:string)=>{
    setProblem(false);setSyncing(false);setLastSync(undefined);
    set(prev=>({...prev,sharing:id?{household:id}:undefined}));
  },[set]);

  useEffect(()=>{
    latest.current=state;
    if(!household||!ready)return;
    const timer=setTimeout(()=>run.current(),350);
    return ()=>clearTimeout(timer);
  },[state,household,ready]);

  useEffect(()=>{
    if(!household||!ready)return;
    let active=true, busy=false, queued=false;
    const controller=new AbortController();
    async function sync(){
      if(!active||AppState.currentState!=='active')return;
      if(busy){queued=true;return;}
      setSyncing(true);
      busy=true;
      try {
        const start=latest.current;
        if(!start.sharing||start.sharing.household!==household)return;
        const {base,revision}=start.sharing;
        const sent=project(start);
        const table=()=>supabase.from('liste_cuisine');
        const read=await table().select('revision,contenu').eq('household_id',household!)
          .abortSignal(controller.signal).maybeSingle();
        if(!active)return;
        if(read.error)throw read.error;
        const remote=read.data;
        const saved=remote?sharedSchema.parse(remote.contenu):undefined;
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
        if(version!==revision)set(s=>s.sharing?.household===household?accept(s,sent,merged,version):s);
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
    const sub=AppState.addEventListener('change',status=>{if(status==='active')void sync();});
    return ()=>{active=false;run.current=()=>{};controller.abort();clearInterval(timer);sub.remove();};
  },[household,ready,set]);
  return {share,problem,syncNow,syncing,lastSync};
}
