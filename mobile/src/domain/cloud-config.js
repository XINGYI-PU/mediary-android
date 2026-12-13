function decodeBase64(value){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result='',buffer=0,bits=0;
  for(const char of value.replace(/-/g,'+').replace(/_/g,'/').replace(/=+$/,'')){
    const digit=alphabet.indexOf(char);if(digit<0)throw Error('Invalid base64');
    buffer=(buffer<<6)|digit;bits+=6;
    if(bits>=8){bits-=8;result+=String.fromCharCode((buffer>>bits)&255);}
  }
  return result;
}
function cloudConfig(url,key,development=false) {
  if(!url || !key || key.startsWith('replace-'))return {error:'云端尚未配置，当前可使用访客模式'};
  let parsed;
  try{parsed=new URL(url);}catch{return {error:'云端配置无效，请联系应用维护者'};}
  const local=['127.0.0.1','localhost','10.0.2.2'].includes(parsed.hostname);
  if(parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.protocol!=='https:' && !(development && local && parsed.protocol==='http:')))return {error:'云端连接必须使用 HTTPS'};
  // Only the public anon JWT role or publishable keys may enter a client bundle.
  let publicKey=key.startsWith('sb_publishable_');
  if(!publicKey){try{const payload=JSON.parse(decodeBase64(key.split('.')[1]));publicKey=key.split('.').length===3 && payload.role==='anon';}catch{publicKey=false;}}
  if(!publicKey)return {error:'只能配置客户端公开密钥，不能使用服务端密钥'};
  return {url:parsed.href.replace(/\/$/,''),key,error:''};
}
module.exports={cloudConfig};
