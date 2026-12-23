/* Arcanum organisation / développement personnel. Données locales uniquement. */
(() => {
  const tr=(fr,en)=>window.arcLang==='en'?en:fr;
  function nativeExport(filename,content,mime='application/json'){if(window.ArcanumAndroid){window.ArcanumAndroid.exportFile(filename,content,mime);return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:mime}));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
  function ensure(){db.moods??=[];db.inboxLocal??=[];db.reflections??=[];db.companion??={enabled:true,name:'Edualc',animated:true};db.companion.animated??=true;db.domains??=[];db.durations??=[]}
  function active(t){return !t.done&&!t.paused&&t.mode!=='free'&&(!t.project||db.projects.find(p=>p.id===t.project)?.status==='active')}
  const emojis=['⛈️','🌧️','☁️','🌤️','☀️'];
  function moodWords(){return [tr('Très difficile','Very difficult'),tr('Difficile','Difficult'),tr('Mitigée','Mixed'),tr('Sereine','Calm'),tr('Très positive','Very positive')]}
  function moodForm(date=today()){
    ensure();const old=db.moods.find(x=>x.date===date);
    $('app').innerHTML='<h2>'+tr('Météo des humeurs','Mood weather')+'</h2><section><p class="muted">'+tr('Comment te sens-tu ? Un mot suffit. Aucun objectif à atteindre.','How do you feel? One word is enough. Nothing to achieve.')+'</p><form id="moodform"><label>'+tr('Date','Date')+'<input type="date" name="date" required max="'+today()+'" value="'+esc(date)+'"></label><fieldset class="mood-options"><legend>'+tr('Ton humeur','Your mood')+'</legend>'+emojis.map((x,i)=>'<label><input type="radio" name="mood" required value="'+(i+1)+'" '+(old?.mood===i+1?'checked':'')+'><span>'+x+'<small>'+moodWords()[i]+'</small></span></label>').join('')+'</fieldset><label>'+tr('Énergie (facultatif)','Energy (optional)')+'<select name="energy">'+scale(old?.energy)+'</select></label><label>'+tr('Stress (facultatif)','Stress (optional)')+'<select name="stress">'+scale(old?.stress)+'</select></label><label>'+tr('Activité ou contexte (facultatif)','Activity or context (optional)')+'<input name="activity" maxlength="160" value="'+esc(old?.activity||'')+'"></label><label>'+tr('Ce qui a joué sur ta journée (facultatif)','What affected your day (optional)')+'<textarea name="note" maxlength="1800">'+esc(old?.note||'')+'</textarea></label><button>'+tr('Enregistrer','Save')+'</button> <button type="button" class="secondary" onclick="go(\'Sanctuaire\')">'+tr('Passer','Skip')+'</button></form></section>';
    const f=$('moodform');f.elements.date.onchange=()=>moodForm(f.elements.date.value);
    f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));if(!validDate(d.date)||d.date>today()||!['1','2','3','4','5'].includes(d.mood))return;const entry={date:d.date,mood:+d.mood,energy:d.energy?+d.energy:null,stress:d.stress?+d.stress:null,note:d.note.trim(),activity:d.activity.trim()};db.moods=db.moods.filter(x=>x.date!==d.date);db.moods.push(entry);if(save())go('Chroniques')};
  }
  function scale(v){return ['<option value="">'+tr('Non renseigné','Not recorded')+'</option>',...Array.from({length:5},(_,i)=>'<option value="'+(i+1)+'" '+(v===i+1?'selected':'')+'>'+(i+1)+'</option>')].join('')}
  function selectDays(n){const cut=plus(today(),1-n);return db.moods.filter(x=>x.date>=cut&&x.date<=today()).sort((a,b)=>a.date.localeCompare(b.date))}
  function moodSummary(n=30){ensure();const es=selectDays(n),counts=Array(5).fill(0);for(const x of es)counts[x.mood-1]++;const scored=k=>es.filter(x=>Number.isInteger(x[k]));return {entries:es,counts,energy:scored('energy'),stress:scored('stress')}}
  function moodReport(n=30){
    const o=moodSummary(n),period=tr('Période','Period')+' : '+plus(today(),1-n)+' → '+today();
    $('app').innerHTML='<h2>'+tr('Bilan psychologique personnel','Personal wellbeing summary')+'</h2><section><p class="muted">'+tr('Journal descriptif privé, sans interprétation médicale. Seules les journées renseignées sont comptées.','Private descriptive journal; no medical interpretation. Only recorded days are counted.')+'</p><div class="line"><button onclick="arcMoodReport(7)">7 '+tr('jours','days')+'</button> <button onclick="arcMoodReport(30)">30 '+tr('jours','days')+'</button> <button onclick="arcMoodReport(90)">90 '+tr('jours','days')+'</button></div><h3>'+period+'</h3><p>'+o.entries.length+' / '+n+' '+tr('jours renseignés','days recorded')+'</p>'+o.counts.map((v,i)=>'<div class="mood-bar"><span>'+emojis[i]+' '+moodWords()[i]+'</span><progress max="'+Math.max(1,o.entries.length)+'" value="'+v+'"></progress><strong>'+v+'</strong></div>').join('')+'<p>'+tr('Énergie moyenne renseignée','Mean recorded energy')+': '+average(o.energy,'energy')+' · '+tr('Stress moyen renseigné','Mean recorded stress')+': '+average(o.stress,'stress')+'</p><p><button onclick="arcMoodExport('+n+',false)">'+tr('Exporter sans notes','Export without notes')+'</button> <button class="secondary" onclick="arcMoodExport('+n+',true)">'+tr('Avec notes (.txt)','With notes (.txt)')+'</button></p></section><h3>'+tr('Journal','Journal')+'</h3>'+[...o.entries].reverse().map(x=>'<article><div class="line"><strong>'+x.date+'</strong><span>'+emojis[x.mood-1]+' '+moodWords()[x.mood-1]+'</span></div><small>'+tr('Énergie','Energy')+' : '+(x.energy??'—')+' · '+tr('Stress','Stress')+' : '+(x.stress??'—')+'</small><p style="white-space:pre-wrap">'+esc(x.activity||'')+'</p><p style="white-space:pre-wrap">'+esc(x.note)+'</p><button class="secondary" onclick="arcMoodForm(\''+x.date+'\')">'+tr('Modifier','Edit')+'</button> <button class="secondary" onclick="arcMoodDelete(\''+x.date+'\','+n+')">'+tr('Supprimer','Delete')+'</button></article>').join('')+'<button onclick="arcMoodForm()">'+tr('Noter mon humeur','Record my mood')+'</button> <button class="secondary" onclick="go(\'Chroniques\')">'+tr('Retour','Back')+'</button>';
  }
  function average(items,k){return items.length?(items.reduce((a,x)=>a+x[k],0)/items.length).toFixed(1)+'/5 ('+items.length+')':'—'}
  function moodDelete(date,n){if(confirm(tr('Supprimer cette entrée personnelle ?','Delete this private entry?'))){db.moods=db.moods.filter(x=>x.date!==date);if(save())moodReport(n)}}
  function moodExport(n,includeNotes=true){const o=moodSummary(n);let t=tr('BILAN PSYCHOLOGIQUE PERSONNEL','PERSONAL WELLBEING SUMMARY')+'\n'+plus(today(),1-n)+' → '+today()+'\n'+tr('Auto-observations uniquement. Ce document ne constitue pas un diagnostic ni une évaluation clinique.','Self-reported observations only. Not a diagnosis or clinical evaluation.')+'\n'+o.entries.length+'/'+n+' '+tr('jours renseignés','days recorded')+'\n\n';t+=o.counts.map((v,i)=>moodWords()[i]+': '+v).join('\n')+'\n'+tr('Énergie moyenne','Mean energy')+': '+average(o.energy,'energy')+'\n'+tr('Stress moyen','Mean stress')+': '+average(o.stress,'stress')+'\n\n'+o.entries.map(x=>x.date+' | '+moodWords()[x.mood-1]+' | '+tr('Énergie','Energy')+' '+(x.energy??'—')+' | '+tr('Stress','Stress')+' '+(x.stress??'—')+(includeNotes?'\n'+(x.activity||'')+'\n'+x.note:'')).join('\n\n');nativeExport('Arcanum-bilan-'+today()+'.txt',t,'text/plain')}
  function inbox(){
    ensure();$('app').innerHTML='<h2>'+tr('Boîte à idées','Capture inbox')+'</h2><section><p class="muted">'+tr('Dépose ici ce qui te passe par la tête. Tu décideras plus tard de la date, sans créer d’échéance artificielle.','Capture thoughts now. Decide when later, without fake deadlines.')+'</p><form id="capture"><label>'+tr('À retenir','Remember')+'<input name="name" required maxlength="200" autocomplete="off"></label><button>'+tr('Capturer','Capture')+'</button></form></section>'+db.inboxLocal.map(x=>'<article><strong>'+esc(x.name)+'</strong><div class="line"><button onclick="arcPlanCapture('+x.id+')">'+tr('Planifier','Plan')+'</button><button class="secondary" onclick="arcCaptureNote('+x.id+')">'+tr('Grimoire','Journal')+'</button><button class="secondary" onclick="arcCaptureDelete('+x.id+')">'+tr('Retirer','Remove')+'</button></div></article>').join('')+'<button class="secondary" onclick="go(\'Sanctuaire\')">'+tr('Retour','Back')+'</button>';
    const f=$('capture');f.onsubmit=e=>{e.preventDefault();let name=f.elements.name.value.trim();if(name){db.inboxLocal.push({id:uid(),name});if(save())inbox()}};f.elements.name.focus()
  }
  function planCapture(id){const x=db.inboxLocal.find(x=>x.id===id);if(!x)return;taskForm('task');const f=$('f');f.elements.name.value=x.name;const submit=f.onsubmit;f.onsubmit=e=>{const before=db.tasks.length;submit.call(f,e);if(db.tasks.length>before){db.inboxLocal=db.inboxLocal.filter(x=>x.id!==id);save();}}}
  function noteCapture(id){const x=db.inboxLocal.find(x=>x.id===id);if(!x)return;db.notes.push({id:uid(),text:x.name,date:today()});db.inboxLocal=db.inboxLocal.filter(x=>x.id!==id);if(save())inbox()}
  function deleteCapture(id){if(confirm(tr('Retirer cette idée ?','Remove this idea?'))){db.inboxLocal=db.inboxLocal.filter(x=>x.id!==id);if(save())inbox()}}
  function replan(id,date){const t=db.tasks.find(x=>x.id===id);if(!t||!validDate(date)||date<today())return;if(t.mode==='fixed'&&t.freq)t.cadenceDue??=t.due;t.due=date;if(save())review()}
  function review(){
    ensure();const due=db.tasks.filter(t=>active(t)&&t.due<=today()).sort((a,b)=>a.due.localeCompare(b.due)||b.priority-a.priority);
    $('app').innerHTML='<h2>'+tr('Réorganisation de la journée','Replan the day')+'</h2><section><p>'+tr('Ce qui n’a pas été fait reste disponible. Pas de malus, pas de culpabilité. Choisis juste le prochain moment réaliste.','Unfinished things stay available. No penalty or guilt. Pick a realistic next time.')+'</p></section>'+due.map(t=>'<article><strong>'+esc(t.name)+'</strong><small> · '+esc(t.due)+'</small><div class="line"><button onclick="arcReplan('+t.id+',\''+plus(today(),1)+'\')">'+tr('Demain','Tomorrow')+'</button><button class="secondary" onclick="editTask('+t.id+')">'+tr('Choisir la date','Choose date')+'</button><button class="secondary" onclick="arcStartTiny('+t.id+')">'+tr('5 min','5 min')+'</button></div></article>').join('')+'<button onclick="arcReflection()">'+tr('Clore ma journée','Close my day')+'</button> <button class="secondary" onclick="go(\'Sanctuaire\')">'+tr('Retour','Back')+'</button>';
  }
  function startTiny(id){openConcentration(id);const f=$('focusMinutes');if(f){f.value=5;beginFocus()}}
  function reflection(){
    ensure();let old=db.reflections.find(x=>x.date===today())||{};
    $('app').innerHTML='<h2>'+tr('Clore la journée','Close the day')+'</h2><section><form id="reflection"><p class="muted">'+tr('Deux questions si tu le souhaites, sans notation ni obligation.','Two optional questions; no scoring or obligation.')+'</p><label>'+tr('Qu’est-ce qui a aidé aujourd’hui ?','What helped today?')+'<textarea name="help" maxlength="800">'+esc(old.help||'')+'</textarea></label><label>'+tr('Quel petit pas sera possible demain ?','What small step could be possible tomorrow?')+'<textarea name="next" maxlength="800">'+esc(old.next||'')+'</textarea></label><button>'+tr('Enregistrer','Save')+'</button> <button class="secondary" type="button" onclick="go(\'Sanctuaire\')">'+tr('Passer','Skip')+'</button></form></section>';
    $('reflection').onsubmit=e=>{e.preventDefault();let d=Object.fromEntries(new FormData(e.target));db.reflections=db.reflections.filter(x=>x.date!==today());if(d.help.trim()||d.next.trim())db.reflections.push({date:today(),help:d.help.trim(),next:d.next.trim()});if(save())go('Chroniques')}
  }
  function occurs(t,d){if(!active(t))return false;if(t.due===d)return true;if(t.mode!=='fixed'||!t.freq||d<t.due)return false;const anchor=t.cadenceDue||t.due;const diff=Math.round((Date.parse(d)-Date.parse(anchor))/86400000);return diff>0&&diff%t.freq===0;}
  function weekly(){
    const days=Array.from({length:7},(_,i)=>plus(today(),i));
    const groups=days.map(d=>({d,t:db.tasks.filter(x=>occurs(x,d)),e:eventsOn(d).filter(x=>!x.done.includes(d))}));
    $('app').innerHTML='<h2>'+tr('Les sept prochains jours','Next seven days')+'</h2>'+groups.map(g=>'<section><h3>'+esc(g.d)+'</h3>'+g.e.map(e=>'<article><strong>'+esc(e.start)+' · '+esc(e.name)+'</strong><small>'+tr('Exploration','Event')+'</small><button class="secondary" onclick="eventForm('+e.id+')">'+tr('Voir','View')+'</button></article>').join('')+g.t.map(t=>'<article><strong>'+esc(t.time||'—')+' · '+esc(t.name)+'</strong> <button class="secondary" onclick="editTask('+t.id+')">'+tr('Voir','View')+'</button></article>').join('')+(!g.e.length&&!g.t.length?'<p class="muted">'+tr('Rien de programmé','Nothing scheduled')+'</p>':'')+'</section>').join('')+'<button class="secondary" onclick="go(\'Sanctuaire\')">'+tr('Retour','Back')+'</button>';
  }
  function scheduleDetails(arr){
    const now=Date.now(),horizon=plus(today(),35);
    function push(kind,id,name,at){if(!Number.isFinite(at))return;const base=kind+':'+id,key=base+':'+at;if(!arr.some(j=>j.key===key))arr.push({kind,id,name,at,base,key})}
    for(const t of db.tasks){
      if(!active(t)||!isTime(t.time)||!validDate(t.due))continue;
      if(t.due>horizon)push(ritual(t)?'ritual':'quest',t.id,t.name,new Date(t.due+'T'+t.time).getTime());
      if(t.mode==='fixed'&&t.freq>0){const cand=arr.filter(x=>x.kind==='ritual'&&x.id===t.id&&x.at>now).sort((a,b)=>b.at-a.at)[0];if(cand)cand.repeatDays=t.freq;}
    }
    for(const e of db.events){
      for(const d of [today(),plus(today(),1)])if(eventsOn(d).includes(e)&&!e.done.includes(d))push('exploration',e.id,e.name,eventStart(e,d)-(e.prep+e.travel)*60000);
      if(e.date>horizon&&!e.done.includes(e.date))push('exploration',e.id,e.name,eventStart(e,e.date)-(e.prep+e.travel)*60000);
      const cand=arr.filter(x=>x.kind==='exploration'&&x.id===e.id&&x.at>now).sort((a,b)=>b.at-a.at)[0];
      if(cand&&(e.repeat==='daily'||e.repeat==='weekly'))cand.repeatDays=e.repeat==='daily'?1:7;
      if(cand&&e.repeat==='monthly'){cand.repeat='monthly';cand.prepMs=(e.prep+e.travel)*60000;cand.monthDay=+e.date.slice(8);}
    }
  }

  let singleAction=false;
  const fox='<img class="companion-fox" src="core/edualc.webp" alt="">';
  const COMPANION_STILL='core/edualc.webp',COMPANION_JUMP='core/edualc-saut.webp';
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let celebrationTimer=0,previousCompletions=0;
  function canAnimate(){return !!db.companion.enabled&&db.companion.animated!==false&&!motion.matches}
  function refreshCompanion(){
    ensure();const header=document.querySelector('main > header');if(!header)return;
    const existing=document.getElementById('arcCompanion');
    if(!db.companion.enabled){clearTimeout(celebrationTimer);existing?.remove();header.classList.remove('has-companion');return}
    let b=existing;
    if(!b){b=document.createElement('button');b.type='button';b.id='arcCompanion';b.className='arc-global-companion';const im=document.createElement('img');im.alt='';im.src=COMPANION_STILL;const name=document.createElement('span');b.append(im,name);b.onclick=()=>oracle();header.append(b)}
    header.classList.add('has-companion');
    const displayName=db.companion.name||'Edualc',label=displayName+' · '+tr('Consulter l’Oracle','Open the Oracle');
    b.querySelector('span').textContent=displayName;b.setAttribute('aria-label',label);b.title=label;
    b.classList.toggle('arc-companion-idle',canAnimate()&&!b.classList.contains('arc-companion-jump'));
    if(!canAnimate()){clearTimeout(celebrationTimer);b.classList.remove('arc-companion-idle','arc-companion-jump');b.querySelector('img').setAttribute('src',COMPANION_STILL)}
  }
  function celebrateCompanion(){
    if(!canAnimate())return;const b=document.getElementById('arcCompanion');if(!b)return;
    clearTimeout(celebrationTimer);b.classList.remove('arc-companion-idle');b.classList.add('arc-companion-jump');b.querySelector('img').setAttribute('src',COMPANION_JUMP);
    celebrationTimer=setTimeout(()=>{if(!b.isConnected)return;b.classList.remove('arc-companion-jump');b.querySelector('img').setAttribute('src',COMPANION_STILL);refreshCompanion()},1750);
  }
  function completionCount(){return db.log.filter(x=>x.date===today()&&x.xp>0).length}

  function companionCard(){
    ensure();if(!db.companion.enabled)return '';
    const n=db.log.filter(x=>x.date===today()&&x.xp>0).length;
    const phrase=n>0?tr('Chaque petit pas compte. Prends aussi le temps de souffler.','Every small step matters. Take a breath, too.'):tr('Je reste à tes côtés. Un seul petit pas suffit pour commencer.','I am here with you. One small step is enough to start.');
    return '<section class="companion-card"><div><strong>'+esc(db.companion.name||'Edualc')+'</strong><p>'+phrase+'</p></div></section>';
  }
  function companionSettings(){
    ensure();const section=document.createElement('section');section.innerHTML='<h3>'+tr('Familier','Companion')+'</h3><div class="companion-card">'+fox+'<div><strong>'+esc(db.companion.name||'Edualc')+'</strong><small>'+tr('Le même familier, quel que soit ton univers.','The same companion in every world.')+'</small></div></div><form id="companionForm"><label class="native-check"><input name="enabled" type="checkbox" '+(db.companion.enabled?'checked':'')+'> '+tr('Afficher le familier sur tous les écrans','Show the companion on all screens')+'</label><label class="native-check"><input name="animated" type="checkbox" '+(db.companion.animated!==false?'checked':'')+'> '+tr('Animer le familier','Animate the companion')+'</label><label>'+tr('Nom','Name')+'<input name="name" maxlength="30" value="'+esc(db.companion.name||'Edualc')+'"></label><button>'+tr('Enregistrer','Save')+'</button></form>';
    const h=$('app').querySelector('.hero');h?.after(section);
    section.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.target;db.companion={enabled:f.elements.enabled.checked,name:f.elements.name.value.trim()||'Edualc',animated:f.elements.animated.checked};if(save())render()};
  }
  function toggleSingle(){singleAction=!singleAction;if(singleAction){sanctuaryEnergy=1;sanctuaryMinutes=10}oracle()}
  function focusStep(id,i){const t=db.tasks.find(x=>x.id===id),step=t?.steps?.[i];if(!step||step.done||step.skipped)return;openConcentration(id);if(!$('focusMinutes'))return;$('focusMinutes').value=step.minutes||5;beginFocus();if(db.focus){db.focus.stepIndex=i;db.focus.name=step.name;save();focusView()}}
  function finishStep(){
    const f=db.focus;if(!f||f.stepIndex==null)return;const id=f.id,i=f.stepIndex;finishFocus(false);stepDone(id,i);
  }
  function guidedSteps(id){
    const t=db.tasks.find(x=>x.id===id);if(!t)return;
    const steps=t.steps||[],i=steps.findIndex(x=>!x.done&&!x.skipped),step=steps[i];
    $('app').innerHTML='<h2>'+esc(t.name)+'</h2><section><h3>'+tr('Prochaine étape','Next step')+'</h3>'+(step?'<article><strong>'+esc(step.name)+'</strong><p>'+tr('Action','Step')+' '+(i+1)+' / '+steps.length+' · '+(step.minutes||5)+' min</p><div class="line"><button onclick="arcFocusStep('+id+','+i+')">'+tr('Commencer','Start')+'</button><button onclick="stepDone('+id+','+i+')">'+tr('Valider l’étape','Complete step')+'</button><button class="secondary" onclick="arcSkipStep('+id+','+i+')">'+tr('Passer','Skip')+'</button></div></article>':'<p>'+tr('Les étapes restantes sont terminées ou mises de côté.','Remaining steps are finished or set aside.')+'</p>')+'</section><details><summary>'+tr('Toutes les étapes','All steps')+'</summary>'+steps.map((x,j)=>'<article><strong>'+(x.done?'✓ ':x.skipped?'↷ ':'')+esc(x.name)+'</strong> <small>'+esc(x.minutes||5)+' min</small>'+(x.skipped?'<button class="secondary" onclick="arcUnskipStep('+id+','+j+')">'+tr('Reprendre','Restore')+'</button>':'')+'</article>').join('')+'<form id="guidedStep"><label>'+tr('Nouvelle petite action','New small action')+'<input name="name" required maxlength="200"></label><label>'+tr('Durée facultative (min)','Optional duration (min)')+'<input name="minutes" type="number" min="1" max="180" value="5"></label><button>'+tr('Ajouter','Add')+'</button></form></details><button class="secondary" onclick="render()">'+tr('Retour','Back')+'</button>';
    $('guidedStep').onsubmit=e=>{e.preventDefault();const f=e.target,name=f.elements.name.value.trim();if(!name)return;(t.steps??=[]).push({name,done:false,minutes:+f.elements.minutes.value||5});if(save())guidedSteps(id)}
  }
  function skipStep(id,i){let s=db.tasks.find(x=>x.id===id)?.steps?.[i];if(s&&!s.done){s.skipped=true;if(save())guidedSteps(id)}}
  function unskipStep(id,i){let s=db.tasks.find(x=>x.id===id)?.steps?.[i];if(s){s.skipped=false;if(save())guidedSteps(id)}}
  function addFocusCapture(){
    if(!db.focus||$('focusCapture'))return;
    const box=document.createElement('section');box.innerHTML='<form id="focusCapture"><label>'+tr('Une pensée qui distrait ?','A distracting thought?')+'<input name="name" required maxlength="200" placeholder="'+tr('Noter et revenir au minuteur','Capture and return to timer')+'"></label><button class="secondary">'+tr('Mettre de côté','Set aside')+'</button><small id="focusCaptureStatus" role="status"></small></form>';
    $('app').append(box);box.querySelector('form').onsubmit=e=>{e.preventDefault();ensure();const f=e.target,name=f.elements.name.value.trim();if(name){db.inboxLocal.push({id:uid(),name});if(save()){f.reset();$('focusCaptureStatus').textContent=tr('Noté. Reviens à ton action.','Captured. Return to your task.')}}};
    if(db.focus.stepIndex!=null){const b=[...$('app').querySelectorAll('button')].find(x=>x.getAttribute('onclick')==='finishFocus(true)');if(b){b.setAttribute('onclick','arcFinishStep()');b.textContent=tr('Terminer et valider l’étape','Finish and complete step')}}
  }
  function deadlineField(){
    const f=$('f');if(!f?.elements.due||f.elements.deadline)return;
    const old=f.elements.due.parentElement,first=old.firstChild;if(first?.nodeType===Node.TEXT_NODE)first.textContent=tr('Date prévue','Planned date');
    const label=document.createElement('label');label.innerHTML=tr('Échéance réelle (facultative)','Actual deadline (optional)')+'<input name="deadline" type="date">';old.after(label);
  }

  function quickRitual(){
    const examples=[
      [tr('Vaisselle','Dishes'),10,'daily'],
      [tr('Lessive','Laundry'),15,'weekly'],
      [tr('Ménage','Cleaning'),20,'weekly'],
      [tr('Sortir les poubelles','Take out rubbish'),5,'weekly']
    ];
    $('app').innerHTML='<h2>'+tr('Rituel rapide','Quick ritual')+'</h2><section><p class="muted">'+tr('Une routine simple, à ton rythme. Les modèles ne créent rien tant que tu ne valides pas.','A simple routine at your pace. Templates create nothing until you save.')+'</p><div class="line">'+examples.map((x,j)=>'<button type="button" class="secondary" data-preset="'+j+'">'+esc(x[0])+'</button>').join('')+'</div><form id="quickRitualForm"><label>'+tr('Nom du rituel','Ritual name')+'<input name="name" required maxlength="200" autocomplete="off"></label><label>'+tr('Répétition','Repeat')+'<select name="repeat"><option value="daily">'+tr('Tous les jours','Every day')+'</option><option value="weekly">'+tr('Chaque semaine','Every week')+'</option><option value="custom">'+tr('Tous les X jours','Every X days')+'</option><option value="free">'+tr('Libre, sans calendrier','Free, no schedule')+'</option></select></label><label id="quickInterval" hidden>'+tr('Nombre de jours','Number of days')+'<input name="interval" type="number" min="1" max="365" value="2" inputmode="numeric"></label><label id="quickHour">'+tr('Heure (facultative)','Time (optional)')+'<input name="time" type="time"></label><details><summary>'+tr('Détails (facultatifs)','Details (optional)')+'</summary><label>'+tr('À partir du','Starting on')+'<input name="date" type="date" required value="'+today()+'"></label><label>'+tr('Calendrier','Recurrence')+'<select name="mode"><option value="fixed">'+tr('Calendrier fixe','Fixed calendar')+'</option><option value="rolling">'+tr('Depuis la réalisation','From completion')+'</option></select></label><label>'+tr('Durée (min)','Duration (min)')+'<input type="number" name="minutes" min="1" max="1440" value="15"></label></details><button>'+tr('Créer le rituel','Create ritual')+'</button> <button type="button" class="secondary" onclick="go(\'Rituels\')">'+tr('Annuler','Cancel')+'</button></form></section>';
    const f=$('quickRitualForm'),refresh=()=>{$('quickInterval').hidden=f.elements.repeat.value!=='custom';$('quickHour').hidden=f.elements.repeat.value==='free'};
    f.elements.repeat.onchange=refresh;refresh();
    for(const b of $('app').querySelectorAll('[data-preset]'))b.onclick=()=>{const [name,n,repeat]=examples[+b.dataset.preset];f.elements.name.value=name;f.elements.minutes.value=n;f.elements.repeat.value=repeat;refresh()};
    f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f)),name=d.name.trim();if(!name||!validDate(d.date))return;const freq=d.repeat==='daily'?1:d.repeat==='weekly'?7:d.repeat==='custom'?+d.interval:0;if(d.repeat!=='free'&&(!Number.isInteger(freq)||freq<1||freq>365))return;db.tasks.push({id:uid(),name,cat:cats[0],minutes:+d.minutes||15,effort:1,priority:2,due:d.date,time:d.repeat==='free'?'':d.time,freq,mode:d.repeat==='free'?'free':d.mode,done:false});if(save())go('Rituels')};
  }

  let baseDomains=[];
  function domainLabel(x){return x==='Famille'?tr('Famille','Family'):x==='Personnel'?tr('Personnel','Personal'):baseDomains.includes(x)?arcTr(x):x}
  function syncDomains(){
    ensure();const merge=[...baseDomains,'Famille','Personnel',...db.domains,...db.tasks.map(t=>t.cat),...db.events.map(e=>e.domain)].filter(x=>typeof x==='string'&&x.trim()&&x!=='Exploration');
    cats.splice(0,cats.length,...new Set(merge));
  }
  function domainOptions(select,allowEmpty,selected){
    select.replaceChildren();
    if(allowEmpty)select.add(new Option(tr('Aucun domaine','No domain'),''));
    for(const x of cats)select.add(new Option(domainLabel(x),x));
    select.value=selected|| (allowEmpty?'':cats[0]);
  }
  function addDomain(select,allowEmpty){
    const raw=prompt(tr('Nom du nouveau domaine','Name of new domain'));
    if(raw==null)return;const name=raw.trim();
    if(!name||name.length>60){alert(tr('Choisis un nom de 1 à 60 caractères.','Choose a name from 1 to 60 characters.'));return}
    const existing=cats.find(x=>x.toLocaleLowerCase()===name.toLocaleLowerCase());
    if(existing){domainOptions(select,allowEmpty,existing);return}
    if(name.toLocaleLowerCase()==='exploration'){alert(tr('Ce nom est réservé à la compétence Exploration.','This name is reserved for the Exploration skill.'));return}
    db.domains.push(name);syncDomains();if(save())domainOptions(select,allowEmpty,name)
  }
  function domainControl(form,select,allowEmpty,selected){
    if(form.querySelector('.new-domain'))return;
    domainOptions(select,allowEmpty,selected);
    const button=document.createElement('button');button.type='button';button.className='secondary new-domain';button.textContent=tr('+ Nouveau domaine','+ New domain');button.onclick=()=>addDomain(select,allowEmpty);select.parentElement.after(button)
  }
  function eventDomain(id){
    const f=$('ef');if(!f||f.elements.domain)return;const ev=db.events.find(e=>e.id===id);
    const label=document.createElement('label');label.textContent=tr('Domaine (facultatif)','Domain (optional)');const select=document.createElement('select');select.name='domain';label.append(select);f.elements.kind.parentElement.after(label);domainControl(f,select,true,ev?.domain||'');
  }
  function taskDomain(){
    const f=$('f');if(!f?.elements.cat)return;domainControl(f,f.elements.cat,false,f.elements.cat.value);
  }

  function manualDuration(id){
    const t=db.tasks.find(x=>x.id===id);if(!t)return;ensure();
    const date=t.last||today(),current=db.durations.find(x=>x.taskId===id&&x.date===date&&x.source==='manual');
    const raw=prompt(tr('Durée réelle en minutes (facultative)','Actual duration in minutes (optional)'),current?.actual||t.minutes);
    if(raw==null||!raw.trim())return;const actual=Number(raw.replace(',','.'));
    if(!Number.isFinite(actual)||actual<0||actual>1440){alert(tr('Indique une durée de 0 à 1440 minutes.','Enter a duration between 0 and 1440 minutes.'));return}
    db.durations=db.durations.filter(x=>!(x.taskId===id&&x.date===date&&x.source==='manual'));
    db.durations.push({taskId:id,date,name:t.name,estimated:t.minutes,actual:Math.round(actual),source:'manual'});if(save())render();
  }
  function timeReview(n=30){
    ensure();const cut=plus(today(),1-n),groups=new Map();
    for(const x of db.durations){if(x.date<cut||x.date>today())continue;const key=x.taskId+':'+x.date;let g=groups.get(key);if(!g){g={...x,manual:null,focus:0};groups.set(key,g)}if(x.source==='manual')g.manual=x.actual;else g.focus+=x.actual}
    const rows=[...groups.values()].sort((a,b)=>b.date.localeCompare(a.date));
    $('app').innerHTML='<h2>'+tr('Temps prévu et temps réel','Planned and actual time')+'</h2><section><p class="muted">'+tr('Le temps Focus lié à une action est cumulé. La durée réelle manuelle reste facultative ; aucune estimation n’est jugée.','Linked focus time is accumulated. Manual actual duration is optional; estimates are never judged.')+'</p><div class="line"><button onclick="arcTimeReview(7)">7 '+tr('jours','days')+'</button><button onclick="arcTimeReview(30)">30 '+tr('jours','days')+'</button><button onclick="arcTimeReview(90)">90 '+tr('jours','days')+'</button></div></section>'+rows.map(g=>'<article><small>'+g.date+'</small><h3>'+esc(g.name)+'</h3><p>'+tr('Prévu','Planned')+': '+g.estimated+' min · '+tr('Focus cumulé','Total focus')+': '+g.focus+' min</p><p>'+tr('Durée réelle notée','Actual duration entered')+': '+(g.manual==null?'—':g.manual+' min')+'</p></article>').join('')+(rows.length?'':'<p class="muted">'+tr('Aucune durée renseignée.','No durations recorded.')+'</p>')+'<button class="secondary" onclick="go(\'Chroniques\')">'+tr('Retour','Back')+'</button>';
  }

  function tutorial(){
    const sections=[
      [tr('Sanctuaire et Oracle','Sanctuary and Oracle'),tr('L’Ordre du jour montre seulement ce qui est programmé aujourd’hui. Les explorations accomplies portent une coche verte. Consulte l’Oracle quand tu ne sais pas par où commencer : il tient compte de ton énergie, de ton temps et de tes rendez-vous. Tu peux n’afficher qu’une prochaine action.','The Order of the day shows only today’s scheduled items. Completed events have a green check. Visit the Oracle when you do not know where to start: it uses your energy, time and appointments. You can show just one next action.')],
      [tr('Quêtes, boîte à idées et échéances','Tasks, capture and deadlines'),tr('Ajoute une quête rapidement, ou note une idée sans date dans la boîte à idées. Choisis ensuite la date prévue pour agir et, si nécessaire, une véritable échéance. Les options permettent de modifier, reporter, mettre en pause ou découper une quête en petites étapes.','Quickly add a task, or capture an undated idea in the inbox. Then choose a planned date and, if needed, a real deadline. Options let you edit, postpone, pause or break a task into small steps.')],
      [tr('Rituels et domaines','Routines and domains'),tr('Les rituels rapides proposent des modèles facultatifs comme la vaisselle et la lessive. Choisis une répétition quotidienne, hebdomadaire, tous les X jours, ou libre, ainsi qu’une heure si tu le souhaites. Les domaines sont communs aux quêtes, rituels et explorations : crée ceux dont tu as besoin.','Quick routines offer optional templates such as dishes and laundry. Choose daily, weekly, every X days or a free routine, and an optional time. Domains are shared by tasks, routines and explorations: create your own when needed.')],
      [tr('Explorations et campagnes','Explorations and campaigns'),tr('Les explorations sont tes rendez-vous. Renseigne leur horaire, lieu, préparation et trajet. L’Oracle tient compte de ces créneaux. Une campagne regroupe les objectifs d’un projet plus long et suit leur progression.','Explorations are your appointments. Enter their time, place, preparation and travel. The Oracle accounts for those time windows. A campaign groups the goals of a longer project and tracks progress.')],
      [tr('Focus et étapes guidées','Focus and guided steps'),tr('Démarre un minuteur depuis une quête, un rituel ou une étape, prends une pause ou prolonge-le si nécessaire. Dépose les pensées distrayantes dans la boîte à idées sans quitter ta session. Les Chroniques permettent de consulter le temps Focus lié aux actions, ou de noter une durée réelle facultative.','Start a timer from a task, routine or step; pause or extend it when needed. Capture distracting thoughts without leaving your session. Chronicles show linked focus time and let you optionally enter actual duration.')],
      [tr('Réorganisation et fin de journée','Replanning and day closure'),tr('Depuis l’Oracle, consulte les sept prochains jours, reporte ce qui ne tient pas dans la journée et, si tu en as envie, clôture-la avec une courte réflexion. Rien n’est perdu et il n’y a pas de pénalité si une action reste à faire.','From the Oracle, view the next seven days, reschedule what does not fit, and optionally close the day with a short reflection. Nothing is lost and unfinished work carries no penalty.')],
      [tr('Météo des humeurs et Chroniques','Mood weather and Chronicles'),tr('Note volontairement ton humeur, et si tu le souhaites ton énergie, ton stress, ton activité et une note. Le bilan personnel est descriptif, sans diagnostic. Les données restent dans ce navigateur : elles ne sont pas envoyées au relais de notifications. Tu peux exporter le bilan avec ou sans notes, ou modifier et supprimer une entrée.','Optionally record mood, energy, stress, activity and a note. The personal summary is descriptive, not a diagnosis. Data stays in this browser: it is not sent to the reminder relay. You can export the summary with or without notes, edit or remove an entry.')],
      [tr('Personnage, familier et univers','Character, companion and worlds'),tr('Personnage affiche ta progression, tes compétences et tes rangs. Change de langue ou d’univers sans perdre ta progression. Edualc est ton familier commun, facultatif et sans entretien. Touche-le depuis n’importe quel écran pour ouvrir l’Oracle. Tu peux le masquer, le renommer ou désactiver son animation.','Character shows progress, skills and ranks. Change language or world without losing progress. Edualc is your shared optional companion, with no upkeep. Tap it on any screen to open the Oracle. You can hide, rename or disable its animation.')],
      [tr('Rappels et alarmes','Reminders and alarms'),tr('Dans la version Web, ouvre Alarmes et active les notifications ainsi que le relais si disponible. Les rappels utilisent les heures individuelles des quêtes et rituels et le début de préparation des explorations. Teste sur ton téléphone verrouillé : l’activation du relais n’est pas une garantie de sonnerie. La version APK testera ensuite les alarmes natives Android et le choix de sonnerie dans les réglages.','In the web version, open Alarms and enable notifications and the relay if available. Reminders use individual task and routine times and the preparation start of explorations. Test on your locked phone: relay activation does not guarantee sound. The APK version will later test Android-native alarms and system sound selection.')],
      [tr('Sauvegardes et confidentialité','Backups and privacy'),tr('Chroniques permet d’exporter toutes les données personnelles dans un fichier JSON et de restaurer une sauvegarde après aperçu. Garde une copie avant de changer d’appareil ou de vider les données du navigateur. Les appareils ne se synchronisent pas automatiquement. Partage un export d’humeur seulement si tu le souhaites.','Chronicles lets you export all personal data into a JSON file and restore a backup after preview. Keep a copy before switching devices or clearing browser data. Devices do not automatically synchronise. Only share a mood export if you choose to.')]
    ];
    const why=[
      tr('Limiter les choix et rendre le prochain pas visible.','Limit choices and make the next step visible.'),
      tr('Sortir les choses de ta mémoire sans décider de tout immédiatement.','Get things out of working memory without having to decide everything immediately.'),
      tr('Ne plus avoir à reprogrammer les mêmes tâches et retrouver facilement les bons domaines.','Avoid repeatedly planning the same chores and find the right domains easily.'),
      tr('Anticiper la préparation et éviter les créneaux irréalistes.','Anticipate preparation and avoid unrealistic schedules.'),
      tr('Rendre le temps perceptible, faciliter le démarrage et retrouver le fil après une distraction.','Make time visible, ease task initiation and get back on track after a distraction.'),
      tr('Réajuster sans culpabilité et garder une journée adaptée à tes ressources.','Adjust without guilt and keep the day realistic for your resources.'),
      tr('Observer des habitudes et ressentis à ton propre rythme, sans jugement.','Observe patterns and feelings at your own pace, without judgement.'),
      tr('Valoriser les progrès sans transformer la motivation en obligation.','Recognise progress without turning motivation into an obligation.'),
      tr('Donner un repère extérieur à l’heure qui approche, au lieu de devoir y penser seul.','Provide an external cue when an appointment approaches, instead of relying on memory alone.'),
      tr('Conserver la maîtrise de tes informations et éviter de devoir tout reconstituer.','Keep control of your information and avoid having to reconstruct everything.')
    ];
    $('app').innerHTML='<h2>'+tr('Guide d’Arcanum','Arcanum guide')+'</h2><section id="arcTutorial"><p class="muted">'+tr('Ce guide est facultatif. Ouvre seulement les sujets qui t’intéressent, puis reviens à ton personnage.','This guide is optional. Open only the sections you need, then return to your character.')+'</p>'+sections.map((x,i)=>'<details'+(i===0?' open':'')+'><summary><strong>'+esc(x[0])+'</strong></summary><p>'+esc(x[1])+'</p><p class="muted"><strong>'+tr('Pourquoi : ','Why: ')+'</strong>'+esc(why[i])+'</p></details>').join('')+'<button class="secondary" onclick="go(\'Personnage\')">'+tr('Retour au personnage','Back to character')+'</button></section>';
  }
  Object.assign(window,{arcTutorial:tutorial,arcMoodForm:moodForm,arcMoodReport:moodReport,arcMoodDelete:moodDelete,arcMoodExport:moodExport,arcCapture:inbox,arcPlanCapture:planCapture,arcCaptureNote:noteCapture,arcCaptureDelete:deleteCapture,arcReview:review,arcReplan:replan,arcStartTiny:startTiny,arcReflection:reflection,arcWeekly:weekly,arcNativeScheduleDetails:scheduleDetails,arcQuickRitual:quickRitual,arcManualDuration:manualDuration,arcTimeReview:timeReview,arcToggleSingle:toggleSingle,arcFocusStep:focusStep,arcFinishStep:finishStep,arcSkipStep:skipStep,arcUnskipStep:unskipStep});
  window.addEventListener('arcanum:ready',()=>{
    baseDomains=[...cats];ensure();syncDomains();
    const oldValidate=validateBackup;validateBackup=function(raw){let d=oldValidate(raw);for(const k of ['moods','inboxLocal','reflections','domains','durations'])if(d[k]!=null&&!Array.isArray(d[k]))throw Error(k);
      d.moods??=[]; d.inboxLocal??=[]; d.reflections??=[];d.domains??=[];d.durations??=[];
      if(!d.durations.every(x=>x&&Number.isSafeInteger(x.taskId)&&validDate(x.date)&&typeof x.name==='string'&&Number.isFinite(x.estimated)&&x.estimated>=0&&Number.isFinite(x.actual)&&x.actual>=0&&['manual','focus'].includes(x.source)))throw Error('durations');
      if(!d.domains.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=60)||new Set(d.domains).size!==d.domains.length||!d.events.every(x=>x.domain==null||typeof x.domain==='string'))throw Error('domains');
      if(!d.moods.every(x=>x&&validDate(x.date)&&Number.isInteger(x.mood)&&x.mood>=1&&x.mood<=5&&(x.energy==null||(Number.isInteger(x.energy)&&x.energy>=1&&x.energy<=5))&&(x.stress==null||(Number.isInteger(x.stress)&&x.stress>=1&&x.stress<=5))&&typeof x.note==='string'&&(x.activity==null||typeof x.activity==='string'))||new Set(d.moods.map(x=>x.date)).size!==d.moods.length)throw Error('moods');
      if(!d.inboxLocal.every(x=>x&&Number.isSafeInteger(x.id)&&typeof x.name==='string'))throw Error('inboxLocal');
      if(d.companion!=null&&(!d.companion||typeof d.companion.enabled!=='boolean'||typeof d.companion.name!=='string'||(d.companion.animated!=null&&typeof d.companion.animated!=='boolean')))throw Error('companion');
      if(!d.tasks.every(t=>t.deadline==null||t.deadline===''||validDate(t.deadline)))throw Error('deadline');
      if(!d.reflections.every(x=>x&&validDate(x.date)&&typeof x.help==='string'&&typeof x.next==='string')||new Set(d.reflections.map(x=>x.date)).size!==d.reflections.length)throw Error('reflections');return d};
    restoreData=async function(input){try{if(!input.files[0])return;const d=validateBackup(JSON.parse(await input.files[0].text()));const preview=tr('Cette restauration remplace les données locales.','This restore replaces local data.')+'\n'+tr('Quêtes / rituels','Tasks / rituals')+': '+db.tasks.length+' → '+d.tasks.length+'\n'+tr('Explorations','Events')+': '+db.events.length+' → '+d.events.length+'\n'+tr('Notes','Notes')+': '+db.notes.length+' → '+d.notes.length+'\n'+tr('Humeurs','Mood records')+': '+(db.moods||[]).length+' → '+d.moods.length+'\n'+tr('Continuer ?','Continue?');if(!confirm(preview))return;const previous=db;db={...d,undo:previous.undo};mergeInboxReceipts(db,previous);migrate();ensure();syncDomains();if(saveBase()){seenRank=rankIndex();render()}}catch{alert(tr('Sauvegarde invalide. Les données actuelles sont conservées.','Invalid backup. Current data is preserved.'))}finally{input.value=''}};
    const originalTaskForm=taskForm;taskForm=function(type,project){originalTaskForm(type,project);deadlineField();taskDomain()};
    const originalEditTask=editTask;editTask=function(id){originalEditTask(id);deadlineField();const t=db.tasks.find(x=>x.id===id);if(t&&$('f')?.elements.deadline)$('f').elements.deadline.value=t.deadline||'';if(t&&$('f')?.elements.cat)$('f').elements.cat.value=t.cat};
    const originalEventForm=eventForm;eventForm=function(id){originalEventForm(id);eventDomain(id)};
    const originalEventCards=eventCards;eventCards=function(d,entries=eventsOn(d)){if(!entries.length)return originalEventCards(d,entries);return entries.map(e=>{let h=originalEventCards(d,[e]);return e.domain?h.replace('</small>',' · '+esc(domainLabel(e.domain))+'</small>'):h}).join('')};
    const originalCards=cards;cards=function(ts){if(!ts.length)return originalCards(ts);return ts.map(t=>{let h=originalCards([t]).replace('<small>'+esc(arcTr(t.cat)),'<small>'+esc(domainLabel(t.cat)));if(t.deadline)h=h.replace('</small>',' · '+tr('Échéance','Deadline')+': '+esc(t.deadline)+'</small>');return h.replace('</details>','<button class="secondary" onclick="arcManualDuration('+t.id+')">'+tr('Durée réelle','Actual duration')+'</button></details>')}).join('')};
    const originalMark=markComplete;markComplete=function(id){const ok=originalMark(id);if(ok){const t=db.tasks.find(x=>x.id===id);if(t&&ritual(t))for(const s of t.steps||[])s.skipped=false}return ok};
    steps=guidedSteps;
    const originalFocus=focusView;focusView=function(){originalFocus();addFocusCapture()};
    const originalFinish=finishFocus;finishFocus=function(validate){const f=db.focus,t=f?.id?db.tasks.find(x=>x.id===f.id):null,actual=f?Math.round(elapsed(f)/60000):0;originalFinish(validate);if(t&&actual>0){ensure();db.durations.push({taskId:t.id,date:today(),name:t.name,estimated:t.minutes,actual,source:'focus'});save()}};
    exportData=function(){ensure();nativeExport('arcanum-'+today()+'.json',JSON.stringify({format:'arcanum',schemaVersion:1,data:{...db,undo:[]}},null,2))};
    const oldRender=render;render=function(){ensure();syncDomains();oldRender();document.body.classList.toggle('native-dashboard',page==='Sanctuaire');refreshCompanion();if(page==='Sanctuaire'){
       // No suggested tasks here: navigation shortcut only; Ordre du jour remains restricted to today.
       $('app').querySelector('.hero')?.insertAdjacentHTML('beforeend','<div class="line native-shortcuts"><button class="secondary" onclick="arcCapture()">'+tr('Boîte à idées','Capture inbox')+' ('+db.inboxLocal.length+')</button><button class="secondary" onclick="arcMoodForm()">'+tr('Météo des humeurs','Mood weather')+'</button></div>');
       [...$('app').querySelectorAll('small')].filter(x=>/^V1\.5/.test(x.textContent)).forEach(x=>x.textContent='V1.6.1 · Web');
      }else if(page==='Rituels'){const h=$('app').querySelector('h2');h?.insertAdjacentHTML('afterend','<button class="wide" onclick="arcQuickRitual()">'+tr('+ Rituel rapide','+ Quick ritual')+'</button>')}else if(page==='Personnage'){companionSettings();$('app').querySelector('.hero')?.insertAdjacentHTML('beforeend','<button class="secondary" id="arcTutorialButton" onclick="arcTutorial()">'+tr('Tutoriel / Guide','Tutorial / Guide')+'</button>')}else if(page==='Chroniques'){
       const div=document.createElement('section');div.innerHTML='<h3>'+tr('Météo des humeurs','Mood weather')+'</h3><button onclick="arcMoodReport()">'+tr('Bilan psychologique personnel','Personal wellbeing summary')+'</button> <button class="secondary" onclick="arcMoodForm()">'+tr('Noter mon humeur','Record my mood')+'</button><p><button class="secondary" onclick="arcTimeReview()">'+tr('Temps prévu / temps réel','Planned / actual time')+'</button></p><details><summary>'+tr('Réflexions personnelles','Personal reflections')+' ('+db.reflections.length+')</summary>'+[...db.reflections].reverse().slice(0,30).map(x=>'<article><strong>'+x.date+'</strong><p>'+esc(x.help)+'</p><p>'+esc(x.next)+'</p></article>').join('')+'</details>';const h=$('app').querySelector('h2');h?.after(div)
      }};
    const oldOracle=oracle;oracle=function(){oldOracle();if(singleAction){const panel=$('app').querySelector('.daily-panel');const actions=panel?.querySelectorAll('article.daily-card');if(actions)for(const card of [...actions].slice(1))card.remove();}const head=$('app').querySelector('h2');head?.insertAdjacentHTML('afterend',companionCard()+'<button class="secondary native-single" onclick="arcToggleSingle()">'+tr(singleAction?'Afficher les autres choix':'Une seule prochaine action',singleAction?'Show other choices':'One next action')+'</button>');$('app').insertAdjacentHTML('beforeend','<section><h3>'+tr('Organiser sans se surcharger','Organise without overload')+'</h3><div class="line"><button onclick="arcReview()">'+tr('Réorganiser / reporter','Replan / postpone')+'</button><button class="secondary" onclick="arcWeekly()">'+tr('Vue sur 7 jours','7-day view')+'</button><button class="secondary" onclick="arcCapture()">'+tr('Boîte à idées','Capture inbox')+'</button><button class="secondary" onclick="arcReflection()">'+tr('Clore la journée','Close the day')+'</button></div></section>')};
    const oldMenu=addMenu;addMenu=function(){oldMenu();$('app').insertAdjacentHTML('beforeend','<section><button onclick="arcCapture()">'+tr('Capturer une idée sans date','Capture an unscheduled idea')+'</button> <button class="secondary" onclick="arcQuickRitual()">'+tr('Rituel rapide','Quick ritual')+'</button></section>')};
    previousCompletions=completionCount();window.addEventListener('arcanum:datachange',()=>{const n=completionCount(),positive=n===previousCompletions+1;previousCompletions=n;refreshCompanion();if(positive)celebrateCompanion()});motion.addEventListener?.('change',refreshCompanion);render();window.ArcanumNotifications?.sync?.(window.ArcanumReminderCandidates?.());
  });
})();
