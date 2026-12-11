// Porcelain stock service worker: notifications + app install (v2: sound + long vibration)
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||'Stock out',{body:d.body||'',icon:'icon-192.png',badge:'badge-96.png',data:{url:d.url||'./'},tag:'stock-'+Date.now(),renotify:true,silent:false,requireInteraction:true,vibrate:[400,150,400,150,400]}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const url=new URL(e.notification.data&&e.notification.data.url||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if(c.url.startsWith(self.registration.scope)){c.focus();return c.navigate(url)}}return self.clients.openWindow(url)}));
});
