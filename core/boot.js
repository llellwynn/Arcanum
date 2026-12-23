const characterChoices=[{"key": "dark", "name": "L’Arcaniste · Dark Fantasy", "portrait": "univers/dark/rank0.webp"}, {"key": "moon", "name": "Usagi · Sailor Moon", "portrait": "univers/moon/rank0.webp"}, {"key": "sakura", "name": "Sakura Kinomoto", "portrait": "univers/sakura/rank0.webp"}, {"key": "solo", "name": "Sung Jinwoo · Solo Leveling", "portrait": "univers/solo/rank0.webp"}];
const choiceKey='arcanum-character';let chosen;try{chosen=localStorage.getItem(choiceKey)||localStorage.getItem('arcanum-theme')}catch{};
function characterPicker(change=false){const d=document.getElementById('picker');d.innerHTML='<label class="arc-language"><span data-arc-l10n>Langue de l’interface</span><select id="arcLanguagePicker"><option value="fr">Français</option><option value="en">English</option></select></label><h2 data-arc-l10n>Choisissez votre personnage</h2><p data-arc-l10n>Votre progression reste commune aux quatre univers.</p><div class="choices">'+characterChoices.map(c=>`<button onclick="selectCharacter('${c.key}',${change})"><img src="${c.portrait}" alt="">${c.name}</button>`).join('')+'</div>'+(change?'<button onclick="this.closest(&quot;dialog&quot;).close()" data-arc-l10n>Annuler</button>':'');d.oncancel=e=>{if(!change)e.preventDefault()};document.getElementById('arcLanguagePicker').value=window.arcLang;d.showModal()}
function selectCharacter(key,change){if(change&&key!==chosen&&!confirm(arcTr('Changer de personnage ? Votre progression sera conservée.')))return;if(change&&key===chosen){document.getElementById('picker').close();return}try{localStorage.setItem(choiceKey,key);localStorage.setItem('arcanum-theme',key)}catch{alert('Stockage indisponible : le choix ne pourra pas être mémorisé.')}if(change){location.reload();return}chosen=key;document.getElementById('picker').close();launchCharacter(key)}
function loadScript(src){return new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function launchCharacter(key){try{const css=document.getElementById('universe-style');await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;css.href='univers/'+key+'/style.css'});const root=document.documentElement;
const logo=document.querySelector('header img');logo.src='univers/'+key+'/'+'crest.webp';logo.alt='ARCANUM — Chaque action est une quête.';
await loadScript('univers/'+key+'/config.js');await loadScript('core/moteur.js');document.body.dataset.universe=key;document.body.classList.add('ready');
const nav = document.getElementById('nav');
if (nav && 'ResizeObserver' in window) {
  const updateNavHeight = () => document.documentElement.style.setProperty('--arc-nav-height', Math.ceil(nav.getBoundingClientRect().height) + 'px');
  new ResizeObserver(updateNavHeight).observe(nav);
  updateNavHeight();
}
window.dispatchEvent(new CustomEvent('arcanum:ready', {detail:{universe:key}}));
}catch(e){console.error(e);alert('Impossible de charger cet univers. Vérifiez les fichiers de l’application.')}}
if(characterChoices.some(c=>c.key===chosen))launchCharacter(chosen);else characterPicker();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
