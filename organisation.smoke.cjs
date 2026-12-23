/* Run from repo root: CHROME_BIN=/path/to/chrome-headless-shell node organisation.smoke.cjs.
   Optional dev dependency: Playwright. No live relay or user data. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const root=__dirname;
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png'};
(async()=>{
  const server=http.createServer(async(req,res)=>{try{
    let pathname=new URL(req.url,'http://127.0.0.1').pathname;if(pathname==='/')pathname='/index.html';
    const p=path.resolve(root,'.'+decodeURIComponent(pathname));if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const data=await fs.readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'}).end(data)
  }catch{res.writeHead(404).end()}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']});
  try{
    for(const lang of ['fr','en']){
      const context=await browser.newContext({viewport:{width:393,height:873},acceptDownloads:true});
      const page=await context.newPage();const errors=[];const dialogs=[],external=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>{dialogs.push(d.message());d.accept()});page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
      await context.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
      await page.addInitScript(({lang})=>{localStorage.setItem('arcanum-ui-language',lang);localStorage.setItem('arcanum-character','dark')},{lang});
      await page.goto(url);await page.waitForSelector('body.ready');await page.waitForFunction(()=>typeof arcMoodForm==='function'&&document.body.innerText.includes('V1.7.1 · Web'));
      assert.equal(await page.evaluate(()=>typeof window.ArcanumAndroid),'undefined');
      await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      // The familiar is a semantic header button present on every menu, no overlay.
      await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.naturalWidth>0);
      assert.match(await page.locator('#arcCompanion').getAttribute('aria-label'),/Edualc/);
      for(const menu of ['Sanctuaire','Quêtes','Rituels','Personnage','Chroniques','Explorations']){
        await page.evaluate(m=>go(m),menu);assert.equal(await page.locator('#arcCompanion').isVisible(),true);
        assert.equal(await page.evaluate(()=>document.querySelector('#arcCompanion').getBoundingClientRect().bottom<=document.querySelector('#app').getBoundingClientRect().top+1),true);
      }
      await page.locator('#arcCompanion').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#app h2').innerText(),/Oracle/i);
      await page.evaluate(()=>go('Rituels'));await page.locator('#arcCompanion').click();assert.match(await page.locator('#app h2').innerText(),/Oracle/i);

      // Each context has ten distinct bilingual messages. Re-rendering within a context must not rotate it.
      const checks=await page.evaluate(async()=>{
        const nav={
          sanctuaire:()=>go('Sanctuaire'),oracle:()=>oracle(),quetes:()=>go('Quêtes'),rituels:()=>go('Rituels'),
          explorations:()=>go('Explorations'),personnage:()=>go('Personnage'),chroniques:()=>go('Chroniques'),
          focus:()=>openConcentration(),campagnes:()=>projects(),capture:()=>arcCapture(),planning:()=>arcWeekly(),
          mood:()=>arcMoodForm(),reflection:()=>arcReflection()
        };
        const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const result={};
        for(const [key,show] of Object.entries(nav)){
          const other=key==='sanctuaire'?'oracle':'sanctuaire',seen=[];
          for(let i=0;i<10;i++){nav[other]();await frame();show();await frame();const b=document.getElementById('arcCompanionMessage');if(!b||b.dataset.context!==key)throw Error('wrong context '+key+' '+b?.dataset.context);seen.push(b.textContent)}
          const b=document.getElementById('arcCompanionMessage'),stable=b.textContent;show();await frame();if(b.textContent!==stable)throw Error('same-view flicker '+key);
          result[key]=new Set(seen).size;
        }
        go('Sanctuaire');return result;
      });assert.equal(Object.keys(checks).length,13);assert.ok(Object.values(checks).every(n=>n===10),JSON.stringify(checks));
      for(const size of [{width:320,height:680},{width:768,height:1024},{width:393,height:873}]){
        await page.setViewportSize(size);await page.evaluate(()=>go('Sanctuaire'));
        assert.equal(await page.locator('#arcCompanionMessage').isVisible(),true);assert.equal(await page.locator('#arcCompanionMessage').count(),1);
        assert.equal(await page.evaluate(()=>{const b=document.querySelector('#arcCompanionMessage').getBoundingClientRect(),a=document.querySelector('#app').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.bottom<=a.top+1}),true);
      }
      // Capture without date; plan into existing system with a separate real deadline.
      await page.evaluate(()=>arcCapture());await page.fill('#capture input','Idée test');await page.locator('#capture button').click();
      assert.equal(await page.evaluate(()=>db.inboxLocal.length),1);assert.equal(await page.evaluate(()=>db.tasks.length),0);
      await page.evaluate(()=>arcPlanCapture(db.inboxLocal[0].id));await page.locator('#f [name=deadline]').fill(await page.evaluate(()=>plus(today(),2)));await page.locator('#f button:not([type=button])').first().click();
      assert.equal(await page.evaluate(()=>db.tasks.length),1);assert.equal(await page.evaluate(()=>db.tasks[0].deadline),await page.evaluate(()=>plus(today(),2)));assert.equal(await page.evaluate(()=>db.inboxLocal.length),0);
      // Optional shared familiar and one-action mode.
      await page.evaluate(()=>oracle());assert.equal(await page.locator('#arcCompanionMessage').isVisible(),true);assert.equal(await page.locator('.companion-card').count(),0);assert.equal(await page.locator('#arcCompanion img').count(),1);
      await page.evaluate(()=>arcToggleSingle());assert.ok(await page.locator('.daily-card').count()<=1);
      await page.evaluate(()=>go('Personnage'));await page.locator('#arcTutorialButton').click();assert.equal(await page.locator('#arcTutorial details').count(),10);await page.locator('#arcTutorial button').click();await page.locator('#companionForm input[name=enabled]').uncheck();await page.locator('#companionForm button').click();
      await page.evaluate(()=>oracle());assert.equal(await page.locator('.companion-card').count(),0);assert.equal(await page.locator('#arcCompanion').count(),0);assert.equal(await page.locator('#arcCompanionMessage').count(),0);
      await page.evaluate(()=>{go('Personnage');db.companion.enabled=true;save();steps(db.tasks[0].id)});
      // Guided step, small duration, distraction capture while timer continues.
      await page.locator('#guidedStep').locator('..').evaluate(e=>e.open=true);await page.locator('#guidedStep input[name=name]').fill('Micro-action');await page.locator('#guidedStep input[name=minutes]').fill('3');await page.locator('#guidedStep button').click();
      await page.evaluate(()=>arcFocusStep(db.tasks[0].id,0));assert.equal(await page.evaluate(()=>db.focus.limit),180000);
      await page.locator('#focusCapture input').fill('Distraction test');await page.locator('#focusCapture button').click();assert.equal(await page.evaluate(()=>db.focus.running),true);assert.equal(await page.evaluate(()=>db.inboxLocal.length),1);
      await page.evaluate(()=>{db.focus.started-=120000;arcFinishStep()});assert.equal(await page.evaluate(()=>db.tasks[0].steps[0].done),true);assert.equal(await page.evaluate(()=>db.durations[0].actual),2);
      await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.getAttribute('src')==='core/edualc-saut.webp');assert.match(await page.locator('#arcCompanionMessage').innerText(),/Chaque petit pas compte|Every small step matters/);
      await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.naturalWidth>0);
      await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.getAttribute('src')==='core/edualc.webp');
      await page.evaluate(()=>go('Personnage'));await page.locator('#companionForm input[name=animated]').uncheck();await page.locator('#companionForm button').click();
      assert.equal(await page.locator('#arcCompanion').evaluate(e=>e.classList.contains('arc-companion-idle')),false);
      await page.evaluate(()=>{record({name:'Test sans animation',cat:'Foyer',minutes:1,effort:1,priority:1});save()});
      assert.equal(await page.locator('#arcCompanion img').getAttribute('src'),'core/edualc.webp');
      await page.evaluate(()=>go('Personnage'));await page.locator('#companionForm input[name=animated]').check();await page.locator('#companionForm button').click();
      await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!document.querySelector('#arcCompanion').classList.contains('arc-companion-idle'));
      await page.evaluate(()=>{record({name:'Test mouvement réduit',cat:'Foyer',minutes:1,effort:1,priority:1});save()});
      assert.equal(await page.locator('#arcCompanion img').getAttribute('src'),'core/edualc.webp');
      await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>document.querySelector('#arcCompanion').classList.contains('arc-companion-idle'));

      await page.evaluate(()=>{window.prompt=()=> '7';arcManualDuration(db.tasks[0].id);arcTimeReview(7)});assert.match(await page.locator('#app').innerText(),/7 min/);
      // Quick ritual template, custom interval, optional time; no implicit creation.
      await page.evaluate(()=>arcQuickRitual());await page.locator('[data-preset="1"]').click();assert.equal(await page.evaluate(()=>db.tasks.length),1);assert.equal(await page.locator('[name=repeat]').inputValue(),'weekly');
      await page.locator('[name=repeat]').selectOption('custom');await page.locator('[name=interval]').fill('9');await page.locator('[name=time]').fill('09:15');await page.locator('#quickRitualForm details').evaluate(e=>e.open=true);await page.locator('[name=date]').fill(await page.evaluate(()=>plus(today(),1)));await page.locator('#quickRitualForm button').first().click();
      assert.equal(await page.evaluate(()=>db.tasks.length),2);assert.equal(await page.evaluate(()=>db.tasks[1].freq),9);assert.equal(await page.evaluate(()=>db.tasks[1].time),'09:15');assert.equal(await page.evaluate(()=>db.tasks[1].mode),'fixed');
      // Exact everyday date only and completed exploration no preparation.
      await page.evaluate(()=>{db.events.push({id:uid(),name:'Événement accompli test',date:today(),start:'09:00',end:'10:00',kind:'Rendez-vous',place:'',prep:20,travel:10,repeat:'none',notes:'',done:[today()]});save();go('Sanctuaire')});
      assert.equal(await page.locator('.event-completed').count(),1);
      await page.evaluate(()=>eventForm(db.events[0].id));assert.equal(await page.locator('#ef [name=domain]').inputValue(),'');assert.equal(await page.locator('#ef [name=domain] option[value=Famille]').count(),1);
      await page.evaluate(()=>window.prompt=()=> 'Projets & Famille');await page.locator('#ef .new-domain').click();assert.equal(await page.locator('#ef [name=domain]').inputValue(),'Projets & Famille');await page.locator('#ef button').filter({hasText:lang==='fr'?'Enregistrer':'Save'}).click();
      assert.equal(await page.evaluate(()=>db.events[0].domain),'Projets & Famille');await page.evaluate(()=>taskForm('task'));assert.equal(await page.locator('#f [name=cat] option[value="Projets & Famille"]').count(),1);await page.evaluate(()=>go('Sanctuaire'));assert.match(await page.locator('.event-completed').innerText(),/Projets & Famille/);assert.equal(await page.locator('.event-completed').innerText().then(x=>/préparation|preparation/i.test(x)),false);
      const upcoming=await page.evaluate(()=>db.tasks[1].name);assert.equal(await page.locator('#app').innerText().then(x=>x.includes(upcoming)),false);
      await page.evaluate(()=>arcWeekly());assert.equal(await page.locator('#app').innerText().then(x=>x.includes(upcoming)),true);
      // Web push settings untouched; only original permissible reminder payload.
      const candidate=await page.evaluate(()=>ArcanumReminderCandidates());
      assert.ok(candidate.ritual.length>=1);
      await page.evaluate(()=>window.ArcanumNotifications.show());assert.equal(await page.locator('dialog[open]').count(),1);
      await page.locator('dialog[open] button').first().click();
      // Mood and optional note/context, export with/without notes on user action only.
      await page.evaluate(()=>arcMoodForm());await page.locator('[name=mood][value="4"]').check();await page.locator('[name=energy]').selectOption('3');await page.locator('[name=stress]').selectOption('2');await page.locator('[name=activity]').fill('Contexte fictif');await page.locator('[name=note]').fill('Note fictive privée');await page.locator('#moodform button').first().click();
      assert.equal(await page.evaluate(()=>db.moods[0].mood),4);
      await page.evaluate(()=>arcMoodReport(7));assert.match(await page.locator('#app').innerText(),/1 \/ 7/);
      const d1=page.waitForEvent('download');await page.evaluate(()=>arcMoodExport(7,false));const text1=await fs.readFile(await (await d1).path(),'utf8');assert.equal(text1.includes('Note fictive privée'),false);assert.equal(text1.includes('Contexte fictif'),false);
      const d2=page.waitForEvent('download');await page.evaluate(()=>arcMoodExport(7,true));const text2=await fs.readFile(await (await d2).path(),'utf8');assert.match(text2,/Note fictive privée/);
      await page.evaluate(()=>arcReflection());await page.locator('[name=help]').fill('Pause fictive');await page.locator('[name=next]').fill('Prochain pas');await page.locator('#reflection button').first().click();
      await page.evaluate(()=>go('Chroniques'));
      const dl=page.waitForEvent('download');await page.evaluate(()=>exportData());const backupText=await fs.readFile(await (await dl).path(),'utf8');const backup=JSON.parse(backupText);assert.equal(backup.data.moods.length,1);assert.equal(backup.data.reflections.length,1);assert.equal(backup.data.companion.name,'Edualc');
      await page.evaluate(async t=>{await restoreData({files:[{text:async()=>t}],value:'backup.json'})},backupText);assert.equal(await page.evaluate(()=>db.moods.length),1);assert.ok(dialogs.some(x=>x.includes('1 → 1')));
      // Approved mood chart: connect recorded values; do not generate points for missing days.
      await page.evaluate(()=>arcMoodReport(7));assert.equal(await page.locator('.arc-mood-mood-point').count(),1);assert.equal(await page.locator('.arc-mood-area').count(),0);assert.equal(await page.locator('.arc-mood-curve').count(),0);
      assert.match(await page.locator('#app h2').innerText(),/Évolution des humeurs|Mood trends/);assert.equal(await page.locator('.mood-bar').count(),0);
      const dataset=await page.evaluate(()=>{for(const [offset,mood,energy,stress] of [[-1,2,null,5],[-4,5,4,null],[-20,1,1,4],[-60,3,null,1]])db.moods.push({date:plus(today(),offset),mood,energy,stress,note:'Fictif',activity:''});arcMoodReport(7);return JSON.stringify(db.moods)});
      assert.deepEqual(await page.locator('.arc-mood-mood-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[5,2,4]);assert.deepEqual(await page.locator('.arc-mood-stress-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[5,2]);assert.equal(await page.locator('.arc-mood-area').count(),1);assert.equal(await page.locator('.arc-mood-mood-curve').evaluate(x=>x.getAttribute('d').match(/C/g).length),2);
      await page.locator('.arc-mood-tabs').getByRole('button',{name:/30/}).click();assert.equal(await page.locator('.arc-mood-mood-point').count(),4);
      await page.locator('.arc-mood-tabs').getByRole('button',{name:/90/}).click();assert.deepEqual(await page.locator('.arc-mood-mood-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[3,1,5,2,4]);assert.deepEqual(await page.locator('.arc-mood-stress-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[1,4,5,2]);
      await page.locator('.arc-mood-energy button').click();assert.deepEqual(await page.locator('.arc-mood-energy-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[1,4,3]);
      await page.locator('.arc-mood-values summary').click();assert.equal(await page.locator('.arc-mood-values tbody tr').count(),5);
      await page.locator('.arc-mood-journal summary').click();assert.equal(await page.locator('.arc-mood-journal article').count(),5);
      await page.setViewportSize({width:320,height:780});assert.ok(await page.locator('.arc-mood-chart').evaluate(x=>x.getBoundingClientRect().right<=innerWidth));await page.setViewportSize({width:393,height:852});
      const [from,to]=await page.evaluate(()=>[plus(today(),-21),plus(today(),-2)]);await page.locator('#arcMoodRange [name=from]').fill(from);await page.locator('#arcMoodRange [name=to]').fill(to);await page.locator('#arcMoodRange button').click();assert.deepEqual(await page.locator('.arc-mood-mood-point').evaluateAll(a=>a.map(x=>+x.dataset.value)),[1,5]);assert.equal(await page.locator('.arc-mood-tabs [aria-pressed=true]').count(),0);assert.match(await page.locator('.arc-mood-coverage').innerText(),/2 \/ 20/);
      const chronology=page.waitForEvent('download');await page.locator('.arc-mood-export button').first().click();const ct=await fs.readFile(await (await chronology).path(),'utf8');assert.ok(ct.indexOf(lang==='fr'?'Très difficile':'Very difficult')<ct.indexOf(lang==='fr'?'Très positive':'Very positive'));assert.ok(!ct.includes('Fictif')&&!ct.includes('Sereine')&&!ct.includes('Calm'));assert.match(ct,/2\/20/);
      await page.evaluate(()=>arcMoodReport(0,false,plus(today(),-5),plus(today(),-5)));assert.equal(await page.locator('.arc-mood-empty').count(),1);assert.equal(await page.locator('.arc-mood-point').count(),0);
      await page.evaluate(()=>arcMoodReport(0,false,today(),today()));assert.equal(await page.locator('.arc-mood-mood-point').count(),1);assert.equal(await page.locator('.arc-mood-area').count(),0);assert.match(await page.locator('.arc-mood-coverage').innerText(),/1 \/ 1/);
      // PNG export via visible form: exact graph SVG snapshot, custom title, period, and optional energy.
      await page.evaluate(()=>{window.pngText=[];window.pngSvg=[];const fill=CanvasRenderingContext2D.prototype.fillText,create=URL.createObjectURL;CanvasRenderingContext2D.prototype.fillText=function(t,...a){window.pngText.push(String(t));return fill.call(this,t,...a)};URL.createObjectURL=function(b){if(b.type.startsWith('image/svg+xml'))b.text().then(s=>window.pngSvg.push(s));return create.call(URL,b)}});
      const [pngFrom,pngTo]=await page.evaluate(()=>[plus(today(),-21),today()]);await page.evaluate(([a,b])=>arcMoodReport(0,true,a,b),[pngFrom,pngTo]);const customTitle='Mon bilan : été <2026> & sérénité';
      await page.locator('#arcMoodImageExport input').fill(customTitle);const pngWait=page.waitForEvent('download');await page.locator('#arcMoodImageExport button').click();const png=await pngWait;assert.equal(png.suggestedFilename(),'Arcanum-humeurs-'+pngFrom+'-'+pngTo+'.png');const pb=await fs.readFile(await png.path());assert.equal(pb.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(pb.readUInt32BE(16),1200);assert.equal(pb.readUInt32BE(20),912);assert.ok(pb.length>30000);assert.ok(await page.evaluate(t=>pngText.includes(t),customTitle));assert.ok(await page.evaluate(()=>pngText.some(s=>s.includes('–'))&&pngText.some(s=>s==='Stress')));
      await page.waitForFunction(()=>pngSvg.length===1);const svgText=await page.evaluate(()=>pngSvg[0]);assert.match(svgText,/arc-mood-area/);assert.match(svgText,/arc-mood-stress-curve/);assert.match(svgText,/arc-mood-energy-curve/);assert.equal((svgText.match(/arc-mood-mood-point/g)||[]).length,4);assert.ok(!svgText.includes('Fictif')&&!svgText.includes('Note fictive'));
      await page.evaluate(()=>{pngText=[];arcMoodReport(7,false)});await page.locator('#arcMoodImageExport input').fill('');const noTitleWait=page.waitForEvent('download');await page.locator('#arcMoodImageExport button').click();const noTitle=await fs.readFile(await (await noTitleWait).path());assert.equal(noTitle.readUInt32BE(20),855);assert.ok(await page.evaluate(()=>!pngText.includes('Évolution des humeurs')&&!pngText.includes('Mood trends')));
      assert.equal(await page.evaluate(()=>JSON.stringify(db.moods)),dataset);
      await page.evaluate(()=>{db.moods=db.moods.filter(x=>x.date===today());save();arcMoodReport(7)});
      await context.setOffline(true);await page.reload();await page.waitForSelector('body.ready');await page.waitForFunction(()=>document.body.innerText.includes('V1.7.1 · Web'));assert.equal(await page.evaluate(()=>db.moods[0].mood),4);await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.naturalWidth>0);await page.evaluate(()=>{record({name:'Accomplissement hors ligne',cat:'Foyer',minutes:1,effort:1,priority:1});save()});await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.getAttribute('src')==='core/edualc-saut.webp'&&document.querySelector('#arcCompanion img')?.naturalWidth>0);
      assert.equal(errors.length,0,errors.join('\n'));assert.equal(external.length,0,external.join('\n'));
      console.log('PASS '+lang+' · no bridge, offline SW, capture/planification/échéance, familier global cliquable, 130 messages contextuels stables, animations et réduction des mouvements, étapes/Focus, rituel rapide, domaines et durées, ordre du jour, alarmes Web, humeur et exports/restauration');
      await context.close();
    }
    // First launch, manual world switch, data continuity and offline load of every original universe.
    {
      const context=await browser.newContext({viewport:{width:393,height:873}}),page=await context.newPage();page.on('dialog',d=>d.accept());await page.goto(url);await page.locator('#picker').waitFor({state:'visible'});
      assert.equal(await page.locator('#picker .choices button').count(),6);assert.match(await page.locator('#picker').innerText(),/Astrélys/);assert.match(await page.locator('#picker').innerText(),/Floréane/);assert.match(await page.locator('#picker').innerText(),/Noctéon/);
      await page.locator('#picker .choices button').first().click();await page.waitForSelector('body.ready');assert.equal(await page.locator('body').getAttribute('data-universe'),'dark');
      await page.evaluate(()=>{db.xp=12345;db.notes.push({id:777,text:'note fictive continuité',date:today()});save();go('Personnage')});await page.evaluate(()=>characterPicker(true));await page.locator('#picker .choices button').filter({hasText:'Astrélys'}).click();await page.waitForFunction(()=>document.body.dataset.universe==='moon'&&document.body.classList.contains('ready'));assert.equal(await page.evaluate(()=>db.xp),12345);assert.equal(await page.evaluate(()=>db.notes.find(x=>x.id===777).text),'note fictive continuité');
      await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      for(const key of ['sakura','solo','harmony','ascension','dark']){await page.evaluate(()=>go('Personnage'));await page.evaluate(()=>characterPicker(true));await page.locator('#picker button[onclick^="selectCharacter"]').filter({has:page.locator('img[src="univers/'+key+'/rank0.webp"]')}).click();await page.waitForFunction(k=>document.body.dataset.universe===k&&document.body.classList.contains('ready'),key);assert.equal(await page.evaluate(()=>db.xp),12345);assert.equal(await page.evaluate(()=>localStorage.getItem('arcanum-character')),key);assert.equal(await page.evaluate(()=>db.notes.find(x=>x.id===777).text),'note fictive continuité')}
      await context.setOffline(true);await page.evaluate(()=>go('Personnage'));await page.evaluate(()=>characterPicker(true));await page.locator('#picker button[onclick^="selectCharacter"]').filter({has:page.locator('img[src="univers/harmony/rank0.webp"]')}).click();await page.waitForFunction(()=>document.body.dataset.universe==='harmony'&&document.body.classList.contains('ready'));assert.equal(await page.evaluate(()=>db.xp),12345);assert.equal(await page.evaluate(()=>document.querySelector('header>img').naturalWidth>0),true);await context.close();console.log('PASS six univers · première sélection, changement manuel, données conservées, hors ligne');
    }
    for(const universe of ['dark','moon','sakura','solo','harmony','ascension'])for(const lang of ['fr','en']){
      const context=await browser.newContext({viewport:{width:393,height:873}});const page=await context.newPage();await page.addInitScript(({universe,lang})=>{localStorage.setItem('arcanum-ui-language',lang);localStorage.setItem('arcanum-character',universe)},{universe,lang});await page.goto(url);await page.waitForSelector('body.ready');await page.waitForFunction(()=>document.querySelector('#arcCompanion img')?.naturalWidth>0);assert.equal(await page.locator('#arcCompanion').isVisible(),true);assert.equal(await page.locator('#arcCompanionMessage').isVisible(),true);await page.locator('#arcCompanion').click();assert.match(await page.locator('#app h2').innerText(),/Oracle/i);await page.evaluate(()=>{db.moods=[{date:today(),mood:4,stress:2,energy:3,note:'',activity:''},{date:plus(today(),-3),mood:2,stress:5,energy:null,note:'',activity:''}];arcMoodReport(7)});assert.equal(await page.locator('.arc-mood-area').isVisible(),true);assert.equal(await page.locator('.arc-mood-stress-curve').isVisible(),true);assert.notEqual(await page.locator('.arc-mood-mood-curve').evaluate(x=>getComputedStyle(x).stroke),await page.locator('.arc-mood-stress-curve').evaluate(x=>getComputedStyle(x).stroke));assert.ok(await page.locator('.arc-mood-chart').evaluate(x=>x.getBoundingClientRect().right<=innerWidth));const pngThemeWait=page.waitForEvent('download');await page.locator('#arcMoodImageExport button').click();const pngTheme=await pngThemeWait;const pngThemeBytes=await fs.readFile(await pngTheme.path());assert.equal(pngThemeBytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(pngThemeBytes.readUInt32BE(16),1200);assert.ok(pngThemeBytes.length>30000);if(process.env.ARC_PNG_PREVIEW&&lang==='fr')await fs.writeFile(process.env.ARC_PNG_PREVIEW+'-'+universe+'.png',pngThemeBytes);await page.evaluate(()=>go('Personnage'));assert.equal(await page.locator('#app .rankgrid article').count(),15);assert.equal(await page.locator('#nav button').count(),6);assert.equal(await page.evaluate(()=>window.arcUniverse.ranks===null||window.arcUniverse.ranks.length===15),true);if(universe!=='dark'){assert.equal(await page.evaluate(()=>window.arcUniverse.ranksEn.length===15),true);assert.ok(await page.locator('header>img').isVisible());if(lang==='en')assert.ok(await page.locator('header small').isVisible());assert.ok(await page.locator('.portrait-shell img').first().evaluate(x=>x.getBoundingClientRect().width>0));assert.equal(await page.evaluate(()=>window.arcUniverse.assets&&Object.keys(window.arcUniverse.assets).length===20),true);for(const n of [1,20,50,150,300])await page.evaluate(n=>{db.xp=100*(n-1)+10*(n-1)*(n-2);render()},n);assert.ok(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--scene').includes(window.arcUniverse.assets.bg4)));if(universe==='moon'){await page.evaluate(()=>{db.xp=100*499+10*499*498;render()});for(const w of [320,393,768]){await page.setViewportSize({width:w,height:873});await page.waitForFunction(()=>document.querySelectorAll('.rankgrid .portrait-shell img').length===15&&[...document.querySelectorAll('.rankgrid .portrait-shell img')].every(x=>x.naturalWidth===412&&x.naturalHeight===621));const frames=await page.locator('.portrait-shell img').evaluateAll(nodes=>nodes.map(x=>{const b=x.getBoundingClientRect(),p=x.parentElement.getBoundingClientRect();return {contains:getComputedStyle(x).objectFit==='contain',ratio:p.width/p.height,inBounds:b.left>=p.left&&b.right<=p.right+1&&b.top>=p.top&&b.bottom<=p.bottom+1}}));assert.ok(frames.every(x=>x.contains&&x.inBounds&&Math.abs(x.ratio-.77)<.04),JSON.stringify(frames));}}await page.evaluate(()=>{db.xp=0;render()});}for(const width of [320,393,768]){await page.setViewportSize({width,height:873});for(const menu of ['Sanctuaire','Quêtes','Rituels','Personnage','Chroniques','Explorations']){await page.evaluate(m=>go(m),menu);assert.equal(await page.locator('#nav button').count(),6);assert.ok(await page.locator('#nav').evaluate(n=>n.getBoundingClientRect().right<=innerWidth+1));assert.ok(await page.locator('#app').evaluate(n=>n.getBoundingClientRect().right<=innerWidth+1));assert.ok(await page.locator('#arcCompanion').isVisible());if(universe!=='dark'){assert.ok(await page.locator('#nav').evaluate(n=>n.scrollWidth<=n.clientWidth+2),'six nav tiles must fit at '+width);const navArt=await page.locator('#nav button').evaluateAll(nodes=>nodes.map(x=>{const s=getComputedStyle(x),r=x.getBoundingClientRect();return {image:s.backgroundImage,size:s.backgroundSize,oldIcon:getComputedStyle(x,'::before').display,focus:s.outlineStyle,active:x.classList.contains('active'),left:r.left,right:r.right,width:r.width,height:r.height,text:x.textContent,scroll:x.scrollWidth,client:x.clientWidth};}));assert.equal(new Set(navArt.map(x=>x.image)).size,6,'six independent navigation illustrations');assert.ok(navArt.every(x=>x.image.startsWith('url(')&&x.size==='contain'&&x.oldIcon==='none'&&x.focus==='none'&&x.text.trim()&&x.width>0&&x.height>=44&&x.left>=-1&&x.right<=width+1&&x.scroll<=x.client+2),JSON.stringify(navArt.map(({image,...x})=>x)));assert.equal(navArt.filter(x=>x.active).length,1);const overflow=await page.locator('#app button:visible').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+2||r.left< -2)}).map(n=>n.textContent.trim()));assert.deepEqual(overflow,[],universe+' '+lang+' '+menu+' '+width);assert.equal(await page.locator('.world-header-add').count(),1);assert.ok(await page.locator('.world-header-add').evaluate(n=>{const r=n.getBoundingClientRect();return r.bottom<=document.getElementById('app').getBoundingClientRect().top+1}));}}}await page.setViewportSize({width:393,height:873});if(process.env.ARC_WORLD_PREVIEW&&lang==='fr'&&universe!=='dark'){await page.evaluate(()=>{db.xp=0;go('Personnage')});await page.waitForFunction(()=>document.querySelector('.portrait-shell img')?.naturalWidth>0);await page.screenshot({path:process.env.ARC_WORLD_PREVIEW+'-'+universe+'.png',fullPage:false});await page.evaluate(()=>go('Sanctuaire'));await page.screenshot({path:process.env.ARC_WORLD_PREVIEW+'-'+universe+'-sanctuaire.png',fullPage:false})}await context.close();console.log('PASS univers '+universe+' / '+lang);
    }
  }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
