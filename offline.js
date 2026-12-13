const RELEASE='20261213-junior-2';
let registration;
let connecting;
let callback;
let current={phase:'pending',done:0,total:0};
const workers=()=>registration?.installing||registration?.waiting||registration?.active;
function set(next){current={...current,...next};callback?.(current);}
function check(){
  (navigator.serviceWorker.controller||registration?.active)?.postMessage({type:'offline-check'});
}
function watch(worker) {
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
    if(worker.state==='activated')check();
    if(worker.state==='redundant'&&current.phase!=='ready')set({phase:'failed'});
  });
}
async function connect(){
  if(connecting)return connecting;
  connecting=navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    registration=reg;
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    watch(reg.installing||reg.waiting);
    check();
    return reg;
  }).finally(()=>{connecting=null;});
  return connecting;
}
export function monitorOffline(onChange){
  callback=onChange;callback(current);
  if(!('serviceWorker' in navigator)||!('caches' in globalThis)){set({phase:'unsupported'});return;}
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='offline-status'&&event.data.release===RELEASE)set(event.data);
  });
  navigator.serviceWorker.addEventListener('controllerchange',check);
  window.addEventListener('online',check);
  window.addEventListener('offline',()=>callback?.(current));
  connect().catch(()=>set({phase:'failed'}));
}
export async function downloadOffline(){
  if(!('serviceWorker' in navigator)||!('caches' in globalThis)){set({phase:'unsupported'});return;}
  const retry=current.phase==='failed';
  set({phase:'downloading'});
  try {
    navigator.storage?.persist?.().catch(()=>{});
    const reg=registration||await connect();
    if(retry&&!reg.installing)await reg.update();
    const worker=workers();
    if(worker)worker.postMessage({type:'offline-download'});
    else set({phase:'failed'});
  } catch {set({phase:'failed'});}
}
