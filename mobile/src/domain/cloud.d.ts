import type {State,Action} from './engine';
import type {Timezone} from './shared';
export type CloudSnapshot={state:unknown;revision:number;receipts:string[]};
export type CloudCommit={state:State;revision:number;requestId:string};
export type CloudTransport={read():Promise<CloudSnapshot>;commit(input:CloudCommit):Promise<CloudSnapshot & {conflict?:boolean}>};
export function makeCloudRepository(transport:CloudTransport,options:{requestId:()=>string;makeId?:()=>string;now?:()=>number;zone?:()=>Timezone}):{load():Promise<State>;mutate(action:Action,input?:unknown):Promise<State>;retryPending():Promise<State>};
