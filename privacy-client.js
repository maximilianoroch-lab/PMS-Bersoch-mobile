/* Persistent first-party HttpOnly cookie; no Google token or private data in browser storage. */
(function(root){
 function createPrivacy(w){
  let state='checking',config=null,active=false,timer=null,onReady=()=>{},onLocked=()=>{},gisStarted=false,epoch=0;
  const doc=w.document,key='pms-v2-monthly-black-annual-20261027',url='/.netlify/functions/private-session';
  function message(text){doc.getElementById('privacyMessage').textContent=text;}
  function clear(){epoch++;active=false;if(timer)w.clearTimeout(timer);timer=null;try{w.localStorage.removeItem(key);w.sessionStorage.removeItem('pmsAdvisorCode');}catch{}}
  function lock(text){clear();doc.body.dataset.privacyState='locked';onLocked();message(text);}
  function arm(expiresAt){const ttl=Number(expiresAt)-Date.now();if(!Number.isFinite(ttl)||ttl<=0||ttl>7*86400000+1000)throw Error('Sesión inválida');active=true;if(timer)w.clearTimeout(timer);timer=w.setTimeout(()=>{lock('La sesión venció. Volvé a ingresar.');startGoogle();},ttl);}
  async function request(method,headers={}){return w.fetch(url,{method,headers,credentials:'same-origin',cache:'no-store'});}
  async function accept(response){
   lock('Verificando sesión…');
   try{const value=String(response.credential||'');if(!value)throw Error();
    const r=await request('POST',{Authorization:'Bearer '+value});if(!r.ok)throw Error();
    arm((await r.json()).expiresAt);await onReady();
   }catch{lock('No se pudo verificar la sesión. Volvé a ingresar.');}
  }
  function startGoogle(){
   if(gisStarted)return;gisStarted=true;
   const script=doc.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
   script.onload=()=>{w.google.accounts.id.initialize({client_id:config.clientId,callback:accept,auto_select:true});
    w.google.accounts.id.renderButton(doc.getElementById('privateSignIn'),{theme:'outline',size:'large'});w.google.accounts.id.prompt?.();};
   script.onerror=()=>{gisStarted=false;message('No se pudo cargar el ingreso con Google. Revisá la conexión.');};doc.head.appendChild(script);
  }
  async function resume(){
   if(state!=='private')return;
   lock('Verificando sesión…');
   try{const r=await request('GET');if(!r.ok){if(r.status===401||r.status===403){message('Ingresá con tu cuenta autorizada para ver la cartera personal.');startGoogle();return;}throw Error();}
    arm((await r.json()).expiresAt);await onReady();
   }catch{lock('No se pudo verificar la sesión. Revisá la conexión y actualizá.');}
  }
  async function init(callbacks={}){
   onReady=callbacks.onReady||onReady;onLocked=callbacks.onLocked||onLocked;
   try{const r=await w.fetch('/.netlify/functions/auth-config',{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error();config=await r.json();
    if(config.mode==='public'){state='public';doc.body.dataset.privacyState='public';await onReady();return;}
    if(config.mode!=='private'||!String(config.clientId||'').endsWith('.apps.googleusercontent.com'))throw Error();
    state='private';doc.getElementById('privateLogout').hidden=true;doc.getElementById('privateLogout').onclick=logout;await resume();
   }catch{state='blocked';lock('No se pudo verificar la configuración de acceso. No se muestran datos guardados.');}
  }
  async function logout(){lock('Cerrando sesión…');try{const r=await request('DELETE');if(!r.ok)throw Error();w.google?.accounts?.id?.disableAutoSelect?.();message('Sesión cerrada.');startGoogle();}catch{message('No se pudo cerrar la sesión en el servidor. Revisá la conexión.');}}
  async function tables(){
   if(state!=='private'||!active)throw Error('Ingresá con Google para cargar la cartera.');
   const current=epoch;const r=await w.fetch('/.netlify/functions/private-bundle',{cache:'no-store',credentials:'same-origin'});
   if(current!==epoch)throw Error('La sesión cambió durante la carga.');
   if(!r.ok){lock(r.status===401||r.status===403?'Sesión vencida o cuenta no autorizada.':'No se pudo leer la base privada.');if(r.status===401||r.status===403)startGoogle();throw Error('Lectura privada bloqueada');}
   const data=await r.json();if(current!==epoch||!data.tables||typeof data.tables!=='object')throw Error('Respuesta privada incompleta');return data.tables;
  }
  function reveal(){if(state==='private'&&active)doc.body.dataset.privacyState='open';}
  return {init,resume,logout,mode:()=>state,tables,reveal,headers:()=>({}),lock};
 }
 if(typeof module!=='undefined')module.exports={createPrivacy};
 if(root&&root.document)root.PMSPrivacy=createPrivacy(root);
})(typeof window!=='undefined'?window:null);
