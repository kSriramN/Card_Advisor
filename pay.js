function setupPay({$,esc,iso,dayInRange,daysUntilStatement,get,persist,lockForBackup}){
 const hsbcShortcut='shortcuts://run-shortcut?name=HSBCSimplyPay';
 const defaults=['BHIM','CRED','Amazon Pay'].map((name,i)=>({name,url:['bhim://','credpay://','amazonpay://'][i],builtin:true}));
 const apps=[],targets=[];
 const manager=document.createElement('section');
 manager.className='panel';manager.id='upiManager';
 manager.innerHTML=`<h2>Manage UPI Apps</h2>
 <button id="addUPI" type="button">＋ Add UPI app</button>
 <button type="button" class="secondary" id="hsbcSetup">Use HSBC Simply Pay shortcut</button>
 <form id="upiForm" hidden>
 <p class="muted" id="hsbcHelp" hidden>On iPhone, create a shortcut named HSBCSimplyPay with one Open App action for HSBC Simply Pay. Test it here, then save. No payment details are sent.</p>
 <label>App name<input id="upiName"  required maxlength="36" placeholder="Google Pay"></label>
 <label>App launch link<input id="upiURL" required maxlength="500" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="gpay://"></label>
 <p class="muted">Use a trusted app link or HTTPS address. Custom links open the app only. Scan the QR inside the app.</p>
 <button type="button" id="tryUPI" class="secondary">Test launch</button>
 <button type="submit">Save app</button>
 <button type="button" id="cancelUPI" class="secondary">Cancel</button></form>
 <div id="upiMsg" role="status"></div><div id="upiRows"></div>`;
 $('view-settings').querySelector('.view-heading')?.after(manager);
 if(!manager.isConnected)$('view-settings').prepend(manager);
 const form=$('upiForm'),msg=$('upiMsg');
 let editing='';
 function validLink(url){
   if(url===hsbcShortcut)return true;
   if(typeof url!=='string'||url.length>500||/[\s\\@<>"'`\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(url))return false;
   const m=/^([a-z][a-z0-9+.-]*):\/\//i.exec(url);
   if(!m||/^(javascript|data|file|blob|about|vbscript|filesystem|intent|http|upi|sms|tel|mailto|shortcuts|itms-services|view-source)$/i.test(m[1]))return false;
   try{const u=new URL(url);return !u.username&&!u.password&&!/[?&](pa|am|pn|tr|token|password|pin)=/i.test(url)&&!/^\w+:\/\/(upi\/)?(pay|mandate)\?/i.test(url)}catch{return false}
 }
 function entries(){
   const rows=[],names=new Set(),links=new Set();
   for(const item of [...(Array.isArray(get().upiApps)?get().upiApps:[]),...defaults]){
     if(typeof item?.name!=='string')continue;
     const name=item.name.trim(),key=name.toLowerCase(),fixed=defaults.find(x=>x.name.toLowerCase()===key);
     if(!name||name.length>36||names.has(key)||(!fixed&&(!validLink(item.url)||defaults.some(x=>x.url===item.url.toLowerCase()))))continue;
     const row={...(fixed||{name,url:item.url}),disabled:item.disabled===true};
     if(links.has(row.url.toLowerCase()))continue;
     names.add(key);links.add(row.url.toLowerCase());rows.push(row);
   }
   if(rows.every(x=>x.disabled))rows[0].disabled=false;
   return rows;
 }
 function drawApps(){
   const rows=entries();
   targets.splice(0,targets.length,...rows.filter(x=>!x.disabled));
   apps.splice(0,apps.length,...targets.map(x=>x.name));
   $('upiRows').innerHTML=rows.map((x,i)=>`<div class="upiRow"><b>${esc(x.name)}</b> · ${x.disabled?'Hidden':'Enabled'}<div class="muted">${esc(x.url)}</div>
   ${[['toggle',x.disabled?'Enable':'Hide'],['test','Test launch'],...(i?[['up','Move up']]:[]),...(x.builtin?[]:[['edit','Edit'],['delete','Delete']])].map(([action,label])=>`<button type="button" class="secondary" data-row="${i}" data-action="${action}">${label}</button>`).join('')}</div>`).join('');
 }
 function commitApps(rows,message,rename){
   const d=get(),old=d.upiApps,prior=d.payRules;
   if(!rows.some(x=>!x.disabled)){msg.textContent='Keep at least one UPI app enabled.';return}
   d.upiApps=rows;
   if(rename&&Array.isArray(prior))d.payRules=prior.map(r=>r?.app===editing?{...r,app:rename}:r);
   try{persist()}catch{d.upiApps=old;d.payRules=prior;msg.textContent='Could not save. Check device storage.';return}
   lockForBackup();form.hidden=true;editing='';drawApps();msg.textContent=message;
 }
 function editApp(row){
   $('hsbcHelp').hidden=row?.url!==hsbcShortcut;
   editing=row?.name||'';form.hidden=false;msg.textContent='';
   $('upiName').value=editing;$('upiURL').value=row?.url||'';$('upiName').focus();
 }
 function testURL(url){
   if(!validLink(url)){msg.textContent='Enter a valid app launch link such as gpay:// or a trusted HTTPS URL.';return}
   if(confirm('Test this link?\n'+url+'\nOnly open links you trust.'))location.assign(url);
 }
 $('hsbcSetup').onclick=()=>{
   const rows=entries();
   const existing=rows.find(x=>x.url===hsbcShortcut)||rows.find(x=>!x.builtin&&/^hsbc(\s*simply?\s*pay)?$/i.test(x.name));
   editing=existing?.name||'';
   form.hidden=false;
   $('upiName').value=editing||'HSBC Simply Pay';
   requestAnimationFrame(()=>$('hsbcSetup').scrollIntoView({block:'center'}));
   $('upiURL').value=hsbcShortcut;
   $('hsbcHelp').hidden=false;
   msg.textContent='';
 };
 $('tryUPI').onclick=()=>testURL($('upiURL').value.trim());
 $('addUPI').onclick=()=>editApp();
 $('cancelUPI').onclick=()=>{form.hidden=true;editing='';msg.textContent=''};
 form.onsubmit=e=>{
   e.preventDefault();
   const name=$('upiName').value.trim(),url=$('upiURL').value.trim(),rows=entries();
   if(!name||!validLink(url)){msg.textContent='Enter an app name and valid launch link. Payment requests are not supported.';return}
   if(rows.some(x=>x.name!==editing&&(x.name.toLowerCase()===name.toLowerCase()||x.url.toLowerCase()===url.toLowerCase()))){msg.textContent='This name or link is already saved.';return}
   const index=rows.findIndex(x=>x.name===editing);
   if(index<0)rows.push({name,url});else rows[index]={...rows[index],name,url};
   commitApps(rows,name+' saved.',index>=0?name:null);
 };
 $('upiRows').onclick=e=>{
   const {row,action}=e.target.dataset;if(!action)return;
   const rows=entries(),i=+row,x=rows[i];
   if(action==='test')return testURL(x.url);
   if(action==='edit')return editApp(x);
   if(action==='delete'){
     if(!confirm('Delete '+x.name+'? Saved offers will remain inactive.'))return;
     rows.splice(i,1);
   }else if(action==='up') [rows[i-1],rows[i]]=[rows[i],rows[i-1]];
   else x.disabled=!x.disabled;
   commitApps(rows,'UPI apps updated.');
 };
 $('importFile').addEventListener('change',()=>{form.hidden=true;msg.textContent=''});
 document.addEventListener("cardwise-restored",drawApps);
 drawApps();

 const categories=['Any','Grocery','Dining','Shopping','Fuel','Travel','Bills','Other'];
 const start=document.createElement('button');
 start.id='cwStart';start.innerHTML='Scan &amp; pay <span>Compare UPI offers →</span>';
 $('upiList').closest('.panel').before(start);
 const modal=document.createElement('dialog');modal.id='cwPay';
 const options=arr=>arr.map(x=>`<option>${esc(x)}</option>`).join('');
 modal.innerHTML=`<header><b>Pay with UPI</b><button id="cwClose" class="light">Close</button></header>
 <div class="inner">
 <div class="grid"><button id="scan">Scan QR</button><button id="upload" class="light">Choose QR image</button></div>
 <input type="file" accept="image/*" capture="environment" id="photo" hidden><input type="file" accept="image/*" id="photo2" hidden>
 <div role="status" id="recipient"></div>
 <div class="grid"><label>Amount (₹)<input id="amt" type="number" min="0.01" step=".01" inputmode="decimal" placeholder="0.00"></label>
 <label>Category<select id="cat">${options(categories)}</select></label></div>
 <label>Card for today<select id="payCard"></select></label>
 <div id="pick" class="highlight"></div><div class="apps" id="apps"></div>
 <small id="how"></small><div id="feedback" role="status"></div>
 <details id="public"><summary>Public offers · <span id="count">Check sources</span></summary>
 <small id="stamp"></small><button id="sync" class="light">Refresh offers</button>
 <p>Public listings can include online-only or expired deals. Check dates, merchant, UPI eligibility and activation before saving a rule.</p>
 <input type="search" id="searchOffer" placeholder="Search a bank or merchant" aria-label="Search public offers">
 <div id="listings"></div></details>
 <details id="rules"><summary>My offers &amp; cashback</summary>
 <div id="saved"></div><form id="ruleForm">
 <h3>Add a confirmed UPI offer</h3><small id="origin"></small>
 <label>Card<select required id="ruleCard"></select></label>
 <div class="grid"><label>App<select id="appName">${options(apps)}</select></label><label>Category<select id="ruleCat">${options(categories)}</select></label></div>
 <label>Merchant restriction (blank for all)<input id="merchant" maxlength="80" placeholder="Exact name shown on QR"></label>
 <div class="grid"><label>Reward<select id="kind"><option>Percent</option><option>Flat ₹</option></select></label>
 <label>Value<input id="rate" required type="number" step=".01" min=".01" inputmode="decimal"></label>
 <label>Minimum spend ₹<input id="floorPay" type="number" min="0" step=".01" inputmode="decimal"></label>
 <label>Per payment cap ₹<input id="limitPay" type="number" min=".01" step=".01" inputmode="decimal"></label>
 <label>Monthly cap ₹<input id="monthlyPay" type="number" min=".01" step=".01" inputmode="decimal"></label>
 <label>Valid through<input id="untilPay" required type="date"></label></div>
 <small>Only add currently active, fixed or percentage offers. Leave unused limits empty. Log credited cashback below to update the monthly balance.</small>
 <button id="saveOffer">Save offer</button></form></details>
 <details><summary>App launch help</summary><small>On iPhone, allow Safari to open the installed app. If the link fails, open the app manually and scan there. Verify the payee and amount, then select the linked card in the app. Never enter a UPI PIN here.</small></details></div>`;
 document.body.append(modal);
 let qr=null,feed,origin='',items=[];
 const today=()=>iso(new Date()), month=()=>today().slice(0,7);
 const cards=()=>get().cards.filter(c=>c.active!==false&&c.upi);
 const rules=()=>Array.isArray(get().payRules)?get().payRules.filter(r=>r&&typeof r.app==="string"&&Number(r.value)>0):[];
 const used=r=>Number(r.credits?.[month()])||0;
 const money=v=>'₹'+Number(v).toLocaleString('en-IN',{maximumFractionDigits:2});
 function save(rows){
   const previous=get().payRules;get().payRules=rows;
   try{persist()}catch{get().payRules=previous;alert('Storage full. Changes could not be saved.');return}
   lockForBackup();renderRules();compare();
 }
 function available(c){
   const day=new Date().getDate();
   return dayInRange(day,c.from,c.to)||(c.from2&&c.to2&&dayInRange(day,c.from2,c.to2));
 }
 function estimate(r,amount){
   if(!amount||r.until<today()||!r.until||amount<r.min||(r.cat!=='Any'&&r.cat!==$('cat').value))return 0;
   if(r.merchant&&String(r.merchant).toLowerCase()!==qr?.name.toLowerCase())return 0;
   const gross=r.flat?r.value:amount*r.value/100;
   return Math.max(0,Math.floor(Math.min(gross,amount,r.cap||Infinity,r.monthly?r.monthly-used(r):Infinity)*100+1e-7)/100);
 }
 function compare(){
   const amount=$('amt').validity.valid?Number($('amt').value):0;
   const matches=cards().filter(c=>$('payCard').value?c.id===$('payCard').value:available(c));
   const choices=matches.flatMap(c=>apps.map(app=>({c,app,days:daysUntilStatement(c,new Date(today()+'T12:00:00'))??-1,
     value:Math.max(0,...rules().filter(r=>r.card===c.id&&r.app===app).map(r=>estimate(r,amount)))})))
     .sort((a,b)=>b.value-a.value||b.days-a.days);
   const best=choices[0];
   $('pick').innerHTML=!best?'No matching UPI card today. Choose an active card or open an app directly.':
     `<b>${esc(best.c.name)}${best.value?' · '+best.app:''}</b><br>`+
     (best.value?`Estimated saving <b>${money(best.value)}</b> from a saved offer.`:'No matching saved discount. Check in-app rewards.')+
     (best.days>=0?`<small>${best.days} days to statement</small>`:'')+
     (best.c.offers?`<small>${esc(best.c.offers)}</small>`:'')+
     (best.value?`<details><summary>Compare savings</summary>${choices.filter(x=>x.value).map(x=>esc(x.c.name)+' · '+x.app+' · '+money(x.value)).join('<br>')}</details>`:'');
   $('apps').replaceChildren();
   apps.forEach((app,i)=>{
     const link=document.createElement('a');link.className='launch'+(best?.value&&best.app===app?' best':'');link.textContent=app;
     let suffix='';
     if(qr) suffix='upi/pay?'+qr.query+(qr.fixed?'':'&am='+amount.toFixed(2));
     const target=targets[i];
     link.href=target.url+(target.builtin?suffix:'');
     if(!target.builtin){
       if(qr)link.textContent=app+' · Open only';
       link.rel='noreferrer';
       link.onclick=e=>{
         if(!confirm('Open '+app+'?\n'+target.url+'\nNo QR or amount is sent. Scan directly in the app.'))e.preventDefault();
       };
       $('apps').append(link);return;
     }
     link.onclick=e=>{
       if(qr&&!(amount>0)){e.preventDefault();$('amt').focus();$('feedback').textContent='Enter a valid amount first.';return}
       if(qr&&!confirm('Open '+app+' for '+money(amount)+' to '+qr.name+' ('+qr.pa+')? Verify the recipient in the app.')){e.preventDefault();return}
       $('feedback').textContent='If the app did not open, launch it manually. Check payment status before retrying.';
     };
     $('apps').append(link);
   });
   $('how').textContent=qr?'Confirm the recipient, amount and linked card in the app.':'Open an app to scan there. Without a QR, the amount is only used for comparison.';
 }
 function renderRules(){
   $('saved').innerHTML='<b>Cashback logged this month · '+money(rules().reduce((n,r)=>n+used(r),0))+'</b>'+rules().map((r,i)=>`<div class="line">${esc(cards().find(c=>c.id===r.card)?.name||'Inactive card')} · ${esc(r.app)} · ${r.flat?money(r.value):esc(r.value)+'%'}<small>${esc(r.cat)} · ${esc(r.merchant||'All merchants')} · ${r.until<today()?'Expired':'Through'} ${esc(r.until)}<br>Min ${money(r.min)} · Cap ${r.cap?money(r.cap):'—'} · Logged ${money(used(r))}${r.monthly?' of '+money(r.monthly):''}</small><button data-log="${i}">Update cashback</button><button class="light" data-del="${i}">Delete</button></div>`).join('');
 }
 $('saved').onclick=e=>{
   const d=e.target.dataset,rows=rules();
   if(d.del!=null&&confirm('Delete offer and its cashback history?')){rows.splice(+d.del,1);save(rows)}
   if(d.log!=null){
     const r=rows[d.log],s=prompt('Total cashback credited for this offer this month (₹)',used(r));
     if(s===null)return;
     if(!/^\d+(\.\d{1,2})?$/.test(s)||!Number.isFinite(+s))return alert('Enter a valid total.');
     rows[d.log]={...r,credits:{...r.credits,[month()]:+s}};save(rows);
   }
 };
 $('ruleForm').onsubmit=e=>{
   e.preventDefault();const flat=$('kind').selectedIndex===1,value=+$('rate').value;
   if(!flat&&value>100)return alert('Percentage cannot exceed 100.');
   save([...rules(),{card:$('ruleCard').value,app:$('appName').value,cat:$('ruleCat').value,merchant:$('merchant').value.trim(),flat,value,min:+$('floorPay').value,cap:+$('limitPay').value,monthly:+$('monthlyPay').value,until:$('untilPay').value}]);
   e.target.reset();$('origin').textContent='';$('saved').scrollIntoView({block:'center'});
 };
 function listings(){
   if(!feed)return;
   const search=$('searchOffer').value.trim().toLowerCase();items=[];
   $('listings').innerHTML=feed.sources.map(s=>{
     const lines=s.items.filter(x=>!x.until||x.until>today()).filter(x=>(s.name+' '+x.title+' '+x.detail).toLowerCase().includes(search)).map(x=>{
       const id=items.push({name:s.name,...x})-1;
       return `<div class="line">${esc(x.title)}<small>${esc(x.detail)}</small>${s.name==='CRED'?'':`<button class="light" data-use="${id}">Review &amp; add</button>`}</div>`;
     });
     if(search&&!lines.length&&!s.name.toLowerCase().includes(search))return '';
     return `<details ${search?'open':''}><summary>${esc(s.name)} · ${lines.length||esc(s.status)}</summary><a target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">Check official page ↗</a>${lines.join('')}</details>`;
   }).join('')||'No matching listings.';
   $('count').textContent=items.length+' listings';
 }
 $('listings').onclick=e=>{
   const x=items[e.target.dataset.use];if(!x)return;
   $('ruleForm').reset();$('rules').open=true;$('public').open=false;
   $('origin').textContent=x.name+' · '+x.title+' '+x.detail+' — check UPI eligibility and enter the confirmed terms.';
   const match=cards().find(c=>(c.bank+' '+c.name).toLowerCase().includes(x.name.toLowerCase()));
   $('ruleCard').value=match?.id||$('payCard').value||'';
   $('appName').value=apps.includes(x.name)?x.name:'';
   $('merchant').value=x.title.slice(0,80);
   $('ruleForm').scrollIntoView({block:'center'});
 };
 $('appName').required=true;
 $('searchOffer').oninput=listings;
 async function sync(){
   $('sync').disabled=true;$('stamp').textContent='Checking latest published listings…';
   let offline=false;
   try{
     const res=await fetch('https://raw.githubusercontent.com/kSriramN/Card_Advisor/main/offers.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500)});
     if(!res.ok)throw Error();
     const latest=await res.json();if(!Array.isArray(latest.sources))throw Error();
     feed=latest;try{localStorage.setItem('cw-public',JSON.stringify(feed))}catch{}
   }catch{
     offline=true;
     try{const local=await (await fetch('./offers.json',{cache:'no-store'})).json();if(!feed||local.checked>feed.checked)feed=local}catch{}
   }finally{$('sync').disabled=false}
   $('stamp').textContent=feed?((offline?'Saved copy · ':'')+(Date.now()-Date.parse(feed.checked)>36*3600000?'Outdated · ':'')+'Sources checked '+new Date(feed.checked).toLocaleString('en-IN')+'. Refresh loads the latest daily scan.'):'Listings unavailable. Try again online.';
   listings();
 }
 try{feed=JSON.parse(localStorage.getItem('cw-public'))}catch{}
 $('sync').onclick=sync;
 function resetQR(){
   qr=null;$('recipient').replaceChildren();$('amt').readOnly=false;$('feedback').textContent='';compare();
 }
 function readQR(raw){
   if(!/^upi:\/\/pay\?[^#\s]+$/i.test(raw)||raw.length>3000||/%(?![0-9a-f]{2})/i.test(raw))throw Error();
   const query=raw.slice(10),params=new URLSearchParams(query),seen=new Set();
   for(const [key,v] of params){
     if(seen.has(key)||!['pa','pn','am','cu','mc','tr','tn','tid','mode','orgid','purpose','sign','ver','mid','msid','mtid','merchantid'].includes(key)||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v))throw Error();
     seen.add(key);
   }
   const pa=params.get('pa'),name=params.get('pn')||pa,am=params.get('am');
   if(!pa||!/^[-\w.]+@[\w.-]+$/.test(pa)||params.has('cu')&&params.get('cu')!=='INR'||am!==null&&(!/^\d{1,9}(\.\d{1,2})?$/.test(am)||+am<=0)||params.has('sign')&&!am)throw Error();
   qr={pa,name,query,fixed:!!am};$('amt').value=am||'';$('amt').readOnly=!!am;
   $('recipient').textContent='QR · '+name+' · '+pa+' ';
   const clear=document.createElement('button');clear.className='light';clear.textContent='Clear QR';clear.onclick=()=>{$('amt').value='';resetQR()};$('recipient').append(clear);
   compare();
 }
 for(const [btn,input] of [['scan','photo'],['upload','photo2']]){
   $(btn).onclick=()=>$(input).click();
   $(input).onchange=async e=>{
     const file=e.target.files[0];if(!file)return;e.target.value='';resetQR();
     const url=URL.createObjectURL(file);
     try{
       const img=new Image();img.src=url;await img.decode();
       const canvas=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(img.width,img.height));
       canvas.width=img.width*scale;canvas.height=img.height*scale;
       const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
       const pix=ctx.getImageData(0,0,canvas.width,canvas.height);
       readQR(jsQR(pix.data,pix.width,pix.height).data);
     }catch{$('recipient').textContent='Unsupported or unreadable QR. Scan the original in your UPI app.'}
     finally{URL.revokeObjectURL(url)}
   };
 }
 function open(id){
   drawApps();$('appName').innerHTML=options(apps);
   $('amt').value='';$('cat').selectedIndex=0;$('searchOffer').value='';
   const opts=cards().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
   $('payCard').innerHTML='<option value="">Compare today’s cards</option>'+opts;
   $('ruleCard').innerHTML='<option value="">Select card</option>'+opts;
   $('payCard').value=id;$('ruleCard').value=id;$('untilPay').min=today();
   resetQR();renderRules();listings();modal.showModal();modal.scrollTop=0;sync();
 }
 $('cwClose').onclick=()=>modal.close();
 modal.onclose=()=>{$('amt').value='';resetQR()};
 $('payCard').onchange=()=>{$('ruleCard').value=$('payCard').value;compare()};
 $('amt').oninput=$('cat').onchange=compare;
 start.onclick=()=>open('');
 $('upiList').addEventListener('click',e=>{if(e.target.matches('.cwPay'))open(e.target.dataset.pay)});
}
