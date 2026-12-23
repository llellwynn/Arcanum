const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'core/moteur.js'),'utf8');
const ctx={};vm.runInNewContext(source.slice(source.indexOf('function dailyPlan('),source.indexOf('let sanctuaryEnergy=')),ctx);
const now=new Date('2026-12-23T09:00:00').getTime();
const t=(id,minutes,priority=2,effort=1,available=true)=>({id,minutes,priority,effort,available,due:'2026-12-23',name:'test'});
const e=(id,prepare,start,end)=>({id,prepare:now+prepare*60000,start:now+start*60000,end:now+end*60000,name:'test',date:'2026-12-23'});
test('max three relevant tasks, priority and effort filters',()=>{const p=ctx.dailyPlan([t(1,10),t(2,10,3),t(3,10),t(4,10),t(5,10,3,3),t(6,10,3,1,false)],[],now,false,1,15);assert.deepEqual(Array.from(p.nowTasks,x=>x.id),[2,1,3]);assert.equal(p.later.length,3)});
test('preparation and travel prevent suggestions that cannot fit',()=>{const p=ctx.dailyPlan([t(1,15),t(2,30)], [e(4,20,40,60)],now);assert.deepEqual(Array.from(p.nowTasks,x=>x.id),[1]);assert.equal(p.next.id,4);assert.equal(ctx.dailyPlan([t(1,10)],[e(4,-5,20,40)],now).nowTasks.length,0)});
test('overlapping appointments and timed tasks visible, adjacent not marked',()=>{const p=ctx.dailyPlan([{...t(1,15),at:now+30*60000}], [e(2,10,30,45),e(3,45,50,60)],now);assert.equal(p.timeline.find(x=>x.key==='task').conflict,true);assert.equal(p.timeline.find(x=>x.id===3&&x.key==='prepare').conflict,false);assert.equal(p.timeline.find(x=>x.id===2&&x.key==='prepare').conflict,false)});
test('rest mode preserves urgently needed tasks only',()=>assert.deepEqual(Array.from(ctx.dailyPlan([t(1,5,3),t(2,5)],[],now,true).nowTasks,x=>x.id),[1]));

test('Ordre du jour: scheduled date only, chronological mixed tasks and explorations',()=>{
 const ctx={};vm.runInNewContext(source.slice(source.indexOf('function sanctuaryTasksForDate('),source.indexOf('function renderSanctuary(){')),ctx);
 const date='2026-12-23';
 const mk=(id,opts={})=>({id,due:date,time:'',priority:2,...opts});
 const tasks=[mk(1,{freq:1,time:'18:00'}),mk(2,{time:'09:00'}),mk(3,{due:'2026-12-22'}),mk(4,{due:'2026-12-24'}),mk(5,{mode:'free'}),mk(6,{paused:true}),mk(7,{done:true}),mk(8,{project:99}),mk(9,{project:10})];
 const projects=[{id:10,status:'active'},{id:99,status:'pause'}];
 const events=[{id:100,start:'12:00'}];
 assert.deepEqual(Array.from(ctx.sanctuaryEntriesForDate(tasks,projects,events,date),x=>[x.item.id,x.type]),[[2,'quest'],[100,'event'],[1,'ritual'],[9,'quest']]);
});
test('completed explorations have a badge and omit preparation',()=>{
 const d='2026-12-23', mock={id:1,start:'10:00',end:'11:00',kind:'Event',name:'Test',place:'Place',notes:'',done:[d]};
 const ctx={eventsOn:()=>[mock],eventStart:()=>0,today:()=>d,esc:String,arcTr:String,timeLabel:()=>{throw Error('completed event must not calculate preparation')}};
 vm.runInNewContext(source.slice(source.indexOf('function eventCards('),source.indexOf('function unlockEventButtons(')),ctx);
 const html=ctx.eventCards(d);
 assert(html.includes('event-completed'));assert(html.includes('completion-badge'));assert(!html.includes('Pr\u00e9paration'));assert(!html.includes('eventDone('));
});
