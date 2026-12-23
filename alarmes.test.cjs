const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const test=require('node:test');
const path=require('node:path');
const root=__dirname;
const {timedJobs}=require('./core/notifications.js');
const src=fs.readFileSync(path.join(root,'core/moteur.js'),'utf8');
const candidate=src.slice(src.indexOf('window.ArcanumReminderCandidates='),src.indexOf('window.ArcanumInboxHost='));
const now=new Date('2026-12-23T08:00:00').getTime();
const at=(d,t)=>new Date(d+'T'+t+':00').getTime();
const plus=(d,n)=>{let a=new Date(d+'T12:00:00');a.setDate(a.getDate()+n);return [a.getFullYear(),String(a.getMonth()+1).padStart(2,'0'),String(a.getDate()).padStart(2,'0')].join('-')};
function collect(tasks,events=[]){
 const db={tasks,projects:[],focus:null};
 const context={window:{},db,Date:class extends Date{static now(){return now}},today:()=> '2026-12-23',plus,ritual:t=>!!t.freq||t.mode==='free',validDate:s=>/^\d{4}-\d{2}-\d{2}$/.test(s),isTime:s=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s),eventsOn:d=>events.filter(e=>e.date===d),eventStart:(e,d)=>at(d,e.start)};
 vm.runInNewContext(candidate,context);
 return JSON.parse(JSON.stringify(context.window.ArcanumReminderCandidates()));
}
test('heure individuelle, intervalle libre, calendrier fixe et report',()=>{
 const data=collect([{id:1,name:'Test',mode:'fixed',freq:3,due:'2026-12-23',time:'09:15'},{id:2,name:'Libre',mode:'free',freq:1,due:'2026-12-23',time:'11:00'},{id:3,name:'Pause',paused:true,freq:7,mode:'fixed',due:'2026-12-23',time:'12:00'},{id:4,name:'Report',mode:'fixed',freq:4,cadenceDue:'2026-12-22',due:'2026-12-24',time:'15:30'},{id:5,name:'Rolling',mode:'rolling',freq:2,due:'2026-12-23',time:'10:00'}]);
 assert.equal(data.alarms.some(x=>x.id===2||x.id===3),false);
 assert(data.ritual.includes(at('2026-12-23','09:15')));
 assert(data.ritual.includes(at('2026-12-26','09:15')));
 assert(data.ritual.includes(at('2026-12-24','15:30')));
 assert(data.ritual.includes(at('2026-12-26','15:30')));
 assert.equal(data.alarms.filter(x=>x.id===5).length,1);
 const individual=collect([{id:6,name:'Quete',freq:0,due:'2026-12-23',time:'14:30'},{id:7,name:'Sans heure',freq:0,due:'2026-12-23'},{id:8,name:'Rituel sans heure',freq:1,due:'2026-12-23',mode:'fixed'}]);
 assert.deepEqual(individual.quest,[at('2026-12-23','14:30')]);assert.equal(individual.ritual.length,0);assert.equal(individual.alarms[0].kind,'quest');
});
test('heure de préparation, veille si nécessaire',()=>{
 const data=collect([], [{id:1,name:'Rendez-vous',date:'2026-12-24',start:'00:30',prep:45,travel:30,done:[]}]);
 assert.deepEqual(data.exploration,[at('2026-12-23','23:15')]);
});
test('protocole relais inchangé, heure exacte et secours',()=>{
 const data={ritual:[at('2026-12-23','09:15'),'2026-12-24'],quest:[at('2026-12-23','12:00'),'2026-12-25'],exploration:[at('2026-12-23','10:00')],alarms:[{name:'privé'}]};
 const jobs=timedJobs(data,{ritual:true,quest:true,exploration:true},now);
 assert.deepEqual(jobs,[{kind:'ritual',at:at('2026-12-23','09:15')},{kind:'exploration',at:at('2026-12-23','10:00')},{kind:'quest',at:at('2026-12-23','12:00')}]);
 assert.equal(timedJobs(data,{ritual:true},now).length,1);
});
test('push renforcé et notifications ordinaires',async()=>{
 const handlers={},shown=[];
 const self={location:{href:'https://example.test/Arcanum/sw.js'},registration:{showNotification:async(...a)=>shown.push(a)},addEventListener:(k,fn)=>handlers[k]=fn};
 const caches={open:async()=>({match:async()=>({json:async()=>({enabled:true})})})};
 vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),{self,caches,URL});
 for(const kind of ['ritual','exploration','quest','focus']){let promise; handlers.push({data:{json:()=>({kind})},waitUntil:p=>promise=p});await promise;}
 assert(shown[0][1].requireInteraction&&shown[0][1].renotify);
 assert(shown[1][0].includes('Préparation'));
 assert(shown[2][0].includes('Quête')&&shown[2][1].requireInteraction);
 assert.equal(shown[3][1].requireInteraction,undefined);
});