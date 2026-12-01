// r48: magazine issues come from HQ by themselves; nightly sync at 2 o'clock with a Firebase read limit.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{bulkFixture}=require('./test-sales-bulk.cjs');
const cases=[];function test(name,fn){cases.push({name,fn});}
const TEMPLATE=7,OTHER=8;

function fixture(){
  const f=bulkFixture();vm.runInContext(fs.readFileSync(__dirname+'/SalesEditionsAuto.gs','utf8'),f.ctx);
  f.templates={[TEMPLATE]:{id:TEMPLATE,name:'Medienhaus'},[OTHER]:{id:OTHER,name:'Standard'}};f.templateFilter=true;
  const get=f.ctx.salesHqGet_;
  f.ctx.salesHqGet_=path=>{
    if(path.startsWith('/v2/ProjectTemplates?')){f.calls.push({method:'get',path});const rows=Object.values(f.templates);return {data:rows,headers:{'helloHQ-Count':rows.length}};}
    const filter=decodeURIComponent(path).match(/filter=projectTemplateId eq (\d+)/);
    if(path.startsWith('/v2/Projects?')&&filter){
      f.calls.push({method:'get',path});if(!f.templateFilter)throw Object.assign(Error('HQ-Lesetest: HTTP 400'),{hqHttpStatus:400});
      const rows=Object.values(f.remote.Projects).filter(p=>String(p.projectTemplateId)===filter[1]).sort((a,b)=>a.id-b.id);return {data:JSON.parse(JSON.stringify(rows)),headers:{'helloHQ-Count':rows.length}};
    }
    const names=decodeURIComponent(path).match(/filter=substringof\('Ausgabe',name\)/);
    if(path.startsWith('/v2/Projects?')&&names){f.calls.push({method:'get',path});const rows=Object.values(f.remote.Projects).filter(p=>/Ausgabe/.test(p.name));return {data:JSON.parse(JSON.stringify(rows)),headers:{'helloHQ-Count':rows.length}};}
    return get(path);
  };
  f.project=(id,name,template=TEMPLATE,extra={})=>{f.remote.Projects[id]={id,name,number:'P'+id,companyId:102,status:'Completed',projectTemplateId:template,updatedOn:f.stamp||'2026-01-01T00:00:00Z',...extra};};
  f.invoice=(id,projectId,companyId=102)=>{f.remote.Documents[id]={id,projectId,companyId,number:'RE-'+id,date:'2026-03-01',netValue:250,currency:'EUR',documentType:'Invoice',documentStatusEntity:{documentStatusType:'Sent'},updatedOn:f.stamp||'2026-01-01T00:00:00Z'};};
  f.plan=(id,projectId,companyId=102,net=900)=>{f.remote.PlannedRevenues[id]={id,projectId,companyId,netTotal:net,currency:'EUR',startDate:'2027-02-01',updatedOn:f.stamp||'2026-01-01T00:00:00Z'};};
  f.edition=id=>f.db['sales_editions/'+id];
  f.auto=()=>f.db['sales_meta/edition_auto'];
  f.proposal=kind=>(f.auto().proposals||[]).find(p=>p.kind===kind);
  return f;
}
// One issue imported by hand (COBURGER #70) and the HQ projects around it.
function activated(){
  const f=fixture();
  f.project(570,'COBURGER Ausgabe #70');f.ctx.saveSalesEditionConfig({magazine:'COBURGER',issue:70,projectId:570});
  f.project(569,'COBURGER Ausgabe #69');f.invoice(9690,569);
  f.project(571,'COBURGER Ausgabe #71');f.invoice(9710,571);
  f.project(572,'COBURGER Ausgabe #072');f.plan(9720,572);
  f.project(573,'COBURGER Ausgabe 73');
  f.project(580,'BAMBERGER Ausgabe #1');f.project(581,'BAMBERGER Ausgabe #2');
  f.project(590,'FREMD Ausgabe #5',OTHER);
  const start=f.calls.length,run=f.finishBulk();f.syncCalls=f.calls.slice(start);return {f,run};
}

test('activation takes every later issue with invoices and plans, never issues before the first one imported by hand',()=>{
  const {f,run}=activated();
  assert.equal(run.state,'completed');
  assert.equal(f.edition('project-569'),undefined,'issue before the first manual one stays out');
  assert.equal(f.edition('project-590'),undefined,'other HQ template stays out');
  const e71=f.edition('project-571'),e72=f.edition('project-572');
  assert.equal(e71.magazine,'COBURGER');assert.equal(e71.issue,71);assert.equal(e71.documents.length,1);assert.equal(e71.documents[0].cents,25000);assert.ok(e71.loadedAt);assert.equal(e71.cacheLinkPending,false);
  assert.equal(e72.issue,72,'leading zero is tolerated');assert.equal(e72.plans.length,1);assert.equal(e72.plans[0].cents,90000);
  assert.equal(f.auto().starts.coburger,70);assert.equal(f.auto().templateId,String(TEMPLATE));
  assert.ok(f.proposal('name'),'name without # is proposed');assert.equal(f.proposal('name').projectId,'573');
  const magazine=f.proposal('magazine');assert.equal(magazine.magazine,'BAMBERGER');assert.equal(JSON.stringify(magazine.projects.map(p=>p.issue)),'[1,2]');
  assert.ok(run.notices.some(n=>n.label==='Magazinausgaben aus HQ'&&/2 Ausgaben neu übernommen/.test(n.message)));
  assert.ok(run.firebaseReads>0,'Firebase reads of the run are counted');
  assert.ok(f.syncCalls.every(c=>c.method==='get'),'HQ is only read');
});

test('later syncs take new issues and follow renames from changed projects only, without a new template scan',()=>{
  const {f}=activated();f.stamp=new Date().toISOString();
  f.project(574,'COBURGER Ausgabe #74');f.invoice(9740,574);
  Object.assign(f.remote.Projects[571],{name:'COBURGER Ausgabe #75',updatedOn:f.stamp});
  const calls=f.calls.length,run=f.finishBulk();
  assert.equal(run.full,false);
  assert.ok(!f.calls.slice(calls).some(c=>/projectTemplateId|ProjectTemplates/.test(decodeURIComponent(c.path))),'no second template scan');
  const e74=f.edition('project-574');assert.equal(e74.issue,74);assert.equal(e74.documents.length,1);assert.equal(e74.source,'hq-auto');
  const renamed=f.edition('project-571');assert.equal(renamed.issue,75);assert.equal(renamed.projectName,'COBURGER Ausgabe #75');assert.equal(renamed.documents.length,1,'rename keeps the invoices linked');
  const notes=f.auto().notices.map(n=>n.text).join(' | ');assert.match(notes,/Neu aus HQ: COBURGER #74/);assert.match(notes,/COBURGER #71 heißt jetzt COBURGER #75/);
});

test('a rename onto a number that is already taken waits for the admin',()=>{
  const {f}=activated();f.stamp=new Date().toISOString();
  Object.assign(f.remote.Projects[572],{name:'COBURGER Ausgabe #71',updatedOn:f.stamp});
  f.finishBulk();
  assert.equal(f.edition('project-572').issue,72,'unchanged until decided');
  const p=f.proposal('conflict');assert.equal(p.projectId,'572');assert.match(p.reason,/schon zu einem anderen HQ-Projekt/);
});

test('an issue whose HQ project was deleted leaves the app after a single 404 check',()=>{
  const {f}=activated();
  delete f.remote.Projects[572];delete f.remote.PlannedRevenues[9720];
  const run=f.finishBulk();
  assert.equal(f.edition('project-572'),undefined);
  assert.ok(f.edition('project-571'),'other issues stay');
  assert.match(f.auto().notices.map(n=>n.text).join(' '),/In HQ gelöscht: COBURGER #72/);
  assert.ok(!(f.db['sales_meta/lean_editions']?.rows||[]).some(r=>r.id==='project-572'));
  assert.equal(run.state,'completed');
});

test('admin decisions: take a proposed project, take a new magazine from a chosen issue, ignore for good',()=>{
  const {f}=activated();
  const items=f.ctx.listSalesChangeReviews();assert.ok(items.some(i=>i.edition&&i.kind==='name'));assert.ok(items.some(i=>i.edition&&i.kind==='magazine'));
  f.ctx.decideSalesEditionProposal({id:f.proposal('name').id,decision:'accept',magazine:'COBURGER',issue:'73'});
  assert.equal(f.edition('project-573').issue,73);assert.equal(f.edition('project-573').cacheLinkPending,true);
  f.ctx.decideSalesEditionProposal({id:f.proposal('magazine').id,decision:'accept',fromIssue:'2'});
  assert.equal(f.edition('project-580'),undefined);assert.equal(f.edition('project-581').magazine,'BAMBERGER');assert.equal(f.auto().starts.bamberger,2);
  assert.equal(f.auto().proposals.length,0);
  f.finishBulk();assert.ok(f.edition('project-573').loadedAt,'next sync links the accepted issues');
  // Ignored projects never come back.
  f.stamp=new Date().toISOString();f.project(599,'Sonderheft Bauen 2027');f.finishBulk();
  const p=f.proposal('name');assert.equal(p.projectId,'599');f.ctx.decideSalesEditionProposal({id:p.id,decision:'ignore'});
  Object.assign(f.remote.Projects[599],{name:'Sonderheft Bauen & Wohnen 2027',updatedOn:new Date().toISOString()});f.finishBulk();
  assert.equal(f.auto().proposals.length,0);
  // Notices are cleared one by one.
  const notice=f.ctx.listSalesChangeReviews().find(i=>i.edition&&i.kind==='notice');if(notice){f.ctx.decideSalesEditionProposal({id:notice.id,decision:'seen'});assert.ok(!f.auto().notices.some(n=>n.id===notice.id));}
});

test('a magazine label chosen by hand is kept and new issues of the same HQ magazine get it too',()=>{
  const f=fixture();f.project(570,'COBURGER Ausgabe #70');f.ctx.saveSalesEditionConfig({magazine:'Coburger Magazin',issue:70,projectId:570});
  f.project(571,'COBURGER Ausgabe #71');f.finishBulk();
  assert.equal(f.edition('project-570').magazine,'Coburger Magazin');assert.equal(f.edition('project-571').magazine,'Coburger Magazin');assert.equal((f.auto().proposals||[]).length,0);
});

test('magazines started after the activation are taken by themselves from their first issue',()=>{
  const {f}=activated();f.stamp=new Date().toISOString();
  f.project(600,'LICHTENFELSER Ausgabe #1');f.finishBulk();
  assert.equal(f.edition('project-600').magazine,'LICHTENFELSER');assert.equal(f.auto().starts.lichtenfelser,1);
});

test('issues deselected by hand stay deselected',()=>{
  const {f}=activated();f.ctx.setSalesEditionEnabled('project-571',false);f.stamp=new Date().toISOString();
  Object.assign(f.remote.Projects[571],{status:'Archived',updatedOn:f.stamp});f.finishBulk();
  assert.equal(f.edition('project-571').syncEnabled,false);
});

test('template filter refused by HQ falls back to issue names and checks the template on every row',()=>{
  const f=fixture();f.templateFilter=false;
  f.project(570,'COBURGER Ausgabe #70');f.ctx.saveSalesEditionConfig({magazine:'COBURGER',issue:70,projectId:570});
  f.project(571,'COBURGER Ausgabe #71');f.project(572,'COBURGER Ausgabe #72',OTHER);
  f.finishBulk();assert.ok(f.edition('project-571'));assert.equal(f.edition('project-572'),undefined);
});

test('missing template is reported and nothing is taken over',()=>{
  const f=fixture();f.templates={[OTHER]:{id:OTHER,name:'Standard'}};f.project(571,'COBURGER Ausgabe #71');
  f.ctx.startSalesSync();for(let i=0;i<200&&f.db['sales_meta/sync'].state==='running';i++){const r=JSON.parse(f.props.SALES_SYNC_RETRY||'null');if(r){r.until=0;f.props.SALES_SYNC_RETRY=JSON.stringify(r);}f.worker();}
  const run=f.db['sales_meta/sync'];assert.notEqual(run.state,'running');assert.equal(f.edition('project-571'),undefined);assert.ok(run.errors.some(e=>/Medienhaus/.test(e.message)),'reported as open point');
});

test('preselected issue: next ad deadline, else first issue without invoices, per magazine',()=>{
  const f=fixture(),cur=f.ctx.salesEditionCurrent_;
  const e=(id,magazine,issue,adDeadline,revenueCents=0)=>({id,magazine,issue,settings:{adDeadline},revenueCents});
  const list=[e('c70','COBURGER',70,'2026-10-01',5000),e('c71','COBURGER',71,'2026-12-10'),e('c72','COBURGER',72,'2027-02-01'),e('b1','BAMBERGER',1,'',3000),e('b2','BAMBERGER',2,''),e('b3','BAMBERGER',3,'')];
  const r=cur(list,'2026-12-01');assert.equal(r.byMagazine.COBURGER,'c71');assert.equal(r.byMagazine.BAMBERGER,'b2');assert.equal(r.id,'c71');
  assert.equal(cur(list,'2027-03-01').byMagazine.COBURGER,'c72','after every deadline the newest issue');
  assert.equal(f.ctx.salesEditionParse_('KRONACHER  Ausgabe # 007').issue,7);assert.equal(f.ctx.salesEditionParse_('KRONACHER Ausgabe 7'),null);assert.equal(f.ctx.salesEditionParse_('Ausgabe #7'),null);
});

test('nightly run starts at 2 o\'clock, pauses at the read limit and continues the next night',()=>{
  const {f}=activated();const created=[];
  f.ctx.ScriptApp.newTrigger=handler=>{const spec={handler};const b={timeBased(){return b;},everyMinutes(n){spec.minutes=n;return b;},atHour(h){spec.hour=h;return b;},nearMinute(m){spec.minute=m;return b;},everyDays(d){spec.days=d;return b;},inTimezone(z){spec.zone=z;return b;},create(){const id='trigger-n'+created.length,t={getUniqueId:()=>id,getHandlerFunction:()=>handler};created.push(spec);f.triggers.push(t);return t;}};return b;};
  const setup=f.ctx.setupSalesNightlySync();assert.equal(setup.enabled,true);
  const night=created.find(s=>s.handler==='salesNightlySync_');assert.deepEqual([night.hour,night.days,night.zone],[2,1,'Europe/Berlin']);
  assert.equal(f.ctx.getSalesNightlySync().enabled,true);
  const uid=f.props.SALES_NIGHTLY_TRIGGER;assert.throws(()=>f.ctx.salesNightlySync_({triggerUid:'other'}),/nicht autorisiert/);
  assert.equal(f.ctx.salesNightlySync_({triggerUid:uid}),'started');
  let run=f.db['sales_meta/sync'];assert.equal(run.nightly,true);assert.equal(run.state,'running');
  run.nightReads=f.ctx.SALES_NIGHTLY_READ_LIMIT??40000;run.nightReads=39999;f.ctx.salesWrite_('sales_meta/sync',run);
  f.worker();run=f.db['sales_meta/sync'];
  assert.equal(run.paused,true);assert.equal(run.budgetPaused,true);assert.match(run.blockedMessage,/Lesegrenze von 40\.000/);
  assert.equal(f.ctx.salesNightlySync_({triggerUid:uid}),'started');run=f.db['sales_meta/sync'];assert.equal(run.paused,false);assert.equal(run.nightReads,0);
  for(let i=0;i<50&&f.db['sales_meta/sync'].state==='running';i++)f.worker();
  assert.notEqual(f.db['sales_meta/sync'].state,'running');
  // A run stopped for another reason waits for the admin.
  f.ctx.startSalesSync();run=f.db['sales_meta/sync'];run.paused=true;run.blockedMessage='Synthetic error';f.ctx.salesWrite_('sales_meta/sync',run);
  assert.equal(f.ctx.salesNightlySync_({triggerUid:uid}),'waiting-for-admin');assert.equal(f.db['sales_meta/sync'].paused,true);
  assert.equal(f.ctx.stopSalesNightlySync().enabled,false);assert.equal(f.props.SALES_NIGHTLY_TRIGGER,'');
});

test('manual continue lifts the nightly limit for that run',()=>{
  const {f}=activated();f.ctx.startSalesSync();let run=f.db['sales_meta/sync'];Object.assign(run,{nightly:true,budgetPaused:true,paused:true,nightReads:40000});f.ctx.salesWrite_('sales_meta/sync',run);
  f.ctx.startSalesSync();run=f.db['sales_meta/sync'];assert.equal(run.nightly,false);assert.equal(run.budgetPaused,false);assert.equal(run.paused,false);
});

let count=0;for(const c of cases){c.fn();console.log('PASS',c.name);count++;}console.log(count+' edition automation checks passed.');
