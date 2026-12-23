const embedded=window.arcUniverse.assets,uiArt=window.arcUniverse.ui;



const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const cats=['Foyer','Familiers','Vitalité','Administration','Artisanat','Créativité','Carrière'];const fresh=()=>({tasks:[],log:[],notes:[],xp:0,gold:0});let db;try{db=JSON.parse(localStorage.getItem('arcanum-data')||localStorage.getItem('arcanum-v06'))||fresh()}catch{db=fresh()}let page='Sanctuaire';const today=()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};function plus(d,n){let a=new Date(d+'T12:00:00');a.setDate(a.getDate()+n);return `${a.getFullYear()}-${String(a.getMonth()+1).padStart(2,'0')}-${String(a.getDate()).padStart(2,'0')}`}function snapshot(d){let {undo,schemaVersion,...data}=d;return JSON.stringify(data)}
function persist(){localStorage.setItem('arcanum-data',JSON.stringify({...db,schemaVersion:1}))}
function signalDataChange(){window.dispatchEvent?.(new Event('arcanum:datachange'))}
function save({journal=true}={}){
  const next=snapshot(db);if(next===savedState)return true;
  const before=JSON.parse(savedState);
  const stack=db.undo||[];
  db.undo=journal?[...stack,savedState].slice(-10):stack;
  try{persist();savedState=next}
  catch{db={...before,undo:stack};alert('Stockage indisponible. Exportez votre sauvegarde.');return false}
  signalDataChange();return true;
}
function go(p){page=p;render()}function reward(t){return Math.round(t.minutes*.5+t.effort*5+t.priority*5)}function record(t){let xp=reward(t),gold=Math.ceil(xp/5);db.xp+=xp;db.log.unshift({name:t.name,cat:t.cat,date:today(),xp});}function complete(id){let t=db.tasks.find(x=>x.id===id);if(!t||t.done)return;record(t);if(t.freq){let base=t.mode==='fixed'?t.due:today();do{base=plus(base,t.freq)}while(base<=today());t.due=base}else t.done=true;save();render()}function removeTask(id){if(db.tasks.some(t=>t.id===id)&&confirm(arcTr('Supprimer cette quête ?'))){db.tasks=db.tasks.filter(t=>t.id!==id);save();render()}}function defer(id){let t=db.tasks.find(x=>x.id===id), next=plus(today(),1);
  if(!t||t.done||t.paused||t.mode==='free'||t.due>=next)return;
  if(t.mode==='fixed'&&t.freq)t.cadenceDue??=t.due;
  t.due=next;save();render()}function cards(ts){return ts.length?ts.map(t=>`<article><div class="line"><strong>${esc(t.name)}</strong><span class="gold">+${reward(t)} XP</span></div><small>${esc(arcTr(t.cat))} · ${t.minutes} min · ${t.due}${t.due<today()?' · En retard':''}</small><p class="line"><button onclick="complete(${t.id})" data-arc-l10n>Valider</button><button class="secondary" onclick="defer(${t.id})" data-arc-l10n>Demain</button><button class="secondary" onclick="removeTask(${t.id})" data-arc-l10n>Supprimer</button></p></article>`).join(''):'<p class="muted" data-arc-l10n>Aucune quête ici pour le moment.</p>'}function render(){let active=db.tasks.filter(t=>!t.done),due=active.filter(t=>!t.paused&&t.due<=today()&&(db.rest!==today()||t.priority===3)).sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due));let out='';if(page==='Sanctuaire'){out=`<h2 data-arc-l10n>Sanctuaire</h2><section><small>${today()}</small><h3>${db.log.filter(x=>x.date===today()).length} actions accomplies aujourd’hui</h3><div class="line"><span>Niveau ${level().n}</span><span class="gold">${db.gold} PO</span></div><progress max="${level().need}" value="${level().current}"></progress></section><button onclick="oracle()" data-arc-l10n>Oracle : que faire ?</button><h3 data-arc-l10n>Quêtes du jour</h3>${cards(due.slice(0,3))}${due.length>3?'<button onclick="go(\'Quêtes\')" data-arc-l10n>Toutes les quêtes</button>':''}`}else if(page==='Quêtes'||page==='Rituels'){out=`<h2>${arcTr(page)}</h2><button onclick="taskForm('${page==='Rituels'?'ritual':'task'}')" data-arc-l10n>Ajouter</button>${cards(active.filter(t=>page==='Rituels'?t.freq:!t.freq))}`}else if(page==='Personnage'){out=`<h2 data-arc-l10n>Personnage</h2><section><h3>Niveau ${level().n}</h3><p>${db.xp} XP cumulés · <span class="gold">${db.gold} PO</span></p><progress max="${level().need}" value="${level().current}"></progress></section>${cats.map(c=>`<article>${arcTr(c)} · ${db.log.filter(x=>x.cat===c).reduce((s,x)=>s+x.xp,0)} XP</article>`).join('')}`}else{out=`<h2 data-arc-l10n>Chroniques</h2><button onclick="exportData()" data-arc-l10n>Exporter</button> <button onclick="document.getElementById('restore').click()" data-arc-l10n>Restaurer</button><input hidden type="file" id="restore" accept="application/json" onchange="restoreData(this)">${window.ArcanumInbox||window.ArcanumNotifications?`<h3 data-arc-l10n>Intégrations</h3><div class="line">${window.ArcanumInbox?'<button class="secondary" onclick="window.ArcanumInbox.show()" data-arc-l10n>Boîte de quêtes</button>':''} ${window.ArcanumNotifications?'<button class="secondary" onclick="window.ArcanumNotifications.show()" data-arc-l10n>Notifications</button>':''}</div>`:''}<h3 data-arc-l10n>Grimoire</h3><button onclick="noteForm()" data-arc-l10n>Nouvelle note</button>${db.notes.map(noteCard).join('')||'<p class="muted" data-arc-l10n>Aucune note pour le moment.</p>'}<h3 data-arc-l10n>Historique</h3>${db.log.map(l=>`<article>${esc(l.name)} <span class="gold">+${l.xp} XP</span><br><small>${l.date} · ${esc(l.cat)}</small></article>`).join('')}`} $('app').innerHTML=out}function addMenu(){$('app').innerHTML='<h2 data-arc-l10n>Ajouter</h2><section><p><button onclick="taskForm(\'task\')" data-arc-l10n>Nouvelle quête</button></p><p><button onclick="taskForm(\'ritual\')" data-arc-l10n>Nouveau rituel</button></p><p><button onclick="taskForm(\'exploit\')" data-arc-l10n>Action accomplie</button></p><p><button onclick="noteForm()" data-arc-l10n>Noter une idée</button></p><button class="secondary" onclick="render()" data-arc-l10n>Retour</button></section>'}function taskForm(type,projectId){$('app').innerHTML=`<h2>${arcTr(type==='exploit'?'Nouvel exploit':type==='ritual'?'Nouveau rituel':'Nouvelle quête')}</h2><form id="f"><label data-arc-l10n>Nom<input name="name" required maxlength="200"></label><label data-arc-l10n>Catégorie<select name="cat">${cats.map(c=>`<option value="${esc(c)}">${arcTr(c)}</option>`).join('')}</select></label><label data-arc-l10n>Durée (minutes)<input name="minutes" type="number" min="1" max="1440" value="15" required></label><label data-arc-l10n>Effort<select name="effort"><option value="1" data-arc-l10n>Faible</option><option value="2" selected data-arc-l10n>Modéré</option><option value="3" data-arc-l10n>Important</option></select></label><label data-arc-l10n>Priorité<select name="priority"><option value="1" data-arc-l10n>Facultative</option><option value="2" selected data-arc-l10n>Importante</option><option value="3" data-arc-l10n>Urgente</option></select></label>${type!=='exploit'?`<label data-arc-l10n>Échéance<input name="due" type="date" value="${today()}" required></label><label data-arc-l10n>Heure programmée (facultative)<input name="time" type="time"></label>`:''}${type==='ritual'?' <label data-arc-l10n>Répéter tous les combien de jours ?<input name="freq" type="number" min="1" max="365" step="1" inputmode="numeric" value="1" required></label><label data-arc-l10n>Récurrence<select name="mode"><option value="rolling" data-arc-l10n>Depuis la réalisation</option><option value="fixed" data-arc-l10n>Calendrier fixe</option></select></label>':''}<button data-arc-l10n>Enregistrer</button> <button type="button" class="secondary" onclick="render()" data-arc-l10n>Annuler</button></form>`;$('f').onsubmit=e=>{e.preventDefault();let t=Object.fromEntries(new FormData(e.target));for(let k of ['minutes','effort','priority','freq'])t[k]=Number(t[k]||0);t.id=uid();t.done=false;if(type==='exploit')record(t);else {if(projectId)t.project=projectId;db.tasks.push(t)}save();go(projectId?'Campagnes':type==='ritual'?'Rituels':type==='task'?'Quêtes':'Sanctuaire')}}function noteCard(note){
  const preview=note.text.length>160?note.text.slice(0,160)+'…':note.text;
  return `<article><div style="white-space:pre-wrap">${esc(preview)}</div><div class="line"><button class="secondary" onclick="readNote(${note.id})" data-arc-l10n>Lire</button> <button class="secondary" onclick="noteForm(${note.id})" data-arc-l10n>Modifier</button> <button class="secondary" onclick="deleteNote(${note.id})" data-arc-l10n>Supprimer</button></div></article>`;
}
function readNote(id){
  const note=db.notes.find(x=>x.id===id);if(!note)return;
  $('app').innerHTML=`<h2 data-arc-l10n>Grimoire</h2><section><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(note.text)}</p><button onclick="noteForm(${id})" data-arc-l10n>Modifier</button> <button class="secondary" onclick="go('Chroniques')" data-arc-l10n>Retour</button></section>`;
}
function noteForm(id){
  const note=db.notes.find(x=>x.id===id);if(id&&!note)return;
  $('app').innerHTML=`<h2>${arcTr(note?'Modifier la note':'Nouvelle note du Grimoire')}</h2><form id="nf"><label data-arc-l10n>Note<textarea name="note" rows="8" required placeholder="Une idée, une chose à retenir…">${esc(note?.text)}</textarea></label><button data-arc-l10n>Enregistrer</button> <button type="button" class="secondary" onclick="go('Chroniques')" data-arc-l10n>Annuler</button></form>`;
  $('nf').onsubmit=e=>{
    e.preventDefault();const text=new FormData(e.target).get('note');
    if(!text.trim())return;if(note)note.text=text;else db.notes.unshift({id:uid(),text});
    save();go('Chroniques');
  };
}
function deleteNote(id){
  if(!db.notes.some(n=>n.id===id)||!confirm(arcTr('Supprimer cette note du Grimoire ?')))return;
  db.notes=db.notes.filter(n=>n.id!==id);save();go('Chroniques');
}
function oracle(){$('app').innerHTML='<h2 data-arc-l10n>Oracle</h2><section><label data-arc-l10n>Énergie<select id="energy"><option value="1" data-arc-l10n>Faible</option><option value="2" data-arc-l10n>Modérée</option><option value="3" data-arc-l10n>Forte</option></select></label><label data-arc-l10n>Minutes disponibles<input id="minutes" type="number" min="1" value="15"></label><button onclick="suggest()" data-arc-l10n>Trouver une quête</button><div id="suggestion"></div></section><button class="secondary" onclick="render()" data-arc-l10n>Retour</button>'}function suggest(){let ts=db.tasks.filter(t=>!t.done&&t.due<=today()&&t.effort<=+$('energy').value&&t.minutes<=+$('minutes').value).sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due));$('suggestion').innerHTML=ts.length?cards(ts.slice(0,1)):'<p data-arc-l10n>Aucune quête adaptée. Une pause est aussi une option.</p>'}function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'arcanum',schemaVersion:1,data:{...db,undo:[]}},null,2)],{type:'application/json'}));a.download='arcanum-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
const isString=v=>typeof v==='string';
function validDate(v){
  if(!isString(v)||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v;
}
const isId=v=>Number.isSafeInteger(v)&&v>0;
const isObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const isText=v=>isString(v)&&v.trim().length>0;
const isTime=v=>isString(v)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function validateBackup(raw){
  const d=raw?.format==='arcanum'?raw.data:raw, version=raw?.schemaVersion??d?.schemaVersion??1;
  if(!isObject(d)||version!==1||!Number.isSafeInteger(d.xp)||d.xp<0||
     !['tasks','log','notes'].every(k=>Array.isArray(d[k])))throw Error('format');
  const uniqueIds=items=>new Set(items.map(x=>x.id)).size===items.length;
  const nonnegative=v=>Number.isFinite(v)&&v>=0;
  if(!d.tasks.every(t=>isObject(t)&&isId(t.id)&&isString(t.name)&&validDate(t.due)&&
     ['minutes','effort','priority','freq'].every(k=>nonnegative(t[k]))&&Number.isInteger(t.freq)&&
     (t.cadenceDue==null||validDate(t.cadenceDue))&&(t.time==null||t.time===''||isTime(t.time))&&
     (t.steps==null||(Array.isArray(t.steps)&&t.steps.every(x=>isObject(x)&&isString(x.name)))) )||!uniqueIds(d.tasks))throw Error('tasks');
  if(!d.log.every(x=>isObject(x)&&isString(x.name)&&validDate(x.date)&&nonnegative(x.xp)))throw Error('log');
  if(!d.notes.every(n=>isString(n)||(isObject(n)&&isId(n.id)&&isString(n.text))))throw Error('notes');
  for(const k of ['projects','sessions','events','inventory','rewards','inboxIds']){
    if(d[k]!=null&&!Array.isArray(d[k]))throw Error(k);
    d[k]??=[];
  }
  if(!d.projects.every(p=>isObject(p)&&isId(p.id)&&isString(p.name)&&
     (p.objectives==null||(Array.isArray(p.objectives)&&p.objectives.every(o=>isObject(o)&&isId(o.id)&&isString(o.name))&&uniqueIds(p.objectives))))||
     !uniqueIds(d.projects))throw Error('projects');
  if(!d.events.every(e=>isObject(e)&&isId(e.id)&&isString(e.name)&&validDate(e.date)&&
     isTime(e.start)&&isTime(e.end)&&e.start<e.end&&Array.isArray(e.done)&&e.done.every(validDate)&&
     [e.prep,e.travel].every(x=>Number.isInteger(x)&&x>=0&&x<=720))||!uniqueIds(d.events))throw Error('events');
  if(d.avatar!=null&&(!isObject(d.avatar)||(d.avatar.gear!=null&&!isObject(d.avatar.gear))))throw Error('avatar');
  if(d.focus!=null&&(!isObject(d.focus)||!['elapsed','limit','started'].every(k=>nonnegative(d.focus[k]))))throw Error('focus');
  if(!d.inboxIds.every(isString))throw Error('inboxIds');
  if(d.gold==null)d.gold=0;
  if(!nonnegative(d.gold))throw Error('gold');
  delete d.undo;delete d.schemaVersion;
  return d;
}
function mergeInboxReceipts(next,previous){
  next.inboxIds=[...new Set([...(next.inboxIds||[]),...(previous.inboxIds||[]),
    ...next.tasks.map(t=>t.inboxId).filter(isString),...previous.tasks.map(t=>t.inboxId).filter(isString)])];
}
async function restoreData(input){
  try{
    if(!input.files[0])return;
    const d=validateBackup(JSON.parse(await input.files[0].text()));
    if(!confirm(arcTr('Remplacer les données actuelles par cette sauvegarde ?')))return;
    const previous=db;db={...d,undo:previous.undo};mergeInboxReceipts(db,previous);migrate();
    if(saveBase()){seenRank=rankIndex();render()}
  }catch{alert(arcTr('Sauvegarde invalide. Les données actuelles sont conservées.'))}
  finally{input.value=''}
}
const baseRender=render;let savedState;
db.projects??=[];db.rewards??=[];db.energy??=2;db.rest??='';db.sessions??=[];db.undo??=[];
let lastId=Date.now()*1000;const uid=()=>lastId=Math.max(lastId+1,Date.now()*1000);
function undo(){
  if(!db.undo.length)return;
  const previous=db;
  try{
    const stack=db.undo.slice(0,-1);
    db={...validateBackup(JSON.parse(db.undo.at(-1))),undo:stack};
    mergeInboxReceipts(db,previous);migrate();persist();savedState=snapshot(db);seenRank=rankIndex();
  }catch{db=previous;alert('Impossible d’annuler cette modification. Les données sont conservées.');return}
  signalDataChange();render();
}
function editTask(id){let t=db.tasks.find(x=>x.id===id);if(!t)return;taskForm(t.freq?'ritual':'task');let f=$('f');for(let k of Object.keys(t))if(f.elements[k])f.elements[k].value=t[k];f.onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(f));for(let k of ['minutes','effort','priority','freq'])v[k]=Number(v[k]||0);if(t.due!==v.due||t.freq!==v.freq||(v.mode&&t.mode!==v.mode))delete t.cadenceDue;Object.assign(t,v);save();render()}}
function togglePause(id){let t=db.tasks.find(x=>x.id===id);if(!t||t.done)return;t.paused=!t.paused;save();render()}
function steps(id){let t=db.tasks.find(x=>x.id===id);if(!t)return;$('app').innerHTML=`<h2>${esc(t.name)}</h2><section>${(t.steps||[]).map((s,i)=>`<p><button onclick="stepDone(${id},${i})" ${s.done?'disabled':''}>${s.done?'✓':'Valider'}</button> ${esc(s.name)}</p>`).join('')}<form id="stepForm"><label data-arc-l10n>Nouvelle action<input name="name" required></label><button data-arc-l10n>Ajouter</button></form><button onclick="render()" data-arc-l10n>Retour</button></section>`;$('stepForm').onsubmit=e=>{e.preventDefault();let name=new FormData(e.target).get('name').trim();if(!name)return;(t.steps??=[]).push({name,done:false});save();steps(id)}}function stepDone(id,i){let t=db.tasks.find(x=>x.id===id);if(!t?.steps?.[i]||t.steps[i].done)return;t.steps[i].done=true;record({name:t.steps[i].name,cat:t.cat,minutes:2,effort:1,priority:1});save();steps(id)}
function projects(){go('Campagnes')}
function projectForm(id){
  const existing=db.projects.find(x=>x.id===id);
  const p=existing||{name:'',notes:'',due:'',status:'active',objectives:[]};
  $('app').innerHTML=`<h2 data-arc-l10n>Campagne</h2><form id="pf"><label data-arc-l10n>Nom<input name="name" required maxlength="200" value="${esc(p.name)}"></label><label data-arc-l10n>Échéance<input type="date" name="due" value="${esc(p.due)}"></label><label data-arc-l10n>Notes et matériel<textarea name="notes">${esc(p.notes)}</textarea></label><label data-arc-l10n>État<select name="status">${['active','pause','attente','terminée','abandonnée'].map(x=>`<option ${x===p.status?'selected':''} value="${esc(x)}">${arcTr(x)}</option>`).join('')}</select></label><div class="line"><button data-arc-l10n>Enregistrer</button> <button type="button" class="secondary" onclick="projects()" data-arc-l10n>Annuler</button></div></form>`;
  $('pf').onsubmit=e=>{
    e.preventDefault();const values=Object.fromEntries(new FormData(e.target));values.name=values.name.trim();
    if(!values.name)return;
    Object.assign(p,values);
    if(!existing){p.id=uid();db.projects.push(p)}
    save();projects();
  };
}
function projectFinished(p){return p.status==='terminée'}
function projectProgress(p){
  const tasks=db.tasks.filter(t=>t.project===p.id), objectives=p.objectives;
  const steps=[...objectives,...tasks];
  return {tasks,objectives,steps,total:steps.length,done:steps.filter(x=>x.done).length};
}
function finishProject(id){
  const p=db.projects.find(x=>x.id===id);if(!p||projectFinished(p))return;
  const {done,total}=projectProgress(p);
  if(!total||done!==total)return;
  p.status='terminée';save();projects();
}
function archivedProjects(){
  const finished=db.projects.filter(projectFinished);
  if(!finished.length)return '';
  return `<section><h3 data-arc-l10n>Campagnes terminées</h3>${finished.map(p=>{
    const {steps,done,total}=projectProgress(p);
    return `<details><summary>${esc(p.name)} · ${done} / ${total} étapes accomplies</summary>
      ${p.notes?`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.notes)}</p>`:''}
      ${steps.length?`<ul>${steps.map(x=>`<li>${esc(x.name)} <small>· ${arcTr(x.done?'Accomplie':'Non accomplie')}</small></li>`).join('')}</ul>`:''}
    </details>`;
  }).join('')}</section>`;
}
function projectTask(id){if(db.projects.some(p=>p.id===id&&!projectFinished(p)))taskForm('task',id)}
function projectView(){
  $('app').innerHTML=`<h2 data-arc-l10n>Campagnes</h2><button onclick="projectForm()" data-arc-l10n>Nouvelle campagne</button>${db.projects.filter(p=>!projectFinished(p)).map(p=>{
    const {tasks,objectives,total,done}=projectProgress(p);
    const next=objectives.find(x=>!x.done)?.name??tasks.find(x=>!x.done)?.name;
    return `<section><h3>${esc(p.name)}</h3><small>${esc(arcTr(p.status))} ${p.due?'· '+esc(p.due):''}</small><p>Prochaine action : ${next?esc(next):'Aucune'}</p><p style="white-space:pre-wrap">${esc(p.notes)}</p><p>${done} / ${total} étapes accomplies</p><progress aria-label="Progression de la campagne" max="${total||1}" value="${done}"></progress>${total&&done===total?`<p><button onclick="finishProject(${p.id})" data-arc-l10n>Terminer la campagne</button></p>`:''}<div class="line"><button onclick="projectForm(${p.id})" data-arc-l10n>Modifier la campagne</button> <button class="secondary" onclick="projectTask(${p.id})" data-arc-l10n>Ajouter une quête</button></div><h4 data-arc-l10n>Objectifs</h4>${objectives.map(o=>`<article><label><input type="checkbox" ${o.done?'checked':''} onchange="toggleObjective(${p.id},${o.id},this.checked)"> ${esc(o.name)}</label><div class="line"><button class="secondary" onclick="objectiveForm(${p.id},${o.id})" data-arc-l10n>Modifier</button> <button class="secondary" onclick="deleteObjective(${p.id},${o.id})" data-arc-l10n>Supprimer</button></div></article>`).join('')||'<p class="muted" data-arc-l10n>Aucun objectif.</p>'}<button onclick="objectiveForm(${p.id})" data-arc-l10n>Ajouter un objectif</button>${tasks.length?'<h4 data-arc-l10n>Quêtes</h4>'+cards(tasks.filter(t=>!t.done)):''}</section>`;
  }).join('')||'<p class="muted" data-arc-l10n>Aucune campagne.</p>'}`;
}
function objectiveForm(id,oid){
  const p=db.projects.find(x=>x.id===id);if(!p)return;
  const o=p.objectives.find(x=>x.id===oid);if(oid&&!o)return;
  $('app').innerHTML=`<h2>${o?'Modifier l’objectif':'Nouvel objectif'}</h2><form id="of"><label data-arc-l10n>Objectif<input name="name" required maxlength="200" value="${esc(o?.name)}"></label><button data-arc-l10n>Enregistrer</button> <button type="button" class="secondary" onclick="projects()" data-arc-l10n>Annuler</button></form>`;
  $('of').onsubmit=e=>{
    e.preventDefault();const name=new FormData(e.target).get('name').trim();
    if(!name)return;if(o)o.name=name;else p.objectives.push({id:uid(),name,done:false});
    save();projects();
  };
}
function toggleObjective(id,oid,done){
  const o=db.projects.find(x=>x.id===id)?.objectives.find(x=>x.id===oid);
  if(!o||o.done===done)return;o.done=done;save();projects();
}
function deleteObjective(id,oid){
  const p=db.projects.find(x=>x.id===id);
  if(!p?.objectives.some(o=>o.id===oid)||!confirm(arcTr('Supprimer cet objectif ?')))return;
  p.objectives=p.objectives.filter(o=>o.id!==oid);save();projects();
}
function shop(){page='Échoppe';render()}function buy(id){let r=db.rewards.find(x=>x.id===id);if(db.gold<r.cost)return;db.gold-=r.cost;db.log.unshift({name:'Récompense : '+r.name,date:today(),cat:'Échoppe',xp:0,gold:-r.cost});save();render()}
function openConcentration(){page='Concentration';render()}let timer=null,end=0;function startTimer(){clearInterval(timer);let mins=+$('focusMinutes').value;if(!Number.isFinite(mins)||mins<1)return;end=Date.now()+mins*60000;timer=setInterval(()=>{let left=Math.max(0,Math.ceil((end-Date.now())/1000));if($('clock'))$('clock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(!left){clearInterval(timer);db.sessions.push({date:today(),minutes:mins});save();if($('clock'))$('clock').textContent='Session terminée';}},250)}function stopTimer(){clearInterval(timer);if($('clock'))$('clock').textContent='Session arrêtée'}
render=function(){if(!['Campagnes','Échoppe','Concentration'].includes(page)){baseRender();if(page==='Sanctuaire'){$('app').insertAdjacentHTML('beforeend',`<section><button onclick="openConcentration()" data-arc-l10n>Concentration</button> <button onclick="db.rest=db.rest===today()?'':today();save();render()">${arcTr(db.rest===today()?'Reprendre les suggestions':'Jour de repos')}</button></section>`)}if(page==='Quêtes')$('app').insertAdjacentHTML('afterbegin','<button onclick="projects()" data-arc-l10n>Campagnes</button>');if(page==='Personnage')$('app').insertAdjacentHTML('afterbegin','<button onclick="shop()" data-arc-l10n>Échoppe</button>');if(page==='Chroniques')$('app').insertAdjacentHTML('beforeend',`<section><h3 data-arc-l10n>Bilan</h3><p>${db.log.filter(x=>x.date===today()&&x.xp>0).length} actions aujourd’hui</p><p>${db.sessions.length} sessions terminées</p><button ${db.undo.length?'':'disabled'} onclick="undo()" data-arc-l10n>Annuler la dernière modification enregistrée</button></section>${archivedProjects()}`);return}if(page==='Campagnes')projectView();if(page==='Échoppe'){$('app').innerHTML=`<h2 data-arc-l10n>Échoppe</h2><form id="rf"><label data-arc-l10n>Récompense<input name="name" required></label><label data-arc-l10n>Prix en PO<input type="number" name="cost" min="1" required></label><button data-arc-l10n>Ajouter</button></form>${db.rewards.map(r=>`<article>${esc(r.name)} · ${r.cost} PO <button onclick="buy(${r.id})" ${db.gold<r.cost?'disabled':''}>Obtenir</button></article>`).join('')}`;$('rf').onsubmit=e=>{e.preventDefault();let r=Object.fromEntries(new FormData(e.target));r.cost=+r.cost;r.id=uid();db.rewards.push(r);save();render()}}if(page==='Concentration')$('app').innerHTML='<h2 data-arc-l10n>Concentration</h2><section><label data-arc-l10n>Durée en minutes<input id="focusMinutes" type="number" min="1" max="180" value="25"></label><h1 id="clock">25:00</h1><button onclick="startTimer()" data-arc-l10n>Commencer</button> <button onclick="stopTimer()" data-arc-l10n>Arrêter</button><p data-arc-l10n>Prévoir une pause, boire et manger si nécessaire.</p></section>';};
const oldSuggest=suggest;let suggestionIndex=0;suggest=function(){let ts=db.tasks.filter(t=>!t.done&&!t.paused&&t.due<=today()&&t.effort<=+$('energy').value&&t.minutes<=+$('minutes').value&&(db.rest!==today()||t.priority===3)).sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due));$('suggestion').innerHTML=ts.length?cards([ts[suggestionIndex++%ts.length]]):'<p data-arc-l10n>Aucune quête adaptée. Une pause est aussi une option.</p>'};
function migrate(){
  for(const k of ['projects','rewards','sessions','undo','inventory','events','inboxIds'])db[k]??=[];
  db.avatar??={name:'Novice',skin:'#c99b82',hair:'#ddd6eb',shape:'standard',gear:{}};
  db.avatar.gear??={};db.rest??='';db.energy??=2;
  for(let i=0;i<db.notes.length;i++)if(isString(db.notes[i]))db.notes[i]={id:uid(),text:db.notes[i]};
  for(const p of db.projects){
    p.objectives??=[];
    if(isText(p.next)){
      const name=p.next.trim();
      const names=[...p.objectives,...db.tasks.filter(t=>t.project===p.id)].map(x=>x.name.trim());
      if(!names.includes(name))p.objectives.push({id:uid(),name,done:false});
    }
    delete p.next;
  }
}
migrate();
const catalog=[['crown','Diadème lunaire','head',150,'♛'],['hood','Capuche des ombres','head',75,'◈'],['robe','Robe améthyste','body',250,'✦'],['cape','Cape du crépuscule','back',200,'◆'],['staff','Sceptre astral','hand',350,'⚚'],['raven','Corbeau spectral','pet',500,'♠'],['aura','Aura lunaire','aura',400,'☾'],['forest','Forêt enchantée','scene',300,'♣'],['amulet','Amulette argentée','jewel',100,'◇']];
function avatar(){let a=db.avatar,g=a.gear;return `<svg viewBox="0 0 200 240" class="avatar" aria-label="Avatar vectoriel"><rect width="200" height="240" rx="16" fill="${g.scene?'#18362f':'#20172f'}"/>${g.scene?'<path d="M0 190L30 60 55 190 160 190 180 45 200 190" fill="#315747"/>':''}${g.aura?'<ellipse cx="100" cy="120" rx="75" ry="105" fill="none" stroke="#bd8aff" stroke-width="5" opacity=".7"/>':''}${g.back?'<path d="M65 88L22 222 178 222 135 88Z" fill="#65438a" stroke="#c5b3dd"/>':''}<path d="M72 85Q100 72 128 85L${a.shape==='large'?153:139} 210H${a.shape==='large'?47:61}Z" fill="${g.body?'#7955ad':'#383043'}" stroke="#a69bb7" stroke-width="2"/><path d="M75 95L50 160M125 95L150 160" stroke="${esc(a.skin)}" stroke-width="12" stroke-linecap="round"/><ellipse cx="100" cy="58" rx="26" ry="31" fill="${esc(a.skin)}"/><path d="M73 58Q64 17 100 19Q138 17 128 62L117 39 82 42Z" fill="${esc(a.hair)}"/>${a.hairStyle==='long'?`<path d="M74 40L65 105 83 85 83 40M126 40L135 105 117 85 117 40" fill="${esc(a.hair)}"/>`:''}<path d="M88 58h5m14 0h5" stroke="#292033" stroke-width="3" stroke-linecap="round"/>${g.head==='crown'?'<path d="M74 32L77 13 91 25 100 6 109 25 123 13 126 32Z" fill="#c4c8d2" stroke="#7955ad"/>':g.head?'<path d="M65 65Q58 12 100 8Q142 12 135 65L125 42 75 42Z" fill="#30243e"/>':''}${g.jewel?'<path d="M85 88L100 112 115 88" fill="none" stroke="#d9c6ec"/><circle cx="100" cy="112" r="5" fill="#b28ce9"/>':''}${g.hand?'<path d="M154 52V220" stroke="#c4c8d2" stroke-width="5"/><path d="M154 28L166 47 154 66 142 47Z" fill="#b28ce9"/>':''}${g.pet?'<path d="M28 160Q10 140 25 127L38 132 50 126 42 144 48 167 28 180Z" fill="#090a10" stroke="#9b80c1"/>':''}</svg>`}
function profile(){ $('app').innerHTML=`<h2 data-arc-l10n>Personnage</h2><section class="hero">${avatar()}<h3>${esc(db.avatar.name)} · ${arcTr('Niveau')} ${level().n}</h3><progress max="${level().need}" value="${level().current}"></progress><p>${db.xp} XP · <span class="gold">${db.gold} PO</span></p><button onclick="customize()" data-arc-l10n>Personnaliser</button> <button onclick="shop()" data-arc-l10n>Échoppe</button></section><h3 data-arc-l10n>Inventaire</h3>${catalog.filter(c=>db.inventory.includes(c[0])).map(c=>`<article>${c[4]} ${c[1]} <button onclick="equip('${c[0]}')">${db.avatar.gear[c[2]]===c[0]?'Retirer':'Équiper'}</button></article>`).join('')||'<p data-arc-l10n>Aucun équipement acquis.</p>'}<h3 data-arc-l10n>Compétences</h3>${cats.map(c=>`<article>${arcTr(c)} · ${db.log.filter(x=>x.cat===c).reduce((s,x)=>s+x.xp,0)} XP</article>`).join('')}<h3 data-arc-l10n>Succès</h3>${[[1,'Premier pas'],[10,'Dix actions'],[100,'Cent actions']].map(([n,s])=>`<article>${db.log.filter(x=>x.xp>0).length>=n?'✦':'◇'} ${s}</article>`).join('')}`}
function customize(){let a=db.avatar;$('app').innerHTML=`<h2 data-arc-l10n>Créer mon personnage</h2><form id="af"><label data-arc-l10n>Nom<input name="name" required value="${esc(a.name)}"></label><label data-arc-l10n>Peau<input type="color" name="skin" value="${esc(a.skin)}"></label><label data-arc-l10n>Cheveux<input type="color" name="hair" value="${esc(a.hair)}"></label><label data-arc-l10n>Coiffure<select name="hairStyle"><option value="short" data-arc-l10n>Courte</option><option value="long" ${a.hairStyle==='long'?'selected':''} data-arc-l10n>Longue</option></select></label><label data-arc-l10n>Morphologie<select name="shape"><option value="standard" data-arc-l10n>Standard</option><option value="large" ${a.shape==='large'?'selected':''} data-arc-l10n>Large</option></select></label><button data-arc-l10n>Enregistrer</button></form>`;$('af').onsubmit=e=>{e.preventDefault();Object.assign(a,Object.fromEntries(new FormData(e.target)));save();profile()}}
function equip(id){let c=catalog.find(x=>x[0]===id);if(!c||!db.inventory.includes(id))return;if(db.avatar.gear[c[2]]===id)delete db.avatar.gear[c[2]];else db.avatar.gear[c[2]]=id;save();profile()}
function purchase(id){let c=catalog.find(x=>x[0]===id);if(!c||db.inventory.includes(id)||db.gold<c[3])return;db.gold-=c[3];db.inventory.push(id);save();render()}
const prevRender=render,prevForm=taskForm,prevEdit=editTask;function ritual(t){return !!t.freq||t.mode==='free'}
function available(t){return !t.done&&!t.paused&&(t.mode==='free'||t.due<=today())&&(t.mode==='free'||t.due<today()||!isTime(t.time)||new Date(t.due+'T'+t.time).getTime()<=Date.now())&&(!t.project||db.projects.find(p=>p.id===t.project)?.status==='active')}
function markComplete(id){
  const t=db.tasks.find(x=>x.id===id);if(!t||t.done||t.paused)return false;
  record(t);t.last=today();
  if(t.mode!=='free'){
    if(t.freq){
      let base=t.mode==='fixed'?(t.cadenceDue||t.due):today();
      do{base=plus(base,t.freq)}while(base<=today());
      t.due=base;delete t.cadenceDue;
    }else t.done=true;
  }
  if(ritual(t))for(const step of t.steps||[])step.done=false;
  return true;
}
complete=function(id){if(markComplete(id)){save();render()}};
function freeOption(){let f=$('f');if(!f?.elements.mode)return;if(!Array.from(f.elements.mode.options).some(o=>o.value==='free'))f.elements.mode.add(new Option(arcTr('Libre / répétable'),'free'));const refresh=()=>{const free=f.elements.mode.value==='free';f.elements.time.parentElement.hidden=free;f.elements.freq.parentElement.hidden=free;};f.elements.mode.onchange=refresh;refresh()}
taskForm=function(type,projectId){prevForm(type,projectId);freeOption()};editTask=function(id){prevEdit(id);freeOption();let t=db.tasks.find(x=>x.id===id);if(t&&$('f')?.elements.mode){$('f').elements.mode.value=t.mode||'rolling';$('f').elements.mode.onchange()}};
cards=function(ts){return ts.length?ts.map(t=>`<article class="quest ${ritual(t)?'ritual':''}"><div class="line"><strong>${esc(t.name)}</strong><span class="gold">+${reward(t)} XP</span></div><small>${esc(arcTr(t.cat))} · ${t.minutes} min · ${t.paused?arcTr('En pause'):t.mode==='free'?arcTr('Répétable librement'):t.done?arcTr('Accomplie'):t.due<today()?arcTr('En retard depuis le ')+esc(t.due):t.due===today()?(isTime(t.time)&&new Date(t.due+'T'+t.time)>Date.now()?arcTr('À venir aujourd’hui'):arcTr('Disponible aujourd’hui')):arcTr('Prochaine : ')+esc(t.due)}${t.mode!=='free'&&isTime(t.time)?' · '+esc(t.time):''}${ritual(t)&&t.mode!=='free'?arcTr(' · Tous les ')+t.freq+arcTr(' j'):''}${t.last?arcTr(' · Dernière : ')+esc(t.last):''}</small><div class="line actions">${!t.done&&!t.paused?`<button onclick="complete(${t.id})">${arcTr(ritual(t)&&!available(t)?'Anticiper':'Valider')}</button><button class="secondary" onclick="openConcentration(${t.id})" data-arc-l10n>◷ Focus</button>`:''}<details><summary data-arc-l10n>Options</summary><button onclick="editTask(${t.id})" data-arc-l10n>Modifier</button> <button onclick="steps(${t.id})" data-arc-l10n>Étapes</button> <button onclick="togglePause(${t.id})">${arcTr(t.paused?'Reprendre':'Pause')}</button> ${!t.done&&!t.paused&&t.due<=today()&&t.mode!=='free'?`<button onclick="defer(${t.id})" data-arc-l10n>Demain</button>`:''} <button onclick="removeTask(${t.id})" data-arc-l10n>Supprimer</button></details></div></article>`).join(''):'<p class="muted" data-arc-l10n>Rien pour le moment.</p>'};
let focusId=null;openConcentration=function(id=null){focusId=id;page='Concentration';render()};function focusView(){let t=db.tasks.find(x=>x.id===focusId),s=db.focus;$('app').innerHTML=`<h2 data-arc-l10n>Sanctuaire de concentration</h2><section class="hero"><h3>${esc(s?.name||t?.name||'Session libre')}</h3>${s?'':`<label data-arc-l10n>Durée en minutes (0 = libre)<input id="focusMinutes" type="number" min="0" max="180" value="${t?.minutes||25}"></label>`}<div id="clock" class="clock">00:00</div>${s?`<button onclick="pauseFocus()">${arcTr(s.running?'Pause':'Reprendre')}</button> <button onclick="extendFocus()">+5 min</button> <button onclick="finishFocus(false)" data-arc-l10n>Terminer</button>${s.id?'<button onclick="finishFocus(true)" data-arc-l10n>Terminer et valider la quête</button>':''}`:'<button onclick="beginFocus()" data-arc-l10n>Commencer</button>'}<p><button class="secondary" onclick="document.documentElement.requestFullscreen?.().catch(()=>{})">Plein écran</button> <button class="secondary" onclick="wake()" data-arc-l10n>Garder l’écran allumé</button></p><small data-arc-l10n>Active le mode Concentration Android pour limiter les distractions. Pense à boire et à faire une pause.</small></section>`;tick()}
function elapsed(s){return s.elapsed+(s.running?Date.now()-s.started:0)}function tick(){let s=db.focus;if(!s||!$('clock'))return;let e=elapsed(s),n=Math.floor((s.limit?Math.max(0,s.limit-e):e)/1000);$('clock').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(s.limit&&e>=s.limit&&s.running){s.elapsed=s.limit;s.running=false;save({journal:false});if(page==='Concentration')focusView()}}function beginFocus(){let n=+$('focusMinutes').value;if(!Number.isFinite(n)||n<0||n>180)return;db.focus={id:focusId,name:db.tasks.find(t=>t.id===focusId)?.name||'Session libre',limit:n*60000,elapsed:0,started:Date.now(),running:true};save();focusView()}function pauseFocus(){let s=db.focus;if(!s)return;if(s.running){s.elapsed=elapsed(s);s.running=false}else{s.started=Date.now();s.running=true}save();focusView()}function extendFocus(){if(!db.focus?.limit)return;db.focus.limit+=300000;save();focusView()}function finishFocus(validate){let s=db.focus;if(!s)return;let minutes=Math.round(elapsed(s)/60000);db.sessions.push({date:today(),minutes,name:s.name});delete db.focus;if(validate&&s.id)markComplete(s.id);save();go('Sanctuaire')}async function wake(){try{await navigator.wakeLock.request('screen');alert(arcTr('Écran maintenu allumé.'))}catch{alert(arcTr('Option indisponible sur ce navigateur.'))}}setInterval(tick,500);
render=function(){migrate();prevRender();if(page==='Sanctuaire'){let ts=db.tasks.filter(t=>available(t)&&(db.rest!==today()||t.priority===3)).sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due)),logs=db.log.filter(x=>x.date===today()&&x.xp>0);$('app').innerHTML=`<h2 data-arc-l10n>Sanctuaire</h2><section class="hero"><div class="line">${avatar()}<div><small data-arc-l10n>Votre aventure</small><h3>${esc(db.avatar.name)} · ${arcTr('Niv.')} ${level().n}</h3><progress max="${level().need}" value="${level().current}"></progress></div></div><div class="stats"><b>${logs.length} actions</b><b>+${logs.reduce((a,l)=>a+l.xp,0)} XP</b></div></section><button class="wide" onclick="oracle()" data-arc-l10n>✧ Consulter l’Oracle</button><h3 data-arc-l10n>Quêtes prioritaires</h3>${cards(ts.filter(t=>!ritual(t)).slice(0,3))}<h3 data-arc-l10n>Rituels disponibles</h3>${cards(ts.filter(ritual))}<button onclick="projects()" data-arc-l10n>Campagnes</button> <button onclick="openConcentration()" data-arc-l10n>Concentration</button><details><summary>Réalisations du jour (${logs.length})</summary>${logs.map(l=>`<article>✓ ${esc(l.name)} · +${l.xp} XP</article>`).join('')}</details><button class="secondary" onclick="db.rest=db.rest===today()?'':today();save();render()">${arcTr(db.rest===today()?'Reprendre les suggestions':'Jour de repos')}</button>`}else if(page==='Rituels')$('app').innerHTML=`<h2 data-arc-l10n>Rituels</h2><button onclick="taskForm('ritual')" data-arc-l10n>Nouveau rituel</button> <button class="secondary" onclick="window.ArcanumNotifications.show()" data-arc-l10n>⏰ Alarmes</button>${cards(db.tasks.filter(ritual))}`;else if(page==='Quêtes')$('app').innerHTML=`<h2 data-arc-l10n>Quêtes</h2><button onclick="taskForm('task')" data-arc-l10n>Nouvelle quête</button> <button class="secondary" onclick="window.ArcanumNotifications.show()" data-arc-l10n>⏰ Alarmes</button> <button onclick="projects()" data-arc-l10n>Campagnes</button>${cards(db.tasks.filter(t=>!ritual(t)&&!t.done))}<details><summary data-arc-l10n>Quêtes accomplies</summary>${cards(db.tasks.filter(t=>!ritual(t)&&t.done))}</details>`;else if(page==='Personnage')profile();else if(page==='Échoppe')$('app').innerHTML=`<h2 data-arc-l10n>Échoppe des arcanes</h2><div class="catalog">${catalog.map(c=>`<article><div class="itemicon">${c[4]}</div><strong>${c[1]}</strong><p class="gold">${c[3]} PO</p><button ${db.inventory.includes(c[0])||db.gold<c[3]?'disabled':''} onclick="purchase('${c[0]}')">${db.inventory.includes(c[0])?'Acquis':'Acheter'}</button></article>`).join('')}</div><button onclick="go('Personnage')" data-arc-l10n>Inventaire</button>`;else if(page==='Concentration')focusView()};
suggest=function(){let ts=db.tasks.filter(t=>available(t)&&t.effort<=+$('energy').value&&t.minutes<=+$('minutes').value&&(db.rest!==today()||t.priority===3)).sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due));$('suggestion').innerHTML=ts.length?cards([ts[suggestionIndex++%ts.length]]):'<p data-arc-l10n>Aucune quête adaptée. Une pause est aussi une option.</p>'};


function level(){let n=1,x=db.xp;while(x>=100+20*(n-1)){x-=100+20*(n-1);n++}return {n,current:x,need:100+20*(n-1)}}
const ranks=[[1,'Novice'],[5,'Initié'],[10,'Apprenti'],[20,'Adepte'],[30,'Mystique'],[40,'Arcaniste'],[50,'Enchanteur'],[75,'Grand enchanteur'],[100,'Archimage'],[150,'Maître des arcanes'],[200,'Grand maître des arcanes'],[250,'Élu de l’Arcane'],[300,'Avatar de l’Arcane'],[400,'Ascendant'],[500,'Divinité arcanique']];
function rank(){return ranks.filter(r=>r[0]<=level().n).at(-1)[1]}
db.events??=[];let selected=today(),month=selected.slice(0,7);
function eventsOn(d){return db.events.filter(e=>{if(d<e.date)return false;let days=Math.round((Date.parse(d)-Date.parse(e.date))/86400000);return days===0||(e.repeat==='weekly'&&days%7===0)||(e.repeat==='daily')||(e.repeat==='monthly'&&d.slice(8)===e.date.slice(8))}).sort((a,b)=>a.start.localeCompare(b.start))}
function timeLabel(e){let [h,m]=e.start.split(':').map(Number),n=h*60+m-e.prep-e.travel;return n<0?'la veille '+String(Math.floor((n+1440)/60)).padStart(2,'0')+':'+String((n+1440)%60).padStart(2,'0'):String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function eventStart(e,d){return new Date(d+'T'+e.start).valueOf()}
function eventCards(d,entries=eventsOn(d)){
  return entries.map(e=>{
    const done=e.done.includes(d),start=eventStart(e,d),future=start>Date.now();
    const label=done?arcTr('Accompli'):future?(d===today()?arcTr('Validation à partir de ')+e.start:arcTr('Validation à partir du ')+d):arcTr('Valider +20 XP');
    if(done)return `<article class="event event-completed"><div class="line"><small>${esc(e.start)} - ${esc(e.end)} · ${esc(e.kind)}</small><span class="completion-badge">✓ ${arcTr("Accompli")}</span></div><h3>${esc(e.name)}</h3>${e.place?`<p>${esc(e.place)}</p>`:""}${e.notes?`<small>${esc(e.notes)}</small>`:""}<div class="line"><button class="secondary" onclick="eventForm(${e.id})" data-arc-l10n>Modifier</button></div></article>`;
    return `<article class="event"><small>${esc(e.start)} – ${esc(e.end)} · ${esc(e.kind)}</small><h3>${esc(e.name)}</h3><p>${esc(e.place)} · Préparation à ${timeLabel(e)}</p><small>${esc(e.notes)}</small><div class="line"><button ${done||future?'disabled':''} ${!done&&future?`data-event-start="${start}"`:''} onclick="eventDone(${e.id},'${d}')">${esc(label)}</button><button class="secondary" onclick="eventForm(${e.id})" data-arc-l10n>Modifier</button></div></article>`;
  }).join('')||'<p class="muted" data-arc-l10n>Aucune exploration prévue.</p>';
}
function unlockEventButtons(){
  if(!['Sanctuaire','Explorations'].includes(page))return;
  for(const b of $('app').querySelectorAll('button[data-event-start]')){
    if(+b.dataset.eventStart>Date.now())continue;
    b.disabled=false;b.textContent=arcTr('Valider +20 XP');delete b.dataset.eventStart;
  }
}
setInterval(unlockEventButtons,1000);
function eventDone(id,d){
  const e=db.events.find(e=>e.id===id);
  if(!e||!validDate(d)||!eventsOn(d).includes(e)||e.done.includes(d)||eventStart(e,d)>Date.now())return;
  e.done.push(d);db.xp+=20;db.log.unshift({name:e.name,cat:'Exploration',date:today(),xp:20});save();render();
}
function eventForm(id){let e=db.events.find(x=>x.id===id)||{name:'',date:selected,start:'09:00',end:'10:00',kind:'Rendez-vous',place:'',prep:0,travel:0,repeat:'none',notes:'',done:[]};$('app').innerHTML=`<h2 data-arc-l10n>Exploration</h2><form id="ef">${[['name','Nom','text'],['date','Date','date'],['start','Début','time'],['end','Fin','time'],['kind','Catégorie','text'],['place','Lieu','text'],['prep','Préparation (min)','number'],['travel','Trajet (min)','number'],['notes','Notes','text']].map(([k,l,t])=>`<label>${arcTr(l)}<input name="${k}" type="${t}" ${['name','date','start','end'].includes(k)?'required':''} ${t==='number'?'min="0" max="720"':''} value="${esc(e[k])}"></label>`).join('')}<label data-arc-l10n>Récurrence<select name="repeat">${[['none','Unique'],['daily','Quotidienne'],['weekly','Hebdomadaire'],['monthly','Mensuelle']].map(([v,l])=>`<option value="${v}" ${e.repeat===v?'selected':''}>${arcTr(l)}</option>`).join('')}</select></label><button data-arc-l10n>Enregistrer</button> <button type="button" onclick="render()" data-arc-l10n>Annuler</button>${id?` <button type="button" onclick="deleteEvent(${id})" data-arc-l10n>Supprimer la série</button>`:''}</form>`;$('ef').onsubmit=ev=>{ev.preventDefault();let v=Object.fromEntries(new FormData(ev.target));if(v.end<=v.start){alert(arcTr('La fin doit suivre le début.'));return}v.prep=+v.prep;v.travel=+v.travel;Object.assign(e,v);if(!id){e.id=uid();db.events.push(e)}selected=e.date;month=selected.slice(0,7);save();go('Explorations')}}
function deleteEvent(id){if(db.events.some(e=>e.id===id)&&confirm(arcTr('Supprimer cette exploration et ses récurrences ?'))){db.events=db.events.filter(e=>e.id!==id);save();go('Explorations')}}
function shiftMonth(n){let d=new Date(month+'-01T12:00:00');d.setMonth(d.getMonth()+n);month=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');selected=month+'-01';render()}
function calendar(){let d=new Date(month+'-01T12:00:00'),offset=(d.getDay()+6)%7,count=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();$('app').innerHTML=`<h2 data-arc-l10n>Explorations</h2><button onclick="eventForm()" data-arc-l10n>+ Exploration</button> <button class="secondary" onclick="window.ArcanumNotifications.show()" data-arc-l10n>⏰ Alarmes</button><section><div class="line"><button onclick="shiftMonth(-1)">‹</button><strong>${d.toLocaleDateString(arcLocale(),{month:'long',year:'numeric'})}</strong><button onclick="shiftMonth(1)">›</button></div><div class="calendar">${(arcLocale()==='en-GB'?['M','T','W','T','F','S','S']:['L','M','M','J','V','S','D']).map(x=>`<small>${x}</small>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:count},(_,i)=>{let date=month+'-'+String(i+1).padStart(2,'0');return `<button class="${date===selected?'chosen':''}" onclick="selected='${date}';render()">${i+1}${eventsOn(date).length?' •':''}</button>`}).join('')}</div></section><h3>${selected}</h3>${eventCards(selected)}`}
const v3render=render;render=function(){db.events??=[];v3render();if(page==='Explorations')calendar();if(page==='Sanctuaire'){let hero=$('app').querySelector('.hero');hero.insertAdjacentHTML('afterend',`<h3 data-arc-l10n>Explorations du jour</h3>${eventCards(today())}<details><summary data-arc-l10n>Demain</summary>${eventCards(plus(today(),1))}</details>`)}if(page==='Personnage')$('app').querySelector('.hero').insertAdjacentHTML('beforeend',`<p class="gold">${rank()}</p>`)};
const v3add=addMenu;addMenu=function(){v3add();$('app').querySelector('section').insertAdjacentHTML('afterbegin','<p><button onclick="eventForm()" data-arc-l10n>Nouvelle exploration</button></p>')};
function minutesOf(time){const [h,m]=time.split(':').map(Number);return h*60+m}
function oracleWindow(date,minute){
  let limit=Infinity;
  // A preparation can start the previous day, so include tomorrow's events.
  for(const [d,offset] of [[date,0],[plus(date,1),1440]]){
    for(const e of eventsOn(d)){
      if(e.done.includes(d))continue;
      const start=minutesOf(e.start)+offset, end=minutesOf(e.end)+offset;
      const prepare=start-e.prep-e.travel;
      if(minute>=prepare&&minute<end){
        return {message:minute<start?arcTr('C’est le moment de te préparer ou de te déplacer pour ton exploration.'):arcTr('Une exploration est en cours. Reviens après sa fin.')};
      }
      if(prepare>minute)limit=Math.min(limit,prepare-minute);
    }
  }
  return {limit};
}
suggest=function(){
  const now=new Date(),date=today(), minute=now.getHours()*60+now.getMinutes();
  const window=oracleWindow(date,minute);
  if(window.message){$('suggestion').textContent=window.message;return}
  const entered=+$('minutes').value;
  if(!Number.isFinite(entered)||entered<1){$('suggestion').textContent=arcTr('Indique au moins une minute disponible.');return}
  const minutes=Math.min(entered,window.limit);
  const tasks=db.tasks.filter(t=>available(t)&&t.effort<=+$('energy').value&&t.minutes<=minutes&&(db.rest!==date||t.priority===3))
    .sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due));
  $('suggestion').innerHTML=tasks.length?cards([tasks[suggestionIndex++%tasks.length]]):'<p data-arc-l10n>Aucune quête adaptée. Une pause est aussi une option.</p>';
};
function rankIndex(n=level().n){return ranks.findLastIndex(r=>r[0]<=n)}
function rankPortrait(i=rankIndex()){return `<span class="rankportrait portrait-shell"><img src="${embedded['rank'+i]}" alt="${esc(ranks[i][1])}"></span>`}
avatar=function(){return rankPortrait()};
function renameHero(){let n=prompt(arcTr('Nom du personnage'),db.avatar.name);if(n?.trim()){db.avatar.name=n.trim();save();render()}}
function nextRank(){let r=ranks[rankIndex()+1];return r?`${arcTr("Prochain rang : ")}${esc(r[1])}${arcTr(" · niveau ")}${r[0]}`:arcTr('Rang suprême atteint · progression illimitée')}
profile=function(){let n=level().n,i=rankIndex();$('app').innerHTML=`<h2 data-arc-l10n>Personnage</h2><section class="hero">${avatar()}<h3>${esc(db.avatar.name)} · ${arcTr('Niveau')} ${n}</h3><progress max="${level().need}" value="${level().current}"></progress><p>${db.xp} XP · ${level().current}/${level().need} XP vers le prochain niveau</p><p>${nextRank()}</p><button onclick="renameHero()" data-arc-l10n>Renommer</button></section><h3 data-arc-l10n>Progression des rangs</h3><div class="rankgrid">${ranks.map((r,j)=>`<article class="${j===i?'currentrank':''}">${j<=i?rankPortrait(j):'<div class="ranklocked">🔒</div>'}<strong>${esc(r[1])}</strong><small>${arcTr('Niveau')} ${r[0]} · ${arcTr(j===i?'Actuel':j<i?'Atteint':'Verrouillé')}</small></article>`).join('')}</div><h3 data-arc-l10n>Compétences</h3>${[...cats,'Exploration'].map(c=>`<article>${arcTr(c)} · ${db.log.filter(x=>x.cat===c).reduce((s,x)=>s+x.xp,0)} XP</article>`).join('')}`};
const render6=render;render=function(){if(page==='Échoppe')page='Personnage';render6();if(page==='Sanctuaire')$('app').querySelector('.hero')?.insertAdjacentHTML('beforeend',`<p>${esc(rank())} · ${nextRank()}</p>`)};
const saveBase=save;let seenRank=rankIndex();save=function(options){if(!saveBase(options))return false;let i=rankIndex();if(i>seenRank){let d=document.createElement('dialog');d.innerHTML=`<h2 data-arc-l10n>Nouveau rang !</h2>${rankPortrait(i)}<h3>${esc(ranks[i][1])}</h3><p data-arc-l10n>Ton avatar a évolué.</p><button data-arc-l10n>Continuer</button>`;document.body.append(d);d.querySelector('button').onclick=()=>{d.close();d.remove()};d.showModal()}seenRank=i;return true};
const render7=render;render=function(){let i=rankIndex();document.documentElement.style.setProperty('--scene',`url("${new URL(embedded['bg'+[1,20,50,150,300].findLastIndex(n=>n<=level().n)],document.baseURI).href}")`);render7();if(page==='Personnage'&&arcUniverse.key!=='dark'){const hero=$('app').querySelector('.hero'),rankLabel=hero?.querySelector(':scope > p.gold'),heading=hero?.querySelector('h3');if(rankLabel&&heading){rankLabel.classList.add('arc-current-rank');heading.after(rankLabel)}}const current=page==='Campagnes'?'Quêtes':page==='Concentration'?'Sanctuaire':page;
  $('nav').innerHTML=['Sanctuaire','Quêtes','Rituels','Personnage','Chroniques','Explorations']
    .map(p=>`<button ${p===current?'class="active" aria-current="page"':''} onclick="go('${p}')">${arcTr(p)}</button>`).join('');
};

if(arcUniverse.ranks) ranks.forEach((r,i)=>r[1]=(window.arcLang==="en"?arcUniverse.ranksEn?.[i]:null)||arcUniverse.ranks[i]);
document.querySelector('header small').textContent=arcTr('Chaque action est une quête.')+' · '+((window.arcLang==='en'&&arcUniverse.nameEn)||arcUniverse.name);
const baseProfile=profile;profile=function(){baseProfile();$('app').querySelector('.hero').insertAdjacentHTML('beforeend',"<label class=\"arc-language\"><span data-arc-l10n>Langue de l’interface</span><select id=\"arcLanguage\" aria-label=\"Langue de l’interface\"><option value=\"fr\">Français</option><option value=\"en\">English</option></select></label>");$('arcLanguage').value=window.arcLang;$('app').querySelector('.hero').insertAdjacentHTML('beforeend','<button onclick="characterPicker(true)" data-arc-l10n>Changer de personnage</button>')};
savedState=snapshot(db);
// The relay never receives task names, identifiers, notes or any schedule without user opt-in.
window.ArcanumReminderCandidates=()=>{
  const date=today(),now=Date.now(),rituals=new Set(),quests=new Set(),explorations=new Set(),alarms=[];
  const horizon=plus(date,35);
  function addRitual(t,d){
    if(!isTime(t.time))return;
    const at=new Date(d+'T'+t.time+':00').getTime();
    if(Number.isFinite(at)){rituals.add(at);alarms.push({kind:'ritual',id:t.id,at,name:t.name})}
  }
  for(const t of db.tasks){
    if(t.done||t.paused||t.mode==='free'||!validDate(t.due)||
       (t.project&&db.projects.find(p=>p.id===t.project)?.status!=='active'))continue;
    if(!ritual(t)){
      if(isTime(t.time)){
        const at=new Date(t.due+'T'+t.time+':00').getTime();
        if(Number.isFinite(at)){quests.add(at);alarms.push({kind:'quest',id:t.id,at,name:t.name})}
      }
      continue
    }
    if(t.mode!=='fixed'||!Number.isInteger(t.freq)||t.freq<1){if(t.due>=date)addRitual(t,t.due);continue}
    if(t.due>=date&&t.due<=horizon)addRitual(t,t.due);
    let anchor=t.cadenceDue||t.due;
    const days=Math.max(0,Math.floor((Date.parse(date)-Date.parse(anchor))/86400000));
    let d=plus(anchor,Math.max(1,Math.ceil(days/t.freq))*t.freq);
    while(d<=horizon){if(d>=date&&d!==t.due)addRitual(t,d);d=plus(d,t.freq)}
  }
  for(let n=0;n<=35;n++){
    const d=plus(date,n);
    for(const e of eventsOn(d)){
      if(e.done.includes(d))continue;
      const at=eventStart(e,d)-(e.prep+e.travel)*60000;
      if(Number.isFinite(at)&&at>=now-300000){explorations.add(at);alarms.push({kind:'exploration',id:e.id,at,name:e.name})}
    }
  }
  const f=db.focus,end=f?.started+f?.limit-f?.elapsed;
  return {ritual:[...rituals],quest:[...quests].sort(),alarms,
    exploration:[...explorations].sort((a,b)=>a-b),focus:f?.running&&f.limit>0&&end>now?[end]:[]};
};
window.ArcanumInboxHost={
  addTasks(items){
    if(!Array.isArray(items))throw TypeError('Lot de quêtes invalide.');
    for(const item of items)if(!item||!isText(item.id)||!isText(item.title)||
       (item.due!=null&&item.due!==''&&!validDate(item.due))||
       (item.minutes!=null&&(!Number.isInteger(item.minutes)||item.minutes<1||item.minutes>1440)))throw TypeError('Quête entrante invalide.');
    const known=new Set([...db.inboxIds,...db.tasks.map(t=>t.inboxId).filter(isString)]);
    const added=[];
    for(const item of items){
      if(known.has(item.id))continue;
      known.add(item.id);
      added.push({id:uid(),inboxId:item.id,name:item.title.trim(),due:item.due||today(),minutes:item.minutes??15,
        cat:cats.includes(item.category)?item.category:'Administration',effort:2,priority:2,freq:0,done:false});
    }
    if(added.length){
      db.tasks.push(...added);db.inboxIds=[...known];
      if(!save())throw Error('Les quêtes entrantes n’ont pas été enregistrées.');
      render();
    }
    return {imported:added.length,skipped:items.length-added.length};
  }
};

// V1.4: a compact daily view. No new persistence schema.
function dailyPlan(tasks,events,now,rest=false,energy=3,minutes=60){
  const max=now+minutes*60000;
  const blocking=events.filter(x=>!x.done&&x.prepare<=now&&now<x.end);
  const next=events.filter(x=>!x.done&&x.prepare>now).sort((a,b)=>a.prepare-b.prepare)[0];
  const cutoff=Math.min(max,next?.prepare??Infinity);
  const eligible=tasks.filter(x=>x.available&&(!rest||x.priority===3)&&x.effort<=energy&&now+x.minutes*60000<=cutoff);
  eligible.sort((a,b)=>b.priority-a.priority||a.due.localeCompare(b.due)||a.minutes-b.minutes||a.id-b.id);
  const nowTasks=blocking.length?[]:eligible.slice(0,3);
  const ids=new Set(nowTasks.map(t=>t.id));
  const later=tasks.filter(x=>!ids.has(x.id));
  const timeline=[...events.flatMap(e=>[
    ...(e.prepare<e.start?[{id:e.id,key:'prepare',at:e.prepare,end:e.start,name:e.name,done:e.done,date:e.date}]:[]),
    {id:e.id,key:'event',at:e.start,end:e.end,name:e.name,done:e.done,date:e.date}
  ]),...tasks.filter(t=>Number.isFinite(t.at)).map(t=>({id:t.id,key:'task',at:t.at,end:t.at+t.minutes*60000,name:t.name,done:false,date:t.due}))].sort((a,b)=>a.at-b.at||a.end-b.end);
  for(const x of timeline)x.conflict=!x.done&&timeline.some(y=>y!==x&&!y.done&&!(y.id===x.id&&x.key!=='task'&&y.key!=='task')&&y.at<x.end&&x.at<y.end);
  return {nowTasks,later,timeline,blocking,next};
}
let sanctuaryEnergy=3,sanctuaryMinutes=60;
function quickTaskForm(){
  $('app').innerHTML='<h2 data-arc-l10n>Ajout rapide</h2><form id="quickForm"><label data-arc-l10n>Nom de la qu\u00eate<input name="name" required maxlength="200" autocomplete="off"></label><p class="muted" data-arc-l10n>Aujourd\u2019hui, 15 minutes. Tous les d\u00e9tails restent modifiables.</p><button data-arc-l10n>Ajouter</button> <button type="button" class="secondary" onclick="quickTaskDetails()" data-arc-l10n>Plus de d\u00e9tails</button> <button type="button" class="secondary" onclick="render()" data-arc-l10n>Retour</button></form>';
  const f=$('quickForm');
  f.onsubmit=e=>{e.preventDefault();const name=f.elements.name.value.trim();if(!name){f.elements.name.focus();return}db.tasks.push({id:uid(),name,cat:cats[0],minutes:15,effort:2,priority:2,due:today(),time:'',freq:0,done:false});if(save())go('Sanctuaire');};
  f.elements.name.focus();
}
function quickTaskDetails(){
  const name=$('quickForm')?.elements.name.value||'';
  taskForm('task');$('f').elements.name.value=name;
}
function dailyClock(ms){return new Date(ms).toLocaleTimeString(arcLocale(),{hour:'2-digit',minute:'2-digit'})}
function sanctuaryData(){
  const date=today(),tomorrow=plus(date,1),start=new Date(date+'T00:00').getTime(),finish=new Date(tomorrow+'T00:00').getTime();
  const tasks=db.tasks.filter(t=>!t.done&&!t.paused&&(!t.project||db.projects.find(p=>p.id===t.project)?.status==='active')&&(t.mode==='free'||t.due<=date)).map(t=>({...t,available:available(t),at:t.mode!=='free'&&t.due===date&&isTime(t.time)?new Date(date+'T'+t.time).getTime():NaN}));
  const events=[date,tomorrow].flatMap(d=>eventsOn(d).map(e=>{const start=eventStart(e,d);return {id:e.id,name:e.name,date:d,prepare:start-(e.prep+e.travel)*60000,start,end:new Date(d+'T'+e.end).getTime(),done:e.done.includes(d)}})).filter(e=>e.prepare<finish&&e.end>start);
  return {date,start,finish,tasks,events,plan:dailyPlan(tasks,events,Date.now(),db.rest===date,sanctuaryEnergy,sanctuaryMinutes)};
}
function dailyTaskCard(t){return '<article class="quest daily-card"><div class="line"><strong>'+esc(t.name)+'</strong><span>'+t.minutes+' min</span></div><small>'+esc(arcTr(t.cat))+(t.due<today()&&t.mode!=='free'?arcTr(' \u00b7 En retard'):'')+'</small><div class="line actions"><button onclick="complete('+t.id+')" data-arc-l10n>Valider</button><button class="secondary" onclick="openConcentration('+t.id+')">Focus</button><button class="secondary" onclick="editTask('+t.id+')" data-arc-l10n>Modifier</button></div></article>'}
// V1.5.1: date-only dashboard, recommendations belong to the Oracle.
function sanctuaryTasksForDate(tasks,projects,date){
  return tasks.filter(t=>!t.done&&!t.paused&&t.mode!=='free'&&t.due===date&&(!t.project||projects.some(p=>p.id===t.project&&p.status==='active')))
    .sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||b.priority-a.priority||a.id-b.id);
}
function sanctuaryEntriesForDate(tasks,projects,events,date){
  const entries=sanctuaryTasksForDate(tasks,projects,date).map(t=>({type:t.freq?'ritual':'quest',time:t.time||'',item:t}));
  for(const e of events)entries.push({type:'event',time:e.start,item:e});
  return entries.sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||a.item.id-b.item.id);
}
function renderSanctuary(){
  const date=today(), entries=sanctuaryEntriesForDate(db.tasks,db.projects,eventsOn(date),date);
  const hero=$('app').querySelector('.hero'); if(!hero)return;
  while(hero.nextSibling)hero.nextSibling.remove();
  const dayLabel=new Date(date+'T12:00:00').toLocaleDateString(arcLocale(),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const conflicts=new Set(sanctuaryData().plan.timeline.filter(x=>x.conflict).map(x=>(x.key==='task'?'task':'event')+':'+x.id));
  const renderEntry=x=>{
    const type=arcTr(x.type==='ritual'?'Rituel':x.type==='event'?'Exploration':'Qu\u00eate');
    const label=(x.time?esc(x.time):arcTr('Sans horaire'))+' \u00b7 '+type+(conflicts.has((x.type==='event'?'event':'task')+':'+x.item.id)?' \u00b7 '+arcTr('Chevauchement'):'');
    return '<div class="daily-entry"><h4>'+label+'</h4>'+(x.type==='event'?eventCards(date,[x.item]):cards([x.item]))+'</div>';
  };
  hero.insertAdjacentHTML('afterend',
    '<div class="line"><button class="wide" onclick="quickTaskForm()" data-arc-l10n>+ Qu\u00eate rapide</button><button class="secondary" onclick="oracle()" data-arc-l10n>Oracle</button></div>'+
    '<section class="daily-panel"><h3 data-arc-l10n>L\u2019Ordre du jour</h3><p class="muted">'+esc(dayLabel)+'</p>'+
    (entries.length?entries.map(renderEntry).join(''):'<p class="muted" data-arc-l10n>Rien de programm\u00e9 aujourd\u2019hui.</p>')+'</section>'+
    '<div class="line"><button onclick="projects()" data-arc-l10n>Campagnes</button><button onclick="openConcentration()">Focus</button><button class="secondary" onclick="window.ArcanumNotifications.show()" data-arc-l10n>Alarmes</button></div>');
  hero.insertAdjacentHTML('beforeend','<small id="alarmStatusBadge" role="status"></small><small class="muted" style="display:block">V1.5.1</small>');
  window.ArcanumNotifications?.updateStatusBadge?.();
}
oracle=function(){
  const {date,plan}=sanctuaryData();
  const next=plan.next;
  const eventStatus=plan.blocking.length?'<p role="status"><strong data-arc-l10n>Exploration en cours ou pr\u00e9paration :</strong> '+esc(plan.blocking[0].name)+'</p>':next?'<p role="status"><span data-arc-l10n>Prochaine pr\u00e9paration :</span> <strong>'+dailyClock(next.prepare)+'</strong> \u00b7 '+esc(next.name)+'</p>':'<p class="muted" data-arc-l10n>Aucune autre exploration aujourd\u2019hui.</p>';
  const nowCards=plan.nowTasks.map(dailyTaskCard).join('')||'<p class="muted">'+arcTr(plan.blocking.length?'Garde ce cr\u00e9neau pour ton exploration.':'Aucune qu\u00eate adapt\u00e9e pour le moment. Une pause est aussi possible.')+'</p>';
  $('app').innerHTML='<h2 data-arc-l10n>Oracle</h2><section class="daily-panel"><h3 data-arc-l10n>Maintenant</h3>'+eventStatus+
    '<div class="daily-filters"><label data-arc-l10n>\u00c9nergie<select id="dayEnergy"><option value="1" data-arc-l10n>Faible</option><option value="2" data-arc-l10n>Mod\u00e9r\u00e9e</option><option value="3" data-arc-l10n>Forte</option></select></label>'+
    '<label data-arc-l10n>Temps disponible<select id="dayMinutes"><option value="10">10 min</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">1 h</option><option value="120">2 h</option></select></label></div>'+nowCards+'</section>'+
    '<details class="daily-panel"><summary>'+arcTr('Plus tard / autres actions')+' ('+plan.later.length+')</summary>'+cards(plan.later)+'</details>'+
    '<button class="secondary" onclick="toggleOracleRest()">'+arcTr(db.rest===date?'Reprendre les suggestions':'Jour de repos')+'</button> <button class="secondary" onclick="go(\'Sanctuaire\')" data-arc-l10n>Retour</button>';
  $('dayEnergy').value=String(sanctuaryEnergy);$('dayMinutes').value=String(sanctuaryMinutes);
  $('dayEnergy').onchange=e=>{sanctuaryEnergy=+e.target.value;oracle()};
  $('dayMinutes').onchange=e=>{sanctuaryMinutes=+e.target.value;oracle()};
};
function toggleOracleRest(){db.rest=db.rest===today()?'':today();save();oracle()}
const renderDailyBase=render;
render=function(){renderDailyBase();if(page==='Sanctuaire')renderSanctuary()};
 
render();
