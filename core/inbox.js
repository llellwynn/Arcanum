/* Arcanum private inbox v1. The source can only add quests; it cannot enumerate them. */
(function (root) {
  'use strict';
  const columns = ['id', 'title', 'due', 'minutes', 'category'];
  const categories = ['Foyer', 'Familiers', 'Vitalité', 'Administration', 'Artisanat', 'Créativité', 'Carrière'];
  const limit = 500;
  const scope = 'https://www.googleapis.com/auth/drive.file';
  const configKey = 'arcanum-inbox-config-v1';
  const mime = 'application/vnd.google-apps.spreadsheet';

  function validDate(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000-')) return false;
    const date = new Date(day + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }

  function normalize(items) {
    if (!Array.isArray(items) || items.length > limit) throw Error('500 tâches au maximum par import.');
    const seen = new Map();
    for (const [index, raw] of items.entries()) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Tâche ' + (index + 1) + ' : format invalide.');
      const id = typeof raw.id === 'string' ? raw.id.trim() : '';
      const title = typeof raw.title === 'string' ? raw.title.trim() : '';
      const due = typeof raw.due === 'string' ? raw.due.trim() : raw.due == null ? '' : false;
      const minutes = raw.minutes == null || raw.minutes === '' ? 15 :
        typeof raw.minutes === 'number' || (typeof raw.minutes === 'string' && /^\d+$/.test(raw.minutes.trim())) ? Number(raw.minutes) : NaN;
      const category = raw.category == null || raw.category === '' ? 'Administration' : typeof raw.category === 'string' ? raw.category.trim() : false;
      const row = 'Tâche ' + (index + 1) + ' : ';
      if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(id)) throw Error(row + 'identifiant invalide.');
      if (!title || title.length > 200 || /[\u0000-\u001f\u007f]/.test(title)) throw Error(row + 'titre invalide (1 à 200 caractères).');
      if (due !== '' && !validDate(due)) throw Error(row + 'date invalide (AAAA-MM-JJ).');
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) throw Error(row + 'durée invalide (1 à 720 minutes).');
      if (!categories.includes(category)) throw Error(row + 'catégorie inconnue.');
      const item = { id, title, due, minutes, category };
      if (seen.has(id)) {
        if (JSON.stringify(seen.get(id)) !== JSON.stringify(item)) throw Error(row + 'identifiant en double avec un contenu différent.');
      } else {
        seen.set(id, item);
      }
    }
    return [...seen.values()];
  }

  function parseJson(source) {
    const data = JSON.parse(source.replace(/^\uFEFF/, ''));
    if (!data || data.version !== 1 || !Array.isArray(data.tasks)) throw Error('Il faut un fichier Arcanum Inbox JSON version 1 (version et tasks).');
    return normalize(data.tasks);
  }

  function parseSheet(rows) {
    if (Array.isArray(rows) && rows.length > limit + 1) throw Error('Ne dépasse pas la ligne 501 de l’onglet Inbox.');
    if (!Array.isArray(rows) || !Array.isArray(rows[0]) || columns.some((c, i) => rows[0][i] !== c)) {
      throw Error('L’onglet Inbox doit commencer par : ' + columns.join(', ') + '.');
    }
    return normalize(rows.slice(1).filter(row => Array.isArray(row) && row.some(cell => cell !== '')).map(row =>
      Object.fromEntries(columns.map((key, index) => [key, row[index]]))));
  }

  async function getSheet(fileId, accessToken, request) {
    const range = encodeURIComponent('Inbox!A1:E' + (limit + 2));
    const url = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(fileId) + '/values/' + range;
    const response = await request(url, {
      method: 'GET', headers: { Authorization: 'Bearer ' + accessToken },
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer'
    });
    if (response.status === 401) throw Object.assign(Error('Session Google expirée. Reconnecte-toi.'), { expired: true });
    if (response.status === 403 || response.status === 404) throw Error('Feuille inaccessible. Choisis-la à nouveau avec le bon compte Google.');
    if (response.status === 400) throw Error('Vérifie que la feuille contient bien un onglet nommé Inbox.');
    if (!response.ok) throw Error('Google Sheets n’a pas répondu correctement. Réessaie plus tard.');
    return parseSheet((await response.json()).values);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalize, parseJson, parseSheet, getSheet, scope };
    return;
  }
  if (!root || !root.document) return;
  const doc = root.document;
  let dialog, token, expiry = 0, generation = 0, busy = false, config = {};
  const vendor = new Map();
  try {
    const stored = JSON.parse(root.localStorage.getItem(configKey) || '{}');
    for (const key of ['clientId', 'apiKey', 'project', 'fileId']) {
      if (typeof stored[key] === 'string') config[key] = stored[key];
    }
  } catch { /* Inbox can work without storing a connection. */ }
  function persist() { try { root.localStorage.setItem(configKey, JSON.stringify(config)); } catch {} }
  function field(name) { return dialog.querySelector('[data-inbox="' + name + '"]'); }
  function setStatus(message) { field('status').textContent = arcTr(message); }
  function authorized() { return Boolean(token && Date.now() < expiry); }
  function refreshControls() {
    field('choose').disabled = busy || !authorized();
    field('sync').disabled = busy || !authorized() || !config.fileId;
    field('connect').disabled = busy;
    field('disconnect').disabled = !token && !config.fileId && !busy;
    field('file').disabled = busy;
  }

  function loadScript(src) {
    if (!vendor.has(src)) {
      vendor.set(src, new Promise((resolve, reject) => {
        const script = doc.createElement('script');
        const timer = root.setTimeout(() => {
          script.remove();
          reject(Error('Google ne répond pas. Vérifie ta connexion puis réessaie.'));
        }, 12000);
        const finish = fn => () => { root.clearTimeout(timer); fn(); };
        script.src = src;
        script.async = true;
        script.onload = finish(resolve);
        script.onerror = finish(() => {
          script.remove();
          reject(Error('Impossible de charger la connexion Google.'));
        });
        doc.head.append(script);
      }).catch(error => { vendor.delete(src); throw error; }));
    }
    return vendor.get(src);
  }

  async function loadGoogle() {
    const gsi = 'https://accounts.google.com/gsi/client';
    const apis = 'https://apis.google.com/js/api.js';
    await Promise.all([loadScript(gsi), loadScript(apis)]);
    if (!root.google?.accounts?.oauth2 || !root.gapi?.load) {
      vendor.delete(gsi);
      vendor.delete(apis);
      throw Error('Bibliothèques Google indisponibles.');
    }
    if (!root.google.picker) await new Promise((resolve, reject) => root.gapi.load('picker', {
      callback: resolve,
      onerror: () => reject(Error('Sélecteur Google indisponible.')),
      timeout: 10000,
      ontimeout: () => reject(Error('Le sélecteur Google ne répond pas.'))
    }));
  }

  async function connect() {
    if (busy) return;
    const clientId = field('clientId').value.trim();
    const apiKey = field('apiKey').value.trim();
    const project = field('project').value.trim();
    if (!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId) ||
        !/^AIza[A-Za-z0-9_-]{20,60}$/.test(apiKey) || !/^\d{5,24}$/.test(project)) {
      setStatus('Renseigne l’ID client Web, la clé API publique et le numéro du projet Google Cloud.');
      return;
    }
    const current = ++generation;
    busy = true;
    refreshControls();
    try {
      if (!root.google?.accounts?.oauth2 || !root.google?.picker) {
        setStatus('Chargement de la connexion Google…');
        await loadGoogle();
        if (current === generation) setStatus('Google est prêt. Appuie à nouveau sur « Se connecter à Google ».');
        return; // A fresh user gesture is needed for some popup blockers.
      }
      const result = await new Promise((resolve, reject) => {
        const client = root.google.accounts.oauth2.initTokenClient({
          client_id: clientId, scope, include_granted_scopes: false,
          callback: resolve,
          error_callback: () => reject(Error('Fenêtre Google fermée ou bloquée.'))
        });
        client.requestAccessToken({ prompt: 'select_account' });
      });
      if (current !== generation) return;
      if (!result.access_token || !root.google.accounts.oauth2.hasGrantedAllScopes(result, scope)) {
        throw Error('Google n’a pas autorisé l’accès au fichier.');
      }
      const fileId = config.clientId === clientId && config.project === project ? config.fileId : '';
      config = { clientId, apiKey, project, fileId };
      persist();
      token = result.access_token;
      expiry = Date.now() + Math.max(0, (Number(result.expires_in) - 30) * 1000);
      setStatus(config.fileId ? 'Connecté. Tu peux importer ou choisir une autre feuille.' : 'Connecté. Choisis ta feuille privée.');
    } catch (error) {
      if (current === generation) setStatus(error.message);
    } finally {
      if (current === generation) { busy = false; refreshControls(); }
    }
  }

  function choose() {
    if (!authorized()) { setStatus('Reconnecte-toi à Google.'); return; }
    const picker = root.google.picker;
    try {
      const current = generation;
      const builder = new picker.PickerBuilder()
        .setAppId(config.project).setDeveloperKey(config.apiKey).setOAuthToken(token).setOrigin(root.location.origin)
        .addView(new picker.DocsView(picker.ViewId.SPREADSHEETS))
        .setSelectableMimeTypes(mime)
        .setCallback(data => {
          if (current !== generation) return;
          const action = data[picker.Response.ACTION];
          if (action !== picker.Action.PICKED && action !== picker.Action.CANCEL && action !== picker.Action.ERROR) return;
          show();
          if (action === picker.Action.PICKED) {
            const id = data[picker.Response.DOCUMENTS]?.[0]?.[picker.Document.ID];
            if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,150}$/.test(id)) {
              setStatus('Feuille invalide.'); return;
            }
            config.fileId = id;
            persist();
            refreshControls();
            setStatus('Feuille sélectionnée. Appuie sur « Importer de la feuille ».');
          } else if (action === picker.Action.ERROR) {
            setStatus('Le sélecteur Google n’a pas pu ouvrir la feuille.');
          }
        });
      // Opening the Picker over a native modal dialog would render underneath its backdrop.
      if (dialog.open) dialog.close();
      builder.build().setVisible(true);
    } catch {
      show();
      setStatus('Impossible d’ouvrir le sélecteur Google.');
    }
  }

  function disconnect() {
    ++generation;
    busy = false;
    token = undefined; expiry = 0;
    delete config.fileId;
    persist();
    refreshControls();
    setStatus('Feuille oubliée sur cet appareil. Tes quêtes importées restent dans Arcanum.');
  }

  async function runImport(read) {
    if (busy) return;
    const current = ++generation;
    busy = true; refreshControls();
    setStatus('Vérification des tâches…');
    try {
      const tasks = await read();
      if (current !== generation) return;
      if (!root.ArcanumInboxHost?.addTasks) throw Error('Import indisponible dans cette version d’Arcanum.');
      const report = await root.ArcanumInboxHost.addTasks(tasks);
      if (current !== generation) return;
      const count = report.imported;
      setStatus(`${count} quête${count === 1 ? '' : 's'} ajoutée${count === 1 ? '' : 's'}. ${tasks.length - count} déjà importée(s).`);
    } catch (error) {
      if (current !== generation) return;
      if (error.expired) { token = undefined; expiry = 0; }
      setStatus(error.message || 'Échec de l’import.');
    } finally {
      if (current === generation) { busy = false; refreshControls(); }
    }
  }

  function show() {
    if (!dialog) {
      dialog = doc.createElement('dialog');
      dialog.id = 'arcanum-inbox';
      dialog.setAttribute('aria-labelledby', 'arcanum-inbox-label');
      dialog.innerHTML = `
        <h2 id="arcanum-inbox-label" data-arc-l10n>Boîte de quêtes</h2>
        <p data-arc-l10n>Ajoute de nouvelles quêtes sans transmettre ton Grimoire ni tes quêtes actuelles.</p>
        <p data-arc-l10n>L’ajout automatique depuis le chat n’est pas encore disponible. Rien à configurer pour utiliser Arcanum.</p>
        <details>
          <summary data-arc-l10n>Imports manuels et réglages techniques (facultatifs)</summary>
          <label>Importer un fichier JSON
            <input type="file" accept=".json,application/json" data-inbox="file">
          </label>
          <p data-arc-l10n>Configuration avancée. Choisis une feuille réservée aux nouvelles quêtes. Ne la publie pas. L’assistant doit être connecté à ton compte séparément pour pouvoir y écrire.</p>
          <label data-arc-l10n>ID client Web <input data-inbox="clientId" autocomplete="off" spellcheck="false"></label>
          <label data-arc-l10n>Clé API publique du navigateur <input data-inbox="apiKey" autocomplete="off" spellcheck="false"></label>
          <label data-arc-l10n>Numéro du projet Google Cloud <input data-inbox="project" inputmode="numeric" autocomplete="off"></label>
          <div class="arcanum-inbox-actions">
            <button type="button" data-inbox="connect" data-arc-l10n>Se connecter à Google</button>
            <button type="button" data-inbox="choose" data-arc-l10n>Choisir une feuille</button>
            <button type="button" data-inbox="sync" data-arc-l10n>Importer de la feuille</button>
            <button type="button" data-inbox="disconnect" data-arc-l10n>Oublier la feuille</button>
          </div>
          <p data-arc-l10n>La session Google reste en mémoire tant que cette page est ouverte. Retire l’autorisation côté Google si tu veux la révoquer.</p>
        </details>
        <p data-inbox="status" role="status" aria-live="polite"></p>
        <form method="dialog"><button type="submit" data-arc-l10n>Fermer</button></form>
      `;
      doc.body.append(dialog);
      for (const name of ['clientId', 'apiKey', 'project']) field(name).value = config[name] || '';
      field('connect').addEventListener('click', connect);
      field('choose').addEventListener('click', choose);
      field('disconnect').addEventListener('click', disconnect);
      field('sync').addEventListener('click', () => {
        if (!authorized()) { setStatus('Reconnecte-toi à Google.'); refreshControls(); return; }
        if (config.fileId) runImport(() => getSheet(config.fileId, token, root.fetch.bind(root)));
      });
      field('file').addEventListener('change', () => {
        const file = field('file').files[0];
        field('file').value = '';
        if (!file) return;
        if (file.size > 1024 * 1024) { setStatus('Fichier trop volumineux (1 Mio au maximum).'); return; }
        runImport(async () => parseJson(await file.text()));
      });
    }
    refreshControls();
    if (!dialog.open) dialog.showModal();
  }
  root.ArcanumInbox = Object.freeze({ show });
})(typeof window !== 'undefined' ? window : null);
