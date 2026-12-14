// Device key stays in this tab's session. No secrets in the published files.
(()=>{
const $=id=>document.getElementById(id), storage='rae.mobile.v1';
let config;
try{config=JSON.parse(sessionStorage.getItem(storage))}catch{}
const panel=document.createElement('section');
panel.className='access';
panel.innerHTML=`<div class="rail"><a href="../location/">Location</a><span> / </span><a href="../picking/">Photography</a><button id="disconnect">Disconnect</button></div>
<details id="setup"><summary>Connect this device</summary>
<label>Mobile Apps Script URL<input id="endpoint" type="url" placeholder="https://script.google.com/…/exec" autocapitalize="none"></label>
<label>Device key<input type="password" id="device" autocomplete="off" placeholder="Paste from your administrator"></label>
<button id="connect">Connect</button></details><p id="notice" role="status"></p>`;
document.querySelector('main').prepend(panel);
panel.querySelector(location.pathname.includes('/picking/')?'a:last-of-type':'a:first-of-type').setAttribute('aria-current','page');
const enc=new TextEncoder();
async function call(action,params={}){
 if(!config)throw Error('Connect this device first.');
 const [id,secret]=config.key.split('.');
 const payload=JSON.stringify({id,time:Date.now(),nonce:crypto.randomUUID(),action,...params});
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sig=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(payload)))));
 let data;
 try{
 const res=await fetch(config.url,{method:'POST',body:JSON.stringify({payload,sig}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(60000)});
 if(!res.ok)throw Error();
 data=await res.json();
 }catch{throw Error('Connection interrupted. Check the mobile deployment and refresh before retrying.')}
 if(!data.ok)throw Error(data.error||'Request refused.');
 return data.value;
}
function notice(text){$('notice').textContent=text}
async function connect(){
 $('connect').disabled=true;
 $('setup').open=false;$('disconnect').hidden=false;
 notice('Connecting…');
 try{
 await window.openTool(call);
 notice('');
 try{sessionStorage.setItem(storage,JSON.stringify(config))}catch{}
 $('setup').hidden=true;
 }catch(e){notice(e.message);$('setup').hidden=false;$('setup').open=true}
 finally{$('connect').disabled=false}
}
$('disconnect').onclick=()=>{try{sessionStorage.removeItem(storage)}catch{}location.reload()};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
$('connect').onclick=()=>{
 const url=$('endpoint').value.trim(),key=$('device').value.trim();
 if(!/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+\/s|macros\/s)\/[\w-]+\/exec$/.test(url)||!/^\w{12}\.[a-f0-9]{64}$/.test(key))return notice('Check the /exec URL and device key.');
 config={url,key};$('device').value='';connect();
};
$('disconnect').hidden=!config;
$('endpoint').value=config?.url||'';
if(config)connect();else $('setup').open=true;
})();
