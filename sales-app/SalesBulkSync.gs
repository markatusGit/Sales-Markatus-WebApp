/** Global HQ pages, independent change cursors, Firebase-only joins. No HQ writes here. */
const SALES_BULK_ENTITIES=['Companies','ContactPersons','Projects','Documents','PlannedRevenues','ContactHistories'];
const SALES_BULK_LABELS={Companies:'Unternehmen',ContactPersons:'Ansprechpartner',Projects:'Projekte',Documents:'Belege',PlannedRevenues:'Planumsätze',ContactHistories:'Kontakthistorie'};
const SALES_BULK_EXPAND={Companies:'Addresses,DefaultAddress,CompanyTypes,ResponsibleUsers,CustomFields,Subsystems',ContactPersons:'DefaultAddress,CustomFields',Projects:'ProjectStatus',Documents:'DocumentStatusEntity',PlannedRevenues:'Estimations'};
function salesBulkSelect_(entity,raw){
  const keys={Companies:['name','industrialSector','description','homepage','debitorNumber','subsystems','companyTypes','responsibleUsers','defaultAddress','addresses','customFields'],ContactPersons:['companyId','firstName','lastName','position','phoneLandline','phoneMobile','eMail','salutation','salutationForm','defaultAddress','defaultAddressId'],Projects:['companyId','number','name','status','projectStatus','actualFinishDate','plannedFinishDate','projectTemplateId'],Documents:['companyId','projectId','number','date','currency','documentType','documentStatusEntity','netValue','createdFromId'],PlannedRevenues:['companyId','projectId','description','interval','startDate','endDate','dueMonth','dueDay','invoiceDate','currency','status','netTotal','estimations'],ContactHistories:['companyId','projectId','contactPersonId','userId','reason','content','contactOn','nextContactDate','contactHistoryChannel','contactHistoryStatus','syncId','responsibleUserIds','isReminder','recipientEmailAddress']};
  const row=salesPick_(raw,['id','updatedOn',...keys[entity]]);
  if(entity==='Companies'){
    const address=a=>a?salesPick_(a,['id','updatedOn','street','houseNumber','zipCode','city','country','description','standardForDocumentType','website']):null;
    row.defaultAddress=address(raw.defaultAddress);row.addresses=(raw.addresses||[]).map(address);row.customFields=salesCompanyCustomSelected_(raw.customFields);
  }
  if(entity==='ContactPersons'){
    Object.assign(row,salesPick_(raw,['language','birthdate','note','customFields']));
    if(raw.defaultAddress)row.defaultAddress={id:raw.defaultAddress.id,...salesContactAddressFields_(raw.defaultAddress)};
  }
  return row;
}
function salesBulkSummary_(run){
  const task=run.tasks[run.cursor],e=run.entities.Companies;
  return {id:run.id,engine:2,kind:run.kind||'sync',revision:run.revision,state:run.state,paused:!!run.paused,background:!run.paused&&run.state==='running',pauseRequested:salesWorkerProps_().getProperty('SALES_SYNC_PAUSE')===run.id,mode:run.kind==='editions'?'Ausgaben aus Firebase verknüpfen':run.full?'Einmaliger Erstimport':'Änderungsabgleich',done:run.done,total:run.tasks.length,current:task?.label||'',stage:task?.stage||'',updatedAt:run.updatedAt,heartbeat:run.heartbeat||null,stats:run.stats,errors:run.errors.concat(run.blockedMessage?[{label:'Lauf angehalten · Abschnitt wird beim Fortsetzen erneut gelesen',message:run.blockedMessage}]:[]),coverage:run.coverage||[],notices:run.notices||[],note:run.note||'',firebaseReads:run.firebaseReads||0,nightly:!!run.nightly,nightReads:run.nightReads||0,budgetPaused:!!run.budgetPaused,discovery:{count:run.companyIds.length,total:run.stats.hqCompanies??null,pages:e?.pages||0,complete:!!e?.complete},reads:SALES_BULK_ENTITIES.map(entity=>({label:SALES_BULK_LABELS[entity],count:run.entities[entity]?.seen||0,changed:run.entities[entity]?.changed||0,removed:run.entities[entity]?.removed||0,complete:!!run.entities[entity]?.complete,mode:run.kind==='editions'?'Vorhandener Firebase-Bestand':run.entities[entity]?.full?'Einmaliger Erstimport':'Änderungen seit letztem Abgleich'}))};
}
function salesBulkPrepare_(old){
  return salesDeltaPrepare_(old);
}
function salesBulkDirty_(run,entity,row){
  if(!row)return;const company=entity==='Companies'?row.id:row.companyId,project=entity==='Projects'?row.id:row.projectId;
  if(company&&run.changedCompanyIds&&!run.changedCompanyIds.includes(String(company)))run.changedCompanyIds.push(String(company));
  if(project&&run.changedProjectIds&&!run.changedProjectIds.includes(String(project)))run.changedProjectIds.push(String(project));
  if(company&&!run.dirtyCompanies.includes(salesBulkBucket_(company)))run.dirtyCompanies.push(salesBulkBucket_(company));
  if(['Projects','Documents','PlannedRevenues'].includes(entity)&&project&&!run.dirtyProjects.includes(salesBulkBucket_(project)))run.dirtyProjects.push(salesBulkBucket_(project));
}
function salesBulkPage_(entity,filter){
  const r=salesHqGet_('/v2/'+entity+'?$top=200&$skip=0&orderby=id'+(filter?'&$filter='+encodeURIComponent(filter):'')+(SALES_BULK_EXPAND[entity]?'&expand='+encodeURIComponent(SALES_BULK_EXPAND[entity]):''));
  const rows=Array.isArray(r.data)?r.data:r.data?.data||r.data?.value;if(!Array.isArray(rows)||rows.length>200)throw new Error('HQ-Sammelseite hat ein unbekanntes Format oder überschreitet die angeforderte Größe.');
  const key=Object.keys(r.headers).find(k=>k.toLowerCase()==='hellohq-count'),total=key?Number(r.headers[key]):null;
  if(total!==null&&(!Number.isSafeInteger(total)||total<rows.length))throw new Error('HQ-Seitenzähler widersprüchlich.');
  // Some endpoints may report a global rather than filtered count. Keep advancing IDs until exhausted.
  return {rows,done:rows.length===0||total===rows.length};
}
function salesBulkRead_(run,task){
  const entity=task.id,m=run.entities[entity],collection=salesBulkCollection_(entity);
  if(m.complete)return true;
  if(task.pendingPage)return salesBulkCommitPage_(run,task);
  const clauses=[];if(m.lastId)clauses.push('id gt '+m.lastId);if(m.since)clauses.push(salesDeltaFilter_(entity,m.since));
  // A broken HQ filter/order contract affects every data type alike: stop the run instead of skipping section after section.
  const contract=message=>Object.assign(new Error(message),{salesStop:true});
  let page;try{page=salesBulkPage_(entity,clauses.join(' and '));}
  catch(e){if(m.since&&/HTTP 400/.test(e.message))throw contract(SALES_BULK_LABELS[entity]+': HQ hat den Änderungsfilter abgelehnt. Kein Gesamtimport als Ersatz. Gespeicherter Änderungsstand bleibt erhalten; technischen Filter prüfen.');throw e;}
  let last=m.lastId;for(const row of page.rows){const id=salesId_(row.id);if(id<=last)throw contract('HQ-ID-Reihenfolge oder Fortsetzungsfilter verletzt.');last=id;if(m.since&&!salesDeltaRecent_(entity,row,m.since))throw contract('HQ-Änderungsfilter wurde nicht eingehalten. Kein Gesamtimport gestartet.');}
  page.rows=page.rows.map(row=>salesBulkSelect_(entity,row));
  const paths=page.rows.map(r=>collection+'/'+r.id),old=salesBulkGet_(paths),entries=[];
  for(const row of page.rows){
    if(run.policy===3){salesDeltaRecord_(run,entity,row,old[collection+'/'+row.id],entries);if(m.full)m.ids.push(String(row.id));continue;}
    const path=collection+'/'+row.id,prior=old[path],changed=!prior||prior.generation!==m.previousGeneration||JSON.stringify(prior.row)!==JSON.stringify(row);
    if(changed){salesBulkDirty_(run,entity,prior?.row);salesBulkDirty_(run,entity,row);m.changed++;}
    if(entity==='Projects'&&m.full)salesBulkDirty_(run,entity,row);
    if(m.full||!prior||prior.generation!==m.generation)m.count++;if(m.full)m.ids.push(String(row.id));
    if(changed||prior.generation!==m.generation)entries.push({path,value:{row,generation:m.generation},index:{companyBucket:salesBulkBucket_(entity==='Companies'?row.id:row.companyId),projectBucket:salesBulkBucket_(entity==='Projects'?row.id:row.projectId)}});
  }
  m.lastId=last;m.pages++;m.seen+=page.rows.length;task.stage=m.seen+' Datensätze gelesen';
  // With no changes there is no data commit to replay. The normal end-of-step checkpoint is sufficient.
  if(!entries.length)return salesBulkFinishPage_(run,task,page.done);
  // Journal the immutable page and next cursor before any raw-cache write. Lost responses replay exactly this page.
  task.pendingPage='sales_imports/'+run.id+'-bulk-'+entity+'-'+m.pages;
  salesWrite_(task.pendingPage,{entries,done:page.done});salesWrite_('sales_meta/sync',run);
  return salesBulkCommitPage_(run,task);
}
function salesBulkCommitPage_(run,task){
  const entity=task.id,m=run.entities[entity],collection=salesBulkCollection_(entity),pending=salesRead_(task.pendingPage);
  if(!pending)throw new Error('Vorbereitete Sammelseite fehlt.');salesBulkPut_(pending.entries);
  return salesBulkFinishPage_(run,task,pending.done);
}
function salesBulkFinishPage_(run,task,done){
  const entity=task.id,m=run.entities[entity],collection=salesBulkCollection_(entity);
  if(!done){delete task.pendingPage;return false;}
  if(m.full){
    const ids=new Set(m.ids),removed=(m.previousIds||[]).filter(id=>!ids.has(id));
    const missing=salesBulkGet_(removed.map(id=>collection+'/'+id));Object.values(missing).forEach(v=>salesBulkDirty_(run,entity,v?.row));
    if(entity==='Companies'){run.companyIds=m.ids.slice();run.discoveryComplete=true;run.stats.hqCompanies=m.count;if(removed.length)run.errors.push({label:'Nicht mehr von HQ gelieferte Firmen',message:removed.length+' bisherige Firmen wurden nicht mehr geliefert. Ihre alten Kundenakten bleiben erhalten; Löschung oder Archivierung muss fachlich geprüft werden.'});}
  }
  m.complete=true;delete m.previousIds;delete task.pendingPage;return true;
}
function salesBulkProject_(run,task){
  // A change run reads only the changed projects once their records carry project keys (r42); before that, the whole group.
  const bucket=task.id,keys=salesBulkChangedKeys_(run,run.changedProjectIds,bucket),projects=salesBulkRows_(run,'Projects','projectBucket',bucket,keys),docs=salesBulkRows_(run,'Documents','projectBucket',bucket,keys),plans=salesBulkRows_(run,'PlannedRevenues','projectBucket',bucket,keys),entries=[];
  for(const p of projects){
    if(!run.full&&run.changedProjectIds&&!run.changedProjectIds.includes(String(p.id)))continue;
    const actualFinishDate=salesDate_(p.actualFinishDate),status=p.status||p.projectStatus?.name||'',completed=!!actualFinishDate||/^(abgeschlossen|completed|finished)$/i.test(status.trim()),b=salesBelegs_(docs.filter(d=>Number(d.projectId)===Number(p.id)));
    const row={id:String(p.id),number:p.number||'',name:p.name||'',status,actualFinishDate,plannedFinishDate:salesDate_(p.plannedFinishDate),completed,plannedRevenues:completed?[]:plans.filter(r=>Number(r.projectId)===Number(p.id)).map(salesPlannedRevenue_),revenueCents:b.accepted.reduce((n,d)=>n+d.cents,0),complete:b.complete};
    entries.push({path:'sales_projectviews/'+p.id,value:{row,companyId:p.companyId,generation:run.entities.Projects.generation},index:{companyBucket:salesBulkBucket_(p.companyId),projectBucket:bucket}});salesBulkDirty_(run,'Projects',p);
  }
  // Project changes also affect invoice recipients and dispatch history outside the project-owning company.
  docs.filter(d=>run.full||!run.changedProjectIds||run.changedProjectIds.includes(String(d.projectId))).forEach(d=>salesBulkDirty_(run,'ContactHistories',d));salesBulkPut_(entries);return true;
}
function salesBulkChangedKeys_(run,ids,bucket){return run.full||!Array.isArray(ids)?null:ids.filter(id=>salesBulkBucket_(id)===String(bucket));}
function salesBulkCompany_(run,task){
  // A change run reads only the changed firms once their group carries firm keys (r42); before that, the whole group.
  const bucket=task.id,keys=salesBulkChangedKeys_(run,run.changedCompanyIds,bucket),rows=entity=>salesBulkRows_(run,entity,'companyBucket',bucket,keys);
  const companies=rows('Companies'),contacts=rows('ContactPersons'),histories=rows('ContactHistories'),docs=rows('Documents'),projects=rows('Projects');
  const ids=Array.from(new Set([...docs,...histories].map(r=>r.projectId).filter(Boolean).concat(projects.map(p=>p.id)))).map(String);
  const rawProjects=salesBulkGet_(ids.map(id=>salesBulkCollection_('Projects')+'/'+id)),views=salesBulkGet_(projects.map(p=>'sales_projectviews/'+p.id)),byId={};
  Object.values(rawProjects).filter(v=>v&&v.generation===run.entities.Projects.generation).forEach(v=>{byId[v.row.id]=v.row;});
  const prior=typeof salesBusinessView_==='function'?salesBulkGet_(companies.filter(c=>run.full||!run.changedCompanyIds||run.changedCompanyIds.includes(String(c.id))).map(c=>'sales_companies/'+c.id)):{};
  const hidden=new Set(salesScopeOutIds_()),entries=[];for(const raw of companies){
    if(!run.full&&run.changedCompanyIds&&!run.changedCompanyIds.includes(String(raw.id)))continue;
    if(hidden.has(String(raw.id)))continue; // r45: outside the subsystem "Markatus"
    if(raw.industrialSector)run.catalogIndustries=Array.from(new Set([...(run.catalogIndustries||[]),raw.industrialSector]));
    const id=String(raw.id),company=salesCompany_(raw),cs=contacts.filter(c=>String(c.companyId)===id).map(salesContactView_),ds=docs.filter(d=>String(d.companyId)===id),hs=histories.filter(h=>String(h.companyId)===id).map(h=>salesHistory_(h,ds,byId));
    const ps=projects.filter(p=>String(p.companyId)===id).map(p=>{const v=views['sales_projectviews/'+p.id];if(!v||v.generation!==run.entities.Projects.generation)throw new Error('Projektübersicht fehlt; Kundenakte bleibt erhalten.');return v.row;});
    const value={...(prior['sales_companies/'+id]?.pendingChanges?{pendingChanges:prior['sales_companies/'+id].pendingChanges}:{}),...(prior['sales_companies/'+id]?.deletion?{deletion:prior['sales_companies/'+id].deletion}:{}),...(prior['sales_companies/'+id]?.contactDeletions?{contactDeletions:prior['sales_companies/'+id].contactDeletions}:{}),company,contacts:cs,histories:hs,projects:ps,detailVersion:3,loadedAt:salesNow_(),historyLoadedAt:salesNow_(),syncRunId:run.id};
    const visible=typeof salesBusinessView_==='function'?salesBusinessView_(value):value;entries.push({path:'sales_companies/'+id,value},{path:'sales_directory/'+id,value:{company:visible.company,contacts:visible.contacts,loadedAt:value.loadedAt,explicit:false}});
  }
  salesBulkPut_(entries);run.stats.companies+=companies.length;run.stats.contacts+=contacts.filter(c=>companies.some(p=>Number(p.id)===Number(c.companyId))).length;run.stats.histories+=histories.filter(h=>companies.some(p=>Number(p.id)===Number(h.companyId))).length;return true;
}
function salesEditionProjectName_(edition,name){
  if(name===edition.projectName)return true;
  const parse=value=>/^(.*) Ausgabe #(\d+)$/.exec(String(value||'')),before=parse(edition.projectName),after=parse(name);
  return !!before&&!!after&&before[1]===edition.magazine&&after[1]===edition.magazine&&Number(before[2])===Number(edition.issue)&&Number(after[2])===Number(edition.issue);
}
function salesBulkEdition_(run,task,cached){
  const e=cached?.edition||salesRead_('sales_editions/'+salesKey_(task.id)),p=cached?cached.project:salesBulkGet_([salesBulkCollection_('Projects')+'/'+e.projectId])[salesBulkCollection_('Projects')+'/'+e.projectId];
  if(!p||p.generation!==run.entities.Projects.generation||Number(p.row.id)!==Number(e.projectId)||!salesEditionProjectName_(e,p.row.name)||String(p.row.number)!==String(e.projectNumber))throw new Error('HQ-Projektzuordnung der Ausgabe wurde geändert oder nicht geliefert. In der Verwaltung prüfen.');
  const hiddenCompanies=new Set(salesScopeOutIds_());
  const docs=(cached?cached.docs:salesBulkRows_(run,'Documents','projectBucket',salesBulkBucket_(e.projectId),[e.projectId])).filter(d=>String(d.projectId)===String(e.projectId)&&!hiddenCompanies.has(String(d.companyId))),excluded=new Set(e.excludedDocumentIds||[]),b=salesBelegs_(docs.filter(d=>!excluded.has(String(d.id))));
  const excludedDocuments=docs.filter(d=>excluded.has(String(d.id))).map(d=>({id:String(d.id),number:d.number||''}));excludedDocuments.forEach(d=>b.issues.push({id:d.id,reason:'Mehrere Ausgaben / Zuordnung ungeklärt: aus Summe ausgeschlossen'}));
  const companyIds=Array.from(new Set(docs.filter(d=>['Invoice','CreditNote'].includes(d.documentType)&&d.companyId).map(d=>String(d.companyId))));
  // r48: planned revenues of the issue project count as booked ("geplant"), shown apart from invoices.
  const plans=(cached?(cached.plans||[]):salesBulkRows_(run,'PlannedRevenues','projectBucket',salesBulkBucket_(e.projectId),[e.projectId])).filter(r=>String(r.projectId)===String(e.projectId)&&r.companyId&&!hiddenCompanies.has(String(r.companyId))).map(r=>{const v=salesPlannedRevenue_(r);return {id:v.id,companyId:String(r.companyId),cents:v.netCents||0,description:v.description,status:v.status};});
  salesWrite_('sales_editions/'+e.id,{...e,projectName:p.row.name,cacheLinkPending:false,documents:b.accepted,excludedDocuments,ignored:b.ignored,issues:b.issues,complete:b.issues.length===0,companyIds,plans,loadedAt:salesNow_()});run.stats.editions++;return true;
}
function salesBulkUnassigned_(run,task){
  const entity=task.id==='contacts'?'ContactPersons':'ContactHistories',known=new Set(run.companyIds),rows=[];
  // Scan each cache partition once, not HQ again. Includes references to absent companies.
  task.bucket=task.bucket||0;const bucket=task.bucket===64?'none':String(task.bucket),raw=salesBulkRows_(run,entity,'companyBucket',bucket);
  raw.filter(r=>!known.has(String(r.companyId))).forEach(r=>rows.push(entity==='ContactPersons'?salesContactView_(r):salesHistory_(r,[],{})));
  task.parts=task.parts||[];if(rows.length){const path='sales_imports/'+run.id+'-orphan-'+task.id+'-'+task.bucket;salesWrite_(path,{rows});if(!task.parts.includes(path))task.parts.push(path);}task.bucket++;if(task.bucket<=64)return false;
  const all=[];for(const path of task.parts)all.push(...salesRead_(path).rows);
  salesWrite_('sales_meta/unassigned'+task.id,{rows:all,loadedAt:salesNow_()});run.stats[task.id==='contacts'?'unassignedContacts':'unassignedHistories']=all.length;return true;
}
// Records a sync reads anyway are tagged right away, group by complete group (up to 12,000 field writes per sync, below the
// 20,000 daily writes of the Spark plan). Groups nobody touched are read only for tagging while this sync wrote fewer than 4,000.
const SALES_KEY_TAG_BUDGET=12000,SALES_KEY_EXTRA_BUDGET=4000,SALES_KEY_STEP_READS=2000;
function salesKeyTagBudget_(){return SALES_KEY_TAG_BUDGET;}
function salesKeyExtraBudget_(){return SALES_KEY_EXTRA_BUDGET;}
function salesBulkKeysComplete_(tags){return SALES_BULK_ENTITIES.every(e=>tags?.collections?.[salesBulkCollection_(e)]?.complete);}
// The extra pass is limited in writes and in reads: groups that need no writes any more still cost one read per record.
function salesBulkKeysOpen_(run){const t=run.keyTags;return !run.full&&!!t?.collections&&(t.budget||0)>0&&(t.runWritten||0)<salesKeyExtraBudget_()&&(t.runExtraRead||0)<salesKeyExtraBudget_()&&!salesBulkKeysComplete_(t);}
/** Extra one-time tagging of groups this sync did not read anyway: one read and one field write per record. */
function salesBulkKeys_(run,task){
  const tags=run.keyTags;let read=0;
  for(const e of SALES_BULK_ENTITIES){
    const t=tags.collections[salesBulkCollection_(e)]||(tags.collections[salesBulkCollection_(e)]={done:[],complete:false});
    for(const group of SALES_KEY_GROUPS){
      const room=Math.min(tags.budget||0,salesKeyExtraBudget_()-(tags.runWritten||0));
      if(t.complete||room<=0||read>=SALES_KEY_STEP_READS||(tags.runExtraRead||0)>=salesKeyExtraBudget_())break;if(t.done.includes(group))continue;
      const docs=salesBulkQueryDocs_(salesBulkCollection_(e),'companyBucket',group),budget=tags.budget;read+=docs.length;tags.runExtraRead=(tags.runExtraRead||0)+docs.length;
      tags.budget=room;const before=tags.runWritten||0;salesBulkTag_(run,e,docs,'companyBucket',group);tags.budget=budget-((tags.runWritten||0)-before);
    }
  }
  task.stage=(tags.runWritten||0)+' Rohdaten in diesem Abgleich gekennzeichnet';
  return !(read>=SALES_KEY_STEP_READS&&salesBulkKeysOpen_(run));
}
/** Progress note at the end of every sync until all records are tagged. Counts the raw records once
 * (count query, about one read per 1,000 records) so the one-time cost is known. */
function salesBulkKeysNotice_(run){
  const tags=run.keyTags;if(run.full||!tags?.collections)return;
  const complete=salesBulkKeysComplete_(tags);if(complete&&!(tags.runWritten>0))return;
  // The count is informative only: a failed count never holds up the sync's final check.
  if(!tags.measured)try{
    const byEntity={};for(const e of SALES_BULK_ENTITIES){const r=salesBulkRest_('runAggregationQuery',{structuredAggregationQuery:{structuredQuery:{from:[{collectionId:salesBulkCollection_(e)}]},aggregations:[{alias:'n',count:{}}]}});byEntity[e]=Number(r?.[0]?.result?.aggregateFields?.n?.integerValue||0);}
    tags.measured={at:salesNow_(),byEntity,total:Object.values(byEntity).reduce((n,x)=>n+x,0)};
  }catch(_){}
  const groups=SALES_BULK_ENTITIES.reduce((n,e)=>{const t=tags.collections[salesBulkCollection_(e)];return n+(t?.complete?SALES_KEY_GROUPS.length:Math.max((t?.done||[]).length,(t?.pdone||[]).length));},0),all=SALES_BULK_ENTITIES.length*SALES_KEY_GROUPS.length;
  run.notices=(run.notices||[]).concat({label:'Einmalige Nachkennzeichnung der Rohdaten',message:complete?'Abgeschlossen: alle Rohdaten tragen Firmen- und Projektkennung. Künftige Abgleiche lesen nur noch die geänderten Firmen und Projekte.':(tags.measured?'Gezählt: '+tags.measured.total+' Rohdaten in Firebase. ':'')+'Gekennzeichnet bisher: '+(tags.written||0)+', in diesem Abgleich '+(tags.runWritten||0)+'. Fertige Gruppen: '+groups+' von '+all+'. Gruppen, die ein Abgleich ohnehin liest, werden sofort vollständig gekennzeichnet; für noch unberührte Gruppen höchstens '+SALES_KEY_EXTRA_BUDGET+' zusätzliche Lese- und Schreibvorgänge je Abgleich. Es ist nichts zu tun.'}).slice(-50);
}
function salesBulkAudit_(run){
  return salesDeltaAudit_(run);

}
function salesBulkStep_(run){
  salesBulkStepCache_={documents:new Map(),rows:new Map()};
  try{return salesBulkStepWork_(run);}finally{salesBulkStepCache_=null;}
}
function salesBulkStepWork_(run){
  if(run.planCleanupPending)salesDeltaResolvePlan_(run);
  const task=run.tasks[run.cursor];let done=false,writeBoundary=false;
  if(task.kind==='write'){const job=salesRead_('sales_jobs/'+salesKey_(task.id));writeBoundary=!!job&&['pending','ready','companyCreated','companyConfirmed','contactCreated'].includes(job.state)&&!(task.step==='company'&&job.companyConfirmedAt&&job.steps?.company);try{salesSyncWrite_(task,run);run.stats.writes++;}catch(e){if(typeof salesWorkerTransient_==='function'&&salesWorkerTransient_(e))throw e;run.errors.push({kind:'write',id:task.id,label:task.label,message:e.message});}done=true;}
  else if(task.kind==='deltaProbe'){done=salesDeltaProbe_(run,task);if(done&&task.removed)salesDeltaReconciled_(run,task);}
  else if(task.kind==='deltaMissing')done=salesDeltaMissing_(run,task);
  else if(task.kind==='deltaEditions')done=salesDeltaEditions_(run,task);
  else if(task.kind==='deltaEditionAudit'){salesDeltaCoverage_(run);done=true;}
  else if(task.kind==='bulkRead')done=salesBulkRead_(run,task);
  else if(task.kind==='scopeScan')done=salesScopeScan_(run,task);
  else if(task.kind==='scopeApply')done=salesScopeApply_(run,task);
  else if(task.kind==='editionDiscover')done=typeof salesEditionDiscover_==='function'?salesEditionDiscover_(run,task):true;
  else if(task.kind==='bulkPlan'){run.tasks.push(...run.dirtyProjects.map(id=>({kind:'bulkProject',id,label:'Projektübersichten aus Firebase bilden · Gruppe '+id})),{kind:'bulkCompanyPlan',label:'Kundenübersichten vorbereiten'});done=true;}
  else if(task.kind==='bulkProject')done=salesBulkProject_(run,task);
  else if(task.kind==='bulkCompanyPlan'){
    run.tasks.push(...run.dirtyCompanies.map(id=>({kind:'bulkCompany',id,label:'Kundenakten aus Firebase bilden · Gruppe '+id})),...salesDeltaEditionTasks_(run,false));
    // The second reconciliation pass rebuilds only what it changed; lists and unclear entries were already handled.
    if(run.auditRepeated)run.tasks.push({kind:'deltaUnassigned',label:'Geänderte Daten ohne Firmenzuordnung prüfen'});
    else if(run.full)run.tasks.push({kind:'catalog',id:'lists',label:'Auswahllisten aktualisieren'},{kind:'bulkUnassigned',id:'contacts',label:'Kontakte ohne bekannte Firma sichern'},{kind:'bulkUnassigned',id:'histories',label:'Historie ohne bekannte Firma sichern'});
    else run.tasks.push({kind:'catalog',id:'lists',label:'Auswahllisten aktualisieren'},{kind:'deltaUnassigned',label:'Geänderte Daten ohne Firmenzuordnung prüfen'});
    if(run.verifyJobs?.length&&!run.auditRepeated)run.tasks.push({kind:'verifyJobs',label:'App → HQ: unklare Historieneinträge nur prüfen'});
    if(salesBulkKeysOpen_(run))run.tasks.push({kind:'bulkKeys',label:'Rohdaten einmalig nach Firma und Projekt kennzeichnen'});
    run.tasks.push({kind:'bulkAudit',label:'Gesamtzahlen und Ausgaben prüfen'});done=true;
  }
  else if(task.kind==='verifyJobs')done=salesSyncVerifyStep_(run,task);
  else if(task.kind==='bulkCompany')done=salesBulkCompany_(run,task);
  else if(task.kind==='bulkEdition')done=salesBulkEdition_(run,task);
  else if(task.kind==='deltaUnassigned')done=salesDeltaUnassigned_(run);
  else if(task.kind==='bulkUnassigned')done=salesBulkUnassigned_(run,task);
  else if(task.kind==='catalog')done=salesSyncCatalog_(run,task);
  else if(task.kind==='bulkKeys')done=salesBulkKeys_(run,task);
  else if(task.kind==='bulkAudit')done=salesBulkAudit_(run);
  else throw new Error('Unbekannter Sammelabschnitt.');
  if(done){task.finished=true;run.done++;run.cursor++;}run.revision++;run.updatedAt=salesNow_();
  if(typeof salesReadsTake_==='function'){const n=salesReadsTake_();run.firebaseReads=(run.firebaseReads||0)+n;if(run.nightly)run.nightReads=(run.nightReads||0)+n;}
  if(run.cursor>=run.tasks.length)run.state=run.errors.length?'completedWithErrors':'completed';run.inFlight=null;salesWrite_('sales_meta/sync',run);return writeBoundary;
}
