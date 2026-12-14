// Store a non-exportable signing key. Scripts on this origin must still be trusted.
window.deviceStore=(()=>{
 const valid=url=>/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+\/s|macros\/s)\/[\w-]+\/exec$/.test(url);
 const legacy='rae.mobile.v1', event='rae.mobile.changed';
 function db(action,value){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('rae-scanner-device',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('devices');
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const base=req.result, tx=base.transaction('devices',action==='get'?'readonly':'readwrite');
    const store=tx.objectStore('devices');
    const op=action==='put'?store.put(value,'active'):store[action]('active');
    tx.oncomplete=()=>{base.close();resolve(op.result)};
    tx.onabort=()=>{base.close();reject(tx.error)};
   };
  });
 }
 async function make(url,raw){
  if(!valid(url)||!/^[a-f0-9]{12}\.[a-f0-9]{64}$/.test(raw))throw Error('Check the /exec URL and device key.');
  const [id,secret]=raw.split('.');
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return {url,id,key};
 }
 async function save(c){
  await db(c?'put':'delete',c);
  try{sessionStorage.removeItem(legacy);localStorage.setItem(event,crypto.randomUUID())}catch{}
 }
 function parse(link){
  const [prefix,fragment]=link.trim().split('#');
  if(prefix!=='https://lillapete.github.io/rae-scanner/pair/'||!fragment)throw Error('Paste a complete pairing link.');
  const [encoded,token]=fragment.split('!'),url=decodeURIComponent(encoded);
  if(!valid(url)||!/^[a-f0-9]{64}$/.test(token))throw Error('Invalid pairing link.');
  return {url,token};
 }
 async function pair(link){
  const {url,token}=parse(link);
  await db('get');
  const res=await fetch(url,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',body:JSON.stringify({action:'pair',token}),signal:AbortSignal.timeout(30000)});
  const data=await res.json();
  if(!res.ok||!data.ok)throw Error('Pairing failed.');
  const c=await make(url,data.key);await save(c);return c;
 }
 return {load:()=>db('get'),save,make,pair,parse,event,legacy};
})();
