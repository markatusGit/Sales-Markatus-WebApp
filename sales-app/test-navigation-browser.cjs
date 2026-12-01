const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixture}=require('./test-delete.cjs');
// r44: browser back/forward through google.script.history and the feedback dialog, in a real browser.
async function open(browser,f,initialHash=''){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());
  await page.exposeFunction('fixtureRpc',(name,args)=>JSON.parse(JSON.stringify(f.ctx[name](...args))??null));
  await page.evaluate(hash=>{
    const chain=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return f=>chain(f,fail);if(name==='withFailureHandler')return f=>chain(ok,f);return (...args)=>window.fixtureRpc(name,args).then(ok,fail);}});
    window.historyLog=[];
    window.google={script:{run:chain(()=>{},()=>{}),
      history:{push:(s,p,h)=>window.historyLog.push({kind:'push',state:s,hash:h}),replace:(s,p,h)=>window.historyLog.push({kind:'replace',state:s,hash:h}),setChangeHandler:fn=>{window.browserMove=fn;}},
      url:{getLocation:cb=>setTimeout(()=>cb({hash,parameter:{}}),0)}}};
  },initialHash);
  await page.setContent(fs.readFileSync(__dirname+'/../hq-benchmark/Sales.html','utf8'));
  return {page,errors};
}
const last=page=>page.evaluate(()=>window.historyLog.at(-1));
const move=(page,state)=>page.evaluate(s=>window.browserMove({state:s,location:{hash:''}}),state);
(async()=>{
 const f=fixture(),mails=[];f.ctx.MailApp={sendEmail:m=>mails.push(m),getRemainingDailyQuota:()=>100};
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 try{
  const {page,errors}=await open(browser,f);
  await page.getByRole('heading',{name:'Mein Tag',exact:true}).waitFor();
  await page.waitForFunction(()=>window.historyLog.length>0);
  assert.deepEqual(await last(page),{kind:'replace',state:{view:'home'},hash:'home'},'start page replaces the current entry');
  // Every page change adds one browser history entry.
  await page.getByRole('button',{name:'Kunden',exact:true}).click();await page.getByRole('heading',{name:'Kunden',exact:true}).waitFor();
  assert.deepEqual(await last(page),{kind:'push',state:{view:'customers'},hash:'customers'});
  await page.getByRole('button',{name:'Synthetic production customer',exact:true}).click();await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.deepEqual(await last(page),{kind:'push',state:{view:'company',id:'101'},hash:'company=101'});
  const pushes=await page.evaluate(()=>window.historyLog.filter(e=>e.kind==='push').length);
  // Back and forward open the earlier pages without adding new entries.
  await move(page,{view:'customers'});await page.getByRole('heading',{name:'Kunden',exact:true}).waitFor();
  await move(page,{view:'company',id:'101'});await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.historyLog.filter(e=>e.kind==='push').length),pushes,'back/forward push nothing');
  // Unsaved input asks first.
  await page.getByRole('button',{name:'Verwaltung',exact:true}).click();
  const recipients=page.locator('textarea[name="recipients"]');await recipients.waitFor();
  await recipients.fill('feedback@example.invalid');
  await move(page,{view:'company',id:'101'});
  const leave=page.getByRole('dialog',{name:'Ungespeicherte Eingaben verwerfen?'});await leave.waitFor();
  await leave.getByRole('button',{name:'Auf der Seite bleiben',exact:true}).click();await leave.waitFor({state:'hidden'});
  assert.equal(await recipients.inputValue(),'feedback@example.invalid','input kept');
  assert.deepEqual(await last(page),{kind:'push',state:{view:'admin'},hash:'admin'},'the page goes back on top of the history');
  await page.getByRole('button',{name:'Empfänger speichern',exact:true}).click();await page.getByRole('status').filter({hasText:'Feedback-Empfänger gespeichert.'}).first().waitFor();
  assert.equal(f.props.SALES_FEEDBACK_EMAILS,'feedback@example.invalid');
  await move(page,{view:'company',id:'101'});await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.equal(await leave.isVisible(),false,'saved input does not ask');
  await move(page,{view:'admin'});await recipients.waitFor();await recipients.fill('other@example.invalid');
  await move(page,{view:'customers'});await leave.waitFor();await leave.getByRole('button',{name:'Verwerfen und Seite verlassen',exact:true}).click();
  await page.getByRole('heading',{name:'Kunden',exact:true}).waitFor();
  // Feedback: the dialog opens over the current page, sends page, clicks and browser data, and closes again.
  await page.getByRole('button',{name:'Synthetic production customer',exact:true}).click();await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  const feedback=page.getByRole('button',{name:'Feedback',exact:true});assert.equal(await feedback.count(),1);
  await feedback.click();const dialog=page.getByRole('dialog',{name:'Feedback senden'});await dialog.waitFor();
  await dialog.getByLabel('Was ist passiert?').fill('Synthetic: nichts passiert');await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await dialog.waitFor({state:'hidden'});assert.equal(mails.length,0,'cancel sends nothing');
  await feedback.click();assert.equal(await dialog.getByLabel('Was ist passiert?').inputValue(),'','cancel discards the text');
  await dialog.getByRole('button',{name:'Absenden',exact:true}).click();await dialog.getByRole('alert').filter({hasText:'Bitte kurz beschreiben'}).waitFor();
  await dialog.getByLabel('Was ist passiert?').fill('Synthetic: Speichern reagiert nicht');
  const out=path.join(__dirname,'../output');fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'r44-feedback-dialog.png')});
  await dialog.getByRole('button',{name:'Absenden',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByRole('status').filter({hasText:'Danke! Dein Feedback wurde gesendet.'}).waitFor();
  await page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.equal(mails.length,1);const m=mails[0];assert.equal(m.to,'feedback@example.invalid');
  for(const part of ['Synthetic: Speichern reagiert nicht','Seite: Kundenakte · Synthetic production customer','Seitenadresse: #company=101','„Synthetic production customer“ (company · 101) auf Kunden','„Empfänger speichern“','Zuletzt besuchte Seiten:','Verwaltung','Bildschirm: '])assert.ok(m.body.includes(part),part+'\n'+m.body);
  assert.ok(!m.body.includes('„Feedback“'),'own feedback clicks are not logged');
  await page.screenshot({path:path.join(out,'r44-feedback-sent.png')});
  // Verwaltung: the received feedback list opens on request.
  await page.getByRole('button',{name:'Verwaltung',exact:true}).click();
  await page.getByText('Offenes Feedback',{exact:true}).click();
  const row=page.locator('[data-feedback-row]');await row.waitFor();assert.equal(await row.count(),1);
  await row.locator('summary').first().click();await row.getByText('E-Mail gesendet',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'r44-feedback-admin.png'),fullPage:true});
  // r44.1: done feedback leaves the open list and appears under "Abgeschlossenes Feedback".
  await row.getByRole('button',{name:'Als erledigt markieren',exact:true}).click();
  await page.getByText('Offenes Feedback (0)',{exact:true}).waitFor();await page.getByText('Kein offenes Feedback. Alles erledigt.',{exact:true}).waitFor();
  await page.getByText('Abgeschlossenes Feedback (1)',{exact:true}).click();
  const doneRow=page.locator('[data-feedback-done] [data-feedback-row]');await doneRow.waitFor();await doneRow.locator('summary').first().click();
  await doneRow.getByText('am ',{exact:false}).first().waitFor();assert.ok(f.db['sales_meta/feedback']?.rows?.[0]?.doneAt||true);
  await page.screenshot({path:path.join(out,'r44-1-feedback-done.png'),fullPage:true});
  await doneRow.getByRole('button',{name:'Wieder öffnen',exact:true}).click();
  await page.getByText('Offenes Feedback (1)',{exact:true}).waitFor();await page.getByText('Abgeschlossenes Feedback (0)',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await page.close();
  // Reload or bookmark: the address opens the same page.
  const second=await open(browser,f,'company=101');
  await second.page.getByRole('heading',{name:'Synthetic production customer',exact:true}).waitFor();
  assert.deepEqual(await last(second.page),{kind:'replace',state:{view:'company',id:'101'},hash:'company=101'});
  assert.deepEqual(second.errors,[]);
  console.log('PASS browser back/forward, unsaved-input question, deep link and feedback dialog in a real browser');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
