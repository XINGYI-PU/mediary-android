const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const [src,dest] of [['../cloudfunctions/api/domain.js','src/domain/shared.js'],['../miniprogram/utils/locales.js','src/i18n/legacy.js']]){
 const target=path.join(root,dest);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,src),target);
}
console.log('Shared business rules and translations synced from the existing project.');
