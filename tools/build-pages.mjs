import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const project=fileURLToPath(new URL('../',import.meta.url));
const target=join(project,'dist');
if(existsSync(target))throw Error('dist 已存在。请先移走旧构建目录，以确保按清单发布。');
const cached=JSON.parse(readFileSync(join(project,'offline-files.json'),'utf8'));
const paths=new Set([
  'index.html','sw.js','offline-files.json','.nojekyll',
  ...cached.map(entry=>entry.replace(/^\.\//,'').split('?')[0]).filter(Boolean)
]);
const allowed=/^(?:[a-zA-Z0-9_.-]+\.(?:html|css|js|json|png|webmanifest)|\.nojekyll|(?:data|diagrams|splash|vendor)\/[a-zA-Z0-9_.\/-]+)$/;
const digest=createHash('sha256');
for(const path of paths){
  if(!allowed.test(path)||path.split('/').includes('..')||/\.pdf$/i.test(path))throw Error(`发布清单不允许 ${path}`);
  digest.update(path+'\n').update(readFileSync(join(project,path)));
}
const release='pages-'+digest.digest('hex').slice(0,16);
for(const path of paths){
  let content=readFileSync(join(project,path));
  if(path==='sw.js'||path==='offline.js'){
    content=content.toString('utf8').replace(/const RELEASE='[^']+';/,`const RELEASE='${release}';`);
  }
  if(['index.html','offline-files.json','app.js','backup.js'].includes(path)){
    content=content.toString('utf8').replace(/((?:app|offline|model|backup)\.js|data\/(?:junior-(?:104|206|outline)|references|coursework-bank)\.json)\?v=[a-zA-Z0-9-]+/g,`$1?v=${release}`);
  }
  const file=join(target,path);
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,content);
}
console.log(`已构建 ${paths.size} 个网页资源 · ${release}。`);
