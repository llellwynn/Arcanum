/* Keep legacy keys so an upgrade never resets the chosen universe. */
const characterChoices=[
 {key:'dark',fr:'L’Arcaniste · Dark Fantasy',en:'The Arcanist · Dark Fantasy'},
 {key:'moon',fr:'Astrélys',en:'Astrélys'},
 {key:'sakura',fr:'Floréane',en:'Floréane'},
 {key:'solo',fr:'Noctéon',en:'Noctéon'},
 {key:'harmony',fr:'Harmonie',en:'Harmony'},
 {key:'ascension',fr:'Ascension',en:'Ascension'}
].map(c=>({...c,portrait:'univers/'+c.key+'/rank0.webp'}));
const choiceKey='arcanum-character';let chosen;
const worldAliases={astrelys:'moon','astrélys':'moon',floreane:'sakura','floréane':'sakura',nocteon:'solo','noctéon':'solo',harmonie:'harmony'};
try{const stored=localStorage.getItem(choiceKey)||localStorage.getItem('arcanum-theme');chosen=worldAliases[stored]||stored}catch{}
function characterPicker(change=false){const d=document.getElementById('picker');d.innerHTML='<label class="arc-language"><span data-arc-l10n>Langue de l’interface</span><select id="arcLanguagePicker"><option value="fr">Français</option><option value="en">English</option></select></label><h2 data-arc-l10n>Choisissez votre personnage</h2><p data-arc-l10n>Votre progression reste commune aux six univers.</p><div class="choices">'+characterChoices.map(c=>'<button '+(c.key===chosen?'aria-current="true" ':'')+'onclick="selectCharacter(\''+c.key+'\','+change+')"><img src="'+c.portrait+'" alt="">'+(window.arcLang==='en'?c.en:c.fr)+'</button>').join('')+'</div>'+(change?'<button onclick="this.closest(&quot;dialog&quot;).close()" data-arc-l10n>Annuler</button>':'');d.oncancel=e=>{if(!change)e.preventDefault()};document.getElementById('arcLanguagePicker').value=window.arcLang;d.showModal()}
function selectCharacter(key,change){if(!characterChoices.some(c=>c.key===key))return;if(change&&key!==chosen&&!confirm(arcTr('Changer de personnage ? Votre progression sera conservée.')))return;if(change&&key===chosen){document.getElementById('picker').close();return}try{localStorage.setItem(choiceKey,key);localStorage.setItem('arcanum-theme',key)}catch{alert(arcTr('Stockage indisponible : le choix ne pourra pas être mémorisé.'))}if(change){location.reload();return}chosen=key;document.getElementById('picker').close();launchCharacter(key)}
function loadScript(src){return new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function launchCharacter(key){try{const css=document.getElementById('universe-style');await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;css.href='univers/'+key+'/style.css'});
const logo=document.querySelector('header img');logo.src='univers/'+key+'/crest.webp';logo.alt='ARCANUM — '+arcTr('Chaque action est une quête.');
await loadScript('univers/'+key+'/config.js');await loadScript('core/moteur.js');document.body.dataset.universe=key;document.body.classList.add('ready');if(key!=='dark'){const add=document.querySelector('.fab');add.classList.add('world-header-add');document.querySelector('header').append(add)}
const nav=document.getElementById('nav');if(nav&&'ResizeObserver' in window){const updateNavHeight=()=>document.documentElement.style.setProperty('--arc-nav-height',Math.ceil(nav.getBoundingClientRect().height)+'px');new ResizeObserver(updateNavHeight).observe(nav);updateNavHeight()}
window.dispatchEvent(new CustomEvent('arcanum:ready',{detail:{universe:key}}));
}catch(e){console.error(e);alert(arcTr('Impossible de charger cet univers. Vérifiez les fichiers de l’application.'))}}
if(characterChoices.some(c=>c.key===chosen))launchCharacter(chosen);else characterPicker();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
