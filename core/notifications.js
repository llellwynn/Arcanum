(() => {
  'use strict';
  const STORE = 'arcanum-push-settings-v1';
  const categories = {
    ritual: 'Rituels', exploration: 'Explorations', quest: 'Quêtes', focus: 'Focus'
  };
  const MAX_TIMED = 60;
  const HORIZON = 35 * 864e5;
  function timedJobs(candidate, dated, now = Date.now()) {
    const next = new Map();
    for (const kind of Object.keys(categories)) {
      if (!dated?.[kind] || !Array.isArray(candidate?.[kind])) continue;
      for (const value of candidate[kind]) {
        const at = value; // Uniquement les heures individuelles, jamais d'horaire de secours.
        if (!Number.isSafeInteger(at) || at <= now || at > now + HORIZON) continue;
        next.set(kind + ':' + at, {kind, at});
      }
    }
    return [...next.values()].sort((a, b) => a.at - b.at || a.kind.localeCompare(b.kind)).slice(0, MAX_TIMED);
  }
  function takeInvite(fragment) {
    return /^#notifications=([A-Za-z0-9_-]{24,128})$/.exec(fragment)?.[1] || '';
  }
  // CommonJS is used only by the local tests; browsers continue below.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {timedJobs,takeInvite};
    return;
  }
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch {}
  let candidate;
  let syncTimer;
  let syncedSignature; let syncConfirmedAt=0; let syncFailed=false;
  let syncQueue = Promise.resolve();
  function scheduledEnabled(){
    return saved.scheduledEnabled??Boolean(saved.alarmMode||saved.dated?.ritual||saved.dated?.quest||saved.dated?.exploration);
  }
  function alarmEnabled(){return scheduledEnabled()&&!!saved.alarmMode}
  function effectiveDated(){
    return {...(scheduledEnabled()?{ritual:true,quest:true,exploration:true}:{}),...(saved.focusEnabled??!!saved.dated?.focus?{focus:true}:{})};
  }
  function flush() {
    clearTimeout(syncTimer);
    const run = syncQueue.catch(() => {}).then(async () => {
      if (!saved.token) return;
      const token=saved.token,url=saved.url;
      // Supprimer définitivement les anciens rappels quotidiens de ce relais, une seule fois.
      if(!saved.individualScheduleMigrated){
        await request(url,'/v1/jobs','PUT',token,{jobs:[]});
        if(saved.token===token)persist({...saved,individualScheduleMigrated:true});
      }
      if(!candidate)return;
      const jobs=timedJobs(candidate,effectiveDated());
      const signature=JSON.stringify([url,token,jobs]);
      if(signature!==syncedSignature){
        await request(url,'/v1/timed','PUT',token,{jobs});
        syncedSignature=signature; syncConfirmedAt=Date.now(); syncFailed=false; updateStatusBadge();
      }
    });
    syncQueue = run;
    return run;
  }
  function sync(data) {
    if (!data || typeof data !== 'object') return;
    candidate = data; updateStatusBadge();
    if (!saved.token) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      flush().catch(() => { syncFailed=true; updateStatusBadge();
        if (modal?.open) {
          const status = modal.querySelector('[role=status]');
          if (status) status.textContent = arcTr('Synchronisation des échéances non confirmée.');
        }
      });
    }, 350);
  }
  function fromApp() {
    if (typeof window.ArcanumReminderCandidates === 'function') {
      sync(window.ArcanumReminderCandidates());
    } else if (saved.token && !saved.individualScheduleMigrated) {
      flush().catch(() => { syncFailed=true; updateStatusBadge();});
    }
  }
  window.addEventListener('arcanum:ready', fromApp);
  window.addEventListener('arcanum:datachange', fromApp);
  window.addEventListener('online', fromApp);
  let modal;
  let busy = false;
  const capable = () => window.isSecureContext && 'Notification' in window &&
    'serviceWorker' in navigator && 'PushManager' in window;

  function persist(settings) {
    localStorage.setItem(STORE, JSON.stringify(settings));
    saved = settings; updateStatusBadge();
  }

  async function request(url, path, method = 'GET', token, data) {
    if (!url || !url.startsWith('https://')) throw new Error('Une adresse HTTPS du relais est requise.');
    const res = await fetch(url + path, {
      method,
      credentials: 'omit',
      signal: AbortSignal.timeout(12000),
      redirect: 'error',
      headers: {
        ...(token ? {Authorization: 'Bearer ' + token} : {}),
        ...(data === undefined ? {} : {'Content-Type': 'application/json'})
      },
      body: data === undefined ? undefined : JSON.stringify(data)
    });
    let answer;
    try { answer = await res.json(); } catch { throw new Error('Le relais n’a pas donné de réponse lisible.'); }
    if (!res.ok) {
      const error = new Error(answer.error || 'Erreur du relais.');
      error.status = res.status;
      throw error;
    }
    return answer;
  }

  function keyBytes(key) {
    const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }
  function relayURL(value) {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('Indique l’adresse HTTPS du relais, sans identifiant ni paramètres.');
    }
    return url.href.replace(/\/+$/, '');
  }

  const configuredRelay = document.querySelector('meta[name="arcanum-push-relay"]')?.content.trim() || '';
  let guidedInvite = configuredRelay ? takeInvite(location.hash) : '';
  if (guidedInvite) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  async function enable(relay, code) {
    if (!capable()) throw new Error('Les notifications push ne sont pas disponibles sur cet appareil.');
    const url = relayURL(relay);
    const invite = code.trim();
    if (!invite) throw new Error('Entre le code d’activation du relais.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications non autorisées.');
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg?.active) throw new Error('Recharge Arcanum pour finir son installation, puis réessaie.');
    const {publicKey} = await request(url, '/v1/key');
    const old = await reg.pushManager.getSubscription();
    if (old) await old.unsubscribe();
    const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: keyBytes(publicKey)});
    let token;
    try {
      ({token} = await request(url, '/v1/devices', 'POST', undefined, {invite, subscription: sub}));
      if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) {
        throw new Error('Ce relais ne confirme pas l’inscription.');
      }
      persist({...saved,url, token,individualScheduleMigrated:false});
      fromApp();
    } catch (error) {
      if (token) await request(url, '/v1/device', 'DELETE', token).catch(() => {});
      await sub.unsubscribe();
      throw error;
    }
  }

  async function disable() {
    clearTimeout(syncTimer);
    await syncQueue.catch(() => {});
    // Cancel/erase remote jobs before dropping the only credential that can delete them.
    try { await request(saved.url, '/v1/device', 'DELETE', saved.token); }
    catch (error) { if (error.status !== 401) throw error; }
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    persist({scheduledEnabled:scheduledEnabled(),alarmMode:alarmEnabled(),focusEnabled:false});
    syncedSignature = undefined;
  }

  function nextLocalTime(value) {
    const [hour, min] = value.split(':').map(Number);
    const date = new Date();
    date.setHours(hour, min, 0, 0);
    if (date.getTime() <= Date.now() + 2000) date.setDate(date.getDate() + 1);
    return date.getTime();
  }

  function elt(tag, parent, props = {}) {
    const node = Object.assign(document.createElement(tag), props);
    parent.append(node);
    return node;
  }

  const ALARM_PREF='arc-alarm-prefs';
  let alarmDialog, alarmQueue=[];
  const SEEN='arcanum-alarm-seen-v1';
  function rememberAlarm(job){
    let seen={};try{seen=JSON.parse(localStorage.getItem(SEEN))||{}}catch{}
    const cutoff=Date.now()-3*864e5;
    for(const [k,v] of Object.entries(seen))if(v<cutoff)delete seen[k];
    const key=job.kind+':'+job.id+':'+job.at;
    if(seen[key])return false;
    seen[key]=job.at;
    try{localStorage.setItem(SEEN,JSON.stringify(seen))}catch{}
    return true;
  }
  async function saveAlarmPreference(){
    if(!('caches' in window))return;
    const cache=await caches.open(ALARM_PREF);
    await cache.put(new URL('./alarm-preference',location.href),new Response(JSON.stringify({enabled:alarmEnabled()}),{headers:{'Content-Type':'application/json'}}));
  }
  function showNextAlarm(){
    if(alarmDialog?.open||!alarmQueue.length||document.visibilityState==='hidden')return;
    const job=alarmQueue.shift();
    alarmDialog=elt('dialog',document.body);
    alarmDialog.setAttribute('aria-label',arcTr('Alarme Arcanum'));
    Object.assign(alarmDialog.style,{width:'min(90vw, 28rem)',padding:'1.5rem',border:'2px solid #e8ba63',background:'#24192f',color:'#fff',textAlign:'center',boxSizing:'border-box'});
    elt('h2',alarmDialog,{textContent:'⏰ '+(job.kind==='exploration'?arcTr('Préparation'):job.kind==='test'?arcTr('Test alarme'):job.kind==='quest'?arcTr('Quête'):arcTr('Rituel'))});
    elt('p',alarmDialog,{textContent:job.name});
    elt('p',alarmDialog,{textContent:job.kind==='exploration'?arcTr('Il est temps de te préparer.'):arcTr('Le moment est venu.')});
    elt('button',alarmDialog,{textContent:arcTr('Arrêter l’alerte'),onclick:()=>alarmDialog.close()});
    alarmDialog.addEventListener('close',()=>{alarmDialog.remove();alarmDialog=null;showNextAlarm()},{once:true});
    alarmDialog.showModal();
  }
  async function systemAlarm(job){
    if(!('Notification' in window)||Notification.permission!=='granted')return false;
    const reg=await navigator.serviceWorker.getRegistration();
    if(!reg?.active)return false;
    await reg.showNotification('⏰ Arcanum · '+(job.kind==='exploration'?arcTr('Préparation'):job.kind==='test'?arcTr('Test alarme'):job.kind==='quest'?arcTr('Quête'):arcTr('Rituel')),{
      body:job.name,icon:'icon-192.png',tag:'arcanum-alarm-'+job.kind+'-'+job.id+'-'+job.at,
      requireInteraction:alarmEnabled()||job.kind==='test',silent:false,data:{arcanumReminder:true,kind:job.kind},actions:[{action:'open',title:arcTr('Ouvrir Arcanum')}]
    });
    return true;
  }
  function pollAlarms(){
    if(!scheduledEnabled()||typeof window.ArcanumReminderCandidates!=='function')return;
    const now=Date.now();
    const jobs=window.ArcanumReminderCandidates().alarms||[];
    for(const job of jobs){
      if(job.at>now||job.at<now-300000||!rememberAlarm(job))continue;
      if(alarmEnabled())alarmQueue.push(job);
      // Un relais synchronisé envoie son propre rappel ; pas de doublon.
      if(!saved.token||!syncedSignature)systemAlarm(job).catch(()=>{});
    }
    showNextAlarm();
  }
  window.addEventListener('arcanum:ready',()=>{saveAlarmPreference().catch(()=>{});pollAlarms()});
  window.addEventListener('arcanum:datachange',pollAlarms);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){fromApp();pollAlarms()}});
  setInterval(pollAlarms,15000);
  setInterval(fromApp,3600000);
  function show() {
    if (busy) return;
    modal?.remove();
    modal = elt('dialog', document.body);
    modal.setAttribute('aria-label', arcTr('Notifications Arcanum'));
    Object.assign(modal.style, {
      boxSizing: 'border-box', width: 'min(92vw, 36rem)', maxWidth: '92vw', maxHeight: '85dvh', overflow: 'auto',
      color: '#f5f0ff', background: '#231b33', borderRadius: '1rem',
      border: '1px solid #82729b', padding: '1.2rem'
    });
    const dialog = modal;
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    const close = elt('button', dialog, {type: 'button', textContent: arcTr('Fermer'), onclick: () => dialog.close()});
    elt('h2', dialog, {textContent: arcTr('Notifications')});
    elt('p', dialog, {textContent: arcTr('Les rappels sont facultatifs. Le relais reçoit les horaires et les catégories, jamais le contenu de tes tâches.')});
    const form = elt('div', dialog);
    const status = elt('p', dialog);
    status.setAttribute('role', 'status');
    function button(parent, label, work) {
      const btn = elt('button', parent, {type: 'button', textContent: label});
      btn.onclick = async () => {
        if (busy) return;
        busy = true;
        close.disabled = true;
        const controls = Array.from(form.querySelectorAll('button, input')).filter(control => !control.disabled);
        controls.forEach(control => { control.disabled = true; });
        status.textContent = arcTr('Un instant…');
        try { status.textContent = await work(); }
        catch (error) { status.textContent = error.message || arcTr('Action impossible.'); }
        finally {
          controls.forEach(control => { control.disabled = false; });
          close.disabled = busy = false;
        }
      };
      return btn;
    }
    function fill() {
      form.replaceChildren();
      elt('h3',form,{textContent:arcTr('Rappels programmés')});
      elt('p',form,{textContent:arcTr('Chaque rituel et quête sonne à son heure programmée. Une exploration sonne à l’heure de préparation affichée dans sa fiche. Aucun rappel quotidien à heure fixe. Sans heure renseignée, pas de rappel.')});
      const scheduledLabel=elt('label',form,{});
      const scheduledToggle=elt('input',scheduledLabel,{type:'checkbox',checked:scheduledEnabled()});
      scheduledLabel.append(arcTr(' Activer les rappels programmés'));
      const alarmLabel=elt('label',form,{});
      const alarmToggle=elt('input',alarmLabel,{type:'checkbox',checked:alarmEnabled()});
      alarmLabel.append(arcTr(' Mode alarme (alerte renforcée)'));
      alarmToggle.onchange=()=>{if(alarmToggle.checked)scheduledToggle.checked=true};
      scheduledToggle.onchange=()=>{if(!scheduledToggle.checked)alarmToggle.checked=false};
      const focusLabel=elt('label',form,{});
      const focusToggle=elt('input',focusLabel,{type:'checkbox',checked:saved.focusEnabled??!!saved.dated?.focus});
      focusLabel.append(arcTr(' Rappel à la fin du Focus (facultatif, avec relais)'));
      button(form,arcTr('Enregistrer les rappels'),async()=>{
        if(scheduledToggle.checked&&'Notification' in window&&Notification.permission!=='granted')await Notification.requestPermission();
        if(!alarmToggle.checked){alarmQueue=[];if(alarmDialog?.open)alarmDialog.close()}
        persist({...saved,scheduledEnabled:scheduledToggle.checked,alarmMode:scheduledToggle.checked&&alarmToggle.checked,focusEnabled:focusToggle.checked,dated:{}});
        await saveAlarmPreference();
        fromApp();
        if(saved.token){await flush();return arcTr('Rappels individuels enregistrés et synchronisés.')}
        return scheduledToggle.checked?arcTr('Rappels actifs lorsque l’application est ouverte. Active le relais pour les rappels écran verrouillé.'):arcTr('Rappels programmés désactivés.');
      });
      elt('p',form,{textContent:arcTr('Le son et les vibrations suivent les réglages Android. Pour sonner écran verrouillé, un relais Web Push actif et une connexion sont nécessaires ; ce n’est pas une alarme exacte native.')});
      button(form,arcTr('Tester l’alerte'),async()=>{
        if('Notification' in window&&Notification.permission!=='granted')await Notification.requestPermission();
        const job={kind:'test',id:0,at:Date.now(),name:arcTr('Ceci est un test du mode alarme.')};
        const shown=await systemAlarm(job);
        alarmQueue.push(job);
        showNextAlarm();
        return shown?arcTr('Alerte envoyée. Vérifie le son dans les réglages Android.'):arcTr('Alerte visuelle uniquement : notifications système indisponibles ou refusées.');
      });
      elt('p',form,{textContent:arcTr('Android : Paramètres → Notifications → Notifications des applications → Arcanum (ou Chrome) → catégorie de notifications → Son.')});
      if (!capable()) {
        elt('p', form, {textContent: arcTr('Ce navigateur ne prend pas en charge les notifications push dans ce contexte.')});
        return;
      }
      if (!saved.token) {
        if (configuredRelay && guidedInvite) {
          button(form, arcTr('Activer les notifications'), async () => {
            await enable(configuredRelay, guidedInvite);
            guidedInvite = '';
            fromApp();
            fill();
            return arcTr('Notifications activées. Les heures individuelles seront synchronisées si les rappels sont activés.');
          });
        } else {
          elt('p', form, {textContent: configuredRelay
            ? arcTr('Ouvre ton lien d’invitation dans ce navigateur pour activer les rappels.')
            : arcTr('Les rappels ne sont pas encore configurés pour cette version. Rien à renseigner.')});
        }
        const advanced = elt('details', form);
        elt('summary', advanced, {textContent: arcTr('Réglages techniques (facultatifs)')});
        const urlLabel = elt('label', advanced, {textContent: arcTr('Adresse du relais HTTPS ')});
        const url = elt('input', urlLabel, {type: 'url', placeholder: 'https://…', maxLength: 300, value: configuredRelay});
        elt('br', advanced);
        const inviteLabel = elt('label', advanced, {textContent: arcTr('Code d’activation ')});
        const invite = elt('input', inviteLabel, {type: 'password', autocomplete: 'off', maxLength: 300});
        elt('br', advanced);
        button(advanced, arcTr('Activer avec un code'), async () => {
          await enable(url.value, invite.value);
          guidedInvite = '';
          fill();
          return arcTr('Notifications activées. Les heures individuelles seront synchronisées si les rappels sont activés.');
        });
        return;
      }
      if (Notification.permission !== 'granted') {
        elt('p', form, {textContent: arcTr('Le navigateur bloque les notifications. Autorise-les dans les réglages du site ou désactive ce relais.')});
      }
      const test = button(form, arcTr('Tester écran verrouillé (30 s)'), async () => {
        await request(saved.url, '/v1/test', 'POST', saved.token);
        return arcTr('Test programmé dans 30 secondes. Tu peux fermer Arcanum pour vérifier.');
      });
      button(form, arcTr('Désactiver et effacer les rappels de cet appareil'), async () => {
        await disable();
        fill();
        return arcTr('Notifications désactivées et rappels effacés.');
      });
    }
    fill();
    dialog.showModal();
  }

  function statusLabel(){
  if(!scheduledEnabled())return arcTr('Rappels d\u00e9sactiv\u00e9s');
  if(!saved.token)return arcTr('Rappels : application ouverte seulement');
  if(!('Notification' in window)||Notification.permission!=='granted')return arcTr('Rappels : autorisation Android \u00e0 v\u00e9rifier');
  if(!navigator.onLine)return arcTr('Rappels : connexion indisponible');
  if(syncFailed)return arcTr('Rappels : synchronisation non confirm\u00e9e');
  if(!syncConfirmedAt||!candidate||JSON.stringify([saved.url,saved.token,timedJobs(candidate,effectiveDated())])!==syncedSignature)return arcTr('Rappels : synchronisation en attente');
  return arcTr('Rappels en ligne synchronis\u00e9s');
}
function updateStatusBadge(){
 const badge=document.getElementById('alarmStatusBadge');if(badge)badge.textContent=statusLabel();
}
window.addEventListener('offline',updateStatusBadge);
window.addEventListener('online',updateStatusBadge);
window.addEventListener('focus',updateStatusBadge);
window.ArcanumNotifications={show,sync,statusLabel,updateStatusBadge};
})();
