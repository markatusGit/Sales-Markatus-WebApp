const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{customerFixture}=require('./test-business.cjs'),{salesPermissions_}=require('./SalesPermissions.js');
// r47: technical notes only for users with the right "notes.technical"; the admin has it by default and may switch it off.
assert.equal(salesPermissions_({})['notes.technical'],false,'new users do not see technical notes');
assert.equal(salesPermissions_({'notes.technical':true})['notes.technical'],true);
assert.equal(salesPermissions_({},true)['notes.technical'],true,'admin: on by default');
assert.equal(salesPermissions_({'notes.technical':false},true)['notes.technical'],false,'admin: switchable for themselves');
assert.equal(salesPermissions_({'notes.technical':false},true)['sync.run'],true,'other admin rights stay');
console.log('PASS right "notes.technical": off for users, on for the admin by default, switchable');
const TECH=['Unternehmen und Interessenten aus Firebase','Apps Script · Firebase · HQ','Lesedaten aus HQ','Firebase-Daten geladen.'];
const COMPANY_TECH=['Stammdatenänderungen werden beim gemeinsamen HQ-Sync übertragen.','Letzter vollständiger Historienimport'];
const DRAFT_TECH=['Nur in Firebase','Noch keine HQ-ID','Der HQ-Abgleich erfolgt in zwei getrennten Schritten','HQ-Auftrag ansehen','HQ wurde noch nicht verändert.'];
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 try{
  // The local test page runs without login; the switch below stands in for the user's right.
  const html=fs.readFileSync(__dirname+'/../hq-benchmark/Sales.html','utf8'),marker='function salesTech(){';assert.equal(html.split(marker).length,2);
  const page=await browser.newPage({viewport:{width:1300,height:900}}),errors=[];
  for(const tech of [false,true]){
   const f=customerFixture();f.ctx.saveSalesCompany({...f.input,name:'Synthetic local customer'});
   page.removeAllListeners('pageerror');page.on('pageerror',e=>errors.push(e.message));
   await page.unrouteAll();await page.route('**/*',r=>r.abort());
   await page.exposeFunction('fixtureRpc'+tech,(name,args)=>JSON.parse(JSON.stringify(f.ctx[name](...args))??null));
   await page.evaluate(([tech,fn])=>{window.__tech=tech;const chain=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return f=>chain(f,fail);if(name==='withFailureHandler')return f=>chain(ok,f);return (...args)=>window[fn](name,args).then(ok,fail);}});window.google={script:{run:chain(()=>{},()=>{})}};},[tech,'fixtureRpc'+tech]);
   await page.setContent(html.replace(marker,marker+'if(window.__tech!==undefined)return window.__tech;'));
   await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();
   await page.getByRole('button',{name:'Kunden',exact:true}).click();await page.getByRole('heading',{name:'Kunden',exact:true}).waitFor();
   const text=await page.locator('#magazin-vertrieb').innerText();
   for(const t of TECH)assert.equal(text.includes(t),tech,(tech?'shown: ':'hidden: ')+t);
   assert.equal(/Stand 2026-/.test(text),tech,'version label');
   assert.equal(await page.locator('.m-status').isVisible(),tech,'empty status line is hidden');
   await page.getByRole('button',{name:'Synthetic production customer',exact:true}).click();await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
   const company=await page.locator('#magazin-vertrieb').innerText();
   for(const t of COMPANY_TECH)assert.equal(company.includes(t),tech,(tech?'shown: ':'hidden: ')+t);
   assert.ok(company.includes('Kontakt-Historie'),'working content stays');
   assert.equal(company.includes('Einträge in Firebase'),tech,'history count');
   await page.getByRole('button',{name:tech?'Aus Firebase neu laden':'Neu laden',exact:true}).click();
   await page.getByRole('status').filter({hasText:tech?'Firmendetails aus Firebase geladen.':'Kundenakte aktualisiert.'}).waitFor();
   await page.getByRole('button',{name:'Zur Kundenliste',exact:true}).click();
   await page.getByRole('button',{name:'Synthetic local customer',exact:true}).click();
   await page.getByRole('heading',{name:'Synthetic local customer',exact:true}).waitFor();
   const draft=await page.locator('main').innerText();
   for(const t of DRAFT_TECH)assert.equal(draft.includes(t),tech,t);
   assert.equal(await page.getByRole('button',{name:'Firmendaten bearbeiten',exact:true}).isEnabled(),true);
   await page.getByRole('button',{name:'Ansprechpartner',exact:true}).click();await page.getByRole('heading',{name:'Ansprechpartner',exact:true}).waitFor();
   const contacts=await page.locator('#magazin-vertrieb').innerText();
   for(const t of ['Alle importierten Kontakte und lokal angelegten Ansprechpartner','Kontakte erscheinen nach erfolgreichem Kundendetailimport'])assert.equal(contacts.includes(t),tech,t);
   if(!tech){const out=path.join(__dirname,'../output');fs.mkdirSync(out,{recursive:true});await page.getByRole('button',{name:'Kunden',exact:true}).click();await page.getByRole('button',{name:'Synthetic production customer',exact:true}).click();await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();await page.screenshot({path:path.join(out,'r47-company-without-tech.png')});}
  }
  assert.deepEqual(errors,[]);console.log('PASS technical notes hidden without the right and shown with it (header, status line, side bar, footer, customers, customer page, contacts)');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
