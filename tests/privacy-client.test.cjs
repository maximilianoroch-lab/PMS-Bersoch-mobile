const test=require('node:test');const assert=require('node:assert/strict');
const {createPrivacy}=require('../privacy-client.js');
function fixture({mode='private',configFails=false,denied=false,existing=false}={}){
 const elements=Object.fromEntries(['privacyMessage','privateLogout','privateSignIn'].map(k=>[k,{}]));
 const stored=new Map([['pms-v2-monthly-black-annual-20261027','synthetic cached data'],['DEMO-UNRELATED','keep']]);
 const timers=[],calls=[];let idCallback,script,session=existing;
 const w={document:{body:{dataset:{}},getElementById:k=>elements[k],createElement:()=>({}),head:{appendChild:s=>{script=s;}}},
 localStorage:{removeItem:k=>stored.delete(k)},sessionStorage:{removeItem:()=>{}},
 setTimeout:(cb,ms)=>{timers.push({cb,ms});return timers.length;},clearTimeout:()=>{},
 google:{accounts:{id:{initialize:o=>{idCallback=o.callback},renderButton:()=>{}}}},
 fetch:async(url,options)=>{calls.push({url,options});
 if(url.endsWith('auth-config'))return {ok:!configFails,json:async()=>({mode,clientId:'fixture.apps.googleusercontent.com'})};
 if(url.endsWith('private-session')){if(options.method==='DELETE'){session=false;return {ok:true};}if(options.method==='POST')session=!denied;return {ok:session,status:session?200:401,json:async()=>({expiresAt:Date.now()+60000})};}
 return {ok:session&&!denied,status:denied?403:200,json:async()=>({tables:{positions:'synthetic'}})};}
 };
 const p=createPrivacy(w);return {p,w,calls,stored,timers,elements,hasGoogle:()=>!!script,signIn:async()=>{script.onload();await idCallback({credential:'synthetic.token.value'});}};
}
const ready=f=>async()=>{await f.p.tables();f.p.reveal();};
test('anonymous private session clears personal cache only',async()=>{const f=fixture();await f.p.init();assert.equal(f.p.mode(),'private');assert.equal(f.stored.has('pms-v2-monthly-black-annual-20261027'),false);assert.equal(f.stored.get('DEMO-UNRELATED'),'keep');assert.equal(f.w.document.body.dataset.privacyState,'locked');assert.ok(f.hasGoogle());});
test('configuration failure fails closed',async()=>{const f=fixture({configFails:true});await f.p.init({onReady:()=>assert.fail()});assert.equal(f.p.mode(),'blocked');assert.equal(f.w.document.body.dataset.privacyState,'locked');});
test('verified login exchanges Google token once and uses cookie for bundle',async()=>{const f=fixture();await f.p.init({onReady:ready(f)});await f.signIn();assert.equal(f.w.document.body.dataset.privacyState,'open');const post=f.calls.find(x=>x.options.method==='POST');assert.match(post.options.headers.Authorization,/Bearer /);const bundle=f.calls.find(x=>x.url.endsWith('private-bundle'));assert.equal(bundle.options.credentials,'same-origin');assert.equal(bundle.options.headers,undefined);assert.deepEqual(f.p.headers(),{});f.timers[0].cb();assert.equal(f.w.document.body.dataset.privacyState,'locked');await assert.rejects(f.p.tables());});
test('existing session restores without loading Google script',async()=>{const f=fixture({existing:true});await f.p.init({onReady:ready(f)});assert.equal(f.w.document.body.dataset.privacyState,'open');assert.equal(f.hasGoogle(),false);await f.p.resume();assert.equal(f.w.document.body.dataset.privacyState,'open');assert.equal(f.hasGoogle(),false);await f.p.logout();assert.equal(f.w.document.body.dataset.privacyState,'locked');});
test('denied account stays locked',async()=>{const f=fixture({denied:true});await f.p.init({onReady:ready(f)});await f.signIn();assert.equal(f.w.document.body.dataset.privacyState,'locked');assert.deepEqual(f.p.headers(),{});});
test('legacy public mode remains available without Google login',async()=>{const f=fixture({mode:'public'});let n=0;await f.p.init({onReady:()=>n++});assert.equal(n,1);assert.equal(f.w.document.body.dataset.privacyState,'public');});
