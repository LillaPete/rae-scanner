(async()=>{
const $=id=>document.getElementById(id),store=window.deviceStore;
let config,stopped=false;
const panel=document.createElement('section');
panel.className='access';
panel.innerHTML=`<div class="rail"><a href="../location/">Location</a><span> / </span><a href="../picking/">Photography</a><button hidden id="disconnect">Forget device</button></div>
<details id="setup" hidden><summary>Connect this device</summary>
<p>Use a trusted phone. This browser will remember your device.</p>
<label>One-time pairing link<input type="password" id="invite" autocomplete="off" placeholder="Paste the private link"></label>
<button id="pair">Pair this phone</button>
<details><summary>Use an existing device key</summary>
<label>Mobile Apps Script URL<input id="endpoint" type="url" placeholder="https://script.google.com/…/exec" autocapitalize="none"></label>
<label>Device key<input type="password" id="device" autocomplete="off"></label>
<button id="connect">Connect and remember</button></details></details>
<button hidden id="remember">Remember this device</button><p id="notice" role="status"></p>`;
document.querySelector('main').prepend(panel);
panel.querySelector(location.pathname.includes('/picking/')?'a:last-of-type':'a:first-of-type').setAttribute('aria-current','page');
const notice=t=>$('notice').textContent=t;
function reset(){stopped=true;document.body.replaceChildren();location.reload()}
window.addEventListener('storage',e=>{if(e.key===store.event||e.key===null){try{sessionStorage.removeItem(store.legacy)}catch{}reset()}});
window.addEventListener('pageshow',e=>{if(e.persisted)reset()});
$('disconnect').onclick=async()=>{
 if(!confirm('Forget device '+config.id+' in this browser? You will need to pair again.'))return;
 try{await store.save(null);reset()}catch{notice('Could not forget this device. Clear site data.')}
};
const enc=new TextEncoder();
async function call(action,params={}){
 const {id,key,url}=config;
 for(let attempt=0;!stopped;attempt++){
  const payload=JSON.stringify({id,time:Date.now(),nonce:crypto.randomUUID(),action,...params});
  const sig=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(payload)))));
  let res;
  try{
   res=await fetch(url,{method:'POST',body:JSON.stringify({payload,sig}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(60000)});
   if(res.status>=500||res.status===429)throw Error();
  }catch{
   if(action==='mark')throw Error('Save unconfirmed. Refresh the list before trying again.');
   if(attempt>=3){notice('Connection interrupted.');window.addEventListener('online',reset,{once:true});throw Error('Connection interrupted. Refresh to retry.')} 
   notice('Reconnecting…');
   await new Promise(resolve=>{
    function resume(){clearTimeout(timer);window.removeEventListener('online',resume);resolve()}
    const timer=setTimeout(resume,1500*2**attempt);
    window.addEventListener('online',resume);
   });
   continue;
  }
  notice('');
  const data=res.ok?await res.json().catch(()=>null):null;
  if(!data)throw Error(action==='mark'?'Save unconfirmed. Refresh before retrying.':'Check web app access and refresh.');
  if(!data.ok)throw Error(data.error||'Request refused.');
  return data.value;
 }
 throw Error('Disconnected.');
}
function setup(){ $('setup').hidden=false;$('setup').open=true }
async function connect(save=false){
 $('setup').hidden=true;$('disconnect').hidden=false;notice('Connecting…');
 try{
  await window.openTool(call);
  if(save&&!stopped)await store.save(config);
  notice('');
 }catch(e){notice(e.message);setup()}
}
$('pair').onclick=async()=>{
 $('pair').disabled=true;notice('Pairing…');
 try{await store.pair($('invite').value);reset()}
 catch{notice('Could not pair. Check the deployment and use a fresh pairing link.');$('pair').disabled=false}
};
$('connect').onclick=async()=>{
 try{config=await store.make($('endpoint').value.trim(),$('device').value.trim());$('device').value='';await connect(true)}
 catch(e){notice(e.message)}
};
try{
 config=await store.load();
 const old=JSON.parse(sessionStorage.getItem(store.legacy)||'null');
 if(!config&&old){
  config=await store.make(old.url,old.key);
  $('remember').hidden=false;
  $('remember').onclick=async()=>{try{await store.save(config);$('remember').hidden=true;notice('Device remembered.')}catch{notice('Unable to save device.')}}
 }else if(old)sessionStorage.removeItem(store.legacy);
 if(config)await connect();else setup();
}catch{setup();notice('Check that browser storage is available.')}
})();
