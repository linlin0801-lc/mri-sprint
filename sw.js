const PREFIX='mri-sprint-';
const RELEASE='20261214-coursework-1';
const CACHE=PREFIX+RELEASE;
const root=new URL('./',self.location.href);
const indexPage=new URL('index.html',root);
const indexURL=versioned(new URL('offline-files.json',root));
const markerURL=new URL('offline-complete',root);
const navigationTimeout=4000;
let downloadTask;

function versioned(url){
  const address=new URL(url);
  address.searchParams.set('v',RELEASE);
  return address;
}
function appShell(url){
  return url.pathname===root.pathname||url.pathname===indexPage.pathname;
}
async function announce(phase,done=0,total=0,client) {
  const message={type:'offline-status',release:RELEASE,phase,done,total};
  if(client)client.postMessage(message);
  else for(const page of await self.clients.matchAll({type:'window',includeUncontrolled:true}))
    page.postMessage(message);
}
async function inventory(cache, fetchIndex) {
  let response=await cache.match(indexURL);
  if(!response&&fetchIndex) {
    response=await fetch(indexURL,{cache:'reload'});
    if(!response.ok)throw Error('无法读取离线清单');
    const files=await response.clone().json();
    if(!files.includes('./app.js?v='+RELEASE))throw Error('离线清单版本不匹配');
    await cache.put(indexURL,response.clone());
  }
  if(!response) return null;
  return (await response.json()).map(path=>new URL(path,root).href);
}
async function verify(client) {
  const cache=await caches.open(CACHE);
  const paths=await inventory(cache,false);
  if(!paths) return announce('missing',0,0,client);
  if(downloadTask)return;
  const saved=new Set((await cache.keys()).map(r=>r.url));
  const done=paths.filter(url=>saved.has(url)).length;
  return announce(done===paths.length&&saved.has(markerURL.href)?'ready':'missing',done,paths.length,client);
}
async function downloadAll(){
  const cache=await caches.open(CACHE);
  const paths=await inventory(cache,true);
  const saved=new Set((await cache.keys()).map(r=>r.url));
  const pending=paths.filter(path=>!saved.has(path));
  let done=paths.length-pending.length;
  await announce('downloading',done,paths.length);
  for(let i=0;i<pending.length;i+=8){
    // A bounded batch keeps request concurrency predictable on mobile.
    await Promise.all(pending.slice(i,i+8).map(async path=>{
      const address=new URL(path);
      const shell=appShell(address);
      const response=await fetch(shell?versioned(address):address,{cache:'reload'});
      if(!response.ok || response.redirected && !response.url.startsWith(root.href))
        throw Error('离线文件无法下载');
      if(shell && !(await response.clone().text()).includes('app.js?v='+RELEASE))
        throw Error('离线首页版本不匹配');
      if(address.pathname.endsWith('.json')) await response.clone().json();
      await cache.put(path,response);
    }));
    done+=Math.min(8,pending.length-i);
    await announce('downloading',done,paths.length);
  }
  await cache.put(markerURL,new Response(RELEASE));
  return {done,total:paths.length};
}
function prepare() {
  if(!downloadTask) downloadTask=downloadAll().finally(()=>{downloadTask=null;});
  return downloadTask;
}

self.addEventListener('install',event=>{
  event.waitUntil(prepare().then(()=>self.skipWaiting()).catch(async error=>{
    await announce('failed');throw error;
  }));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async ()=>{
    await self.clients.claim();
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await verify();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='offline-check') event.waitUntil(verify(event.source));
  if(event.data?.type==='offline-download') event.waitUntil(prepare().then(({done,total})=>announce('ready',done,total))
    .catch(()=>announce('failed')));
});
async function navigate(request){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),navigationTimeout);
  try{
    const response=await fetch(request,{cache:'no-store',signal:controller.signal});
    if(response.ok)return response;
  }catch{
    // The installed shell remains available during loss of connectivity.
  }finally{
    clearTimeout(timeout);
  }
  return (await caches.match(root,{cacheName:CACHE}))||Response.error();
}
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(root.href))return;
  if(event.request.mode==='navigate'&&appShell(new URL(event.request.url))){
    event.respondWith(navigate(event.request));
    return;
  }
  event.respondWith((async ()=>{
    const saved=await caches.match(event.request,{cacheName:CACHE});
    if(saved)return saved;
    if(event.request.mode==='navigate'){
      try{return await fetch(event.request);}
      catch{return (await caches.match(root,{cacheName:CACHE}))||Response.error();}
    }
    return fetch(event.request);
  })());
});
