const assert=require('node:assert/strict');
const {authFixture}=require('./test-auth.cjs');
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++;}
function fixture(){
  const f=authFixture(),store=new Map(),mails=[];f.mail={error:''};
  f.ctx.salesRead_=p=>store.has(p)?JSON.parse(store.get(p)):null;
  f.ctx.salesWrite_=(p,v)=>{f.ctx.salesPath_(p);store.set(p,JSON.stringify(v));};
  f.ctx.MailApp={sendEmail:m=>{if(f.mail.error)throw Error(f.mail.error);mails.push(m);},getRemainingDailyQuota:()=>1500};
  return {...f,store,mails};
}
const context={page:{label:'Kundenakte · Synthetic',hash:'company=101',heading:'Synthetic',status:'Firebase-Daten geladen.',customer:'Synthetic · HQ-ID 101'},
  pages:[{at:'2026-12-01T09:00:00Z',label:'Kunden'},{at:'2026-12-01T09:01:00Z',label:'Kundenakte · Synthetic'}],
  clicks:[{at:'2026-12-01T09:01:00Z',label:'Synthetic',action:'company',target:'101',page:'Kunden'}],errors:[{at:'2026-12-01T09:02:00Z',text:'Synthetic error'}],
  client:{release:'2026-12-01-r44',agent:'Synthetic browser',language:'de-DE',screen:'1920×1080',window:'1200×800',theme:'dunkel',timezone:'Europe/Berlin',online:true}};
const rid=n=>String(n).repeat(32).slice(0,32);
test('any signed-in user sends feedback; it is stored and mailed with page, clicks and errors to all recipients',()=>{
  const f=fixture();f.props.SALES_FEEDBACK_EMAILS='a@example.invalid,b@example.invalid';f.request(f.user('reader'));
  const r=f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(1),text:'Der Speichern-Knopf reagiert nicht.',context}]);
  assert.match(r.message,/gesendet/);assert.equal(f.mails.length,1);
  const m=f.mails[0];assert.equal(m.to,'a@example.invalid,b@example.invalid');assert.equal(m.replyTo,'reader@example.invalid');assert.match(m.subject,/Feedback von reader@example\.invalid · Kundenakte · Synthetic/);
  for(const part of ['Der Speichern-Knopf reagiert nicht.','Seitenadresse: #company=101','„Synthetic“ (company · 101) auf Kunden','Synthetic error','Synthetic browser','Kunde: Synthetic · HQ-ID 101','Feedback-ID: '+rid(1)])assert.ok(m.body.includes(part),part);
  const index=f.ctx.salesRead_('sales_meta/feedback');assert.equal(index.rows.length,1);assert.equal(index.rows[0].mail.state,'sent');assert.equal(index.rows[0].author,'reader@example.invalid');
  assert.equal(f.ctx.salesRead_('sales_feedback/'+rid(1)).context.clicks[0].label,'Synthetic');
});
test('a repeated request after a lost answer sends no second mail and stores no second entry',()=>{
  const f=fixture();f.props.SALES_FEEDBACK_EMAILS='a@example.invalid';f.request(f.user('reader'));
  f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(2),text:'Synthetic',context}]);f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(2),text:'Synthetic',context}]);
  assert.equal(f.mails.length,1);assert.equal(f.ctx.salesRead_('sales_meta/feedback').rows.length,1);
});
test('without recipients or with a mail error the feedback is still stored and the user is told',()=>{
  const f=fixture();f.request(f.user('reader'));
  assert.match(f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(3),text:'Synthetic',context}]).message,/keine Empfängeradresse/);
  f.props.SALES_FEEDBACK_EMAILS='a@example.invalid';f.mail.error='Synthetic: missing permission';
  assert.match(f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(4),text:'Synthetic',context}]).message,/E-Mail konnte nicht gesendet/);
  const rows=f.ctx.salesRead_('sales_meta/feedback').rows;assert.deepEqual(rows.map(r=>r.mail.state),['failed','noRecipients']);assert.match(rows[0].mail.message,/missing permission/);
});
test('empty text, oversized input and unknown request keys are rejected; context is size-limited',()=>{
  const f=fixture();f.request(f.user('reader'));
  assert.throws(()=>f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(5),text:'  ',context}]),/Pflichtfeld/);
  assert.throws(()=>f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:'../x',text:'Synthetic',context}]),/Datensatzkennung/);
  const big={...context,clicks:Array.from({length:500},(_,i)=>({at:'2026-12-01T09:00:00Z',label:'x'.repeat(2000),action:'a'+i}))};
  f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(6),text:'Synthetic',context:big}]);
  const stored=f.ctx.salesRead_('sales_feedback/'+rid(6)).context;assert.ok(stored.clicks.length<=15);assert.ok(JSON.stringify(stored).length<=12000);assert.equal(stored.clicks[0].label.length,500);
});
test('the list keeps the latest 100 entries, newest first',()=>{
  const f=fixture();f.request(f.user('reader'));
  for(let i=0;i<102;i++)f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:('f'+String(i).padStart(3,'0')).padEnd(32,'x'),text:'Synthetic '+i,context}]);
  const rows=f.ctx.salesRead_('sales_meta/feedback').rows;assert.equal(rows.length,100);assert.equal(rows[0].text,'Synthetic 101');
});
test('recipients: "settings.edit" may change them, "settings.read" only sees them, others see nothing',()=>{
  const f=fixture();f.request(f.user('reader'));
  for(const method of ['getSalesFeedbackSettings','listSalesFeedback'])assert.throws(()=>f.ctx.salesAuthDispatch_(method,[]),/AUTH_DENIED/);
  assert.throws(()=>f.ctx.salesAuthDispatch_('saveSalesFeedbackSettings',[{recipients:'x@example.invalid'}]),/AUTH_DENIED/);
  f.request(f.user('viewer',{'settings.read':true}));assert.deepEqual([...f.ctx.salesAuthDispatch_('getSalesFeedbackSettings',[]).recipients],[]);
  assert.throws(()=>f.ctx.salesAuthDispatch_('saveSalesFeedbackSettings',[{recipients:'x@example.invalid'}]),/AUTH_DENIED/);
  f.request(f.user('manager',{'settings.edit':true}));
  const r=f.ctx.salesAuthDispatch_('saveSalesFeedbackSettings',[{recipients:'A@Example.invalid\nb@example.invalid, a@example.invalid'}]);
  assert.deepEqual([...r.recipients],['a@example.invalid','b@example.invalid']);assert.equal(f.props.SALES_FEEDBACK_EMAILS,'a@example.invalid,b@example.invalid');
  assert.throws(()=>f.ctx.salesAuthDispatch_('saveSalesFeedbackSettings',[{recipients:'kein-mail'}]),/Ungültige E-Mail/);
  assert.equal(f.ctx.salesAuthDispatch_('listSalesFeedback',[]).recipients.length,2);
  f.ctx.salesAuthDispatch_('saveSalesFeedbackSettings',[{recipients:''}]);assert.equal(f.props.SALES_FEEDBACK_EMAILS,'');
});
test('feedback functions cannot be called directly without the login gateway',()=>{
  const f=fixture();for(const fn of ['submitSalesFeedback','listSalesFeedback','getSalesFeedbackSettings','saveSalesFeedbackSettings','setSalesFeedbackDone'])assert.throws(()=>f.ctx[fn]({requestId:rid(7),id:rid(7),done:true,text:'Synthetic',recipients:''}),/AUTH_REQUIRED/);
  assert.equal(f.mails.length,0);
});
test('r44.1: "settings.edit" marks feedback done and opens it again; others may not',()=>{
  const f=fixture();f.request(f.user('reader'));f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:rid(8),text:'Synthetic',context}]);
  assert.throws(()=>f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:true}]),/AUTH_DENIED/);
  f.request(f.user('viewer',{'settings.read':true}));assert.throws(()=>f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:true}]),/AUTH_DENIED/);
  f.request(f.user('manager',{'settings.edit':true}));
  const r=f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:true}]);assert.match(r.message,/erledigt/);assert.equal(r.feedback.doneBy,'manager@example.invalid');
  assert.ok(f.ctx.salesRead_('sales_meta/feedback').rows[0].doneAt);assert.ok(f.ctx.salesRead_('sales_feedback/'+rid(8)).doneAt,'archive follows');
  assert.match(f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:true}]).message,/bereits erledigt/);
  f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:false}]);
  assert.equal(f.ctx.salesRead_('sales_meta/feedback').rows[0].doneAt,undefined);assert.equal(f.ctx.salesRead_('sales_feedback/'+rid(8)).doneAt,undefined);
  assert.throws(()=>f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(9),done:true}]),/nicht mehr in der Liste/);
  assert.throws(()=>f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:rid(8),done:'ja'}]),/Ungültige Angabe/);
});
test('r44.1: a full list drops completed entries first and keeps older open ones',()=>{
  const f=fixture();f.request(f.user('manager',{'settings.edit':true}));const id=i=>('g'+String(i).padStart(3,'0')).padEnd(32,'x');
  for(let i=0;i<100;i++)f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:id(i),text:'Synthetic '+i,context}]);
  for(let i=1;i<100;i++)f.ctx.salesAuthDispatch_('setSalesFeedbackDone',[{id:id(i),done:true}]);
  for(let i=100;i<105;i++)f.ctx.salesAuthDispatch_('submitSalesFeedback',[{requestId:id(i),text:'Synthetic '+i,context}]);
  const rows=f.ctx.salesRead_('sales_meta/feedback').rows;assert.equal(rows.length,100);
  assert.ok(rows.some(r=>r.id===id(0)),'oldest open entry kept');assert.ok(!rows.some(r=>r.id===id(1)),'oldest done entry dropped');
});
console.log('PASS '+count+' feedback backend tests');
