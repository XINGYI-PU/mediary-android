function migrationStorage(primary,legacy) {
 return {
  async getItem(key){
   let current=await primary.getItem(key);
   if(current===null){
    current=await legacy.getItem(key);
    if(current!==null)await primary.setItem(key,current);
   }
   if(current!==null)await legacy.removeItem(key);
   return current;
  },
  async setItem(key,value){await primary.setItem(key,value);await legacy.removeItem(key);},
 };
}
module.exports={migrationStorage};
