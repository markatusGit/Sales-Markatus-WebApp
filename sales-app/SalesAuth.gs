/** Spark: Google's REST endpoint validates tokens. Decoding alone NEVER authenticates. */
let salesAuthRequest_=null;
// Public releases must never fall back to the historical Google email list.
const SALES_AUTH_REQUIRE_FIREBASE=true;
const SALES_AUTH_APP_URL='https://script.google.com/a/macros/markatus.de/s/AKfycbxlNLBoZvy6SgSHHEFviByTN9bL07nb7kLzlUWaAcCs0Jmrc96lIrAyGNxUrwtevDWrFw/exec';
function salesAuthEnabled_(){const mode=PropertiesService.getScriptProperties().getProperty('SALES_AUTH_MODE');if(mode&&mode!=='firebase')throw Error('AUTH_REQUIRED: Ungültige Anmeldekonfiguration.');return mode==='firebase'||SALES_AUTH_REQUIRE_FIREBASE;}
function salesAuthConfig_(){
  const p=PropertiesService.getScriptProperties(),project=p.getProperty('FIREBASE_PROJECT_ID'),apiKey=p.getProperty('SALES_FIREBASE_WEB_API_KEY'),origin=p.getProperty('SALES_AUTH_ORIGIN');
  if(project!=='sales-markatus'||!/^AIza[\w-]{30,60}$/.test(apiKey||'')||origin!=='https://sales-markatus.firebaseapp.com')throw Error('AUTH_REQUIRED: Benutzeranmeldung noch nicht eingerichtet.');
  return {project,apiKey,origin,ownerUid:p.getProperty('SALES_AUTH_OWNER_UID'),ownerEmail:String(p.getProperty('SALES_ADMIN_EMAIL')||SALES.admin).toLowerCase()};
}
function salesAuthHash_(value){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value)).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');}
function salesAuthRandom_(){return salesAuthHash_(Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid());}
function salesAuthKey_(value){if(typeof value!=='string'||!/^[-\w]{32,128}$/.test(value))throw Error('AUTH_REQUIRED: Ungültige Anmeldung.');return value;}
function salesAuthEmail_(value){value=String(value||'').trim().toLowerCase();if(value.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(value))throw Error('Bitte eine gültige E-Mail-Adresse eingeben.');return value;}
function salesAuthDocument_(kind,id){if(!['users','sessions','attempts','invites','emails','audit'].includes(kind)||!/^[-\w]{1,128}$/.test(id))throw Error('Ungültiger Auth-Datenpfad.');return 'sales_auth'+kind+'/'+id;}
function salesAuthReadRequest_(kind,id){const c=salesContext_();return {url:pilotUrl_(c.project,salesAuthDocument_(kind,id)),method:'get',headers:{Authorization:'Bearer '+c.token},muteHttpExceptions:true};}
function salesAuthRead_(kind,id){const request=salesAuthReadRequest_(kind,id);return salesAuthReadParse_(kind,id,UrlFetchApp.fetch(request.url,salesAuthFetchOptions_(request)));}
function salesAuthFetchOptions_(request){const {url,...options}=request;return options;}
function salesAuthReadParse_(kind,id,r){
  const path=salesAuthDocument_(kind,id);
  if(r.getResponseCode()===404)return null;if(r.getResponseCode()===429){const e=Error('Der Firebase-Datenspeicher hat sein Kontingent erreicht. Bitte später erneut versuchen. Erneutes Anmelden behebt dies nicht.');e.salesQuota=true;throw e;}if(r.getResponseCode()!==200)throw Error('AUTH_REQUIRED: Freigabe momentan nicht prüfbar.');
  const doc=JSON.parse(r.getContentText());return {...JSON.parse(doc.fields.payload.stringValue),_path:path,_updateTime:doc.updateTime};
}
// Firestore TTL field for short-lived auth documents (policy on field 'ttl' in sales_authattempts/sales_authsessions).
// Grace periods keep expired sessions briefly traceable; the app itself already rejects them via expiresAt.
function salesAuthTtlField_(kind,value){
  const grace=kind==='attempts'?86400000:kind==='sessions'?7*86400000:null;
  if(grace===null||!Number.isFinite(value?.expiresAt))return {};
  return {ttl:{timestampValue:new Date(value.expiresAt+grace).toISOString()}};
}
// Spark has no TTL policies (they require billing). After a successful login, at most every 10 minutes,
// delete a bounded number of auth attempts/sessions whose 'ttl' (expiry plus grace) has passed.
// Best effort: each delete is conditional on the read updateTime; failures never affect the login.
const SALES_AUTH_CLEANUP_LIMIT=20;
function salesAuthCleanup_(){
  if(salesAuthCacheCount_('sales-auth-cleanup'))return 0;salesAuthCachePut_('sales-auth-cleanup',1,600);
  const c=salesContext_(),root=pilotUrl_(c.project,'').replace(/\/$/,''),now=Date.now(),writes=[];
  for(const kind of ['attempts','sessions']){
    const query={structuredQuery:{from:[{collectionId:'sales_auth'+kind}],where:{fieldFilter:{field:{fieldPath:'ttl'},op:'LESS_THAN',value:{timestampValue:new Date(now).toISOString()}}},limit:SALES_AUTH_CLEANUP_LIMIT}};
    const r=UrlFetchApp.fetch(root+':runQuery',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+c.token},payload:JSON.stringify(query),muteHttpExceptions:true});
    if(r.getResponseCode()!==200)return 0;
    for(const row of JSON.parse(r.getContentText())||[]){
      const d=row?.document,rel=String(d?.name||'').split('/documents/')[1]||'',ttl=Date.parse(d?.fields?.ttl?.timestampValue||'');
      if(!new RegExp('^sales_auth'+kind+'/[-\\w]{1,128}$').test(rel)||!Number.isFinite(ttl)||ttl>=now||!d.updateTime)continue;
      writes.push({delete:d.name,currentDocument:{updateTime:d.updateTime}});
    }
  }
  if(!writes.length)return 0;
  const r=UrlFetchApp.fetch(root+':commit',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+c.token},payload:JSON.stringify({writes}),muteHttpExceptions:true});
  return r.getResponseCode()===200?writes.length:0;
}
function salesAuthCommit_(entries,checks=[]){
  const c=salesContext_(),base='projects/'+c.project+'/databases/(default)/documents/';
  const writes=checks.map(d=>({verify:base+d._path,currentDocument:{updateTime:d._updateTime}}));
  for(const {kind,id,value,prior,create} of entries){const clean=Object.fromEntries(Object.entries(value).filter(([k])=>!k.startsWith('_')));writes.push({update:{name:base+salesAuthDocument_(kind,id),fields:{payload:{stringValue:JSON.stringify(clean)},...salesAuthTtlField_(kind,clean)}},...(prior?{currentDocument:{updateTime:prior._updateTime}}:create?{currentDocument:{exists:false}}:{})});}
  const response=UrlFetchApp.fetch(pilotUrl_(c.project,'').replace(/\/$/,'')+':commit',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+c.token},payload:JSON.stringify({writes}),muteHttpExceptions:true,followRedirects:false});
  const code=response.getResponseCode();if(code<200||code>=300){let body;try{body=JSON.parse(response.getContentText());}catch{}const error=Error('Auth-Speicher HTTP '+code+'. Bitte erneut versuchen.');error.firestoreStatus=body?.error?.status;throw error;}
  return response.getContentText()?JSON.parse(response.getContentText()):null;
}
function salesAuthIdentity_(idToken){
  const request=salesAuthIdentityRequest_(idToken);return salesAuthIdentityParse_(idToken,UrlFetchApp.fetch(request.url,salesAuthFetchOptions_(request)));
}
function salesAuthIdentityRequest_(idToken){
  const cfg=salesAuthConfig_();if(typeof idToken!=='string'||idToken.length>10000)throw Error('AUTH_REQUIRED: Ungültige Anmeldung.');
  return {url:'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+cfg.apiKey,method:'post',contentType:'application/json',payload:JSON.stringify({idToken}),muteHttpExceptions:true};
}
function salesAuthIdentityParse_(idToken,r){
  const cfg=salesAuthConfig_();
  // Never log the response: Firebase may include confidential account fields.
  if(r.getResponseCode()!==200)throw Error('AUTH_REQUIRED: Anmeldung ungültig oder abgelaufen.');
  const users=JSON.parse(r.getContentText()).users;if(!Array.isArray(users)||users.length!==1)throw Error('AUTH_REQUIRED: Konto nicht eindeutig.');
  const u=users[0];let claims;try{claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(idToken.split('.')[1])).getDataAsString());}catch{throw Error('AUTH_REQUIRED: Anmeldung ungültig.');}
  if(u.disabled||u.emailVerified!==true||claims.email_verified!==true||claims.sub!==u.localId||claims.aud!==cfg.project||claims.iss!=='https://securetoken.google.com/'+cfg.project||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000||!Number.isFinite(claims.auth_time)||claims.auth_time<Number(u.validSince||0))throw Error('AUTH_REQUIRED: Konto unbestätigt, gesperrt oder Anmeldung widerrufen.');
  const googleName=Array.isArray(u.providerUserInfo)?u.providerUserInfo.find(p=>p?.providerId==='google.com')?.displayName:null;
  const displayName=[googleName,u.displayName].filter(name=>typeof name==='string').map(name=>name.replace(/[\s\u0000-\u001f\u007f]+/g,' ').trim().slice(0,120)).find(Boolean)||'';
  return {uid:u.localId,email:salesAuthEmail_(u.email),displayName,authTime:claims.auth_time,tokenExpiresAt:claims.exp*1000};
}
function salesAuthPrincipal_(identity,record=salesAuthRead_('users',identity.uid)){
  const cfg=salesAuthConfig_();
  if(!record||record.status!=='active'||record.email!==identity.email)throw Error('AUTH_DENIED: Zugriff nicht freigegeben.');
  const admin=identity.uid===cfg.ownerUid&&identity.email===cfg.ownerEmail;
  return {uid:identity.uid,email:identity.email,displayName:identity.displayName||'',admin,permissions:salesPermissions_(record.permissions,admin),revision:record.revision,record};
}
// Script-cache guard against anonymous quota exhaustion: unknown session keys are counted per minute and,
// above the limit, rejected without any Firestore read. Recently verified sessions are never blocked by it.
const SALES_AUTH_UNKNOWN_LIMIT=40;
function salesAuthCacheCount_(key){const cache=salesCache_();try{return Number(cache?.get(key)||0)||0;}catch(_){return 0;}}
function salesAuthCacheJson_(key){const cache=salesCache_();try{const raw=cache?.get(key);return raw?JSON.parse(raw):null;}catch(_){return null;}}
// r50: a session lasts the working day and ends at the next night run (2 a.m. Europe/Berlin), at least one hour.
const SALES_AUTH_SESSION_END_HOUR=2;
function salesAuthSessionEnd_(now=Date.now()){
  let offset=0;try{const z=Utilities.formatDate(new Date(now),'Europe/Berlin','Z'),m=/^([+-])(\d\d)(\d\d)$/.exec(z);if(m)offset=(m[1]==='-'?-1:1)*(Number(m[2])*60+Number(m[3]))*60000;}catch(_){offset=3600000;}
  const local=new Date(now+offset);let end=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate(),SALES_AUTH_SESSION_END_HOUR)-offset;
  while(end<now+3600000)end+=86400000;return end;
}
function salesAuthCachePut_(key,value,seconds){const cache=salesCache_();try{cache?.put(key,String(value),seconds);}catch(_){}}
function salesAuthVerify_(session){
  const id=salesAuthHash_(salesAuthKey_(session)),minute=Math.floor(Date.now()/60000),unknownKey='sales-auth-unknown-'+minute,knownKey='sales-auth-known-'+id;
  if(!salesAuthCacheCount_(knownKey)&&salesAuthCacheCount_(unknownKey)>=SALES_AUTH_UNKNOWN_LIMIT)throw Error('AUTH_REQUIRED: Viele ungültige Anfragen. Bitte in einer Minute erneut anmelden.');
  // r50: if Google confirmed this session's account in the last 10 minutes, the session and rights documents are
  // read together in one round trip and only the repeated Google account check is skipped. App-side locks (user
  // locked, rights changed, logout, sessions locked) still take effect on the very next click.
  const okKey='sales-auth-ok-'+id,ok=salesAuthCacheJson_(okKey);
  if(ok?.uid&&typeof ok.displayName==='string'){
    const requests=[salesAuthReadRequest_('sessions',id),salesAuthReadRequest_('users',ok.uid)];
    const replies=typeof UrlFetchApp.fetchAll==='function'?UrlFetchApp.fetchAll(requests):requests.map(r=>UrlFetchApp.fetch(r.url,salesAuthFetchOptions_(r)));
    const fresh=salesAuthReadParse_('sessions',id,replies[0]);
    if(fresh&&!fresh.disabled&&fresh.expiresAt>Date.now()&&fresh.uid===ok.uid&&fresh.email===ok.email&&typeof fresh.idToken==='string'&&salesAuthHash_(fresh.idToken)===ok.token&&fresh.tokenExpiresAt>=Date.now()+60000){
      const user=salesAuthPrincipal_({uid:fresh.uid,email:fresh.email,displayName:ok.displayName},salesAuthReadParse_('users',fresh.uid,replies[1]));
      if(user.record.sessionEpoch!==fresh.sessionEpoch)throw Error('AUTH_REQUIRED: Sitzung wurde gesperrt.');return user;
    }
  }
  let entry=salesAuthRead_('sessions',id);
  if(!entry||entry.expiresAt<=Date.now()||entry.disabled){salesAuthCachePut_(unknownKey,salesAuthCacheCount_(unknownKey)+1,120);throw Error('AUTH_REQUIRED: Sitzung beendet. Bitte erneut anmelden.');}
  salesAuthCachePut_(knownKey,1,600);
  if(entry.tokenExpiresAt<Date.now()+60000)entry=(()=>{
    const current=salesAuthRead_('sessions',id);if(!current||current.expiresAt<=Date.now()||current.disabled)throw Error('AUTH_REQUIRED: Sitzung beendet.');if(current.tokenExpiresAt>=Date.now()+60000)return current;
    const r=UrlFetchApp.fetch('https://securetoken.googleapis.com/v1/token?key='+salesAuthConfig_().apiKey,{method:'post',contentType:'application/x-www-form-urlencoded',payload:'grant_type=refresh_token&refresh_token='+encodeURIComponent(current.refreshToken),muteHttpExceptions:true});
    if(r.getResponseCode()!==200)throw Error('AUTH_REQUIRED: Bitte erneut anmelden.');const refreshed=JSON.parse(r.getContentText());
    if(refreshed.user_id!==current.uid||![salesAuthConfig_().project,'539269099884'].includes(refreshed.project_id))throw Error('AUTH_REQUIRED: Anmeldung passt nicht zum Projekt.');
    const updated={...current,idToken:refreshed.id_token,refreshToken:refreshed.refresh_token,tokenExpiresAt:Date.now()+Number(refreshed.expires_in)*1000};
    try{salesAuthCommit_([{kind:'sessions',id,value:updated,prior:current}]);return updated;}
    catch(e){if(!salesAuthConflict_(e))throw e;const winner=salesAuthRead_('sessions',id);if(!winner||winner.disabled||winner.expiresAt<=Date.now()||!(winner.tokenExpiresAt>=Date.now()+60000))throw Error('AUTH_REQUIRED: Sitzung wurde gleichzeitig geändert. Bitte erneut anmelden.');return winner;}
  })();
  // r49: Google's account check and the user's rights document are requested at the same time instead of one
  // after the other. Both are still checked in full; the rights document is the one of the session's account,
  // and a session whose account differs is rejected before it is used.
  const requests=[salesAuthIdentityRequest_(entry.idToken),salesAuthReadRequest_('users',entry.uid)];
  const replies=typeof UrlFetchApp.fetchAll==='function'?UrlFetchApp.fetchAll(requests):requests.map(r=>UrlFetchApp.fetch(r.url,salesAuthFetchOptions_(r)));
  const identity=salesAuthIdentityParse_(entry.idToken,replies[0]);if(identity.uid!==entry.uid||identity.email!==entry.email)throw Error('AUTH_REQUIRED: Konto wurde geändert.');
  const user=salesAuthPrincipal_(identity,salesAuthReadParse_('users',entry.uid,replies[1]));if(user.record.sessionEpoch!==entry.sessionEpoch)throw Error('AUTH_REQUIRED: Sitzung wurde gesperrt.');
  salesAuthCachePut_(okKey,JSON.stringify({uid:entry.uid,email:entry.email,displayName:user.displayName,token:salesAuthHash_(entry.idToken)}),600);return user;
}
function getSalesLoginConfig(){return {enabled:salesAuthEnabled_(),release:SALES_RELEASE,appUrl:SALES_AUTH_APP_URL,...(salesAuthEnabled_()?{origin:salesAuthConfig_().origin}:{})};}
function beginSalesLogin(input){
  if(!salesAuthEnabled_())salesUser_(true);
  const allowed=JSON.parse(PropertiesService.getScriptProperties().getProperty('SALES_AUTH_ALLOWED_ORIGINS')||'[]');
  if(!input||!allowed.includes(input.origin)||!/^[-\w]{43}$/.test(input.challenge||'')||!/^[-\w]{32,128}$/.test(input.state||''))throw Error('AUTH_REQUIRED: Anmeldeursprung nicht freigegeben.');
  if(input.release&&input.release!==SALES_RELEASE)return {reloadRequired:true,release:SALES_RELEASE};
  // Bound anonymous writes and token-validation traffic; this is a quota guard, not an identity check.
  salesAuthThrottle_('begin',30);
  const attempt=salesAuthRandom_(),attemptId=salesAuthHash_(attempt);salesAuthCommit_([{kind:'attempts',id:attemptId,create:true,value:{origin:input.origin,challenge:input.challenge,state:input.state,expiresAt:Date.now()+5*60000}}]);
  salesAuthCachePut_('sales-auth-attempt-'+attemptId,1,360);return {attempt,origin:salesAuthConfig_().origin,release:SALES_RELEASE};
}
function salesAuthConflict_(error){return ['ABORTED','ALREADY_EXISTS','FAILED_PRECONDITION'].includes(error.firestoreStatus)||/\bHTTP (?:409|412)\b/.test(error.message||'');}
function salesAuthThrottle_(key,limit){
  // Atomic global quota guard is independent of the long business/worker script lock.
  const minute=Math.floor(Date.now()/60000),id='rate-'+key+'-'+minute,cacheKey='sales-auth-'+id;
  // Once the limit is known to be reached, reject from the script cache without another Firestore read.
  if(salesAuthCacheCount_(cacheKey)>=limit)throw Error('AUTH_REQUIRED: Zu viele Anmeldeversuche. Bitte in einer Minute erneut versuchen.');
  for(let retry=0;retry<3;retry++){
    const prior=salesAuthRead_('attempts',id),count=prior?.count||0;
    if(count>=limit){salesAuthCachePut_(cacheKey,count,120);throw Error('AUTH_REQUIRED: Zu viele Anmeldeversuche. Bitte in einer Minute erneut versuchen.');}
    try{salesAuthCommit_([{kind:'attempts',id,prior,create:!prior,value:{count:count+1,expiresAt:(minute+2)*60000}}]);salesAuthCachePut_(cacheKey,count+1,120);return;}
    catch(e){if(!salesAuthConflict_(e))throw e;}
  }
  throw Error('AUTH_REQUIRED: Viele gleichzeitige Anmeldungen. Bitte gleich erneut versuchen.');
}
function finishSalesLogin(input){
  if(input?.release&&input.release!==SALES_RELEASE)return {reloadRequired:true,release:SALES_RELEASE};
  // Cheap checks first: malformed input or an attempt this server never issued does not count against
  // the shared login limit and causes no Firestore or token traffic.
  if(typeof input?.idToken!=='string'||input.idToken.length>10000||typeof input.refreshToken!=='string'||input.refreshToken.length<20||input.refreshToken.length>10000||!/^[-\w]{32,128}$/.test(input.state||''))throw Error('AUTH_REQUIRED: Anmeldeanfrage ungültig oder abgelaufen.');
  const hash=salesAuthHash_(salesAuthKey_(input.attempt));salesAuthKey_(input.verifier);
  if(salesCache_()&&!salesAuthCacheCount_('sales-auth-attempt-'+hash))throw Error('AUTH_REQUIRED: Anmeldeanfrage ungültig oder abgelaufen. Bitte erneut anmelden.');
  salesAuthThrottle_('finish',30);
  const identity=salesAuthIdentity_(input.idToken);
  const attempt=salesAuthRead_('attempts',hash),verifier=salesAuthKey_(input?.verifier),challenge=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,verifier)).replace(/=+$/,'');
  if(!attempt||attempt.used||attempt.expiresAt<=Date.now()||attempt.state!==input.state||attempt.challenge!==challenge||typeof input.refreshToken!=='string'||input.refreshToken.length<20||input.refreshToken.length>10000||Date.now()/1000-identity.authTime>300||identity.authTime>Date.now()/1000+60)throw Error('AUTH_REQUIRED: Anmeldeanfrage ungültig oder abgelaufen.');
  if(!salesAuthEnabled_()){
    const legacy=salesUser_(true);if(identity.email!==legacy.email)throw Error('AUTH_DENIED: Bitte mit dem bisherigen Administratorkonto anmelden.');
    if(salesAuthConfig_().ownerUid&&salesAuthConfig_().ownerUid!==identity.uid)throw Error('AUTH_DENIED: Administrator bereits gebunden.');
    if(!salesAuthRead_('users',identity.uid))salesAuthCommit_([{kind:'users',id:identity.uid,create:true,value:{uid:identity.uid,email:identity.email,status:'active',permissions:salesPermissions_({},true),revision:1,sessionEpoch:0,createdAt:salesNow_()}}]);
    PropertiesService.getScriptProperties().setProperty('SALES_AUTH_OWNER_UID',identity.uid);
  }
  let record=salesAuthRead_('users',identity.uid);
  // A previously activated account signs in with its current ACL, not its old invitation.
  if(!record&&input.invitation){salesAuthActivate_(input.invitation,identity);record=salesAuthRead_('users',identity.uid);}
  const user=salesAuthPrincipal_(identity,record),session=salesAuthRandom_(),expiresAt=salesAuthSessionEnd_();
  salesAuthCommit_([{kind:'attempts',id:hash,prior:attempt,value:{used:true,expiresAt:attempt.expiresAt}},{kind:'sessions',id:salesAuthHash_(session),create:true,value:{uid:identity.uid,email:identity.email,idToken:input.idToken,refreshToken:input.refreshToken,tokenExpiresAt:identity.tokenExpiresAt,expiresAt,sessionEpoch:user.record.sessionEpoch}}],[user.record]);try{salesAuthCleanup_();}catch(_){}return {session,expiresAt,user:salesAuthPublicUser_(user)};
}
function salesAuthPublicUser_(user){return {uid:user.uid,email:user.email,...(user.displayName?{displayName:user.displayName}:{}),admin:user.admin,permissions:user.permissions,revision:user.revision};}
function salesAuthActivate_(token,identity){
  const id=salesAuthHash_(salesAuthKey_(token)),invite=salesAuthRead_('invites',id),reservation=salesAuthRead_('emails',salesAuthHash_(identity.email));
  if(!invite||invite.used||invite.expiresAt<=Date.now()||invite.email!==identity.email||reservation?.latestInvite!==id||reservation.uid||salesAuthRead_('users',identity.uid))throw Error('AUTH_DENIED: Einladung passt nicht zu diesem bestätigten Konto.');
  salesAuthCommit_([{kind:'users',id:identity.uid,create:true,value:{uid:identity.uid,email:identity.email,status:'active',permissions:salesPermissions_(invite.permissions),revision:1,sessionEpoch:0,createdAt:salesNow_()}},{kind:'invites',id,prior:invite,value:{...invite,used:true}},{kind:'emails',id:salesAuthHash_(identity.email),prior:reservation,value:{email:identity.email,uid:identity.uid}}]);
}
function salesAuthenticatedRpc(session,method,args){
  if(!salesAuthEnabled_()||salesAuthRequest_)throw Error('AUTH_REQUIRED: Anmeldung erforderlich.');
  // r49: server timing of this request (sign-in check, data part, Firebase reads) for the technical footer.
  const started=Date.now(),user=salesAuthVerify_(session),verified=Date.now(),reads=typeof salesReadsCounted_==='number'?salesReadsCounted_:0;salesAuthRequest_={user,session,method,args};
  // r50: the answer travels as one JSON text. google.script.run converts large objects slowly; a text is passed through.
  try{const result=salesAuthFilter_(salesAuthDispatch_(method,args),user,method);
    return JSON.stringify({result,identity:salesAuthPublicUser_(user),timing:{bootMs:typeof SALES_SCRIPT_LOADED_AT==='number'?Math.max(0,started-SALES_SCRIPT_LOADED_AT):null,authMs:verified-started,dataMs:Date.now()-verified,reads:typeof salesReadsCounted_==='number'?salesReadsCounted_-reads:null}});}finally{salesAuthRequest_=null;}
}
function salesAuthRequire_(key){const user=salesAuthRequest_?.user;if(!user||!user.admin&&!user.permissions[key])throw Error('AUTH_DENIED: Diese Aktion ist nicht freigegeben.');return user;}
function salesAuthOwner_(){const user=salesAuthRequest_?.user;if(!user?.admin)throw Error('AUTH_DENIED: Benutzerverwaltung nur für den Administrator.');return user;}
