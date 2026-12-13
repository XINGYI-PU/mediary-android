import {storage} from '@/services/storage';
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { makeRepository } from '@/domain/engine';
export function requestId(prefix='rx'){return prefix+'_'+Date.now().toString(36)+'_'+Crypto.randomUUID().replaceAll('-','');}
export const repository=makeRepository(storage,{
  makeId:()=>Crypto.randomUUID(),
  lock:async fn=>{
    if(Platform.OS==='web' && typeof navigator!=='undefined' && navigator.locks)return navigator.locks.request('mediary-data-v1',fn);
    return fn();
  },
});
