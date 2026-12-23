const CACHE='arcanum-v1.7-original-worlds-fit-20261223';const ROOT=new URL('./',self.location.href).href;const ASSETS=["./.nojekyll", "./README.md", "./core/base.css", "./core/boot.js", "./core/i18n.js", "./core/glass.css", "./core/moteur.js", "./core/notifications.js", "./core/organisation.js", "./core/organisation.css", "./core/worlds.css", "./core/edualc.webp", "./core/edualc-saut.webp", "./core/inbox.js", "./icon-192.png", "./icon.png", "./index.html", "./manifest.json", "./univers/dark/config.js", "./univers/dark/crest.webp", "./univers/dark/rank0.webp", "./univers/dark/style.css", "./univers/moon/config.js", "./univers/moon/crest.webp", "./univers/moon/rank0.webp", "./univers/moon/style.css", "./univers/sakura/config.js", "./univers/sakura/crest.webp", "./univers/sakura/rank0.webp", "./univers/sakura/style.css", "./univers/solo/config.js", "./univers/solo/crest.webp", "./univers/solo/rank0.webp", "./univers/solo/style.css", "./univers/harmony/config.js", "./univers/harmony/crest.webp", "./univers/harmony/rank0.webp", "./univers/harmony/style.css", "./univers/ascension/config.js", "./univers/ascension/crest.webp", "./univers/ascension/rank0.webp", "./univers/ascension/style.css", "./sw.js"];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('arcanum-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(ROOT))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return}e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)))})
self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch {}
  const categories = {
    test: 'Test d’alerte Arcanum',
    ritual: 'Ton rappel Rituels est arrivé.',
    exploration: 'Ton rappel Explorations est arrivé.',
    quest: 'Ton rappel Quêtes est arrivé.',
    focus: 'Ton rappel Focus est arrivé.'
  };
  const kind = payload && Object.hasOwn(categories, payload.kind) ? payload.kind : '';
  event.waitUntil((async()=>{
    let alarm=false,english=false;
    try{const entry=await (await caches.open('arc-alarm-prefs')).match(new URL('language-preference',ROOT));english=(await entry?.json())?.lang==='en'}catch{}
    try{const entry=await (await caches.open('arc-alarm-prefs')).match(new URL('alarm-preference',ROOT));alarm=!!(await entry?.json())?.enabled&&['ritual','quest','exploration','test'].includes(kind)}catch{}
    const enNames={ritual:'Ritual',quest:'Quest',test:'Test',exploration:'Preparation',focus:'Focus'};
    const enBody={ritual:'It is time for your ritual.',quest:'It is time for your quest.',test:'Alarm mode test.',exploration:'It is time to prepare for your exploration.',focus:'Your focus reminder is here.'};
    await self.registration.showNotification(english?(alarm?'⏰ Arcanum - '+(enNames[kind]||'Reminder'):'Arcanum'):alarm?'⏰ Arcanum — '+(kind==='ritual'?'Rituel':kind==='quest'?'Quête':kind==='test'?'Test':'Préparation'):'Arcanum',{
      body: english?(enBody[kind]||'You have an Arcanum reminder.'):alarm?(kind==='ritual'?'C’est l’heure de ton rituel.':kind==='quest'?'C’est l’heure de ta quête.':kind==='test'?'Test du mode alarme.':'C’est l’heure de te préparer pour ton exploration.'):(categories[kind]||'Tu as un rappel dans Arcanum.'),
      icon:new URL('icon-192.png',ROOT).href,tag:'arcanum-reminder-'+(kind||'generic'),
      ...(alarm?{requireInteraction:true,renotify:true,silent:false,actions:[{action:'open',title:english?'Open Arcanum':'Ouvrir Arcanum'}]}:{}),
      data:{arcanumReminder:true,kind}
    });
  })());
});

self.addEventListener('notificationclick', event => {
  if (!event.notification.data?.arcanumReminder) return;
  event.notification.close();
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const client = clients.find(window => window.url.startsWith(ROOT));
    if (client) return client.focus();
    return self.clients.openWindow(ROOT);
  })());
});
