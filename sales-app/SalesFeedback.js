  // r44: Feedback button (top right, always visible in the app) with a small dialog. The dialog lives outside
  // the re-rendered app area, so typed text and the page underneath stay untouched while it is open.
  const salesFeedbackLog={pages:[],clicks:[],errors:[]};
  let salesFeedbackHostNode=null,salesFeedbackRequest='',salesFeedbackSending=false,salesFeedbackToastTimer=null,salesFeedbackLastKey='',salesFeedbackLastError='';
  let feedbackSettings=null,feedbackSettingsLoading=false,feedbackRows=null,feedbackRowsOpen=false,feedbackDoneOpen=false,feedbackRowsLoading=false,feedbackAdminError='';
  function salesFeedbackPush(list,row){list.push({at:new Date().toISOString(),...row});if(list.length>15)list.shift();}
  function salesFeedbackNewRequest(){return Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');}
  function salesFeedbackHost(){
    if(salesFeedbackHostNode)return salesFeedbackHostNode;
    const host=document.createElement('div');host.id='sales-feedback';host.hidden=true;
    host.innerHTML='<button type="button" class="sf-open" data-feedback-open aria-haspopup="dialog">Feedback</button>'+
      '<dialog class="sf-dialog" data-feedback-dialog aria-labelledby="sf-title"><form method="dialog" data-feedback-form><h2 id="sf-title">Feedback senden</h2>'+
      '<p class="sf-muted">Beschreibe kurz, was gerade passiert ist oder was nicht funktioniert. Die aktuelle Seite, deine letzten Klicks und Fehlermeldungen werden automatisch mitgeschickt.</p>'+
      '<label class="sf-label" for="sf-text">Was ist passiert?</label><textarea id="sf-text" name="text" maxlength="5000"></textarea>'+
      '<p class="sf-error" data-feedback-error role="alert" hidden></p>'+
      '<div class="sf-actions"><button type="button" class="sf-button" data-feedback-cancel>Abbrechen</button><button type="submit" class="sf-button sf-primary" data-feedback-send>Absenden</button></div></form></dialog>'+
      '<dialog class="sf-dialog" data-leave-dialog aria-labelledby="sf-leave-title"><h2 id="sf-leave-title">Ungespeicherte Eingaben verwerfen?</h2>'+
      '<p class="sf-muted">Auf dieser Seite gibt es Eingaben, die noch nicht gespeichert sind. Wenn du die Seite verlässt, gehen sie verloren.</p>'+
      '<div class="sf-actions"><button type="button" class="sf-button" data-leave="stay">Auf der Seite bleiben</button><button type="button" class="sf-button sf-primary" data-leave="discard">Verwerfen und Seite verlassen</button></div></dialog>'+
      '<div class="sf-toast" data-feedback-toast role="status" aria-live="polite" hidden></div>';
    document.body.appendChild(host);salesFeedbackHostNode=host;
    const dialog=host.querySelector('[data-feedback-dialog]'),form=host.querySelector('[data-feedback-form]'),text=host.querySelector('textarea');
    host.querySelector('[data-feedback-open]').addEventListener('click',()=>{
      if(dialog.open)return;salesFeedbackError('');if(!salesFeedbackRequest)salesFeedbackRequest=salesFeedbackNewRequest();
      salesFeedbackLog.openedAt=new Date().toISOString();dialog.showModal();text.focus();
    });
    host.querySelector('[data-feedback-cancel]').addEventListener('click',()=>{if(salesFeedbackSending)return;salesFeedbackClose(true);});
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(!salesFeedbackSending)salesFeedbackClose(true);});
    form.addEventListener('submit',e=>{e.preventDefault();salesFeedbackSend();});
    text.addEventListener('input',()=>salesFeedbackError(''));
    return host;
  }
  function salesFeedbackClose(discard){
    const host=salesFeedbackHost(),dialog=host.querySelector('[data-feedback-dialog]');
    if(discard){host.querySelector('textarea').value='';salesFeedbackRequest='';}
    salesFeedbackError('');if(dialog.open)dialog.close();
    host.querySelector('[data-feedback-open]').focus({preventScroll:true});
  }
  function salesFeedbackError(text){const p=salesFeedbackHost().querySelector('[data-feedback-error]');p.textContent=text;p.hidden=!text;}
  function salesFeedbackToast(text){
    const t=salesFeedbackHost().querySelector('[data-feedback-toast]');t.textContent=text;t.hidden=false;
    clearTimeout(salesFeedbackToastTimer);salesFeedbackToastTimer=setTimeout(()=>{t.hidden=true;},6000);
  }
  function salesFeedbackContext(){
    const route=salesRoute(),main=root.querySelector('.m-main');
    const customer=['company','business'].includes(view)&&detail?.company?[detail.company.name,detail.company.hqId?'HQ-ID '+detail.company.hqId:detail.company.id].filter(Boolean).join(' · '):'';
    return {
      page:{label:salesRouteLabel(route),hash:salesRouteHash(route),heading:main?.querySelector('h1')?.textContent?.trim()||'',status:root.querySelector('.m-status')?.textContent?.trim()||'',customer},
      pages:salesFeedbackLog.pages.slice(-10),clicks:salesFeedbackLog.clicks.filter(c=>!salesFeedbackLog.openedAt||c.at<=salesFeedbackLog.openedAt).slice(-10),errors:salesFeedbackLog.errors.slice(-10),
      client:{release:APP_RELEASE,agent:navigator.userAgent,language:navigator.language,screen:screen.width+'×'+screen.height,window:innerWidth+'×'+innerHeight,theme:theme==='dark'?'dunkel':'hell',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'',online:navigator.onLine!==false}
    };
  }
  async function salesFeedbackSend(){
    if(salesFeedbackSending)return;
    const host=salesFeedbackHost(),text=host.querySelector('textarea'),value=text.value.trim();
    if(value.length<3){salesFeedbackError('Bitte kurz beschreiben, was passiert ist.');text.focus();return;}
    salesFeedbackSending=true;salesFeedbackError('');
    const buttons=host.querySelectorAll('[data-feedback-dialog] button'),send=host.querySelector('[data-feedback-send]');
    buttons.forEach(b=>b.disabled=true);send.textContent='Wird gesendet …';
    try{
      const r=await rpc('submitSalesFeedback',{requestId:salesFeedbackRequest||salesFeedbackNewRequest(),text:value,context:salesFeedbackContext()});
      salesFeedbackClose(true);salesFeedbackToast(r?.message||'Danke! Dein Feedback wurde gesendet.');
      if(feedbackRows)feedbackRows=null;
    }catch(e){salesFeedbackError((e?.message||'Feedback konnte nicht gesendet werden.')+' Dein Text bleibt erhalten. Bitte erneut versuchen.');}
    finally{salesFeedbackSending=false;buttons.forEach(b=>b.disabled=false);send.textContent='Absenden';}
  }
  // Called from salesHistoryAfterRender after every render.
  function salesFeedbackAfterRender(){
    const host=salesFeedbackHost(),ready=salesPageReady();
    host.hidden=!ready;host.dataset.theme=theme;
    if(!ready){const d=host.querySelector('[data-feedback-dialog]');if(d.open&&!salesFeedbackSending)d.close();}
    if(error&&error!==salesFeedbackLastError)salesFeedbackPush(salesFeedbackLog.errors,{text:String(error).slice(0,500)});
    salesFeedbackLastError=error||'';
  }
  function salesFeedbackPage(route,key){
    if(key===salesFeedbackLastKey)return;salesFeedbackLastKey=key;
    salesFeedbackPush(salesFeedbackLog.pages,{label:salesRouteLabel(route)});
    if(route.view==='admin'&&!feedbackSettings&&!feedbackSettingsLoading&&salesCan('settings.read'))salesFeedbackLoadSettings();
  }
  if(salesBrowser)document.addEventListener('click',e=>{
    const el=e.target?.closest?.('button,a,summary,[data-action],input[type="checkbox"],input[type="radio"],select');
    if(!el||el.closest('#sales-feedback'))return;
    const label=(el.getAttribute('aria-label')||el.textContent||el.value||el.name||'').replace(/\s+/g,' ').trim().slice(0,80);
    salesFeedbackPush(salesFeedbackLog.clicks,{label,action:el.dataset?.action||'',target:el.dataset?.id||'',page:salesPageNames[view]||view});
  },true);
  if(salesBrowser)window.addEventListener('error',e=>{if(e?.message)salesFeedbackPush(salesFeedbackLog.errors,{text:('Skriptfehler: '+e.message).slice(0,500)});});
  if(salesBrowser)window.addEventListener('unhandledrejection',e=>{salesFeedbackPush(salesFeedbackLog.errors,{text:('Unbehandelter Fehler: '+(e?.reason?.message||e?.reason||'')).slice(0,500)});});

  // Verwaltung: recipients and the list of received feedback.
  async function salesFeedbackLoadSettings(){
    feedbackSettingsLoading=true;
    try{feedbackSettings=await rpc('getSalesFeedbackSettings');feedbackAdminError='';}
    catch(e){feedbackAdminError=e?.message||'Feedback-Einstellungen konnten nicht geladen werden.';}
    finally{feedbackSettingsLoading=false;if(view==='admin'&&!busy)render();}
  }
  async function salesFeedbackLoadRows(){
    if(feedbackRowsLoading)return;feedbackRowsLoading=true;if(!busy)render();
    try{const r=await rpc('listSalesFeedback');feedbackRows=r.rows||[];feedbackSettings={recipients:r.recipients||[]};feedbackAdminError='';}
    catch(e){feedbackAdminError=e?.message||'Feedback konnte nicht geladen werden.';}
    finally{feedbackRowsLoading=false;if(view==='admin'&&!busy)render();}
  }
  function feedbackMailLabel(mail){
    if(mail?.state==='sent')return tag('E-Mail gesendet','good')+' <small>an '+esc((mail.recipients||[]).join(', '))+'</small>';
    if(mail?.state==='noRecipients')return tag('Keine E-Mail · kein Empfänger hinterlegt','warn');
    return tag('E-Mail fehlgeschlagen','warn')+(mail?.message?' <small>'+esc(mail.message)+'</small>':'');
  }
  function feedbackAdminPanel(){
    if(!salesCan('settings.read'))return '';
    const edit=salesCan('settings.edit'),recipients=feedbackSettings?.recipients;
    const settings=!feedbackSettings?'<p class="m-muted">'+(feedbackSettingsLoading?'Empfänger werden geladen …':'Empfänger noch nicht geladen.')+'</p>'+(feedbackSettingsLoading?'':button('Empfänger laden','feedback-settings-load')):
      edit?'<form data-form="feedback-settings" class="m-form"><label class="m-field m-full">Empfänger für Feedback (eine E-Mail-Adresse pro Zeile)<textarea name="recipients">'+esc(recipients.join('\n'))+'</textarea></label><p class="m-muted m-full">Jedes Feedback geht an alle Adressen. Absender ist das Google-Konto, mit dem die App bereitgestellt ist. „Antworten“ geht an die Person, die das Feedback geschickt hat.</p><div class="m-full"><button class="m-button m-primary" '+(busy?'disabled':'')+'>Empfänger speichern</button></div></form>':
      '<p>Empfänger: '+esc(recipients.join(', ')||'Keine hinterlegt')+'</p>';
    const rows=feedbackRows||[],open=rows.filter(r=>!r.doneAt),done=rows.filter(r=>r.doneAt);
    const item=r=>'<details class="m-plan" data-feedback-row="'+esc(r.id)+'"><summary>'+esc(new Date(r.createdAt).toLocaleString('de-DE'))+' · '+esc(r.author)+(r.pageLabel?' · '+esc(r.pageLabel):'')+' — '+esc(r.text.length>90?r.text.slice(0,90)+' …':r.text)+'</summary><p class="m-detail">'+esc(r.text)+'</p><p>'+feedbackMailLabel(r.mail)+'</p>'+
      (r.doneAt?'<p>'+tag('Erledigt','good')+' <small>am '+esc(new Date(r.doneAt).toLocaleString('de-DE'))+' von '+esc(r.doneBy||'unbekannt')+'</small></p>':'')+
      '<details><summary>Alle mitgeschickten Angaben</summary><pre class="m-detail">'+esc(r.report||'')+'</pre></details>'+
      (edit?'<div class="m-test-actions">'+(r.doneAt?button('Wieder öffnen','feedback-reopen',r.id):button('Als erledigt markieren','feedback-done',r.id,true))+'</div>':'')+'</details>';
    const loading=feedbackRowsLoading&&!feedbackRows?'<p class="m-muted">Feedback wird geladen …</p>':'';
    const list=loading||(!feedbackRows?'':open.length?open.map(item).join(''):empty(rows.length?'Kein offenes Feedback. Alles erledigt.':'Noch kein Feedback eingegangen.'));
    const doneList=loading||(!feedbackRows?'':done.length?done.map(item).join(''):empty('Noch kein Feedback abgeschlossen.'));
    return '<section class="m-panel m-section" data-feedback-admin><div class="m-panel-head"><h2>Feedback</h2></div><div class="m-panel-body">'+(feedbackAdminError?'<p class="m-error" role="alert">'+esc(feedbackAdminError)+'</p>':'')+settings+
      '<details data-feedback-list '+(feedbackRowsOpen?'open':'')+'><summary>Offenes Feedback'+(feedbackRows?' ('+open.length+')':'')+'</summary>'+(feedbackRows?'<div class="m-test-actions">'+button('Liste neu laden','feedback-rows-load')+'</div>':'')+list+(feedbackRows?'<p class="m-muted">Die Liste zeigt die letzten 100 Einträge; erledigte fallen zuerst heraus. Alle Einträge bleiben in Firebase archiviert.</p>':'')+'</details>'+
      '<details data-feedback-done '+(feedbackDoneOpen?'open':'')+'><summary>Abgeschlossenes Feedback'+(feedbackRows?' ('+done.length+')':'')+'</summary>'+doneList+'</details></div></section>';
  }
  root.addEventListener('toggle',e=>{
    if(e.target?.matches?.('[data-feedback-done]')){if(e.target.open===feedbackDoneOpen)return;feedbackDoneOpen=e.target.open;if(feedbackDoneOpen&&!feedbackRows&&!feedbackRowsLoading)salesFeedbackLoadRows();return;}
    if(!e.target?.matches?.('[data-feedback-list]'))return;
    // Re-rendering an open list also fires "toggle"; only a real change by the user loads.
    if(e.target.open===feedbackRowsOpen)return;feedbackRowsOpen=e.target.open;if(feedbackRowsOpen&&!feedbackRows&&!feedbackRowsLoading)salesFeedbackLoadRows();
  },true);
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-action="feedback-settings-load"],[data-action="feedback-rows-load"],[data-action="feedback-done"],[data-action="feedback-reopen"]');if(!b||busy)return;e.stopImmediatePropagation();
    if(['feedback-done','feedback-reopen'].includes(b.dataset.action)){const id=b.dataset.id,done=b.dataset.action==='feedback-done';
      act(async()=>{const r=await rpc('setSalesFeedbackDone',{id,done});feedbackRows=(feedbackRows||[]).map(row=>row.id===id?r.feedback:row);return r;},{preserve:true});return;}
    if(b.dataset.action==='feedback-settings-load')salesFeedbackLoadSettings();else{feedbackRows=null;salesFeedbackLoadRows();}
  });
  root.addEventListener('submit',e=>{
    if(e.target.dataset.form!=='feedback-settings')return;e.preventDefault();e.stopImmediatePropagation();if(busy)return;
    const recipients=e.target.elements.recipients.value;
    act(async()=>{const r=await rpc('saveSalesFeedbackSettings',{recipients});feedbackSettings={recipients:r.recipients};return r;},{preserve:true});
  });
