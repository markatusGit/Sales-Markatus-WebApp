/** r44: Feedback from inside the app. Stored in Firebase (one archive document per entry plus a list of the
 * latest entries) and mailed to the addresses set under "Verwaltung". The mail is sent by the deploying account. */
const SALES_FEEDBACK_EMAILS_PROPERTY='SALES_FEEDBACK_EMAILS';
const SALES_FEEDBACK_INDEX='sales_meta/feedback';
const SALES_FEEDBACK_KEEP=100;
function salesFeedbackRecipients_(){
  return String(PropertiesService.getScriptProperties().getProperty(SALES_FEEDBACK_EMAILS_PROPERTY)||'').split(',').map(x=>x.trim()).filter(Boolean);
}
function salesFeedbackEmails_(value){
  const list=String(typeof value==='string'?value:'').split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
  for(const email of list)if(email.length>254||!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email))throw Error('Ungültige E-Mail-Adresse: '+email);
  const unique=Array.from(new Set(list));if(unique.length>10)throw Error('Höchstens 10 Empfängeradressen.');
  return unique;
}
function salesFeedbackClean_(value,depth=0){
  if(value===null||value===undefined)return null;
  if(typeof value==='string')return value.slice(0,500);
  if(typeof value==='number')return Number.isFinite(value)?value:null;
  if(typeof value==='boolean')return value;
  if(depth>=4)return null;
  if(Array.isArray(value))return value.slice(-15).map(v=>salesFeedbackClean_(v,depth+1));
  if(typeof value!=='object')return null;
  const out={};for(const [k,v] of Object.entries(value).slice(0,30))if(/^[a-zA-Z]{1,30}$/.test(k))out[k]=salesFeedbackClean_(v,depth+1);
  return out;
}
function salesFeedbackContext_(input){
  const context=salesFeedbackClean_(input&&typeof input==='object'&&!Array.isArray(input)?input:{})||{};
  for(const key of ['clicks','pages','errors'])while(Array.isArray(context[key])&&context[key].length&&JSON.stringify(context).length>12000)context[key].shift();
  return context;
}
function salesFeedbackTime_(value){
  const date=new Date(value);if(!Number.isFinite(date.getTime()))return 'unbekannt';
  return date.toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
function salesFeedbackClock_(value){
  const date=new Date(value);if(!Number.isFinite(date.getTime()))return '--:--:--';
  return date.toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
function salesFeedbackReport_(entry){
  const c=entry.context||{},page=c.page||{},client=c.client||{},line=(label,value)=>label+': '+(value===null||value===undefined||value===''?'nicht übermittelt':value);
  const list=(rows,format)=>Array.isArray(rows)&&rows.length?rows.map(r=>'- '+format(r||{})).join('\n'):'- keine';
  return [
    line('Feedback von',entry.author),line('Zeitpunkt',salesFeedbackTime_(entry.createdAt)),line('Seite',page.label),line('Seitenadresse',page.hash?'#'+page.hash:''),
    line('Überschrift',page.heading),line('Kunde',page.customer),line('Statuszeile',page.status),line('App-Version',client.release),'',
    'Beschreibung:',entry.text,'',
    'Zuletzt besuchte Seiten:',list(c.pages,r=>salesFeedbackClock_(r.at)+' '+(r.label||'')),'',
    'Letzte Klicks:',list(c.clicks,r=>salesFeedbackClock_(r.at)+' „'+(r.label||'ohne Beschriftung')+'“'+(r.action?' ('+r.action+(r.target?' · '+r.target:'')+')':'')+(r.page?' auf '+r.page:'')),'',
    'Letzte Fehlermeldungen:',list(c.errors,r=>salesFeedbackClock_(r.at)+' '+(r.text||'')),'',
    line('Browser',client.agent),line('Sprache',client.language),line('Bildschirm',client.screen),line('Fenster',client.window),line('Ansicht',client.theme),line('Zeitzone',client.timezone),line('Online',client.online===false?'nein':'ja'),
    line('Feedback-ID',entry.id)
  ].join('\n');
}
function salesFeedbackMail_(entry,recipients){
  if(!recipients.length)return {state:'noRecipients',message:'Keine Empfängeradresse in der Verwaltung hinterlegt.',at:salesNow_()};
  try{
    const subject='[Sales Markatus] Feedback von '+entry.author+(entry.pageLabel?' · '+entry.pageLabel:'');
    const mail={to:recipients.join(','),subject:subject.slice(0,240),body:entry.report,name:'Sales Markatus'};
    if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.author||''))mail.replyTo=entry.author;
    MailApp.sendEmail(mail);
    return {state:'sent',recipients,at:salesNow_()};
  }catch(e){return {state:'failed',message:String(e?.message||e).slice(0,300),at:salesNow_()};}
}
function submitSalesFeedback(input){
  const user=salesUser_(),id=salesKey_(input?.requestId),text=salesText_(input?.text,5000,true);
  const context=salesFeedbackContext_(input?.context),known=()=>(salesRead_(SALES_FEEDBACK_INDEX)?.rows||[]).find(r=>r.id===id);
  const answer=row=>({feedback:{id:row.id,mail:row.mail},message:row.mail?.state==='sent'?'Danke! Dein Feedback wurde gesendet.':row.mail?.state==='noRecipients'?'Danke! Dein Feedback ist gespeichert. Es ist noch keine Empfängeradresse hinterlegt.':'Danke! Dein Feedback ist gespeichert. Die E-Mail konnte nicht gesendet werden.'});
  const prior=salesLock_(known);if(prior)return answer(prior);
  const entry={id,createdAt:salesNow_(),author:user.email,text,context};
  entry.pageLabel=String(context.page?.label||'').slice(0,120);entry.report=salesFeedbackReport_(entry);
  entry.mail=salesFeedbackMail_(entry,salesFeedbackRecipients_());
  return salesLock_(()=>{
    const index=salesRead_(SALES_FEEDBACK_INDEX)||{rows:[]},again=index.rows.find(r=>r.id===id);if(again)return answer(again);
    salesWrite_('sales_feedback/'+id,entry);
    const row={id,createdAt:entry.createdAt,author:entry.author,text,pageLabel:entry.pageLabel,report:entry.report,mail:entry.mail};
    index.rows=salesFeedbackTrim_([row,...index.rows]);salesWrite_(SALES_FEEDBACK_INDEX,index);
    return answer(row);
  });
}
/** Keeps the list short: completed entries leave first, open ones stay as long as possible. */
function salesFeedbackTrim_(rows){
  rows=rows.slice();
  for(let i=rows.length-1;rows.length>SALES_FEEDBACK_KEEP&&i>=0;i--)if(rows[i].doneAt)rows.splice(i,1);
  return rows.slice(0,SALES_FEEDBACK_KEEP);
}
/** r44.1: mark feedback as done ("erledigt") or open it again. Needs "settings.edit". */
function setSalesFeedbackDone(input){
  const user=salesUser_(true),id=salesKey_(input?.id),done=input?.done===true;
  if(typeof input?.done!=='boolean')throw Error('Ungültige Angabe.');
  return salesLock_(()=>{
    const index=salesRead_(SALES_FEEDBACK_INDEX)||{rows:[]},row=index.rows.find(r=>r.id===id);
    if(!row)throw Error('Dieses Feedback ist nicht mehr in der Liste. Bitte die Liste neu laden.');
    if(!!row.doneAt===done)return {feedback:row,message:done?'Feedback war bereits erledigt.':'Feedback war bereits offen.'};
    if(done){row.doneAt=salesNow_();row.doneBy=user.email;}else{delete row.doneAt;delete row.doneBy;}
    const entry=salesRead_('sales_feedback/'+id);
    if(entry){if(done){entry.doneAt=row.doneAt;entry.doneBy=row.doneBy;}else{delete entry.doneAt;delete entry.doneBy;}salesWrite_('sales_feedback/'+id,entry);}
    salesWrite_(SALES_FEEDBACK_INDEX,index);
    return {feedback:row,message:done?'Feedback als erledigt markiert.':'Feedback wieder geöffnet.'};
  });
}
function getSalesFeedbackSettings(){salesUser_();return {recipients:salesFeedbackRecipients_()};}
function listSalesFeedback(){salesUser_();return {rows:salesRead_(SALES_FEEDBACK_INDEX)?.rows||[],keep:SALES_FEEDBACK_KEEP,recipients:salesFeedbackRecipients_()};}
function saveSalesFeedbackSettings(input){
  salesUser_(true);const recipients=salesFeedbackEmails_(input?.recipients);
  PropertiesService.getScriptProperties().setProperty(SALES_FEEDBACK_EMAILS_PROPERTY,recipients.join(','));
  return {recipients,message:recipients.length?'Feedback-Empfänger gespeichert.':'Feedback-Empfänger entfernt. Feedback wird nur noch in der App gespeichert.'};
}
/** Run once in the Apps Script editor after r44: lets the deploying account grant the mail permission. */
function authorizeSalesFeedbackMail(){MailApp.getRemainingDailyQuota();return 'E-Mail-Versand für Feedback freigegeben.';}
