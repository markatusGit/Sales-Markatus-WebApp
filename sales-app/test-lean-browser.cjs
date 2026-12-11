const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{bulkFixture}=require('./test-sales-bulk.cjs');
(async()=>{
 const f=bulkFixture();f.config(70);f.doc(70,1001);f.finishBulk();
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 try{
  const page=await browser.newPage(),calls=[],errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());
  await page.exposeFunction('fixtureRpc',(name,args)=>{calls.push({name,args});return JSON.parse(JSON.stringify(f.ctx[name](...args)));});
  await page.evaluate(()=>{window.auditTimers=[];const real=window.setInterval;window.setInterval=(fn,ms)=>{window.auditTimers.push({fn,ms});return real(fn,ms);};const chain=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return f=>chain(f,fail);if(name==='withFailureHandler')return f=>chain(ok,f);return (...args)=>Promise.resolve(name==='getSalesLeanCompany'&&window.holdCompany).then(()=>window.fixtureRpc(name,args)).then(ok,fail);}});window.google={script:{run:chain(()=>{},()=>{})}};});
  await page.setContent(fs.readFileSync(__dirname+'/../hq-benchmark/Sales.html','utf8'));await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();
  assert.deepEqual(calls.map(c=>c.name),['getSalesLeanState']);assert.deepEqual(await page.evaluate(()=>auditTimers.map(t=>t.ms)),[]);
  // r49: exactly one background request for the customer name list after the start; Home stays as it is.
  for(let i=0;i<50&&calls.length<2;i++)await page.waitForTimeout(100);
  assert.deepEqual(calls.map(c=>[c.name,c.args[0]]),[['getSalesLeanState',undefined],['getSalesLeanView','customers']]);
  await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();
  for(let i=0;i<24;i++)await page.evaluate(()=>Promise.all(auditTimers.map(t=>t.fn())));
  await page.waitForTimeout(1200);
  assert.equal(calls.length,2,'No idle data polling or version checks on Home, customer list preloaded only once');
  await page.getByRole('button',{name:'Kunden',exact:true}).click();await page.getByLabel('Nach Namen suchen',{exact:true}).waitFor();
  assert.equal(calls.length,2,'Kunden opens from the preloaded list without a request');
  const beforeSearch=calls.length;await page.getByLabel('Nach Namen suchen',{exact:true}).fill('Synthetic');assert.equal(calls.length,beforeSearch);
  // r51: the customer page appears at once with all headings while the record is still loading.
  await page.evaluate(()=>{window.holdCompany=new Promise(r=>window.releaseCompany=r);});
  await page.getByRole('button',{name:'Synthetic prospect',exact:true}).click();await page.locator('[data-customer-loading]').waitFor();
  await page.getByRole('heading',{name:'Synthetic prospect',exact:true}).waitFor();
  for(const h of ['Allgemein','Ansprechpartner','Projekte','Kommunikation','Kontakt-Historie'])assert.equal(await page.getByRole('heading',{name:h,exact:true}).isVisible(),true,h+' visible while loading');
  assert.equal(await page.getByText('Kundendaten werden geladen …',{exact:true}).isVisible(),true);assert.equal(await page.locator('[data-customer-loading] button').count(),0,'no actions on placeholders');
  assert.equal(calls.filter(c=>c.name==='getSalesLeanCompany').length,0,'request still held');
  await page.evaluate(()=>{window.holdCompany=null;window.releaseCompany();});await page.locator('[data-customer-loading]').waitFor({state:'detached'});
  await page.getByRole('heading',{name:'Synthetic prospect',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Zur Kundenliste',exact:true}).isVisible(),true);
  assert.equal(calls.filter(c=>c.name==='getSalesLeanCompany').length,1);assert.deepEqual(errors,[]);
  await page.getByRole('button',{name:'Zur Kundenliste',exact:true}).click();await page.getByLabel('Nach Namen suchen',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Synthetic prospect',exact:true}).click();await page.getByRole('heading',{name:'Synthetic prospect',exact:true}).waitFor();assert.equal(calls.filter(c=>c.name==='getSalesLeanCompany').length,1);
  const stored=f.ctx.salesRead_('sales_companies/102');stored.company.name='Synthetic explicit refresh';f.ctx.salesWrite_('sales_companies/102',stored);
  for(let i=0;i<24;i++)await page.evaluate(()=>Promise.all(auditTimers.map(t=>t.fn())));
  assert.equal(await page.getByRole('heading',{name:'Synthetic prospect',exact:true}).count(),1);
  await page.getByRole('button',{name:'Aus Firebase neu laden',exact:true}).click();await page.getByRole('heading',{name:'Synthetic explicit refresh',exact:true}).waitFor();assert.equal(calls.filter(c=>c.name==='getSalesLeanCompany').length,2);
  await page.getByRole('button',{name:'Verwaltung',exact:true}).click();await page.getByRole('heading',{name:'Verwaltung',exact:true}).waitFor();
  await page.getByLabel('Zielumsatz netto (€)',{exact:true}).fill('321');await page.getByRole('button',{name:'Für alle in Firebase speichern',exact:true}).click();
  await page.getByText('Ziel und Termine dieser Ausgabe für alle Nutzer gespeichert.',{exact:false}).waitFor();
  assert.ok(calls.some(c=>c.name==='saveSalesLeanEditionSettings'));assert.ok(!calls.some(c=>c.name==='getSalesV1State'));
  const accessStart=calls.length;await page.getByLabel('Eine Adresse pro Zeile',{exact:false}).fill('pp@markatus.de\nsynthetic@example.invalid');await page.getByRole('button',{name:'Freigaben speichern',exact:true}).click();await page.getByText('E-Mail-Freigaben gespeichert.',{exact:true}).waitFor();
  assert.deepEqual(calls.slice(accessStart).map(c=>c.name),['saveSalesAccess']);assert.ok((await page.getByLabel('Eine Adresse pro Zeile',{exact:false}).inputValue()).includes('synthetic@example.invalid'));
  f.ctx.getSalesStorageInventoryPage=input=>({collection:input?.collection||'sales_meta',documents:1,payloadBytes:100,splitRoots:0,unreadable:0,references:[],chunkGroups:[],next:input?.collection?null:{collection:'sales_chunks'}});
  const inventoryStart=calls.length;await page.getByRole('button',{name:'Bestandsaufnahme starten',exact:true}).click();await page.getByText('Teilstand · weitere Seiten fehlen',{exact:false}).waitFor();assert.equal(calls.length,inventoryStart+1);
  await page.getByRole('button',{name:'Nächste Inventurseite lesen',exact:true}).click();await page.getByText('Durchlauf vollständig',{exact:false}).waitFor();assert.equal(calls.length,inventoryStart+2);assert.equal(calls.at(-1).name,'getSalesStorageInventoryPage');
  await page.getByRole('button',{name:'Mein Tag',exact:true}).click();await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();assert.ok((await page.locator('main').innerText()).includes('321,00'));
  await page.getByRole('button',{name:'Magazinverkauf',exact:true}).click();await page.getByRole('heading',{name:'Magazinverkauf',exact:true}).waitFor();
  const filterStart=calls.length;await page.getByLabel('Kunden suchen',{exact:true}).fill('Synthetic');await page.getByLabel('Historie',{exact:true}).selectOption('last5');assert.equal(calls.length,filterStart);
  assert.deepEqual(errors,[]);console.log('PASS idle has zero data calls; names search stays local; reopen uses cache; explicit refresh and settings patch stay scoped');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
