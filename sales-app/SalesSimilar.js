  // r46: Similar customer names. Compared in the browser against the customer names already loaded for the
  // customer list, so typing, leaving the name field and saving never wait for Google.
  // Purpose: no duplicate customers because of a different spelling ("Maintalbetten" / "Maintal Betten").
  const SALES_SIMILAR_MIN=0.8,SALES_SIMILAR_LEGAL=new Set(['gmbh','mbh','co','kg','ag','ug','ek','ohg','gbr','se','kgaa','ev','eg','haftungsbeschraenkt','und','inh','inhaber','ltd','inc','gmbhco','cokg']);
  const salesSimilarKeys=new Map();
  let salesSimilarLoading=null,salesSimilarConfirmed='',salesSimilarAsked='';
  /** Comparable form of a name: lower case, umlauts spelled out, no spaces, punctuation or legal forms. */
  function salesSimilarKey(name){
    const raw=String(name||'');if(salesSimilarKeys.has(raw))return salesSimilarKeys.get(raw);
    const text=raw.toLocaleLowerCase('de').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/&/g,' und ');
    const all=text.split(/[^a-z0-9]+/).filter(Boolean);
    // "e.K." or "e.V." leave single letters: they go together with the legal forms, unless nothing else is left.
    let words=all.filter(w=>w.length>1&&!SALES_SIMILAR_LEGAL.has(w));if(!words.length)words=all;
    const compact=words.join(''),starts=[];let at=0;for(const w of words){starts.push(compact.slice(at));at+=w.length;}
    const key={compact,sorted:words.slice().sort().join(''),starts};
    if(salesSimilarKeys.size>20000)salesSimilarKeys.clear();salesSimilarKeys.set(raw,key);return key;
  }
  /** Edit distance; stops early once it exceeds max. Reuses two rows, so 3000 names stay fast. */
  let salesSimilarPrev=new Uint16Array(64),salesSimilarCur=new Uint16Array(64);
  function salesSimilarDistance(a,b,max){
    if(Math.abs(a.length-b.length)>max)return max+1;
    if(salesSimilarPrev.length<=b.length){salesSimilarPrev=new Uint16Array(b.length+1);salesSimilarCur=new Uint16Array(b.length+1);}
    let prev=salesSimilarPrev,cur=salesSimilarCur;
    for(let j=0;j<=b.length;j++)prev[j]=j;
    for(let i=1;i<=a.length;i++){
      cur[0]=i;let best=i;const ch=a.charCodeAt(i-1);
      for(let j=1;j<=b.length;j++){let v=prev[j-1]+(ch===b.charCodeAt(j-1)?0:1);if(prev[j]+1<v)v=prev[j]+1;if(cur[j-1]+1<v)v=cur[j-1]+1;cur[j]=v;if(v<best)best=v;}
      if(best>max)return max+1;const swap=prev;prev=cur;cur=swap;
    }
    return prev[b.length];
  }
  /** 0..1; 0.8 and more counts as similar. */
  function salesSimilarScore(q,c,prefix){
    if(!q.compact||!c.compact)return 0;
    if(q.compact===c.compact||q.sorted===c.sorted)return 1;
    const qShort=q.compact.length<=c.compact.length,short=qShort?q.compact:c.compact,long=qShort?c.compact:q.compact;
    // One name is part of the other ("Maintalb" in "Maintal Betten"), covering at least 60 % of it; a common word alone does not.
    if(short.length>=4&&short.length/long.length>=.6&&long.includes(short))return long.startsWith(short)?.95:.9;
    let best=0;
    for(const [a,b] of q.sorted===q.compact&&c.sorted===c.compact?[[q.compact,c.compact]]:[[q.compact,c.compact],[q.sorted,c.sorted]]){
      const len=Math.max(a.length,b.length),max=Math.floor(len*(1-SALES_SIMILAR_MIN)+1e-9),d=salesSimilarDistance(a,b,max);
      if(d<=max)best=Math.max(best,1-d/len);
    }
    // Search only: the typed text may be the beginning of a name or of a word in it, with a typing error
    // ("Meintal" for "Maintal Betten"). Compared with the same length (±1) at each word start.
    if(prefix&&best<SALES_SIMILAR_MIN&&q.compact.length>=5){
      const len=q.compact.length,max=Math.floor(len*(1-SALES_SIMILAR_MIN)+1e-9);
      for(const start of c.starts||[])for(const n of [len,len-1,len+1]){
        if(n>start.length||n<1)continue;const d=salesSimilarDistance(q.compact,start.slice(0,n),max);
        if(d<=max)best=Math.max(best,SALES_SIMILAR_MIN,(1-d/len)*.95);
      }
      if(best<SALES_SIMILAR_MIN)best=0;
    }
    return best;
  }
  /** The most similar customers (at most limit), best first. prefix: also typed name beginnings (customer search). */
  function salesSimilarFind(name,rows,limit=3,prefix=false){
    const q=salesSimilarKey(name);if(q.compact.length<3)return [];
    const seen=new Set(),out=[];
    for(const row of rows||[]){
      if(!row?.name)continue;const id=String(row.id);if(seen.has(id))continue;seen.add(id);
      const score=salesSimilarScore(q,salesSimilarKey(row.name),prefix);if(score>=SALES_SIMILAR_MIN)out.push({row,score});
    }
    return out.sort((a,b)=>b.score-a.score||String(a.row.name).localeCompare(String(b.row.name),'de')).slice(0,limit).map(x=>x.row);
  }
  // Customer names: the same list the customer page uses; loaded quietly when "Firma hinzufügen" opens.
  function salesSimilarRows(){const rows=viewCache.get('customers')?.companies;return Array.isArray(rows)?rows:null;}
  function salesSimilarLoad(){
    if(salesSimilarRows())return Promise.resolve(salesSimilarRows());
    if(!salesSimilarLoading)salesSimilarLoading=rpc('getSalesLeanView','customers').then(patch=>{if(!salesSimilarRows()&&Array.isArray(patch?.companies)){viewCache.set('customers',patch);loadedViews.add('customers');}return salesSimilarRows();}).catch(()=>null).finally(()=>{salesSimilarLoading=null;});
    return salesSimilarLoading;
  }
  function salesSimilarAfterRender(){if(view==='new'&&!busy&&!salesSimilarRows()&&!salesSimilarLoading&&salesPageReady())salesSimilarLoad();}
  function salesSimilarDialog(){
    const host=salesFeedbackHost();let dialog=host.querySelector('[data-similar-dialog]');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.className='sf-dialog';dialog.dataset.similarDialog='';dialog.setAttribute('aria-labelledby','sf-similar-title');
    dialog.innerHTML='<h2 id="sf-similar-title"></h2><p class="sf-muted" data-similar-text></p><ul class="sf-similar" data-similar-list></ul>'+
      '<div class="sf-actions"><button type="button" class="sf-button" data-similar-new>Nein, neuen Kunden anlegen</button></div>';
    host.appendChild(dialog);return dialog;
  }
  function salesSimilarForm(target){const form=target?.closest?.('form[data-form="company"][data-customer-form="new"]');return form&&root.contains(form)?form:null;}
  function salesSimilarShow(form,name,matches,submit){
    const dialog=salesSimilarDialog(),key=salesSimilarKey(name).compact;if(dialog.open)return;salesSimilarAsked=key;
    dialog.querySelector('h2').textContent=matches.length===1?'Meinst du diesen Kunden?':'Meinst du einen dieser Kunden?';
    dialog.querySelector('[data-similar-text]').textContent='Es gibt schon '+(matches.length===1?'einen Kunden':'Kunden')+' mit ähnlichem Namen wie „'+name.trim()+'“. Klicke auf den Kunden, um seine Kundenseite zu öffnen. So wird kein Kunde doppelt angelegt.';
    dialog.querySelector('[data-similar-list]').innerHTML=matches.map(c=>'<li><button type="button" class="sf-similar-pick" data-similar-pick="'+esc(c.id)+'"><span>'+esc(c.name)+'</span><small>'+(String(c.id).startsWith('draft_')?'In der App angelegt · ':'')+'Kundenseite öffnen</small></button></li>').join('');
    const close=()=>{dialog.oncancel=null;if(dialog.open)dialog.close();};
    dialog.querySelector('[data-similar-new]').onclick=()=>{salesSimilarConfirmed=key;close();if(submit&&form.isConnected)form.requestSubmit();};
    dialog.oncancel=e=>{e.preventDefault();close();};
    dialog.querySelectorAll('[data-similar-pick]').forEach(b=>b.onclick=()=>{
      close();const id=b.dataset.similarPick;
      const go=()=>{salesDirtyRoute='';salesDirtyForm='';customerFormDrafts.delete('new');form.removeAttribute('data-customer-form');salesOpenRoute({view:'company',id});};
      if(!salesHasUnsavedInput()){go();return;}
      salesConfirmLeave(ok=>{if(ok)go();});
    });
    dialog.showModal();dialog.querySelector('[data-similar-pick]').focus();
  }
  /** Shows the question when similar customers exist. Returns true if it did (or will, once the names are loaded). */
  async function salesSimilarCheck(form,submit){
    const name=form.elements.name?.value||'',key=salesSimilarKey(name).compact;
    if(key.length<3||key===salesSimilarConfirmed)return false;
    const rows=salesSimilarRows()||await salesSimilarLoad();
    if(!rows||!form.isConnected||busy||view!=='new')return false;
    const matches=salesSimilarFind(name,rows,3);if(!matches.length)return false;
    salesSimilarShow(form,name,matches,submit);return true;
  }
  if(salesBrowser){
    // Leaving the name field asks once per name; saving asks again until the user answered.
    root.addEventListener('focusout',e=>{
      if(e.target?.name!=='name')return;const form=salesSimilarForm(e.target);if(!form)return;
      setTimeout(()=>{if(!document.hasFocus()||!form.isConnected||busy)return;const key=salesSimilarKey(form.elements.name.value).compact;if(key===salesSimilarAsked||key===salesSimilarConfirmed)return;salesSimilarCheck(form,false);},0);
    });
    root.addEventListener('submit',e=>{
      const form=salesSimilarForm(e.target);if(!form||busy||!form.checkValidity())return;
      const key=salesSimilarKey(form.elements.name?.value).compact;if(key.length<3||key===salesSimilarConfirmed)return;
      e.preventDefault();e.stopImmediatePropagation();if(typeof salesSubmitPending!=='undefined')salesSubmitPending=false;
      // The browser ignores a new submit while this one is still being dispatched: continue in the next task.
      salesSimilarCheck(form,true).then(shown=>{if(shown)return;salesSimilarConfirmed=key;setTimeout(()=>{if(form.isConnected)form.requestSubmit();},0);});
    },true);
  }
