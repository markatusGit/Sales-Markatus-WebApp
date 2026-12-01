/** r45: The app shows only customers of the HQ subsystem "Markatus" (user decision 01.12.2026).
 * Customers that HQ lists only in other subsystems (e.g. "Master" from the merged former subsystems) are hidden
 * together with their contacts, projects, documents and histories. HQ itself is never changed.
 * The raw HQ copies stay complete, so totals and deletion checks against HQ keep working unchanged;
 * only the app views (customer files, directory, lists, editions) leave these customers out. */
const SALES_SCOPE_SUBSYSTEM='Markatus',SALES_SCOPE_PATH='sales_meta/company_scope',SALES_SCOPE_VERSION=1,SALES_SCOPE_REMOVE_STEP=150;
/** true = in "Markatus", false = only in other subsystems, null = HQ did not deliver the subsystems. */
function salesScopeIn_(row){
  // Only names are reliable (HQ embeds subsystems without id); an entry without name leaves the scope unknown.
  if(!Array.isArray(row?.subsystems)||row.subsystems.some(s=>!String(s?.name||'').trim()))return null;
  return row.subsystems.some(s=>String(s?.name||'').trim().toLowerCase()===SALES_SCOPE_SUBSYSTEM.toLowerCase());
}
/** HQ id of the subsystem "Markatus" from the stored selection lists; new customers always get it. */
function salesScopeSubsystemId_(catalog){
  const rows=(catalog?.subsystems||[]).filter(s=>String(s.name||'').trim().toLowerCase()===SALES_SCOPE_SUBSYSTEM.toLowerCase());
  if(rows.length!==1)throw Error('HQ-Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“ ist in den Auswahllisten nicht eindeutig. Bitte den HQ-Abgleich ausführen.');
  return salesId_(rows[0].id);
}
function salesScopeDoc_(){return salesRead_(SALES_SCOPE_PATH);}
function salesScopeOutIds_(){return (salesScopeDoc_()?.outIds||[]).map(String);}
/** Customers that never appear in app lists: deleted ones and customers outside "Markatus". */
function salesHiddenCompanyIds_(){
  return Array.from(new Set([...(salesRead_('sales_meta/deleted_companies')?.ids||[]),...salesScopeOutIds_()].map(String)));
}
/** Called for every company row a sync reads; the scope step applies the result. */
function salesScopeNote_(run,row){
  const scope=salesScopeIn_(row);if(scope===null)return;
  (run.scopeSeen||(run.scopeSeen={}))[String(row.id)]=scope;
}
/** One complete pass over all HQ companies, subsystems only. Needed once because older copies lack the subsystems. */
function salesScopeScan_(run,task){
  task.lastId=task.lastId||0;task.out=task.out||[];task.inCount=task.inCount||0;task.unknown=task.unknown||0;task.seen=task.seen||0;
  const r=salesHqGet_('/v2/Companies?$top=200&$skip=0&orderby=id&$filter='+encodeURIComponent('id gt '+task.lastId)+'&expand=Subsystems');
  const rows=Array.isArray(r.data)?r.data:r.data?.data||r.data?.value;
  if(!Array.isArray(rows)||rows.length>200)throw Error('HQ-Unternehmensliste hat ein unbekanntes Format. Es wird nichts ausgeblendet.');
  const key=Object.keys(r.headers||{}).find(k=>k.toLowerCase()==='hellohq-count'),total=key?Number(r.headers[key]):null;
  let last=task.lastId;
  for(const row of rows){
    const id=salesId_(row.id);if(id<=last)throw Error('HQ-ID-Reihenfolge verletzt. Es wird nichts ausgeblendet.');last=id;
    // Without delivered subsystems a customer stays visible.
    const scope=salesScopeIn_(row);if(scope===null)task.unknown++;else if(scope)task.inCount++;else task.out.push(String(id));
  }
  task.lastId=last;task.seen+=rows.length;task.stage=task.seen+' Unternehmen auf das Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“ geprüft';
  if(!(rows.length===0||total===rows.length))return false;
  // HQ delivered no subsystems at all: hide nothing and check again in the next sync.
  if(!task.inCount&&!task.out.length){run.notices=(run.notices||[]).concat({label:'Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“',message:'HQ hat keine Subsysteme geliefert. Es wurde nichts ausgeblendet; der nächste HQ-Abgleich prüft erneut.'}).slice(-50);delete task.out;return true;}
  // A wrong subsystem name must never hide the whole customer base.
  if(!task.inCount)throw Error('HQ meldet kein Unternehmen im Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“. Es wird nichts ausgeblendet; Subsystemnamen prüfen.');
  if(task.unknown)run.notices=(run.notices||[]).concat({label:'Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“',message:task.unknown+' Unternehmen ohne von HQ gelieferte Subsysteme bleiben sichtbar.'}).slice(-50);
  run.scopeScan={out:task.out.slice(),inCount:task.inCount,seen:task.seen};
  delete task.out;return true;
}
/** Applies the scan result or the subsystems of the rows read in this sync: hides, re-shows and cleans up. */
function salesScopeApply_(run,task){
  if(!task.prepared){
    const old=salesScopeDoc_(),before=new Set((old?.version===SALES_SCOPE_VERSION?old.outIds:[]).map(String));
    let after;
    if(run.scopeScan){after=new Set(run.scopeScan.out);for(const [id,scope] of Object.entries(run.scopeSeen||{}))scope?after.delete(id):after.add(id);}
    else if(run.full){
      const seen=Object.entries(run.scopeSeen||{});
      if(!seen.some(([,scope])=>scope))return true; // Never hide the whole customer base.
      after=new Set(seen.filter(([,scope])=>!scope).map(([id])=>id));
    }
    else if(old?.version===SALES_SCOPE_VERSION){after=new Set(before);for(const [id,scope] of Object.entries(run.scopeSeen||{}))scope?after.delete(id):after.add(id);}
    else return true; // No complete scan yet: hide nothing.
    const hide=[...after].filter(id=>!before.has(id)),show=[...before].filter(id=>!after.has(id));
    // Write the list first: every app list filters by it at once, even before the copies below are removed.
    if(run.scopeScan||hide.length||show.length||old?.version!==SALES_SCOPE_VERSION)salesWrite_(SALES_SCOPE_PATH,{version:SALES_SCOPE_VERSION,subsystem:SALES_SCOPE_SUBSYSTEM,outIds:[...after].sort((a,b)=>Number(a)-Number(b)),updatedAt:salesNow_(),scannedAt:run.scopeScan?salesNow_():old?.scannedAt||null});
    // Re-shown customers are rebuilt by this sync's customer step.
    for(const id of show){if(!run.changedCompanyIds.includes(id))run.changedCompanyIds.push(id);const b=salesBulkBucket_(id);if(!run.dirtyCompanies.includes(b))run.dirtyCompanies.push(b);}
    Object.assign(task,{prepared:true,pending:hide,hidden:hide.length,shown:show.length,canceled:0});
    if(run.scopeScan)run.scopeTotal=after.size;
  }
  if(task.pending.length){
    const ids=task.pending.splice(0,SALES_SCOPE_REMOVE_STEP),writes=[];
    for(const id of ids)for(const path of ['sales_companies/'+id,'sales_directory/'+id,'sales_communication/'+id])writes.push({delete:salesBulkName_(path)});
    salesBulkRest_('commit',{writes});if(salesBulkStepCache_){salesBulkStepCache_.documents.clear();salesBulkStepCache_.rows.clear();}
    (task.removedIds||(task.removedIds=[])).push(...ids);task.stage=task.removedIds.length+' von '+task.hidden+' Kundenakten ausgeblendet';
    if(task.pending.length)return false;
  }
  const removed=new Set(task.removedIds||[]);
  if(removed.size){
    for(const path of ['sales_meta/lean_names','sales_meta/lean_filters']){const old=salesRead_(path);if(old){const rows=old.rows.filter(c=>!removed.has(String(c.hqId||c.id)));if(rows.length!==old.rows.length)salesWrite_(path,{...old,rows});}}
    const legacy=salesRead_('sales_meta/directory');if(legacy){const entries=legacy.entries.filter(e=>!removed.has(String(e.company?.id)));if(entries.length!==legacy.entries.length)salesWrite_('sales_meta/directory',{...legacy,entries});}
    // Open app changes for hidden customers would still write to HQ: stop them visibly.
    const now=salesNow_(),jobs=salesList_('sales_jobs',{active:true}).filter(j=>!['synced','canceled'].includes(j.state)&&j.hqId&&removed.has(String(j.hqId))&&j.kind!=='createCompany');
    const cancel=j=>{const path='sales_jobs/'+salesKey_(j.id),payload=salesBulkPayload_(path,{...j,state:'canceled',updatedAt:now,message:'Kunde gehört in HQ nicht zum Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“; offener App-Auftrag wird nicht übertragen.'});return {update:{name:salesBulkName_(path),fields:{payload:{stringValue:payload},jobActive:{stringValue:salesJobFields_(path,payload).jobActive}}}};};
    for(let i=0;i<jobs.length;i+=100)salesBulkRest_('commit',{writes:jobs.slice(i,i+100).map(cancel)});
    task.canceled=jobs.length;
    // Editions with invoices of hidden customers are rebuilt without them in this sync.
    for(const e of salesV1Editions_())if((e.companyIds||[]).some(id=>removed.has(String(id)))&&!run.changedProjectIds.includes(String(e.projectId)))run.changedProjectIds.push(String(e.projectId));
  }
  const parts=[];
  if(task.hidden)parts.push(task.hidden+(task.hidden===1?' Kunde':' Kunden')+' außerhalb des Subsystems „'+SALES_SCOPE_SUBSYSTEM+'“ ausgeblendet');
  if(task.shown)parts.push(task.shown+(task.shown===1?' Kunde ist':' Kunden sind')+' wieder im Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“ und wieder sichtbar');
  if(task.canceled)parts.push(task.canceled+(task.canceled===1?' offener App-Auftrag':' offene App-Aufträge')+' dieser Kunden gestoppt');
  if(parts.length)run.notices=(run.notices||[]).concat({label:'Subsystem „'+SALES_SCOPE_SUBSYSTEM+'“',message:parts.join(' · ')+'. HQ bleibt unverändert.'}).slice(-50);
  delete task.removedIds;delete task.pending;delete run.scopeScan;return true;
}
