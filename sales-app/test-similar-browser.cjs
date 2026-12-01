const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{customerFixture}=require('./test-business.cjs');
// r46: similar customer names when a customer is created and in the customer search.
// 1. Matching rules, without a browser.
const sim=vm.runInNewContext(fs.readFileSync(__dirname+'/SalesSimilar.js','utf8')+';({find:salesSimilarFind,key:salesSimilarKey})',{salesBrowser:false});
const rows=['Maintal Betten GmbH','Autohaus Waldemar Grosch GmbH & Co. KG','Bäckerei Müller e.K.','Autohaus Schmidt GmbH','Bauer Elektro','Synthetic Alpha','Synthetic Beta'].map((name,i)=>({id:String(i+1),name}));
const names=q=>Array.from(sim.find(q,rows,3),r=>r.name);
assert.deepEqual(names('Maintalbetten'),['Maintal Betten GmbH'],'spaces');
assert.deepEqual(names('Maintalb'),['Maintal Betten GmbH'],'beginning of the name');
assert.deepEqual(names('Betten Maintal'),['Maintal Betten GmbH'],'word order');
assert.deepEqual(names('Autohaus Waldemar Grosch GmbH&KG'),['Autohaus Waldemar Grosch GmbH & Co. KG'],'legal form');
assert.deepEqual(names('Baeckerei Mueller'),['Bäckerei Müller e.K.'],'umlauts');
assert.deepEqual(names('Autohaus Schmitt'),['Autohaus Schmidt GmbH'],'typing error');
assert.deepEqual(names('Autohaus'),[],'a common word alone is no match');
assert.deepEqual(names('Elektro Meier'),[],'different customer');
assert.deepEqual(names('Ma'),[],'too short');
// Search only: beginning of a name or word with a typing error.
const search=q=>Array.from(sim.find(q,rows,5,true),r=>r.name);
assert.deepEqual(search('Meintal'),['Maintal Betten GmbH'],'typing error at the beginning');
assert.deepEqual(search('Beten'),['Maintal Betten GmbH'],'typing error in a later word');
assert.deepEqual(search('Waldemr Grosch'),['Autohaus Waldemar Grosch GmbH & Co. KG'],'later words with a typing error');
assert.deepEqual(search('Meint'),['Maintal Betten GmbH']);
assert.deepEqual(search('Zentral'),[],'unrelated word');
assert.deepEqual(names('Meintal'),[],'creating: a short beginning alone does not ask');
assert.equal(sim.find('Synthetic Alpa',rows,3)[0].name,'Synthetic Alpha','best match first');
// Speed in the normal JavaScript realm (a vm context slows global lookups down).
const fast=new Function('salesBrowser',fs.readFileSync(__dirname+'/SalesSimilar.js','utf8')+';return salesSimilarFind;')(false);
const many=Array.from({length:3000},(_,i)=>({id:'m'+i,name:'Synthetic Firma '+i+' Handels GmbH'})),t0=Date.now();
for(let i=0;i<20;i++)fast('Syntetic Firma 1234 Handel',many,3);
assert.ok((Date.now()-t0)/20<50,'3000 equally long names (worst case) in under 50 ms per check');
console.log('PASS similar-name rules (spaces, word order, legal forms, umlauts, typing errors, speed)');
// 2. In a real browser.
(async()=>{
 const f=customerFixture();f.ctx.salesLeanNames_();
 f.db['sales_meta/lean_names'].rows.push({id:'9001',hqId:'9001',name:'Maintal Betten GmbH'});
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1300,height:900}}),calls=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());
  await page.exposeFunction('fixtureRpc',(name,args)=>{calls.push(name);return JSON.parse(JSON.stringify(f.ctx[name](...args))??null);});
  await page.evaluate(()=>{
    const chain=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return f=>chain(f,fail);if(name==='withFailureHandler')return f=>chain(ok,f);return (...args)=>window.fixtureRpc(name,args).then(ok,fail);}});
    window.historyLog=[];
    window.google={script:{run:chain(()=>{},()=>{}),history:{push:(s,p,h)=>window.historyLog.push({kind:'push',state:s,hash:h}),replace:(s,p,h)=>window.historyLog.push({kind:'replace',state:s,hash:h}),setChangeHandler:fn=>{window.browserMove=fn;}},url:{getLocation:cb=>setTimeout(()=>cb({hash:'new',parameter:{}}),0)}}};
  });
  await page.setContent(fs.readFileSync(__dirname+'/../hq-benchmark/Sales.html','utf8'));
  await page.getByRole('heading',{name:'Eigene Firma anlegen',exact:true}).waitFor();
  await page.waitForFunction(()=>true);await page.waitForTimeout(50);
  assert.ok(calls.includes('getSalesLeanView'),'customer names load quietly with the form');
  const name=page.getByLabel('Unternehmensname',{exact:true}),dialog=page.locator('[data-similar-dialog]'),drafts=()=>Object.keys(f.db).filter(k=>k.startsWith('sales_drafts/')).length,before=drafts(),saves=()=>drafts()-before;
  // Leaving the name field asks.
  await name.fill('Maintalbetten');await name.press('Tab');
  await page.getByRole('dialog',{name:'Meinst du diesen Kunden?'}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:/Maintal Betten GmbH/}).count(),1);
  const out=path.join(__dirname,'../output');fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'r46-similar-dialog.png')});
  await dialog.getByRole('button',{name:'Nein, neuen Kunden anlegen',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await name.focus();await name.press('Tab');await page.waitForTimeout(80);assert.equal(await dialog.isVisible(),false,'answered names do not ask again');
  // Saving asks for a similar name and saves nothing until answered.
  for(const [label,value] of [['Straße','Synthetic street'],['Postleitzahl','00000'],['Ort','Synthetic city'],['Vorname','Synthetic'],['Nachname','Contact']])await page.getByLabel(label,{exact:true}).fill(value);
  await page.getByLabel('Verantwortlicher Benutzer',{exact:true}).selectOption('1');
  await name.fill('Synthetic Productioncustomer GmbH');
  await page.getByRole('button',{name:'In Firebase speichern',exact:true}).click();
  await page.getByRole('dialog',{name:'Meinst du diesen Kunden?'}).waitFor();assert.equal(saves(),0);
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(saves(),0,'Escape saves nothing');
  await page.getByRole('button',{name:'In Firebase speichern',exact:true}).click();await dialog.waitFor();
  // Picking the customer asks about the unsaved form first.
  await dialog.getByRole('button',{name:/Synthetic production customer/}).click();
  const leave=page.getByRole('dialog',{name:'Ungespeicherte Eingaben verwerfen?'});await leave.waitFor();
  await leave.getByRole('button',{name:'Auf der Seite bleiben',exact:true}).click();await leave.waitFor({state:'hidden'});
  assert.equal(await name.inputValue(),'Synthetic Productioncustomer GmbH','form kept');assert.equal(saves(),0);
  await page.getByRole('button',{name:'In Firebase speichern',exact:true}).click();await dialog.waitFor();
  await dialog.getByRole('button',{name:/Synthetic production customer/}).click();await leave.waitFor();
  await leave.getByRole('button',{name:'Verwerfen und Seite verlassen',exact:true}).click();
  await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.historyLog.at(-1)),{kind:'push',state:{view:'company',id:'101'},hash:'company=101'});assert.equal(saves(),0);
  // Back to the form: it is empty again. A clearly new name saves without a question.
  await page.evaluate(()=>window.browserMove({state:{view:'new'},location:{hash:''}}));await name.waitFor();
  assert.equal(await name.inputValue(),'','discarded input is gone');
  for(const [label,value] of [['Unternehmensname','Synthetic entirely different firm'],['Straße','Synthetic street'],['Postleitzahl','00000'],['Ort','Synthetic city'],['Vorname','Synthetic'],['Nachname','Contact']])await page.getByLabel(label,{exact:true}).fill(value);
  await page.getByLabel('Verantwortlicher Benutzer',{exact:true}).selectOption('1');
  await page.getByRole('button',{name:'In Firebase speichern',exact:true}).click();
  await page.getByRole('heading',{name:'Synthetic entirely different firm',exact:true}).waitFor();assert.equal(saves(),1);assert.equal(await dialog.isVisible(),false);
  // Customer search: exact hits first; without any, similar names are suggested.
  await page.getByRole('button',{name:'Kunden',exact:true}).click();const search=page.locator('#customer-name-search');await search.waitFor();
  await search.fill('Maintalb');await page.locator('[data-similar-hint]').waitFor();
  assert.match(await page.locator('[data-similar-hint]').innerText(),/Kein Kunde enthält genau „Maintalb“\. Meintest du:/);
  assert.equal(await page.getByRole('button',{name:'Maintal Betten GmbH',exact:true}).count(),1);
  await page.screenshot({path:path.join(out,'r46-similar-search.png')});
  await search.fill('Meintal');await page.getByRole('button',{name:'Maintal Betten GmbH',exact:true}).waitFor();
  await search.fill('Synthetic production');assert.equal(await page.locator('[data-similar-hint]').count(),0);
  assert.equal(await page.getByRole('button',{name:'Synthetic production customer',exact:true}).count(),1);
  await search.fill('Zzzz qqqq');await page.getByText('Keine passenden Kunden.').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS similar customers: question on leaving the name field and on saving, customer page via the leave question, search suggestions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
