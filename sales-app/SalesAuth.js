  const SALES_LOGIN_CONFIG="AUTH_RUNTIME_CONFIG";
  let salesLoginSession=null,salesLoginPending=null,salesUserRows=[],salesUserCursor=null,salesInvitationLink='';
  let salesSetupConfig=null,salesSetupBound=false,salesNewRelease='',salesReauthentication=false;
  const salesUsesLogin=()=>SALES_LOGIN_CONFIG?.enabled===true;
  const salesLoginOrigin=()=>salesUsesLogin()?SALES_LOGIN_CONFIG.origin:salesSetupConfig?.origin;
  function salesUpdatePage(release){
    const url=new URL(SALES_LOGIN_CONFIG.appUrl);url.searchParams.set('v',release);if(SALES_LOGIN_CONFIG.invitation)url.searchParams.set('invite',SALES_LOGIN_CONFIG.invitation);
    return '<div class="m-login"><h1>App wurde aktualisiert</h1><p>Bitte die aktuelle Version öffnen. Deine Benutzerfreigabe bleibt erhalten.</p><p><a class="m-button m-primary" href="'+esc(url.href)+'" target="_top">Aktuelle Version öffnen</a></p>'+tech('<p>Oberfläche: '+esc(UI_BUILD)+' · Server: '+esc(release)+'</p>')+'</div>';
  }
  function salesSetupPanel(){return '<section class="m-panel m-section"><div class="m-panel-head"><h2>Benutzeranmeldung einrichten</h2></div><div class="m-panel-body"><p>Der bisherige Google-Zugang bleibt bis zur Aktivierung erhalten.</p>'+button('Einrichtung vorbereiten','auth-setup')+(salesSetupConfig?button('Administratorkonto bestätigen','auth-login'):'')+(salesSetupBound?button('Benutzeranmeldung aktivieren','auth-enable'):'')+'</div></section>';}
  function salesDirectRpc(name,...args){return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(Error(String(e?.message||'Anfrage fehlgeschlagen.').replace(/^(?:(?:Error|Exception):\s*)+(?=AUTH_(?:REQUIRED|DENIED):|Der Firebase-Datenspeicher)/,''))))[name](...args));}
  const salesHandledAuthError=()=>Object.assign(Error('Bitte erneut anmelden.'),{salesAuthHandled:true});
  function salesRequireLogin(session,text,automatic=true){
    if(session!==salesLoginSession)return salesHandledAuthError();
    busy=false;root.setAttribute('aria-busy','false');salesForgetLogin(text,true);
    if(automatic)salesBeginLogin(true);
    return salesHandledAuthError();
  }
  function salesCheckSessionAction(event){
    const session=salesLoginSession;if(!salesUsesLogin()||!session||!(session.expiresAt<=Date.now())||event.target.closest?.('[data-action="auth-logout"]'))return;
    event.preventDefault();event.stopImmediatePropagation();salesRequireLogin(session,'Deine Sitzung ist beendet. Bitte melde dich erneut an.');
  }
  root.addEventListener('click',salesCheckSessionAction,true);
  root.addEventListener('submit',salesCheckSessionAction,true);
  function salesForgetLogin(text='',reauthenticate=false){
    salesReauthentication=reauthenticate;
    salesLoginSession=null;salesStoreSession(null);salesLoginPending?.popup?.close();salesLoginPending=null;
    state=null;detail=null;preview=null;audit=null;businessEditor=null;ownReviews=[];reminderDialog=null;customerFormDrafts.clear();customerNewIndustries.clear();customerBranchDialog=null;contactDialog=null;formDraft=null;salesUserRows=[];salesUserCursor=null;salesInvitationLink='';
    projectResults=null;companyResults=null;unassignedData=null;storageInventory=null;projectChoices={};projectSearchTerm='';projectSearchError='';selected=null;selectedEditionId='';search='';message='';
    customerListObserver?.disconnect();customerListObserver=null;
    for(const cache of [companyCache,editionCache,viewCache,communicationDrafts,contactDialogDrafts])cache.clear();loadedViews.clear();error=text;view='home';
    if(communicationClock){clearInterval(communicationClock);communicationClock=null;}root.classList.remove('m-customer-open');document.body.classList.remove('sales-customer-open');render();
  }
  function salesLoginPage(){return '<div class="m-login"><h1>Sales Markatus</h1><p>'+(SALES_LOGIN_CONFIG.invitation?'Du wurdest eingeladen. Bitte dein Konto bestätigen.':'Bitte mit deinem freigegebenen Konto anmelden.')+'</p><p role="alert">'+esc(error)+'</p>'+button(salesReauthentication?'Erneut anmelden':'Anmelden / Einladung aktivieren','auth-login','','true')+'</div>';}
  async function salesBeginLogin(automatic=false){
    if(salesLoginPending&&Date.now()-salesLoginPending.createdAt>=5*60000){salesLoginPending.popup.close();salesLoginPending=null;}
    if(salesLoginPending&&!salesLoginPending.popup.closed){salesLoginPending.popup.focus();return;}
    const popup=window.open('about:blank','sales-auth','popup,width=520,height=760');if(!popup){if(!automatic)error='Bitte das Anmeldefenster im Browser erlauben.';render();return;}
    const pending={popup,createdAt:Date.now()};salesLoginPending=pending;
    try{
      const bytes=crypto.getRandomValues(new Uint8Array(48)),verifier=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join(''),stateKey=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)),challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g,'-').split('/').join('_').replace(/=+$/,'');
      const response=await salesDirectRpc('beginSalesLogin',{origin:location.origin,state:stateKey,challenge,release:APP_RELEASE});
      if(salesLoginPending!==pending)return;
      if(response.reloadRequired){popup.close();salesLoginPending=null;salesNewRelease=response.release;render();return;}
      const origin=new URL(response.origin).origin;if(origin!==salesLoginOrigin())throw Error('Anmeldeursprung stimmt nicht überein.');
      Object.assign(pending,{verifier,state:stateKey,attempt:response.attempt});
      popup.location.href=origin+'/auth/#'+new URLSearchParams({origin:location.origin,state:stateKey,attempt:response.attempt,...(SALES_LOGIN_CONFIG.invitation?{invitation:SALES_LOGIN_CONFIG.invitation}:{})});
    }catch(e){popup.close();if(salesLoginPending===pending){salesLoginPending=null;error=e.message;render();}}
  }
  if(typeof window!=='undefined')window.addEventListener('message',async event=>{
    const pending=salesLoginPending;if(!pending?.attempt||pending.finishing||Date.now()-pending.createdAt>5*60000||event.origin!==salesLoginOrigin()||event.source!==pending.popup||event.data?.type!=='sales-firebase-login'||event.data.state!==pending.state||event.data.attempt!==pending.attempt)return;
    pending.finishing=true;
    try{
      const result=await salesDirectRpc('finishSalesLogin',{attempt:pending.attempt,verifier:pending.verifier,state:pending.state,idToken:event.data.idToken,refreshToken:event.data.refreshToken,invitation:SALES_LOGIN_CONFIG.invitation||'',release:APP_RELEASE});
      if(salesLoginPending!==pending)return;
      if(result.reloadRequired){pending.popup.close();salesLoginPending=null;salesNewRelease=result.release;render();return;}
      salesLoginSession={id:result.session,revision:result.user.revision,expiresAt:result.expiresAt};salesStoreSession(salesLoginSession);salesReauthentication=false;pending.popup.postMessage({type:'sales-login-complete',state:pending.state},salesLoginOrigin());salesLoginPending=null;
      SALES_LOGIN_CONFIG.invitation='';try{google.script.history?.replace({}, {}, '');}catch{} // Remove the consumed invitation from this tab's URL.
      if(!salesUsesLogin()){salesSetupBound=true;message='Administratorkonto bestätigt. Die Benutzeranmeldung kann jetzt aktiviert werden.';render();return;}
      error='';await act(async()=>{state=await rpc('getSalesLeanState');loadedViews.add('home');});
    }catch(e){pending.popup.close();if(salesLoginPending===pending){salesLoginPending=null;error=e.message;render();}}
  });
  // r49: load time of the last customer file or view, shown in the technical footer (right "Technische Hinweise").
  let salesLastTiming=null;
  function salesNoteTiming(target,args,totalMs,timing,bytes=null){
    const label=target==='getSalesLeanCompany'?'Kundenakte':target==='getSalesLeanView'?({customers:'Kundenliste',home:'Mein Tag',magazine:'Magazinverkauf',contacts:'Ansprechpartner',invoices:'Buchungshistorie'})[args?.[0]]||'Ansicht':null;
    if(!label||!timing)return;salesLastTiming={label,totalMs,bytes,...timing};
  }
  function salesTimingText(){
    const t=salesLastTiming;if(!t)return '';const s=ms=>(Math.max(0,ms)/1000).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
    const boot=Number.isFinite(t.bootMs)?t.bootMs:0;
    return 'Ladezeit '+t.label+': '+s(t.totalMs)+' (Anmeldeprüfung '+s(t.authMs)+' · Daten '+s(t.dataMs)+(Number.isFinite(t.bootMs)?' · Serverstart '+s(t.bootMs):'')+' · Google-Übertragung '+s(t.totalMs-boot-t.authMs-t.dataMs)+(t.reads!==null&&t.reads!==undefined?' · '+t.reads+' Firebase-Lesezugriffe':'')+(Number.isFinite(t.bytes)?' · Antwort '+Math.max(1,Math.round(t.bytes/1024))+' KB':'')+')';
  }
  // r50: the sign-in survives reloading (F5) until the session ends at night. Only the session key, its rights
  // revision and end time are kept in this browser; "Abmelden" and every ended session remove them again.
  const SALES_SESSION_STORE='sales-login-session-v1';
  function salesStoreSession(session){try{if(session)localStorage.setItem(SALES_SESSION_STORE,JSON.stringify({id:session.id,revision:session.revision,expiresAt:session.expiresAt}));else localStorage.removeItem(SALES_SESSION_STORE);}catch(_){}}
  function salesStoredSession(){
    try{const s=JSON.parse(localStorage.getItem(SALES_SESSION_STORE)||'null');if(s&&typeof s.id==='string'&&/^[-\w]{32,128}$/.test(s.id)&&Number.isFinite(s.revision)&&Number.isFinite(s.expiresAt)&&s.expiresAt>Date.now())return s;localStorage.removeItem(SALES_SESSION_STORE);}catch(_){}
    return null;
  }
  function salesResumeLogin(){
    if(!salesUsesLogin()||SALES_LOGIN_CONFIG.invitation||salesLoginSession)return false;
    const stored=salesStoredSession();if(!stored)return false;
    salesLoginSession=stored;act(async()=>{state=await rpc('getSalesLeanState');loadedViews.add('home');});return true;
  }
  async function salesRpcWithLogin(target,args){
    const session=salesLoginSession;if(!session)throw salesHandledAuthError();
    if(target!=='logoutSalesUser'&&session.expiresAt<=Date.now())throw salesRequireLogin(session,'Deine Sitzung ist beendet. Bitte melde dich erneut an.');
    let response;const started=Date.now();
    try{
      response=await salesDirectRpc('salesAuthenticatedRpc',session.id,target,args);
      // r50: the server answers with one JSON text (faster transfer than a large object).
      const bytes=typeof response==='string'?response.length:null;if(typeof response==='string')response=JSON.parse(response);
      salesNoteTiming(target,args,Date.now()-started,response?.timing,bytes);
    }
    catch(e){
      if(session!==salesLoginSession)throw salesHandledAuthError();
      if(/^AUTH_REQUIRED:/.test(e.message))throw salesRequireLogin(session,'Deine Sitzung ist beendet. Bitte melde dich erneut an.',target!=='logoutSalesUser');
      if(/^AUTH_DENIED:/.test(e.message))throw salesRequireLogin(session,e.message.replace(/^AUTH_DENIED:\s*/,''),false);
      throw e;
    }
    if(session!==salesLoginSession)throw salesHandledAuthError();
    if(response.identity.revision!==session.revision)throw salesRequireLogin(session,'Deine Rechte wurden geändert. Bitte erneut anmelden.');
    if(state)state.user=response.identity;return response.result;
  }
  function salesPermissionFields(values={},owner=false){return SALES_PERMISSION_CATALOG.map(([key,label,group],i)=>{const own=owner&&SALES_PERMISSION_OWNER_OPTIONAL.includes(key);return '<label class="m-check"><input type="checkbox" name="permission:'+key+'" '+((own?values[key]!==false:values[key]||SALES_PERMISSION_BASE.includes(key))?'checked':'')+' '+(owner&&!own||SALES_PERMISSION_BASE.includes(key)?'disabled':'')+'>'+esc(label)+'</label>';}).join('');}
  function salesUsersPanel(){
    const users=salesUserRows.map(u=>'<details class="m-row"><summary>'+esc(u.email)+' · '+(u.status==='active'?'Aktiv':'Gesperrt')+'</summary><form data-form="auth-user" data-uid="'+esc(u.uid)+'" data-revision="'+u.revision+'">'+salesPermissionFields(u.permissions,u.uid===state.user.uid)+'<label class="m-field">Zugang<select name="status" '+(u.uid===state.user.uid?'disabled':'')+'><option value="active" '+(u.status==='active'?'selected':'')+'>Aktiv</option><option value="disabled" '+(u.status==='disabled'?'selected':'')+'>Gesperrt</option></select></label><button class="m-button">Rechte speichern</button></form></details>').join('');
    return '<section class="m-panel m-section"><div class="m-panel-head"><h2>Benutzer und Rechte</h2>'+button('Benutzer laden','auth-users')+'</div><div class="m-panel-body"><form data-form="auth-invite"><h3>Benutzer freigeben</h3>'+field('E-Mail-Adresse','email','','email',true)+salesPermissionFields()+'<p class="m-muted">Neue Benutzer lesen zunächst nur Mein Tag und Kunden. Löschen sowie noch nicht vorhandene Funktionen bleiben gesperrt.</p><button class="m-button m-primary">Einladungslink erstellen</button></form>'+(salesInvitationLink?'<label class="m-field">Einladungslink · 48 Stunden gültig<input readonly data-invitation-link value="'+esc(salesInvitationLink)+'"></label>'+button('Einladungslink kopieren','auth-copy'):'')+'</div>'+users+(salesUserCursor?button('Weitere Benutzer','auth-more'):'')+'</section>';
  }
  function salesUiPermissions(){
    if(!salesUsesLogin()||!state)return;
    const navRules={home:'home.read',customers:'customers.read',magazine:'magazine.read',contacts:'directory.read',invoices:'finance.read',import:'sync.read',admin:'settings.read',reminders:'home.read',test:'owner',new:'company.create',change:'company.edit'};
    for(const b of root.querySelectorAll('[data-action="nav"]')){const rule=navRules[b.dataset.id];if(rule&&!salesCan(rule)&&!(b.dataset.id==='admin'&&state.user.admin))b.hidden=true;}
    const actionRules={'edit-business':'company.edit','v1-sync':'sync.run','pause-import':'sync.run','v1-editions':'owner','nightly-on':'owner','nightly-off':'owner','project-search':'settings.edit','exclude-document':'owner','include-document':'owner','preview':'sync.read','inventory-start':'owner','inventory-next':'owner','sync-company':'sync.run','sync-history':'sync.run','unassigned':'sync.read','delete-customer':'customers.read','delete-contact':'customers.read','delete-batch-open':'customers.read','deletions-load':'owner','deletion-confirm':'owner','deletion-approve':'owner','deletion-reject':'owner'};
    for(const b of root.querySelectorAll('[data-action]')){
      let rule=actionRules[b.dataset.action];if(b.dataset.action==='edit-business'&&b.dataset.id.startsWith('contact:'))rule='contact.edit';
      if(rule&&(rule==='owner'?!state.user.admin:!salesCan(rule)))b.hidden=true;
    }
    const capture=root.querySelector('.m-capture');if(capture&&!salesCan('communication.create'))capture.innerHTML='<h2>Kommunikation</h2><p>Du hast Leserechte. Neue Einträge können von berechtigten Personen erfasst werden.</p>';
    if(!salesCan('contact.create'))root.querySelector('[name="communicationContact"] option[value="__new"]')?.remove();
    if(!salesCan('finance.read')){
      for(const el of root.querySelectorAll('.m-list-end'))el.remove();
      root.querySelector('[name="v1History"]')?.closest('label')?.remove();
      for(const form of root.querySelectorAll('form[data-form="edition"]'))form.hidden=true;
    }
    if(!salesCan('projects.read'))root.querySelector('[data-customer-list="projects"]')?.remove();
    if(!salesCan('settings.edit'))for(const form of root.querySelectorAll('form[data-form="edition"],form[data-form="edition-selection"],form[data-form="project-search"]'))form.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');if(!b||!b.dataset.action.startsWith('auth-'))return;e.stopImmediatePropagation();
    if(b.dataset.action==='auth-login')salesBeginLogin();
    if(b.dataset.action==='auth-setup')act(async()=>{await salesDirectRpc('saveSalesAuthSetup',{allowedOrigins:[location.origin]});salesSetupConfig=await salesDirectRpc('getSalesAuthSetup');return {message:'Vorbereitet. Bitte jetzt das bisherige Administratorkonto bestätigen.'};});
    if(b.dataset.action==='auth-enable')act(async()=>{const r=await salesDirectRpc('enableSalesLogin',salesLoginSession?.id);salesSetupBound=false;return r;});
    if(b.dataset.action==='auth-logout')act(async()=>{try{await rpc('logoutSalesUser');}finally{salesForgetLogin();}});
    if(b.dataset.action==='auth-users'||b.dataset.action==='auth-more')act(async()=>{const r=await rpc('listSalesUsers',b.dataset.action==='auth-more'?salesUserCursor:null);salesUserRows=b.dataset.action==='auth-more'?[...salesUserRows,...r.users]:r.users;salesUserCursor=r.next;});
    if(b.dataset.action==='auth-copy')navigator.clipboard.writeText(salesInvitationLink).catch(()=>root.querySelector('[data-invitation-link]')?.select());
  });
  root.addEventListener('submit',e=>{
    const form=e.target;if(!['auth-user','auth-invite'].includes(form.dataset.form))return;e.preventDefault();e.stopImmediatePropagation();if(busy||!form.reportValidity())return;
    const permissions=Object.fromEntries(SALES_PERMISSION_CATALOG.map(([key])=>[key,form.querySelector('[name="permission:'+key+'"]')?.checked===true]));
    act(async()=>{if(form.dataset.form==='auth-invite'){const r=await rpc('createSalesUserInvitation',{email:form.elements.email.value,permissions});salesInvitationLink=r.url;return r;}
      const r=await rpc('updateSalesUser',{uid:form.dataset.uid,revision:Number(form.dataset.revision),status:form.elements.status.value,permissions});salesUserRows=salesUserRows.map(u=>u.uid===r.user.uid?r.user:u);return r;});
  });
