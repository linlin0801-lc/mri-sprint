const DB_NAME='mri-sprint-offline';
const STORE='study';
const CURRENT='current';
const PRE_IMPORT='pre-import';

function openDatabase() {
  return new Promise((resolve,reject)=>{
    if (!globalThis.indexedDB) { reject(Error('IndexedDB 不可用'));return; }
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error('学习数据库正在被另一个页面使用'));
  });
}
function read(db,key){
  return new Promise((resolve,reject)=>{
    const request=db.transaction(STORE,'readonly').objectStore(STORE).get(key);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function write(db,key,value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error||Error('写入中断'));
    tx.onerror=()=>reject(tx.error);
    tx.objectStore(STORE).put(value,key);
  });
}
export function createStudyStore(localKey,onStatus) {
  let db=null, pending=Promise.resolve(), stamp=0, degraded=false;
  function localRead(){
    try {return JSON.parse(localStorage.getItem(localKey));}
    catch {return null;}
  }
  function localWrite(snapshot){
    try {localStorage.setItem(localKey,JSON.stringify(snapshot));return true;}
    catch{return false;}
  }
  const packet = state => ({...JSON.parse(JSON.stringify(state)),_savedAt:stamp=Math.max(Date.now(),stamp+1)});
  return {
    async load(fallback) {
      const journal=localRead();
      try {db=await openDatabase();}
      catch {degraded=true;}
      let stored;
      if(db) try {stored=await read(db,CURRENT);} catch {degraded=true;}
      const best=(journal?._savedAt||0)>(stored?._savedAt||0)?journal:stored||journal;
      stamp=best?._savedAt||0;
      if(db && best && best!==stored){
        try {await write(db,CURRENT,best);}
        catch {degraded=true;}
      }
      if(!db && !localWrite(journal||fallback)) onStatus('此环境无法保存学习记录，请定期导出备份。');
      return {...fallback,...best};
    },
    save(state) {
      const snapshot=packet(state);
      const mirrored=localWrite(snapshot);
      if(!db){onStatus(mirrored?'':'本地储存不可用，请立即导出备份。');return mirrored;}
      pending=pending.then(()=>write(db,CURRENT,snapshot)).then(()=>{
        if(degraded||!mirrored)onStatus('');
        degraded=false;
      }).catch(()=>{
        degraded=true;
        onStatus(mirrored?'IndexedDB 写入失败，记录暂存在本地备用副本。请导出备份。':'学习记录无法写入，请立即导出备份。');
      });
      return true;
    },
    async checkpoint(state){
      if(!db)return false;
      const snapshot=packet(state);
      await pending;
      try {await write(db,PRE_IMPORT,snapshot);return true;}
      catch {return false;}
    },
    async previous(){
      if(!db) return null;
      return read(db,PRE_IMPORT);
    },
    flush(){return pending;}
  };
}
