// Porcelain stock service worker: notifications + app install (v3: clear stock-out message)
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
  let title=d.title||'Stock out',body=d.body||'';
  const m=body.match(/^(.+?) took out (.+)$/);
  if(m){const code=(title.match(/order\s+(\w+)/i)||[])[1];title='📦 '+m[1]+' took from the stock';body='Took out '+m[2]+(code?' · Order '+code:'')}
  else if(/working/.test(body))title='🔔 Test: notifications work';
  e.waitUntil(self.registration.showNotification(title,{body,icon:'icon-192.png',badge:'badge-96.png',data:{url:d.url||'./'},tag:'stock-'+Date.now(),renotify:true,silent:false,requireInteraction:true,vibrate:[400,150,400,150,400]}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const url=new URL(e.notification.data&&e.notification.data.url||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if(c.url.startsWith(self.registration.scope)){c.focus();return c.navigate(url)}}return self.clients.openWindow(url)}));
});
