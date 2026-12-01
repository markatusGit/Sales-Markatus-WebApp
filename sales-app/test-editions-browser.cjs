// r48: issue proposals under "Meine Änderungen", nightly switch in "Datenabgleich", planned revenue in magazine sales.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{customerFixture}=require('./test-business.cjs');
function fixture(){
  const f=customerFixture();vm.runInContext(fs.readFileSync(__dirname+'/SalesEditionsAuto.gs','utf8'),f.ctx);
  // Nightly switch without Apps Script triggers: the worker module is covered by test-editions-auto.cjs.
  vm.runInContext("var SALES_NIGHTLY_HOUR=2,SALES_NIGHTLY_READ_LIMIT=40000,__night=false;function salesNightlyEnabled_(){return __night;}function setupSalesNightlySync(){__night=true;return {enabled:true,hour:2,limit:40000,message:'Nachtlauf eingerichtet: jede Nacht gegen 2 Uhr.'};}function stopSalesNightlySync(){__night=false;return {enabled:false,hour:2,limit:40000,message:'Nachtlauf ausgeschaltet.'};}",f.ctx);
  const settings=(adDeadline)=>({targetCents:null,adDeadline,printDate:'',releaseDate:'',revision:0});
  const base={projectNumber:'P',companyIds:['101'],companies:[],excludedDocumentIds:[],issues:[],complete:true,syncEnabled:true,changes:[],loadedAt:'2026-11-30T10:00:00Z'};
  f.db['sales_editions/project-570']={...base,id:'project-570',magazine:'COBURGER',issue:70,projectId:'570',projectName:'COBURGER Ausgabe #70',settings:settings('2026-10-01'),documents:[{id:'1',companyId:'101',cents:50000,type:'Invoice',date:'2026-09-01',number:'RE-1'}],plans:[]};
  f.db['sales_editions/project-571']={...base,id:'project-571',magazine:'COBURGER',issue:71,projectId:'571',projectName:'COBURGER Ausgabe #71',settings:settings('2099-01-15'),documents:[],plans:[{id:'9',companyId:'101',cents:90000,description:'Anzeige 1/1'}],autoAddedAt:new Date().toISOString(),source:'hq-auto'};
  f.db['sales_editions/project-572']={...base,id:'project-572',magazine:'COBURGER',issue:72,projectId:'572',projectName:'COBURGER Ausgabe #72',settings:settings('2099-03-15'),documents:[],plans:[]};
  f.db['sales_meta/edition_auto']={version:1,templateId:'7',starts:{coburger:70},ignored:[],ignoredMagazines:[],
    proposals:[{id:'p-name',key:'project:573',kind:'name',projectId:'573',projectNumber:'P573',projectName:'COBURGER Ausgabe 73',reason:'Projekt mit Vorlage „Medienhaus“, der Name passt aber nicht zum Muster „NAME Ausgabe #N“.',at:'2026-12-01T02:10:00Z'}],
    notices:[{id:'n-1',at:'2026-12-01T02:11:00Z',text:'Neu aus HQ: COBURGER #71.'}]};
  f.remote.Projects=f.remote.Projects||{};f.remote.Projects[573]={id:573,name:'COBURGER Ausgabe 73',number:'P573',companyId:101};
  return f;
}
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
  try{
    const html=fs.readFileSync(__dirname+'/../hq-benchmark/Sales.html','utf8'),f=fixture(),errors=[];
    const page=await browser.newPage({viewport:{width:1300,height:900}});page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.abort());
    await page.exposeFunction('fixtureRpc',(name,args)=>JSON.parse(JSON.stringify(f.ctx[name](...args))??null));
    await page.evaluate(()=>{const chain=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return f=>chain(f,fail);if(name==='withFailureHandler')return f=>chain(ok,f);return (...args)=>window.fixtureRpc(name,args).then(ok,fail);}});window.google={script:{run:chain(()=>{},()=>{})}};});
    await page.setContent(html);
    await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();
    // Preselected: the next issue whose ad deadline has not passed (#71), not the newest (#72).
    const home=await page.locator('#magazin-vertrieb').innerText();
    assert.ok(home.includes('COBURGER · Ausgabe #71'),'next issue to sell is preselected');
    assert.ok(home.includes('zusätzlich geplant 900,00'),'planned revenue in the summary');
    assert.ok(await page.locator('select[name="v1Edition"] option',{hasText:'#71 · aktuell im Verkauf · neu aus HQ'}).count(),'issue list marks current and new issues');
    console.log('PASS next issue preselected, planned revenue and markers shown');

    await page.getByRole('button',{name:'Magazinverkauf',exact:true}).click();await page.getByRole('heading',{name:'Magazinverkauf',exact:true}).waitFor();
    await page.locator('#customer-rows').getByText('Geplant 900,00 €').waitFor();
    await page.locator('select[name="v1History"]').selectOption('last5');
    console.log('PASS magazine sales shows planned revenue per customer');

    await page.getByRole('button',{name:'Meine Änderungen',exact:true}).click();await page.getByRole('heading',{name:'Meine Änderungen',exact:true}).waitFor();
    const row=page.locator('[data-edition-review="p-name"]');await row.waitFor();
    assert.ok((await row.innerText()).includes('HQ-Projekt passt nicht zum Namensmuster'));
    await row.locator('input[name="magazine"]').fill('COBURGER');await row.locator('input[name="issue"]').fill('73');
    await row.getByRole('button',{name:'Als Ausgabe übernehmen',exact:true}).click();
    await page.getByRole('status').filter({hasText:'COBURGER #73 übernommen'}).waitFor();
    assert.equal(f.db['sales_editions/project-573'].issue,73);assert.equal(await page.locator('[data-edition-review="p-name"]').count(),0);
    const notice=page.locator('[data-edition-review="n-1"]');await notice.getByRole('button',{name:'Erledigt',exact:true}).click();
    await page.getByRole('status').filter({hasText:'Hinweis erledigt.'}).waitFor();assert.equal(f.db['sales_meta/edition_auto'].notices.length,0);
    console.log('PASS admin takes a proposed issue and clears a notice under "Meine Änderungen"');

    await page.getByRole('button',{name:'Datenabgleich',exact:true}).click();await page.getByRole('heading',{name:'HQ-Synchronisation',exact:true}).waitFor();
    const nightly=page.locator('#nightly-sync');await nightly.getByText('Ausgeschaltet').waitFor();
    await nightly.getByRole('button',{name:'Nachtlauf um 2 Uhr einschalten',exact:true}).click();
    await page.locator('#nightly-sync').getByText('Eingeschaltet · startet jede Nacht gegen 2 Uhr').waitFor();
    assert.ok((await page.locator('#nightly-sync').innerText()).includes('40.000 Firebase-Lesezugriffe'));
    console.log('PASS admin switches the nightly sync on in "Datenabgleich"');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
  console.log('4 edition browser checks passed.');
})().catch(e=>{console.error(e);process.exit(1);});
