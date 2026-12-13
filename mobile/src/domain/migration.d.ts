type Storage={getItem(key:string):Promise<string|null>;setItem(key:string,value:string):Promise<void>;removeItem(key:string):Promise<unknown>};
export function migrationStorage(primary:Storage,legacy:Storage):Pick<Storage,'getItem'|'setItem'>;
