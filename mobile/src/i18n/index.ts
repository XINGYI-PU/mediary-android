import {keys,catalog} from './legacy';
import messages from './messages.json';
export type Language='zh'|'en'|'ko';
export function normalizeLanguage(value:string):Language { const code=value.toLowerCase();return code.startsWith('zh')?'zh':code.startsWith('ko')?'ko':'en'; }
export function translator(language:Language){return (text:string)=>{if(text==='Medi日记')return 'Mediary';if(language==='zh')return text;const row=(messages as Record<string,{en:string;ko:string}>)[text];return row?.[language] || (keys[text]?catalog[language][keys[text]]:text);};}
