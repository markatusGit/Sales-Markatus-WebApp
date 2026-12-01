const assert=require('node:assert/strict'),{bulkFixture}=require('./test-sales-bulk.cjs');
// r45: only customers of the HQ subsystem "Markatus" appear in the app; HQ itself is never changed.
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++;}
const M=[{name:'Markatus',isMaster:false,currency:'EUR'}],MASTER=[{name:'Master',isMaster:true,currency:'EUR'}];
function fixture(subsystems=true){
  const f=bulkFixture(),edition=f.config(70);
  f.remote.Companies[103]={id:103,name:'Synthetic old duplicate',updatedOn:'2026-01-01T00:00:00Z'};
  f.remote.ContactPersons[303]={id:303,companyId:103,firstName:'Synthetic',lastName:'Duplicate',updatedOn:'2026-01-01T00:00:00Z'};
  f.doc(70,1001);f.doc(70,1002,103);
  if(subsystems){f.remote.Companies[101].subsystems=M;f.remote.Companies[102].subsystems=[...M,...MASTER];f.remote.Companies[103].subsystems=MASTER;}
  else for(const id of [101,102,103])delete f.remote.Companies[id].subsystems;
  f.edition=edition;return f;
}
const hqWrites=f=>f.calls.filter(c=>c.method&&c.method!=='get').length;
const names=f=>(f.db['sales_meta/lean_names']?.rows||[]).map(r=>String(r.hqId||r.id));
test('first import: a customer only in "Master" never gets a customer file, directory entry or edition invoice',()=>{
  const f=fixture(),writes=hqWrites(f),run=f.finishBulk();
  assert.equal(run.state,'completed',JSON.stringify(run.errors));
  assert.deepEqual([...f.db['sales_meta/company_scope'].outIds],['103']);
  assert.equal(f.db['sales_companies/103'],undefined);assert.equal(f.db['sales_directory/103'],undefined);
  assert.ok(f.db['sales_companies/101']&&f.db['sales_companies/102'],'Markatus and Markatus+Master stay');
  assert.deepEqual([...f.db['sales_editions/'+f.edition].documents.map(d=>String(d.id))],['1001'],'invoice of the hidden customer leaves the edition');
  assert.ok(!f.db['sales_editions/'+f.edition].companyIds.includes('103'));
  assert.ok(!f.ctx.salesV1Index_().entries.some(e=>String(e.company.id)==='103'));
  assert.equal(f.ctx.salesBulkGet_(['sales_rawcompanies/103'])['sales_rawcompanies/103'].row.name,'Synthetic old duplicate','raw HQ copy stays for the HQ reconciliation');
  assert.equal(hqWrites(f),writes,'HQ is never changed');
});
test('existing data without subsystems: the next change sync checks all companies once and hides only "Master" customers',()=>{
  const f=fixture(false);f.finishBulk();
  assert.equal(f.db['sales_meta/company_scope'],undefined,'nothing hidden while HQ delivered no subsystems');assert.ok(f.db['sales_companies/103']);
  f.ctx.salesLeanNames_();assert.ok(names(f).includes('103'));
  f.db['sales_jobs/open-103']={id:'open-103',kind:'entityChange',business:1,entity:'company',hqId:103,state:'pending',createdAt:'2026-12-01T00:00:00Z'};
  f.remote.Companies[101].subsystems=M;f.remote.Companies[102].subsystems=M;f.remote.Companies[103].subsystems=MASTER;
  const writes=hqWrites(f),run=f.finishBulk();
  assert.ok(['completed','completedWithErrors'].includes(run.state),JSON.stringify(run.errors));
  const scans=f.calls.filter(c=>/^\/v2\/Companies\?.*&expand=Subsystems$/.test(c.path));assert.equal(scans.length,1,'one pass with subsystems only');
  assert.deepEqual([...f.db['sales_meta/company_scope'].outIds],['103']);
  assert.equal(f.db['sales_companies/103'],undefined);assert.equal(f.db['sales_directory/103'],undefined);assert.ok(!names(f).includes('103'));
  assert.equal(f.db['sales_jobs/open-103'].state,'canceled');assert.match(f.db['sales_jobs/open-103'].message,/Subsystem „Markatus“/);
  assert.match(run.notices.map(n=>n.message).join(' '),/1 Kunde außerhalb des Subsystems „Markatus“ ausgeblendet · 1 offener App-Auftrag dieser Kunden gestoppt/);
  assert.deepEqual([...f.db['sales_editions/'+f.edition].documents.map(d=>String(d.id))],['1001']);
  assert.equal(hqWrites(f),writes,'HQ is never changed');
  // A further sync does not scan all companies again.
  const before=f.calls.length;f.finishBulk();assert.equal(f.calls.slice(before).filter(c=>/&expand=Subsystems$/.test(c.path)).length,0);
});
test('a hidden customer added to "Markatus" in HQ appears again; one leaving "Markatus" disappears',()=>{
  const f=fixture();f.finishBulk();
  f.remote.Companies[103].subsystems=[...MASTER,...M];f.remote.Companies[103].updatedOn=new Date(Date.now()+60000).toISOString();
  f.remote.Companies[102].subsystems=MASTER;f.remote.Companies[102].updatedOn=new Date(Date.now()+60000).toISOString();
  const run=f.finishBulk();
  assert.deepEqual([...f.db['sales_meta/company_scope'].outIds],['102']);
  assert.equal(f.db['sales_companies/103'].company.name,'Synthetic old duplicate');assert.equal(f.db['sales_companies/102'],undefined);
  assert.match(run.notices.map(n=>n.message).join(' '),/1 Kunde ist wieder im Subsystem „Markatus“ und wieder sichtbar/);
});
test('safety: an HQ answer without any "Markatus" customer hides nothing',()=>{
  const f=fixture();f.ctx.salesScopeDoc_=()=>null;
  f.ctx.salesHqGet_=()=>({data:[{id:1,subsystems:MASTER},{id:2,subsystems:MASTER}],headers:{'hellohq-count':2}});
  assert.throws(()=>f.ctx.salesScopeScan_({notices:[]},{}),/kein Unternehmen im Subsystem „Markatus“/);
  f.ctx.salesHqGet_=()=>({data:[{id:1},{id:2}],headers:{'hellohq-count':2}});const run={notices:[]};
  assert.equal(f.ctx.salesScopeScan_(run,{}),true);assert.equal(run.scopeScan,undefined);assert.match(run.notices[0].message,/keine Subsysteme geliefert/);
  assert.equal(f.ctx.salesScopeIn_({subsystems:[{id:4}]}),null,'a subsystem without name is unknown, never "outside"');
  assert.equal(f.ctx.salesScopeIn_({subsystems:[{name:' markatus '}]}),true);assert.equal(f.ctx.salesScopeIn_({subsystems:[]}),false);
});
console.log('PASS '+count+' subsystem scope tests');
