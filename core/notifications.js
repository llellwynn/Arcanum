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
        let at = value;
        if (kind === 'ritual' || kind === 'quest') {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
              !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dated[kind])) continue;
          const date = new Date(value + 'T' + dated[kind] + ':00');
          const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
            .map((part, i) => String(part).padStart(i === 0 ? 4 : 2, '0')).join('-');
          if (day !== value) continue;
          at = date.getTime();
        }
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
  let syncedSignature;
  let syncQueue = Promise.resolve();
  function flush() {
    clearTimeout(syncTimer);
    const run = syncQueue.catch(() => {}).then(async () => {
      if (!saved.token || (!candidate && !saved.clearTimed)) return;
      const clearing = saved.clearTimed && !Object.keys(saved.dated || {}).length;
      const jobs = timedJobs(candidate, saved.dated);
      const token = saved.token, url = saved.url;
      const signature = JSON.stringify([saved.url, saved.token, jobs]);
      if (signature !== syncedSignature || clearing) {
        await request(url, '/v1/timed', 'PUT', token, {jobs});
        syncedSignature = signature;
      }
      if (clearing && saved.token === token && saved.clearTimed &&
          !Object.keys(saved.dated || {}).length) persist({...saved, clearTimed: false});
    });
    syncQueue = run;
    return run;
  }
  function sync(data) {
    if (!data || typeof data !== 'object') return;
    candidate = data;
    if (!saved.token || !Object.keys(saved.dated || {}).length) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      flush().catch(() => {
        if (modal?.open) {
          const status = modal.querySelector('[role=status]');
          if (status) status.textContent = 'Synchronisation des échéances non confirmée.';
        }
      });
    }, 350);
  }
  function fromApp() {
    if (!saved.token) return;
    if (Object.keys(saved.dated || {}).length && typeof window.ArcanumReminderCandidates === 'function') {
      sync(window.ArcanumReminderCandidates());
    } else if (saved.clearTimed) {
      flush().catch(() => {});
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
    saved = settings;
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
      persist({url, token});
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
    persist({});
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

  function show() {
    if (busy) return;
    modal?.remove();
    modal = elt('dialog', document.body);
    modal.setAttribute('aria-label', 'Notifications Arcanum');
    Object.assign(modal.style, {
      boxSizing: 'border-box', width: 'min(92vw, 36rem)', maxWidth: '92vw', maxHeight: '85dvh', overflow: 'auto',
      color: '#f5f0ff', background: '#231b33', borderRadius: '1rem',
      border: '1px solid #82729b', padding: '1.2rem'
    });
    const dialog = modal;
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    const close = elt('button', dialog, {type: 'button', textContent: 'Fermer', onclick: () => dialog.close()});
    elt('h2', dialog, {textContent: 'Notifications'});
    elt('p', dialog, {textContent: 'Les rappels sont facultatifs. Le relais reçoit les horaires et les catégories, jamais le contenu de tes tâches.'});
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
        status.textContent = 'Un instant…';
        try { status.textContent = await work(); }
        catch (error) { status.textContent = error.message || 'Action impossible.'; }
        finally {
          controls.forEach(control => { control.disabled = false; });
          close.disabled = busy = false;
        }
      };
      return btn;
    }
    function fill() {
      form.replaceChildren();
      if (!capable()) {
        elt('p', form, {textContent: 'Ce navigateur ne prend pas en charge les notifications push dans ce contexte.'});
        return;
      }
      if (!saved.token) {
        if (configuredRelay && guidedInvite) {
          button(form, 'Activer les notifications', async () => {
            await enable(configuredRelay, guidedInvite);
            guidedInvite = '';
            fill();
            return 'Notifications activées. Aucun rappel n’est programmé.';
          });
        } else {
          elt('p', form, {textContent: configuredRelay
            ? 'Ouvre ton lien d’invitation dans ce navigateur pour activer les rappels.'
            : 'Les rappels ne sont pas encore configurés pour cette version. Rien à renseigner.'});
        }
        const advanced = elt('details', form);
        elt('summary', advanced, {textContent: 'Réglages techniques (facultatifs)'});
        const urlLabel = elt('label', advanced, {textContent: 'Adresse du relais HTTPS '});
        const url = elt('input', urlLabel, {type: 'url', placeholder: 'https://…', maxLength: 300, value: configuredRelay});
        elt('br', advanced);
        const inviteLabel = elt('label', advanced, {textContent: 'Code d’activation '});
        const invite = elt('input', inviteLabel, {type: 'password', autocomplete: 'off', maxLength: 300});
        elt('br', advanced);
        button(advanced, 'Activer avec un code', async () => {
          await enable(url.value, invite.value);
          guidedInvite = '';
          fill();
          return 'Notifications activées. Aucun rappel n’est programmé.';
        });
        return;
      }
      if (Notification.permission !== 'granted') {
        elt('p', form, {textContent: 'Le navigateur bloque les notifications. Autorise-les dans les réglages du site ou désactive ce relais.'});
      }
      const fields = {};
      for (const [kind, label] of Object.entries(categories)) {
        const row = elt('div', form);
        const option = elt('label', row, {});
        const toggle = elt('input', option, {type: 'checkbox'});
        option.append(' ' + label + ' chaque jour ');
        const time = elt('input', row, {type: 'time', value: '09:00'});
        time.setAttribute('aria-label', 'Heure du rappel : ' + label);
        fields[kind] = {toggle, time};
      }
      elt('h3', form, {textContent: 'Rappels liés aux échéances'});
      elt('p', form, {textContent: 'Les explorations rappellent le départ prévu, trajet et préparation déduits. Focus prévient à la fin d’une session active.'});
      const datedFields = {};
      for (const [kind, text] of Object.entries({
        ritual: 'Rituels datés', quest: 'Quêtes datées', exploration: 'Départ des explorations',
        focus: 'Fin du Focus'
      })) {
        const row = elt('div', form);
        const label = elt('label', row, {});
        const toggle = elt('input', label, {type: 'checkbox', checked: Boolean(saved.dated?.[kind])});
        label.append(' ' + text + ' ');
        const time = kind === 'ritual' || kind === 'quest'
          ? elt('input', row, {type: 'time', value: saved.dated?.[kind] || '09:00'})
          : null;
        time?.setAttribute('aria-label', 'Heure du rappel : ' + text);
        datedFields[kind] = {toggle, time};
      }
      elt('p', form, {textContent: 'Horaires calculés depuis l’heure de cet appareil. Si tu changes de fuseau horaire ou d’heure légale, enregistre-les de nouveau.'});
      function dailyJobs() {
        return Object.entries(fields).filter(([, field]) => field.toggle.checked).map(([kind, {time}]) => {
          if (!time.value) throw new Error('Entre une heure pour chaque rappel sélectionné.');
          return {kind, at: nextLocalTime(time.value), daily: true};
        });
      }
      const save = button(form, 'Enregistrer les rappels', async () => {
        const dated = {};
        for (const [kind, {toggle, time}] of Object.entries(datedFields)) {
          if (!toggle.checked) continue;
          if (time && !time.value) throw new Error('Choisis l’heure des rappels datés.');
          dated[kind] = time?.value || true;
        }
        await request(saved.url, '/v1/jobs', 'PUT', saved.token, {jobs: dailyJobs()});
        persist({...saved, dated, clearTimed: !Object.keys(dated).length &&
          (saved.clearTimed || Boolean(Object.keys(saved.dated || {}).length))});
        fromApp();
        if (!candidate && Object.keys(dated).length) return 'Réglages enregistrés. Ouvre ton univers pour programmer ses prochaines échéances.';
        await flush();
        return 'Rappels enregistrés.';
      });
      const test = button(form, 'Tester « Poubelle grise » (30 s)', async () => {
        await request(saved.url, '/v1/test', 'POST', saved.token);
        return 'Test programmé dans 30 secondes. Tu peux fermer Arcanum pour vérifier.';
      });
      button(form, 'Désactiver et effacer les rappels de cet appareil', async () => {
        await disable();
        fill();
        return 'Notifications désactivées et rappels effacés.';
      });
      save.disabled = test.disabled = true;
      request(saved.url, '/v1/jobs', 'GET', saved.token).then(({jobs}) => {
        for (const [kind, {toggle, time}] of Object.entries(fields)) {
          if (!jobs[kind]) continue;
          toggle.checked = true;
          const scheduled = new Date(jobs[kind].at);
          time.value = [scheduled.getHours(), scheduled.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
        }
        save.disabled = test.disabled = false;
      }).catch(error => { status.textContent = error.message; });
    }
    fill();
    dialog.showModal();
  }

  window.ArcanumNotifications = {show, sync};
})();
