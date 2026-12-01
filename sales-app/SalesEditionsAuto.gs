/** r48: Magazine issues come from HQ by themselves. An HQ project is an issue when it uses the project
 * template "Medienhaus" and is named "NAME Ausgabe #N". Per magazine the first issue that was imported by
 * hand is the first one in the app; earlier issues are never taken. Unclear cases are decided by the admin
 * under "Meine Änderungen". Everything here reads HQ only; nothing is written to HQ. */
const SALES_EDITION_TEMPLATE='Medienhaus';
const SALES_EDITION_AUTO_VERSION=1;
const SALES_EDITION_AUTO_PATH='sales_meta/edition_auto';
const SALES_EDITION_DELETE_CHECKS=20;

function salesEditionParse_(name){
  const m=/^\s*(.+?)\s+Ausgabe\s*#\s*0*(\d{1,6})\s*$/i.exec(String(name||''));
  return m&&Number(m[2])>0?{magazine:m[1].trim(),issue:Number(m[2])}:null;
}
function salesEditionMagKey_(name){return String(name||'').trim().toLocaleLowerCase('de');}
function salesEditionHqKey_(e){return salesEditionMagKey_(salesEditionParse_(e.projectName)?.magazine||e.magazine);}
function salesEditionAutoDoc_(){
  const d=salesRead_(SALES_EDITION_AUTO_PATH)||{};
  return {version:d.version||0,templateId:d.templateId||null,activatedAt:d.activatedAt||null,starts:d.starts||{},proposals:d.proposals||[],ignored:d.ignored||[],ignoredMagazines:d.ignoredMagazines||[],notices:d.notices||[],updatedAt:d.updatedAt||null};
}
function salesEditionAutoSave_(doc){doc.updatedAt=salesNow_();doc.notices=doc.notices.slice(-50);doc.proposals=doc.proposals.slice(-100);salesWrite_(SALES_EDITION_AUTO_PATH,doc);}
function salesEditionNotice_(doc,text){doc.notices.push({id:Utilities.getUuid(),at:salesNow_(),text});}
function salesEditionPropose_(doc,proposal){
  // One open proposal per HQ project (or per new magazine); a newer finding replaces the older one.
  const key=proposal.kind==='magazine'?'magazine:'+salesEditionMagKey_(proposal.magazine):'project:'+proposal.projectId;
  doc.proposals=doc.proposals.filter(p=>p.key!==key);doc.proposals.push({id:Utilities.getUuid(),key,at:salesNow_(),...proposal});
}

/** The HQ template "Medienhaus" is looked up by name once and then kept. */
function salesEditionTemplateId_(){
  // Few templates exist: one page is enough and avoids paging rules that HQ documents differently per list.
  const r=salesHqGet_('/v2/ProjectTemplates?$top=200&$skip=0&orderby=id'),rows=Array.isArray(r.data)?r.data:r.data?.data||r.data?.value||[],hits=rows.filter(t=>String(t.name||'').trim().toLocaleLowerCase('de')===SALES_EDITION_TEMPLATE.toLocaleLowerCase('de'));
  if(hits.length!==1)throw new Error('HQ-Projektvorlage „'+SALES_EDITION_TEMPLATE+'“ '+(hits.length?'mehrfach':'nicht')+' gefunden. Neue Ausgaben werden erst nach Klärung automatisch übernommen.');
  return String(salesId_(hits[0].id));
}
/** First activation: every HQ project of the template, read once (a few pages). */
function salesEditionTemplateProjects_(templateId){
  const started=Date.now();
  try{return salesCollect_('Projects','projectTemplateId eq '+salesId_(templateId),started);}
  catch(e){
    if(e.hqHttpStatus!==400)throw e;
    // HQ refused the template filter: read the issue-like names and check the template on each row.
    return salesCollect_('Projects',"substringof('Ausgabe',name)",started).filter(p=>String(p.projectTemplateId)===String(templateId));
  }
}
function salesEditionDefaults_(){return {targetCents:null,adDeadline:'',printDate:'',releaseDate:'',revision:0};}
function salesEditionNew_(row,magazine,issue,source){
  const id='project-'+salesId_(row.id);
  return {id,magazine,issue,projectId:String(row.id),projectNumber:String(row.number||''),projectName:row.name||'',companyIds:[],companies:[],documents:[],complete:false,settings:salesEditionDefaults_(),changes:[],excludedDocumentIds:[],cacheLinkPending:true,syncEnabled:true,autoAddedAt:salesNow_(),source};
}
/** An issue waiting for an admin decision keeps its last data and is not linked again until then. */
function salesEditionHold_(edition){if(!edition.hqReview)salesWrite_('sales_editions/'+edition.id,{...edition,hqReview:true});}
function salesEditionRemove_(edition){
  salesBulkRest_('commit',{writes:[{delete:salesBulkName_('sales_editions/'+salesKey_(edition.id))}]});
  for(const key of ['sales_meta/lean_editions','sales_meta/lean_bookings']){const old=salesRead_(key);if(old){const rows=old.rows.filter(x=>x.id!==edition.id);if(rows.length!==old.rows.length)salesWrite_(key,{rows});}}
  const prefs=salesRead_('sales_meta/preferences');if(prefs?.currentEditionId===edition.id)salesWrite_('sales_meta/preferences',{...prefs,currentEditionId:''});
}

/** Applies HQ project rows to the editions. initial=true only for the one-time activation scan. */
function salesEditionApply_(doc,rows,initial){
  const editions=salesV1Editions_(),byProject=new Map(editions.map(e=>[String(e.projectId),e])),byKey=new Map();
  // Keys follow the HQ project name ("COBURGER" in "COBURGER Ausgabe #70"); the app keeps the magazine label
  // that was chosen by hand, and new issues of the same HQ magazine get that label too.
  const display={};
  for(const e of editions){const k=salesEditionHqKey_(e);byKey.set(k+'#'+Number(e.issue),e);if(!display[k])display[k]=e.magazine;}
  const result={added:0,renamed:0,proposed:0},newMagazines={};
  const ignored=new Set(doc.ignored.map(String)),ignoredMagazines=new Set(doc.ignoredMagazines);
  for(const row of rows.slice().sort((a,b)=>Number(a.id)-Number(b.id))){
    const projectId=String(row.id);if(ignored.has(projectId))continue;
    if(String(row.projectTemplateId)!==String(doc.templateId))continue;
    const parsed=salesEditionParse_(row.name),existing=byProject.get(projectId);
    if(existing){
      if(!parsed){salesEditionHold_(existing);salesEditionPropose_(doc,{kind:'renamed',projectId,projectNumber:String(row.number||''),projectName:row.name||'',editionId:existing.id,magazine:existing.magazine,issue:existing.issue,reason:'HQ-Projekt wurde umbenannt und passt nicht mehr zum Muster „NAME Ausgabe #N“. Bisher: '+existing.magazine+' #'+existing.issue+'.'});result.proposed++;continue;}
      const k=salesEditionMagKey_(parsed.magazine),oldKey=salesEditionHqKey_(existing),same=k===oldKey&&Number(parsed.issue)===Number(existing.issue);
      if(same){
        if(existing.hqReview||existing.projectName!==row.name||String(existing.projectNumber)!==String(row.number||'')){
          doc.proposals=doc.proposals.filter(p=>p.key!=='project:'+projectId);
          // Name spelling or project number changed only: keep the issue, follow HQ.
          const next={...existing,projectName:row.name||'',projectNumber:String(row.number||''),cacheLinkPending:true,hqReview:false};salesWrite_('sales_editions/'+existing.id,next);byProject.set(projectId,next);
        }
        continue;
      }
      const other=byKey.get(k+'#'+parsed.issue);
      if(other&&other.id!==existing.id){salesEditionHold_(existing);salesEditionPropose_(doc,{kind:'conflict',projectId,projectNumber:String(row.number||''),projectName:row.name||'',editionId:existing.id,magazine:parsed.magazine,issue:parsed.issue,reason:'HQ-Projekt wurde umbenannt; '+parsed.magazine+' #'+parsed.issue+' gehört in der App schon zu einem anderen HQ-Projekt ('+(other.projectNumber||other.projectId)+').'});result.proposed++;continue;}
      const magazine=k===oldKey?existing.magazine:display[k]||parsed.magazine,next={...existing,magazine,issue:parsed.issue,projectName:row.name||'',projectNumber:String(row.number||''),cacheLinkPending:true,hqReview:false};doc.proposals=doc.proposals.filter(p=>p.key!=='project:'+projectId);
      byKey.delete(oldKey+'#'+Number(existing.issue));byKey.set(k+'#'+parsed.issue,next);byProject.set(projectId,next);
      salesWrite_('sales_editions/'+existing.id,next);salesEditionNotice_(doc,'Umbenannt in HQ: '+existing.magazine+' #'+existing.issue+' heißt jetzt '+magazine+' #'+parsed.issue+'.');result.renamed++;continue;
    }
    if(!parsed){salesEditionPropose_(doc,{kind:'name',projectId,projectNumber:String(row.number||''),projectName:row.name||'',reason:'Projekt mit Vorlage „'+SALES_EDITION_TEMPLATE+'“, der Name passt aber nicht zum Muster „NAME Ausgabe #N“.'});result.proposed++;continue;}
    const k=salesEditionMagKey_(parsed.magazine);if(ignoredMagazines.has(k))continue;
    if(doc.starts[k]===undefined){
      // At activation a magazine that was never imported by hand is only proposed. Later a new magazine starts by itself.
      if(initial){(newMagazines[k]||(newMagazines[k]={magazine:parsed.magazine,projects:[]})).projects.push({projectId,projectNumber:String(row.number||''),projectName:row.name||'',issue:parsed.issue});continue;}
      doc.starts[k]=parsed.issue;display[k]=parsed.magazine;salesEditionNotice_(doc,'Neues Magazin aus HQ: '+parsed.magazine+' ab Ausgabe #'+parsed.issue+'.');
    }
    if(parsed.issue<doc.starts[k])continue;
    const taken=byKey.get(k+'#'+parsed.issue);
    if(taken){salesEditionPropose_(doc,{kind:'conflict',projectId,projectNumber:String(row.number||''),projectName:row.name||'',magazine:parsed.magazine,issue:parsed.issue,reason:(display[k]||parsed.magazine)+' #'+parsed.issue+' gehört in der App schon zu einem anderen HQ-Projekt ('+(taken.projectNumber||taken.projectId)+').'});result.proposed++;continue;}
    const edition=salesEditionNew_(row,display[k]||parsed.magazine,parsed.issue,initial?'hq-activation':'hq-auto');
    salesWrite_('sales_editions/'+edition.id,edition);byKey.set(k+'#'+parsed.issue,edition);byProject.set(projectId,edition);
    doc.proposals=doc.proposals.filter(p=>p.key!=='project:'+projectId);
    if(!initial)salesEditionNotice_(doc,'Neu aus HQ: '+edition.magazine+' #'+edition.issue+'.');result.added++;
  }
  for(const m of Object.values(newMagazines)){
    m.projects.sort((a,b)=>a.issue-b.issue);
    salesEditionPropose_(doc,{kind:'magazine',magazine:m.magazine,projects:m.projects.slice(0,200),reason:'Magazin „'+m.magazine+'“ wurde bisher nicht von Hand importiert. In HQ gibt es '+m.projects.length+' Ausgaben (#'+m.projects[0].issue+' bis #'+m.projects[m.projects.length-1].issue+').'});result.proposed++;
  }
  return result;
}

/** Sync section: recognise new, renamed and deleted issue projects. Uses only projects this sync already read,
 * plus one template scan on first activation and single HQ checks for issues whose project disappeared. */
function salesEditionDiscover_(run,task){
  const doc=salesEditionAutoDoc_();
  if(!doc.templateId)doc.templateId=salesEditionTemplateId_();
  let result,initial=false;
  if(doc.version!==SALES_EDITION_AUTO_VERSION){
    initial=true;
    // The first issue imported by hand per magazine is the first one in the app.
    for(const e of salesV1Editions_()){const k=salesEditionHqKey_(e);if(doc.starts[k]===undefined||Number(e.issue)<doc.starts[k])doc.starts[k]=Number(e.issue);}
    result=salesEditionApply_(doc,salesEditionTemplateProjects_(doc.templateId),true);
    for(const e of salesV1Editions_())if(e.syncEnabled!==false&&e.loadedAt&&!e.cacheLinkPending)salesWrite_('sales_editions/'+e.id,{...e,cacheLinkPending:true});
    doc.version=SALES_EDITION_AUTO_VERSION;doc.activatedAt=salesNow_();
  }else{
    const m=run.entities?.Projects,ids=(m?.touchedIds||[]).map(String);
    const raw=ids.length?salesBulkGet_(ids.map(id=>salesBulkCollection_('Projects')+'/'+id)):{};
    const rows=Object.values(raw).filter(v=>v&&v.generation===m.generation&&v.row).map(v=>v.row);
    result=salesEditionApply_(doc,rows,false);
  }
  result.removed=salesEditionDeleted_(run,doc);
  salesEditionAutoSave_(doc);
  const parts=[];if(initial)parts.push('Erste Prüfung aller HQ-Projekte mit Vorlage „'+SALES_EDITION_TEMPLATE+'“');
  if(result.added)parts.push(result.added+' Ausgaben neu übernommen');if(result.renamed)parts.push(result.renamed+' umbenannt');if(result.removed)parts.push(result.removed+' in HQ gelöscht und entfernt');if(result.proposed)parts.push(result.proposed+' Vorschläge unter „Meine Änderungen“');
  if(parts.length)run.notices=(run.notices||[]).concat({label:'Magazinausgaben aus HQ',message:parts.join(' · ')+'.'}).slice(-50);
  run.stats.autoEditions=(run.stats.autoEditions||0)+result.added;
  return true;
}
/** Issues whose HQ project is no longer known are confirmed one by one (404) before they leave the app. */
function salesEditionDeleted_(run,doc){
  const m=run.entities?.Projects;if(run.full||!m||!Array.isArray(m.knownIds)||!m.knownIds.length)return 0;
  const known=new Set(m.knownIds.map(String));let removed=0,checked=0;
  for(const e of salesV1Editions_()){
    if(!e.projectId||known.has(String(e.projectId)))continue;
    if(checked>=SALES_EDITION_DELETE_CHECKS)break;checked++;
    try{salesOne_('Projects',e.projectId);continue;}catch(err){if(!/HTTP 404/.test(err.message||''))throw err;}
    salesEditionRemove_(e);removed++;
    salesEditionNotice_(doc,'In HQ gelöscht: '+e.magazine+' #'+e.issue+' (Projekt '+(e.projectNumber||e.projectId)+') wurde aus der App entfernt.');
  }
  return removed;
}

/** Admin view and decisions under "Meine Änderungen". */
function salesEditionReviewItems_(user){
  if(!user?.admin)return [];
  const doc=salesRead_(SALES_EDITION_AUTO_PATH);if(!doc)return [];
  return (doc.proposals||[]).map(p=>({...p,edition:true,updatedAt:p.at})).concat((doc.notices||[]).map(n=>({id:n.id,edition:true,kind:'notice',reason:n.text,updatedAt:n.at})));
}
function decideSalesEditionProposal(input){
  const user=salesUser_(true);
  return salesLock_(()=>{
    salesAssertPrivate_();
    if(salesRead_('sales_meta/sync')?.state==='running'&&!salesRead_('sales_meta/sync')?.paused)throw new Error('Bitte warten, bis der laufende HQ-Abgleich fertig ist.');
    const doc=salesEditionAutoDoc_(),id=salesKey_(input?.id),decision=input?.decision;
    if(decision==='seen'){const before=doc.notices.length;doc.notices=doc.notices.filter(n=>n.id!==id);if(before===doc.notices.length)throw new Error('Hinweis nicht mehr vorhanden. Bitte neu laden.');salesEditionAutoSave_(doc);return {message:'Hinweis erledigt.'};}
    const p=doc.proposals.find(x=>x.id===id);if(!p)throw new Error('Vorschlag nicht mehr vorhanden. Bitte neu laden.');
    if(!['accept','ignore'].includes(decision))throw new Error('Unbekannte Entscheidung.');
    let message;
    if(decision==='ignore'){
      if(p.kind==='magazine')doc.ignoredMagazines.push(salesEditionMagKey_(p.magazine));else if(p.projectId&&!doc.ignored.includes(String(p.projectId)))doc.ignored.push(String(p.projectId));
      message=p.kind==='magazine'?'Magazin „'+p.magazine+'“ wird nicht übernommen.':'HQ-Projekt wird nicht als Ausgabe übernommen.';
    }else if(p.kind==='magazine'){
      const k=salesEditionMagKey_(p.magazine),from=Number(input.fromIssue||p.projects[0]?.issue);
      if(!Number.isSafeInteger(from)||from<1)throw new Error('Bitte eine gültige erste Ausgabennummer eingeben.');
      doc.starts[k]=from;let added=0;
      for(const x of p.projects.filter(x=>x.issue>=from)){try{saveSalesEditionConfig({magazine:p.magazine,issue:x.issue,projectId:x.projectId});added++;}catch(e){salesEditionNotice_(doc,p.magazine+' #'+x.issue+' nicht übernommen: '+e.message);}}
      message=added+' Ausgaben von „'+p.magazine+'“ ab #'+from+' übernommen. Rechnungen folgen mit dem nächsten HQ-Abgleich.';
    }else{
      const magazine=salesText_(input.magazine||p.magazine||'',80,true),issue=Number(input.issue||p.issue);
      if(!Number.isSafeInteger(issue)||issue<1)throw new Error('Bitte eine gültige Ausgabennummer eingeben.');
      if(p.editionId){
        const e=salesRead_('sales_editions/'+salesKey_(p.editionId));if(!e)throw new Error('Ausgabe fehlt. Bitte neu laden.');
        const k=salesEditionMagKey_(magazine);if(salesV1Editions_().some(x=>x.id!==e.id&&salesEditionMagKey_(x.magazine)===k&&Number(x.issue)===issue))throw new Error('Diese Ausgabe gehört schon zu einem anderen HQ-Projekt.');
        const project=salesOne_('Projects',p.projectId);
        salesWrite_('sales_editions/'+e.id,{...e,magazine,issue,projectName:project.name||'',projectNumber:String(project.number||''),cacheLinkPending:true,hqReview:false});
      }else saveSalesEditionConfig({magazine,issue,projectId:p.projectId});
      const k=salesEditionMagKey_(magazine);if(doc.starts[k]===undefined)doc.starts[k]=issue;
      message=magazine+' #'+issue+' übernommen. Rechnungen folgen mit dem nächsten HQ-Abgleich.';
    }
    doc.proposals=doc.proposals.filter(x=>x.id!==id);salesEditionAutoSave_(doc);
    return {message};
  });
}

/** Which issue is preselected: per magazine the next one whose ad deadline has not passed;
 * without dates the smallest issue that has no invoices yet. */
function salesEditionToday_(){
  try{if(typeof Utilities!=='undefined'&&Utilities.formatDate)return Utilities.formatDate(new Date(),'Europe/Berlin','yyyy-MM-dd');}catch(_){}
  return new Date().toISOString().slice(0,10);
}
function salesEditionCurrent_(editions,today){
  const groups={};for(const e of editions||[]){if(e.syncEnabled===false)continue;(groups[salesEditionMagKey_(e.magazine)]||(groups[salesEditionMagKey_(e.magazine)]=[])).push(e);}
  const byMagazine={};let best=null;
  for(const list of Object.values(groups)){
    list.sort((a,b)=>Number(a.issue)-Number(b.issue));
    const dated=list.find(e=>e.settings?.adDeadline&&e.settings.adDeadline>=today);
    const open=list.find(e=>!e.settings?.adDeadline&&!(e.revenueCents>0)&&!(e.documents||[]).length);
    const pick=dated||open||list[list.length-1];byMagazine[pick.magazine]=pick.id;
    if(dated&&(!best||!best.dated||dated.settings.adDeadline<best.e.settings.adDeadline))best={e:dated,dated:true};
  }
  return {byMagazine,id:best?.e.id||null};
}
