  // r44: Browser back/forward. Every page of the app gets its own entry in the browser history
  // (google.script.history in the Apps Script web app). A page is described by a small route object;
  // the hash in the address bar allows reload and bookmarks of the same page.
  let salesHistoryKey='',salesHistoryInitial=null,salesHistoryInitialDone=false,salesHistoryReplaceNext=false,salesHistoryPending=null;
  let salesDirtyRoute='',salesDirtyForm='',salesSubmitPending=false;
  const salesPageNames={home:'Mein Tag',reviews:'Meine Änderungen',magazine:'Magazinverkauf',customers:'Kunden',contacts:'Ansprechpartner',invoices:'Buchungshistorie',reminders:'Wiedervorlagen',import:'Datenabgleich',admin:'Verwaltung',company:'Kundenakte',business:'Stammdaten bearbeiten',preview:'Schreibauftrag',test:'Aufträge und Firmen',new:'Firma anlegen',change:'Änderung testen',unassigned:'Nicht zugeordnete Belege'};
  const salesRouteViews=new Set(Object.keys(salesPageNames));
  // Unit tests run parts of this script without a browser window; everything here then stays inactive.
  const salesBrowser=typeof window!=='undefined'&&typeof document!=='undefined'&&typeof document.createElement==='function';
  function salesHistoryApi(){return salesBrowser?window.google?.script?.history||null:null;}
  function salesRoute(){
    if(view==='company')return {view,id:String(selected??'')};
    if(view==='preview')return {view,id:String(preview?.job?.id||'')};
    if(view==='business')return {view,id:String(selected??''),editor:typeof businessEditorRequest!=='undefined'?businessEditorRequest:null};
    if(view==='change')return {view,id:String(formDraft?.id||'')};
    return {view};
  }
  function salesRouteKey(r){return r?JSON.stringify([r.view,r.id||'',r.editor?[r.editor.companyId,r.editor.entity,r.editor.targetId]:null]):'';}
  function salesRouteHash(r){
    if(r.view==='business'&&r.editor)return 'business='+[r.editor.companyId,r.editor.entity,r.editor.targetId??''].map(v=>encodeURIComponent(String(v))).join('~');
    return r.id?r.view+'='+encodeURIComponent(r.id):r.view;
  }
  function salesRouteFromHash(hash){
    const text=String(hash||'').replace(/^#/,'');if(!text)return null;
    const at=text.indexOf('='),name=at<0?text:text.slice(0,at),rest=at<0?'':text.slice(at+1);
    if(!salesRouteViews.has(name))return null;
    try{
      if(name==='business'){const [companyId,entity,targetId]=rest.split('~').map(decodeURIComponent);return companyId&&entity?{view:name,id:companyId,editor:{companyId,entity,targetId:targetId||undefined}}:null;}
      const id=decodeURIComponent(rest);if(['company','preview','change'].includes(name)&&!id)return null;
      return id?{view:name,id}:{view:name};
    }catch(_){return null;}
  }
  function salesRouteValid(r){return !!r&&typeof r==='object'&&salesRouteViews.has(r.view);}
  function salesRouteLabel(r){
    if(!r)return '';
    const name=salesPageNames[r.view]||r.view;
    if((r.view==='company'||r.view==='business')&&detail?.company?.name&&[String(detail.company.id),String(detail.company.hqId)].includes(String(r.id)))return name+' · '+detail.company.name;
    return r.id?name+' · '+r.id:name;
  }
  function salesPageReady(){return !!state&&state.release===APP_RELEASE&&(!salesUsesLogin()||!!salesLoginSession)&&!(salesUsesLogin()&&salesNewRelease);}
  // Called after every render. Writes a history entry when the shown page changed.
  function salesHistoryAfterRender(){
    if(!salesBrowser)return;
    if(typeof salesFeedbackAfterRender==='function')salesFeedbackAfterRender();
    if(typeof salesSimilarAfterRender==='function')salesSimilarAfterRender();
    if(busy||!salesPageReady())return;
    if(salesSubmitPending){salesSubmitPending=false;if(!error){salesDirtyRoute='';salesDirtyForm='';}}
    if(!salesHistoryInitialDone){
      if(salesHistoryInitial===null)return; // location still unknown; the callback renders again
      salesHistoryInitialDone=true;const target=salesHistoryInitial;
      if(target&&salesRouteKey(target)!==salesRouteKey(salesRoute())){salesHistoryReplaceNext=true;salesHistoryKey=salesRouteKey(target);salesOpenRoute(target);return;}
    }
    if(salesHistoryPending){const target=salesHistoryPending;salesHistoryPending=null;salesHistoryNavigate(target);return;}
    const route=salesRoute(),key=salesRouteKey(route),api=salesHistoryApi();
    if(typeof salesFeedbackPage==='function')salesFeedbackPage(route,key);
    if(key===salesHistoryKey&&!salesHistoryReplaceNext)return;
    const replace=salesHistoryReplaceNext||!salesHistoryKey;salesHistoryReplaceNext=false;salesHistoryKey=key;
    salesDirtyRoute='';salesDirtyForm='';
    if(!api)return;
    try{api[replace?'replace':'push'](route,{},salesRouteHash(route));}catch(_){}
  }
  function salesOpenRoute(route){
    return act(async()=>{
      search='';message='';
      if(route.view==='company'){historyFilter='all';selected=route.id;detail=await openCompanyNow(route.id);if(detail?.company?.localDraftId)selected=detail.company.id;view='company';return;}
      if(route.view==='preview'){preview=await rpc('getSalesJobPreview',route.id);view='preview';return;}
      if(route.view==='business'){
        if(!route.editor){selected=route.id;detail=await loadCompany(route.id);view='company';return;}
        detail=await loadCompany(route.editor.companyId);selected=detail?.company?.id??route.id;
        businessEditor=await rpc('getSalesEditor',route.editor);businessEditorRequest=route.editor;customerFormDrafts.delete('edit_'+route.editor.companyId);view='business';return;
      }
      if(route.view==='change'){formDraft=state.drafts.find(d=>d.id===route.id)||null;if(!formDraft){await openView('test');return;}detail=await loadCompany(formDraft.hqId);view='change';return;}
      if(route.view==='unassigned'){unassignedData=await rpc('getSalesUnassigned');view='unassigned';return;}
      await openView(route.view);
    });
  }
  // A page left via back/forward while a form holds unsaved input asks first.
  function salesHasUnsavedInput(){
    if(!salesDirtyRoute||salesDirtyRoute!==salesHistoryKey||!salesDirtyForm)return false;
    return !!root.querySelector('form[data-form="'+CSS.escape(salesDirtyForm)+'"]');
  }
  function salesHistoryNavigate(target){
    if(!salesRouteValid(target))return;
    if(salesRouteKey(target)===salesHistoryKey)return;
    if(busy){salesHistoryPending=target;return;}
    const current=salesRoute(),leave=()=>{salesDirtyRoute='';salesDirtyForm='';salesHistoryKey=salesRouteKey(target);salesHistoryReplaceNext=true;salesOpenRoute(target);};
    if(!salesHasUnsavedInput()){leave();return;}
    salesConfirmLeave(ok=>{
      if(ok){leave();return;}
      // Stay: the browser already moved, so the current page goes back on top of the history.
      const api=salesHistoryApi();try{api?.push(current,{},salesRouteHash(current));}catch(_){}
    });
  }
  function salesConfirmLeave(done){
    const host=salesFeedbackHost(),dialog=host.querySelector('[data-leave-dialog]');
    if(dialog.open){done(false);return;}
    const finish=ok=>{dialog.onclose=null;if(dialog.open)dialog.close();done(ok);};
    dialog.querySelector('[data-leave="discard"]').onclick=()=>finish(true);
    dialog.querySelector('[data-leave="stay"]').onclick=()=>finish(false);
    dialog.onclose=()=>done(false);dialog.oncancel=e=>{e.preventDefault();finish(false);};
    dialog.showModal();dialog.querySelector('[data-leave="stay"]').focus();
  }
  (function salesHistoryStart(){
    const api=salesHistoryApi();
    if(api?.setChangeHandler){try{api.setChangeHandler(e=>{const target=salesRouteValid(e?.state)?e.state:salesRouteFromHash(e?.location?.hash);if(!target)return;if(!salesPageReady()||!salesHistoryInitialDone){salesHistoryInitial=target;return;}salesHistoryNavigate(target);});}catch(_){}}
    const url=salesBrowser?window.google?.script?.url:null;
    if(url?.getLocation){try{url.getLocation(location=>{salesHistoryInitial=salesRouteFromHash(location?.hash)||false;if(state&&!busy)render();});}catch(_){salesHistoryInitial=false;}}
    else salesHistoryInitial=false;
  })();
  function salesTrackInput(e){
    const form=e.target?.closest?.('form[data-form]');if(!form||!root.contains(form))return;
    if(['project-search','company-search'].includes(form.dataset.form)||e.target.type==='search')return;
    salesDirtyRoute=salesHistoryKey;salesDirtyForm=form.dataset.form;
  }
  if(salesBrowser){
    root.addEventListener('input',salesTrackInput,true);root.addEventListener('change',salesTrackInput,true);
    root.addEventListener('submit',e=>{if(e.target?.dataset?.form===salesDirtyForm)salesSubmitPending=true;},true);
  }
