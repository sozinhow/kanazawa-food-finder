import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
function names(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((x) =>
    x.isDirectory() ? names(folder + "/" + x.name) : [folder + "/" + x.name],
  );
}
const files = names("dist").filter((p) => !p.endsWith("/sw.js"));
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(f));
const assets = files.map((p) => "./" + p.slice(5));
const sw = `
const prefix = 'hokuriku:'+self.registration.scope+':';
const current = prefix+'${hash.digest("hex").slice(0, 14)}';
const files = ${JSON.stringify(assets)};
const urls = new Set(files.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(current).then(cache=>cache.addAll(files)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==current).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  const root=new URL('./',self.registration.scope);
  const entry=new URL('index.html',root);
  if(request.mode==='navigate' && [root.pathname,entry.pathname].includes(new URL(request.url).pathname)){
    event.respondWith(fetch(request).catch(()=>caches.open(current).then(c=>c.match(entry.href))));
  }else if(urls.has(request.url)){
    event.respondWith(caches.open(current).then(c=>c.match(request).then(hit=>hit||fetch(request))));
  }
});
`;
writeFileSync("dist/sw.js", sw);
