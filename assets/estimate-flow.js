/* Persnickety free estimate flow (Dec 2026). One form for the whole site:
   /free-estimate/            -> 4 steps: address, services, optional photos, contact
   /free-estimate/photos/?t=  -> add photos later to an existing request
   Requests go to the owner.s scheduling system; nothing is booked or priced automatically. */
(function(){
  var API='https://persnickety-os.john-winter.workers.dev/api/intake/estimate';
  var path=window.location.pathname.replace(/\/+$/,'');
  var photoMode=path==='/free-estimate/photos';
  if(path!=='/free-estimate'&&!photoMode) return;

  var DRAFT_KEY='pwc_estimate_draft_v1', ATTR_KEY='pwc_first_touch_attribution';
  var MAX_PHOTOS=12, MAX_BYTES=15*1024*1024;
  var SERVICES=[['in_out','Inside and outside windows'],['exterior','Outside windows only'],['interior','Inside windows only'],['screens','Screen cleaning'],['storms','Storm windows'],['skylights','Skylights'],['other','Something else']];
  var TIMEFRAMES=[['asap','As soon as possible'],['two_weeks','Within 2 weeks'],['month','Within a month'],['flexible',"I'm flexible"]];
  var HEARD=[['google_organic','Google'],['google_ads','Google ad'],['facebook_instagram','Facebook / Instagram'],['nextdoor','Nextdoor'],['referral','A friend or neighbor'],['yard_sign','Yard sign'],['vehicle_signage','Our truck'],['door_to_door','We stopped by'],['other','Other']];
  var SIDES=[['front','Front'],['back','Back'],['left','Left side'],['right','Right side'],['other','Other']];
  var STEPS=['Address','Services','Photos','Contact'];
  var HOMES=[['one_story','Ranch / 1 story'],['two_story','2 story'],['three_story','3 story'],['split_level','Split-level'],['townhouse_condo','Townhouse / condo'],['commercial','Business']];
  var ICON={
    one_story:'<path d="M4 22 L24 9 L44 22"/><rect x="8" y="21" width="32" height="15"/><rect x="13" y="25" width="6" height="5"/><rect x="29" y="25" width="6" height="5"/><path d="M22 36v-8h4v8"/>',
    two_story:'<path d="M8 15 L24 4 L40 15"/><rect x="11" y="14" width="26" height="24"/><rect x="15" y="18" width="5" height="5"/><rect x="28" y="18" width="5" height="5"/><rect x="15" y="28" width="5" height="5"/><path d="M22 38v-8h4v8"/>',
    three_story:'<path d="M10 10 L24 2 L38 10"/><rect x="13" y="9" width="22" height="30"/><rect x="16" y="12" width="5" height="4"/><rect x="27" y="12" width="5" height="4"/><rect x="16" y="20" width="5" height="4"/><rect x="27" y="20" width="5" height="4"/><path d="M22 39v-7h4v7"/>',
    split_level:'<path d="M3 24 L13 17 L23 24"/><rect x="5" y="23" width="16" height="13"/><path d="M19 15 L31 7 L45 15"/><rect x="21" y="14" width="22" height="22"/><rect x="26" y="18" width="5" height="5"/><rect x="34" y="18" width="5" height="5"/><rect x="9" y="27" width="5" height="4"/><path d="M30 36v-7h4v7"/>',
    townhouse_condo:'<path d="M3 16 L9 10 L15 16 L21 10 L27 16 L33 10 L39 16 L45 10"/><rect x="4" y="15" width="40" height="21"/><path d="M17 15v21M31 15v21"/><rect x="7" y="19" width="6" height="5"/><rect x="21" y="19" width="6" height="5"/><rect x="35" y="19" width="6" height="5"/>',
    commercial:'<rect x="6" y="12" width="36" height="24"/><path d="M4 12h40l-3-6H7z"/><rect x="10" y="20" width="12" height="16"/><rect x="26" y="20" width="12" height="9"/>'
  };
  function homeIcon(k){return '<svg viewBox="0 0 48 40" width="48" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">'+ICON[k]+'</svg>';}
  function viewUrl(kind){var a=state.address;return API+'/imagery?kind='+kind+'&lat='+Number(a.lat).toFixed(6)+'&lng='+Number(a.lng).toFixed(6);}
  var CONFIRM="Thank you for requesting an estimate from Persnickety Window Cleaning. John will review your property details and contact you with your personalized estimate. If additional information is needed, we'll reach out.";
  var CALL='Please call or text 330-353-8326.';
  var startedAt=Date.now();
  var isTest=/(?:^|[?&])test=1(?:&|$)/.test(window.location.search);

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function uuid(){try{return crypto.randomUUID();}catch(e){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);});}}
  function track(name,params){try{if(typeof gtag==='function') gtag('event',name,params||{});}catch(e){}}
  function attribution(){
    var q=new URLSearchParams(window.location.search);
    var cur={utm_source:q.get('utm_source')||'',utm_medium:q.get('utm_medium')||'',utm_campaign:q.get('utm_campaign')||'',utm_term:q.get('utm_term')||'',utm_content:q.get('utm_content')||'',landing_page:window.location.href,referrer:document.referrer||''};
    try{var saved=JSON.parse(sessionStorage.getItem(ATTR_KEY)||'null');if(!saved||cur.utm_source||cur.utm_campaign){sessionStorage.setItem(ATTR_KEY,JSON.stringify(cur));return cur;}return saved;}catch(e){return cur;}
  }

  /* ---------- styles ---------- */
  function addStyles(){
    if(document.getElementById('pe-styles')) return;
    var st=document.createElement('style');st.id='pe-styles';
    st.textContent=[
      '.pe-section{background:var(--cream,#f8f6f0);padding:56px 0 64px;scroll-margin-top:84px}',
      '.pe-wrap{max-width:620px;margin:0 auto;padding:0 16px}',
      '.pe-title{text-align:center;margin:0 0 6px;font-family:var(--display,Georgia,serif);font-weight:400;font-size:clamp(34px,6vw,48px);line-height:1.08;color:var(--navy,#08192c)}',
      '.pe-lead{text-align:center;margin:0 0 20px;color:var(--muted,#687382);font-size:16px}',
      '.pe-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;list-style:none;margin:0 0 14px;padding:0}',
      '.pe-steps li{font-size:12px;letter-spacing:.02em;color:var(--muted,#687382);padding-top:8px;border-top:4px solid var(--line,#e7e6e1);border-radius:2px}',
      '.pe-steps li.past{border-top-color:var(--navy,#08192c)}.pe-steps li.on{border-top-color:var(--gold,#cfa65a);color:var(--ink,#182231);font-weight:700}',
      '.pe-card{background:#fff;border:1px solid var(--line,#e7e6e1);border-radius:20px;padding:22px 18px;box-shadow:0 12px 36px rgba(8,25,44,.06);display:grid;gap:14px}',
      '.pe-card h3{margin:0;font-size:21px;line-height:1.25;color:var(--navy,#08192c);font-family:inherit;font-weight:700}',
      '.pe-sub{margin:-8px 0 0;color:var(--muted,#687382);font-size:15px;line-height:1.45}',
      '.pe-grid{display:grid;grid-template-columns:1fr 70px 104px;gap:10px}',
      '.pe-field{display:grid;gap:5px;font-size:14px;font-weight:600;color:var(--ink,#182231);line-height:1.3}.pe-wide{grid-column:1/-1}',
      '.pe-card input:not([type=checkbox]),.pe-card select,.pe-card textarea{width:100%;min-height:50px;padding:11px 13px;font:inherit;font-size:16px;font-weight:400;color:var(--ink,#182231);background:#fff;border:1px solid #cfd5dd;border-radius:12px;-webkit-appearance:none;appearance:none}',
      '.pe-card select{background-image:linear-gradient(45deg,transparent 50%,#687382 50%),linear-gradient(135deg,#687382 50%,transparent 50%);background-position:calc(100% - 18px) 22px,calc(100% - 13px) 22px;background-size:5px 5px;background-repeat:no-repeat;padding-right:34px}',
      '.pe-card textarea{min-height:92px;resize:vertical}',
      '.pe-card input:focus,.pe-card select:focus,.pe-card textarea:focus{outline:3px solid rgba(207,166,90,.55);outline-offset:1px;border-color:var(--gold,#cfa65a)}',
      '.pe-ac{position:relative}.pe-ac-list{list-style:none;margin:4px 0 0;padding:0;border:1px solid #cfd5dd;border-radius:12px;overflow:hidden;background:#fff}',
      '.pe-ac-list button{display:grid;gap:2px;width:100%;text-align:left;padding:11px 13px;min-height:52px;border:0;border-bottom:1px solid var(--line,#e7e6e1);background:#fff;font:inherit;font-size:15px;color:var(--ink,#182231);cursor:pointer}',
      '.pe-ac-list button span{font-size:13px;color:var(--muted,#687382)}.pe-ac-list li:last-child button{border-bottom:0}',
      '.pe-ac-note{font-size:12px;color:var(--muted,#687382);margin:4px 0 0}',
      '.pe-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '.pe-homes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
      '.pe-home{display:grid;justify-items:center;gap:4px;padding:10px 4px;min-height:84px;border-radius:14px;border:1px solid #cfd5dd;background:#fff;color:var(--navy,#08192c);font:inherit;font-size:13px;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.pe-home[aria-pressed=true]{border-color:var(--gold,#cfa65a);box-shadow:0 0 0 2px var(--gold,#cfa65a) inset;background:#fffaf0}',
      '.pe-views ul{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
      '.pe-views li{display:grid;gap:3px;font-size:12px;color:var(--muted,#687382)}',
      '.pe-views img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:8px;background:#eef0f3}',
      '@media(max-width:420px){.pe-homes{grid-template-columns:repeat(2,1fr)}}',
      '.pe-chip{min-height:46px;padding:9px 15px;border-radius:999px;border:1px solid #cfd5dd;background:#fff;color:var(--ink,#182231);font:inherit;font-size:15px;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.pe-chip[aria-pressed=true]{background:var(--navy,#08192c);border-color:var(--navy,#08192c);color:#fff}.pe-chip[aria-pressed=true]:before{content:"\\2713  ";color:var(--gold2,#efd18e);font-weight:800}',
      '.pe-btn{min-height:52px;padding:12px 22px;border-radius:999px;font:inherit;font-weight:700;font-size:16px;cursor:pointer;border:1px solid transparent;-webkit-tap-highlight-color:transparent}',
      '.pe-btn:disabled{opacity:.55;cursor:default}.pe-gold{background:var(--gold,#cfa65a);color:#08192c}.pe-outline{background:#fff;color:var(--navy,#08192c);border-color:var(--navy,#08192c)}.pe-ghost{background:transparent;color:var(--muted,#687382);padding-left:6px;padding-right:6px}',
      '.pe-nav{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:16px}.pe-nav .pe-gold{flex:1;max-width:72%}',
      '.pe-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.pe-photos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}',
      '.pe-photo{position:relative;display:grid;gap:6px}.pe-photo img,.pe-ph{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:#eef0f3;display:grid;place-items:center;color:var(--muted,#687382);font-size:13px}',
      '.pe-photo select{min-height:40px!important;padding:6px 26px 6px 8px!important;font-size:14px!important;background-position:calc(100% - 14px) 17px,calc(100% - 9px) 17px!important}',
      '.pe-x{position:absolute;top:6px;right:6px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.62);color:#fff;font-size:20px;line-height:1;cursor:pointer}',
      '.pe-pstat{font-size:13px;color:var(--muted,#687382)}.pe-photo.failed .pe-pstat{color:#b42318;font-weight:700}.pe-photo.done .pe-pstat{color:#1a7f37;font-weight:700}',
      '.pe-hint{margin:0;font-size:13px;color:var(--muted,#687382)}',
      '.pe-consent{display:grid;grid-template-columns:26px 1fr;gap:10px;align-items:start;font-size:14px;line-height:1.45;color:var(--ink,#182231)}.pe-consent input{width:22px;height:22px;margin:2px 0 0;accent-color:var(--navy,#08192c)}',
      '.pe-fine{margin:0;font-size:12px;line-height:1.5;color:var(--muted,#687382)}.pe-fine a{color:inherit}',
      '.pe-hp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}',
      '.pe-error{margin:12px 0 0;padding:11px 13px;border-radius:12px;background:#fdecea;color:#8a1c13;font-size:15px}',
      '.pe-note{margin:0 0 12px;padding:10px 13px;border-radius:12px;background:#fff;border:1px dashed var(--gold,#cfa65a);font-size:14px;color:var(--ink,#182231);display:flex;justify-content:space-between;gap:10px;align-items:center}.pe-note button{border:0;background:none;color:var(--muted,#687382);text-decoration:underline;font:inherit;font-size:14px;cursor:pointer}',
      '.pe-done{text-align:center;justify-items:center}.pe-check{width:58px;height:58px;border-radius:50%;background:var(--gold,#cfa65a);color:#08192c;display:grid;place-items:center;font-size:30px;font-weight:800}',
      '.pe-thanks{margin:0;font-size:17px;line-height:1.55;color:var(--ink,#182231)}.pe-left{text-align:left;width:100%;display:grid;gap:10px}',
      '.pe-alt{text-align:center;margin:18px 0 0;font-size:15px;color:var(--muted,#687382)}.pe-alt a{color:var(--navy,#08192c);font-weight:700;text-decoration:underline;text-underline-offset:3px}',
      '.pe-test{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:#fff3cd;color:#6b4e00;font-size:12px;font-weight:700;vertical-align:middle}',
      '@media(max-width:420px){.pe-grid{grid-template-columns:1fr 64px 96px}.pe-card{padding:20px 14px}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- state ---------- */
  var state={step:0,clientId:uuid(),address:{line1:'',line2:'',city:'',state:'OH',zip:'',lat:null,lng:null},homeType:'',services:[],notes:'',contact:{name:'',phone:'',email:'',preferred:'',timeframe:'',heard:'',sms:false},photos:[],busy:false,token:null,failed:0,error:'',restored:false};
  function saveDraft(){try{if(state.step>=4) return;localStorage.setItem(DRAFT_KEY,JSON.stringify({t:Date.now(),step:Math.min(state.step,3),clientId:state.clientId,address:state.address,homeType:state.homeType,services:state.services,notes:state.notes,contact:state.contact}));}catch(e){}}
  function loadDraft(){try{var d=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(!d||Date.now()-d.t>7*864e5) return;state.step=d.step||0;state.clientId=d.clientId||state.clientId;state.address=Object.assign(state.address,d.address||{});state.services=d.services||[];state.homeType=d.homeType||'';state.notes=d.notes||'';state.contact=Object.assign(state.contact,d.contact||{});state.restored=true;}catch(e){}}
  function clearDraft(){try{localStorage.removeItem(DRAFT_KEY);}catch(e){}}

  var root, acSession=uuid(), acTimer=null;

  /* ---------- rendering ---------- */
  function stepsBar(){return '<ol class="pe-steps" aria-label="Progress, step '+(state.step+1)+' of 4">'+STEPS.map(function(s,i){return '<li class="'+(i===state.step?'on':i<state.step?'past':'')+'"'+(i===state.step?' aria-current="step"':'')+'>'+s+'</li>';}).join('')+'</ol>';}
  function field(label,name,val,attrs,cls){return '<label class="pe-field '+(cls||'')+'">'+label+'<input name="'+name+'" value="'+esc(val)+'" '+(attrs||'')+'></label>';}
  function select(label,name,val,opts,blank,cls){return '<label class="pe-field '+(cls||'')+'">'+label+'<select name="'+name+'"><option value="">'+blank+'</option>'+opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select></label>';}

  function photoList(editable){
    if(!state.photos.length) return '';
    return '<ul class="pe-photos">'+state.photos.map(function(p,i){
      var img=p.url?'<img src="'+p.url+'" alt="">':'<span class="pe-ph">Photo</span>';
      var sel='<select data-side="'+i+'" aria-label="Which side of the house"'+(editable&&p.status==='ready'?'':' disabled')+'>'+SIDES.map(function(s){return '<option value="'+s[0]+'"'+(s[0]===p.side?' selected':'')+'>'+s[1]+'</option>';}).join('')+'</select>';
      var tail=p.status==='ready'?(editable?'<button type="button" class="pe-x" data-remove="'+i+'" aria-label="Remove photo">\u00d7</button>':''):'<span class="pe-pstat">'+(p.status==='uploading'?'Uploading\u2026':p.status==='done'?'Added':"Didn't upload")+'</span>';
      return '<li class="pe-photo '+p.status+'">'+img+sel+tail+'</li>';
    }).join('')+'</ul>';
  }
  function photoPicker(){
    return '<div class="pe-two"><button type="button" class="pe-btn pe-gold" data-act="camera"'+(state.photos.length>=MAX_PHOTOS?' disabled':'')+'>Take photos</button><button type="button" class="pe-btn pe-outline" data-act="library"'+(state.photos.length>=MAX_PHOTOS?' disabled':'')+'>Upload photos</button></div>'+
      '<input type="file" accept="image/*" capture="environment" data-file="camera" hidden><input type="file" accept="image/*,.heic,.heif" multiple data-file="library" hidden>'+
      photoList(true)+'<p class="pe-hint">'+state.photos.length+' of '+MAX_PHOTOS+' photos. JPG, PNG or iPhone photos, up to 15 MB each.</p>';
  }

  function render(){
    var s=state.step, html='';
    if(photoMode){renderPhotoMode();return;}
    if(s<4) html+=stepsBar();
    if(state.restored&&s<4) html+='<p class="pe-note"><span>We saved your progress.</span><button type="button" data-act="reset">Start over</button></p>';
    if(s===0){
      html+='<div class="pe-card"><h3>Where is the property?'+(isTest?'<span class="pe-test">Test</span>':'')+'</h3><p class="pe-sub">Start typing the address and pick it from the list.</p>'+
        '<div class="pe-ac"><label class="pe-field">Search address<input name="search" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="123 Main St, Akron" aria-autocomplete="list"></label><ul class="pe-ac-list" hidden></ul></div>'+
        '<div class="pe-grid">'+field('Street','line1',state.address.line1,'autocomplete="address-line1"','pe-wide')+field('Apt, suite or unit (optional)','line2',state.address.line2,'autocomplete="address-line2"','pe-wide')+
        field('City','city',state.address.city,'autocomplete="address-level2"')+field('State','state',state.address.state,'maxlength="2" autocomplete="address-level1" autocapitalize="characters"')+field('ZIP','zip',state.address.zip,'inputmode="numeric" autocomplete="postal-code" maxlength="10"')+'</div>'+(state.address.lat!=null&&state.address.lng!=null?'<div class="pe-views"><p class="pe-sub" style="margin:0">Is this the right home?</p><ul>'+[['street','Front'],['aerial','From above'],['wide','Neighborhood']].map(function(v){return '<li><img src="'+viewUrl(v[0])+'" alt="'+v[1]+' view" loading="lazy" onerror="this.parentNode.style.display=\'none\'"><span>'+v[1]+'</span></li>';}).join('')+'</ul></div>':'')+'</div>';
    }else if(s===1){
      html+='<div class="pe-card"><h3>What kind of home is it?</h3><p class="pe-sub">Pick the one that looks most like yours.</p><div class="pe-homes" role="group" aria-label="Home type">'+HOMES.map(function(o){return '<button type="button" class="pe-home" data-home="'+o[0]+'" aria-pressed="'+(state.homeType===o[0])+'">'+homeIcon(o[0])+'<span>'+o[1]+'</span></button>';}).join('')+'</div></div><div class="pe-card" style="margin-top:12px"><h3>What would you like cleaned?</h3><p class="pe-sub">Pick all that apply. No need to count windows.</p><div class="pe-chips" role="group" aria-label="Services">'+
        SERVICES.map(function(o){return '<button type="button" class="pe-chip" data-svc="'+o[0]+'" aria-pressed="'+(state.services.indexOf(o[0])>=0)+'">'+o[1]+'</button>';}).join('')+'</div>'+
        '<label class="pe-field">Anything we should know? (optional)<textarea name="notes" maxlength="1000" rows="3" placeholder="Hard-to-reach windows, gates, pets, best time to come\u2026">'+esc(state.notes)+'</textarea></label></div>';
    }else if(s===2){
      html+='<div class="pe-card"><h3>Want a more accurate estimate?</h3><p class="pe-sub">Photos of the front, back and sides of your home help John price it right. This step is optional.</p>'+photoPicker()+'</div>';
    }else if(s===3){
      var c=state.contact;
      html+='<div class="pe-card"><h3>How can John reach you?</h3><p class="pe-sub">A mobile number or an email is enough.</p><div class="pe-grid">'+
        field('Name','name',c.name,'autocomplete="name" autocapitalize="words"','pe-wide')+field('Mobile','phone',c.phone,'type="tel" inputmode="tel" autocomplete="tel"','pe-wide')+field('Email','email',c.email,'type="email" inputmode="email" autocomplete="email" autocapitalize="off"','pe-wide')+
        select('Best way to reach you','preferred',c.preferred,[['text','Text'],['call','Call'],['email','Email']],'No preference','pe-wide')+
        select('When do you need it?','timeframe',c.timeframe,TIMEFRAMES,'Not sure','pe-wide')+
        select('How did you hear about us? (optional)','heard',c.heard,HEARD,'Choose one','pe-wide')+'</div>'+
        '<label class="pe-hp" aria-hidden="true">Company<input name="company" tabindex="-1" autocomplete="off"></label>'+
        '<label class="pe-consent"><input type="checkbox" name="sms"'+(c.sms?' checked':'')+'><span><strong>Text me updates (optional).</strong> I agree to receive texts from Persnickety Window Cleaning about my estimate, scheduling, service and invoices.</span></label>'+
        '<p class="pe-fine">Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is not required to request an estimate or purchase services. <a href="/privacy-policy/" target="_blank" rel="noopener">Privacy Policy</a> \u00b7 <a href="/terms/" target="_blank" rel="noopener">Text Messaging Terms</a></p></div>';
    }else{
      html+='<div class="pe-card pe-done"><div class="pe-check" aria-hidden="true">\u2713</div><p class="pe-thanks" role="status">'+CONFIRM+'</p>';
      if(state.photos.length){html+='<div class="pe-left">'+photoList(false)+(state.busy?'<p class="pe-hint">Uploading photos\u2026 please keep this page open.</p>':'')+(!state.busy&&state.failed&&state.token?'<button type="button" class="pe-btn pe-outline" data-act="retry">Try the photos again</button>':'')+'</div>';}
      if(state.token&&!state.busy) html+='<p class="pe-sub" style="margin:0">You can add '+(state.photos.length?'more ':'')+'photos anytime: <a href="/free-estimate/photos/?t='+state.token+'">add photos</a>.</p>';
      html+='</div>';
    }
    if(state.error) html+='<p class="pe-error" role="alert">'+esc(state.error)+'</p>';
    if(s<4){
      html+='<div class="pe-nav">'+(s>0?'<button type="button" class="pe-btn pe-ghost" data-act="back"'+(state.busy?' disabled':'')+'>\u2039 Back</button>':'<span></span>');
      if(s<2) html+='<button type="button" class="pe-btn pe-gold" data-act="next">Continue</button>';
      if(s===2) html+='<button type="button" class="pe-btn pe-gold" data-act="next">'+(state.photos.length?'Continue':'Skip for now')+'</button>';
      if(s===3) html+='<button type="button" class="pe-btn pe-gold" data-act="submit"'+(state.busy?' disabled':'')+'>'+(state.busy?'Sending\u2026':'Request my free estimate')+'</button>';
      html+='</div>';
    }
    root.innerHTML=html;
  }

  function renderPhotoMode(){
    var html='<div class="pe-card"><h3>'+(state.street?'Photos of '+esc(state.street):'Photos of your home')+'</h3>';
    if(state.error&&!state.token) html+='<p class="pe-sub">'+esc(state.error)+'</p>';
    else if(state.room===0) html+='<p class="pe-sub">We have all the photos we need. Thank you!</p>';
    else if(state.room==null) html+='<p class="pe-sub">Loading\u2026</p>';
    else{
      var pending=state.photos.filter(function(p){return p.status!=='done';}).length;
      html+='<p class="pe-sub">The front, back and sides help John price your estimate accurately.</p>'+photoPicker();
      if(pending) html+='<div class="pe-nav"><span></span><button type="button" class="pe-btn pe-gold" data-act="send"'+(state.busy?' disabled':'')+'>'+(state.busy?'Sending\u2026':'Send '+pending+' photo'+(pending===1?'':'s'))+'</button></div>';
      if(state.result) html+='<p class="pe-thanks" role="status">'+esc(state.result)+'</p>';
    }
    root.innerHTML=html+'</div>';
  }

  /* ---------- reading inputs ---------- */
  function readInputs(){
    var g=function(n){var el=root.querySelector('[name="'+n+'"]');return el?el.value:null;};
    if(state.step===0){['line1','line2','city','zip'].forEach(function(k){var v=g(k);if(v!=null) state.address[k]=v.trim();});var st=g('state');if(st!=null) state.address.state=st.trim().toUpperCase();}
    if(state.step===1){var n=g('notes');if(n!=null) state.notes=n;}
    if(state.step===3){['name','phone','email','preferred','timeframe','heard'].forEach(function(k){var v=g(k);if(v!=null) state.contact[k]=v.trim();});var cb=root.querySelector('[name="sms"]');if(cb) state.contact.sms=cb.checked;}
  }
  function validate(){
    var a=state.address;
    if(state.step===0&&!(a.line1&&a.city&&/^[A-Z]{2}$/.test(a.state)&&/^\d{5}(-\d{4})?$/.test(a.zip))) return 'Enter the street, city, state and ZIP.';
    if(state.step===1&&!state.homeType) return 'Pick the kind of home.';
    if(state.step===1&&!state.services.length) return 'Pick at least one service.';
    return '';
  }
  function scrollToCard(){
    // iPhone: close the keyboard, then jump (not smooth: the page sets scroll-behavior:smooth, which Safari
    // cancels while the keyboard is closing) so the card's top sits just under the header. Re-check as the keyboard settles.
    try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}catch(e){}
    function place(){var el=root||document.getElementById('estimate-request');if(!el)return;var hdr=document.querySelector('header');var off=(hdr&&/fixed|sticky/.test(getComputedStyle(hdr).position)?hdr.getBoundingClientRect().height:0)+12;var t=el.getBoundingClientRect().top;if(t<off-2||t>window.innerHeight*0.5){var de=document.documentElement,prev=de.style.scrollBehavior;de.style.scrollBehavior='auto';window.scrollTo(0,Math.max(0,t+window.pageYOffset-off));de.style.scrollBehavior=prev;}}
    requestAnimationFrame(place);setTimeout(place,350);setTimeout(place,800);
  }
  function go(step){state.step=step;state.error='';render();saveDraft();track('estimate_step',{step_name:STEPS[step]||'done',step_number:step+1});scrollToCard();}

  /* ---------- address search (server-side Google key) ---------- */
  function places(body){return fetch(API+'/places',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({session:acSession},body))}).then(function(r){return r.json();});}
  function onSearch(value){
    clearTimeout(acTimer);
    var list=root.querySelector('.pe-ac-list');if(!list) return;
    if(value.trim().length<3){list.hidden=true;list.innerHTML='';return;}
    acTimer=setTimeout(function(){
      places({input:value}).then(function(res){
        if(!res||!res.ok||!res.suggestions||!res.suggestions.length){list.hidden=true;list.innerHTML='';return;}
        list.innerHTML=res.suggestions.map(function(s){return '<li><button type="button" data-place="'+esc(s.placeId)+'"><strong>'+esc(s.main)+'</strong><span>'+esc(s.secondary)+'</span></button></li>';}).join('')+'<li class="pe-ac-note" style="padding:6px 13px;text-align:right">powered by Google</li>';
        list.hidden=false;
      }).catch(function(){list.hidden=true;});
    },250);
  }
  function choosePlace(id){
    places({placeId:id}).then(function(res){
      acSession=uuid();
      if(!res||!res.ok||!res.address) return;
      var a=res.address;state.address.line1=a.addressLine1||state.address.line1;state.address.city=a.city||state.address.city;state.address.state=(a.state||state.address.state||'OH').toUpperCase();state.address.zip=a.postalCode||state.address.zip;
      state.address.lat=res.location&&res.location.latitude!=null?res.location.latitude:null;state.address.lng=res.location&&res.location.longitude!=null?res.location.longitude:null;
      render();saveDraft();
    }).catch(function(){});
  }

  /* ---------- photos ---------- */
  function addFiles(list){
    var room=(photoMode&&state.room!=null?state.room:MAX_PHOTOS)-state.photos.length;
    Array.prototype.slice.call(list||[],0,Math.max(0,room)).forEach(function(file,i){
      var type=(file.type||(/\.hei[cf]$/i.test(file.name)?'image/heic':'')).toLowerCase();
      if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)||file.size>MAX_BYTES){state.error='Photos must be JPG, PNG or iPhone photos under 15 MB.';return;}
      var url=null;try{url=/image\/(jpeg|png|webp)/.test(type)?URL.createObjectURL(file):null;}catch(e){}
      state.photos.push({file:file,type:type,side:SIDES[(state.photos.length)%4][0],url:url,status:'ready'});
    });
    render();
  }
  function uploadAll(via){
    var i=0;state.failed=0;
    function nextOne(){
      while(i<state.photos.length&&state.photos[i].status==='done') i++;
      if(i>=state.photos.length) return Promise.resolve(state.failed);
      var p=state.photos[i];p.status='uploading';render();
      var fd=new FormData();fd.append('token',state.token);fd.append('side',p.side);fd.append('via',via);fd.append('photo',p.file,p.file.name||'photo.jpg');
      return fetch(API+'/photos',{method:'POST',body:fd}).then(function(r){return r.ok;}).catch(function(){return false;}).then(function(ok){p.status=ok?'done':'failed';if(!ok) state.failed++;i++;render();return nextOne();});
    }
    return nextOne();
  }

  /* ---------- submit ---------- */
  function submit(){
    readInputs();
    var c=state.contact;
    if(!c.name) {state.error='Please enter your name.';render();return;}
    if(!c.phone&&!c.email){state.error='Please enter a mobile number or an email so John can reach you.';render();return;}
    if(c.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)){state.error='Please check the email address.';render();return;}
    if(c.sms&&!/^(1)?[2-9]\d{2}[2-9]\d{6}$/.test(c.phone.replace(/[\s()+.\-]/g,''))){state.error='Enter a valid US mobile number, or uncheck Text me updates.';render();return;}
    var hp=root.querySelector('[name="company"]');
    state.busy=true;state.error='';render();
    var at=attribution();
    var payload={client_request_id:state.clientId,elapsed_ms:Date.now()-startedAt,test:isTest,source_page:'/free-estimate/',
      name:c.name,phone:c.phone,email:c.email,preferred_contact:c.preferred||null,timeframe:c.timeframe||null,lead_source:c.heard||undefined,sms_consent:c.sms,company:hp?hp.value:'',
      address_line_1:state.address.line1,address_line_2:state.address.line2||null,city:state.address.city,state:state.address.state,postal_code:state.address.zip,latitude:state.address.lat,longitude:state.address.lng,
      home_type:state.homeType||null,services:state.services,notes:state.notes,landing_page:at.landing_page,referrer:at.referrer,utm_source:at.utm_source,utm_medium:at.utm_medium,utm_campaign:at.utm_campaign,utm_term:at.utm_term,utm_content:at.utm_content};
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok&&j.ok,j:j};});}).then(function(res){
      if(!res.ok){state.busy=false;state.error=(res.j&&res.j.error)||('Something went wrong. '+CALL);render();return;}
      state.token=res.j.token||null;clearDraft();
      track('estimate_request_submit',{page_location:window.location.href,estimate_context:'free_estimate_page',contact_method:'web_form',photo_count:state.photos.length,services:state.services.join(','),utm_source:payload.utm_source,utm_campaign:payload.utm_campaign,test:isTest});
      state.step=4;
      if(state.token&&state.photos.length){render();scrollToCard();return uploadAll('estimate_page').then(function(){state.busy=false;render();track('estimate_photos_uploaded',{count:state.photos.length-state.failed});});}
      state.busy=false;render();scrollToCard();
    }).catch(function(){state.busy=false;state.error="We couldn't reach our system. Check your connection and try again, or call 330-353-8326.";render();});
  }

  /* ---------- events ---------- */
  function bind(){
    root.addEventListener('click',function(e){
      var t=e.target.closest('button');if(!t||t.disabled) return;
      var act=t.getAttribute('data-act');
      if(t.hasAttribute('data-svc')){var k=t.getAttribute('data-svc');readInputs();var ix=state.services.indexOf(k);if(ix>=0) state.services.splice(ix,1);else state.services.push(k);t.setAttribute('aria-pressed',String(ix<0));saveDraft();return;}
      if(t.hasAttribute('data-place')){choosePlace(t.getAttribute('data-place'));return;}
      if(t.hasAttribute('data-home')){readInputs();state.homeType=t.getAttribute('data-home');Array.prototype.forEach.call(root.querySelectorAll('[data-home]'),function(b){b.setAttribute('aria-pressed',String(b===t));});saveDraft();return;}
      if(t.hasAttribute('data-remove')){var r=+t.getAttribute('data-remove');var p=state.photos[r];if(p&&p.url) try{URL.revokeObjectURL(p.url);}catch(er){}state.photos.splice(r,1);render();return;}
      if(act==='camera'||act==='library'){var f=root.querySelector('[data-file="'+act+'"]');if(f) f.click();return;}
      if(act==='next'){readInputs();var err=validate();if(err){state.error=err;render();return;}go(state.step+1);return;}
      if(act==='back'){readInputs();go(Math.max(0,state.step-1));return;}
      if(act==='submit'){submit();return;}
      if(act==='retry'){state.busy=true;render();uploadAll('estimate_page').then(function(){state.busy=false;render();});return;}
      if(act==='reset'){clearDraft();state.restored=false;state.step=0;state.address={line1:'',line2:'',city:'',state:'OH',zip:'',lat:null,lng:null};state.homeType='';state.services=[];state.notes='';state.contact={name:'',phone:'',email:'',preferred:'',timeframe:'',heard:'',sms:false};render();return;}
      if(act==='send'){state.busy=true;state.result='';render();uploadAll('photo_link').then(function(failed){state.busy=false;state.result=failed?failed+" photo"+(failed===1?"":"s")+" didn't upload. Tap Send again to retry.":'Thank you! John will see your photos with your estimate request.';if(!failed) state.room=Math.max(0,state.room-state.photos.length);render();});return;}
    });
    root.addEventListener('change',function(e){
      var t=e.target;
      if(t.hasAttribute('data-file')){addFiles(t.files);t.value='';return;}
      if(t.hasAttribute('data-side')){var p=state.photos[+t.getAttribute('data-side')];if(p) p.side=t.value;return;}
      readInputs();saveDraft();
    });
    root.addEventListener('input',function(e){
      var t=e.target;
      if(t.name==='search'){onSearch(t.value);return;}
      if(['line1','city','state','zip'].indexOf(t.name)>=0){state.address.lat=null;state.address.lng=null;}
      readInputs();saveDraft();
    });
  }

  /* ---------- mount ---------- */
  function mount(){
    addStyles();
    if(photoMode){
      root=document.getElementById('estimate-photos');if(!root) return;
      var tok=new URLSearchParams(window.location.search).get('t')||'';
      if(!/^[a-f0-9]{48}$/.test(tok)){state.error="This photo link isn't valid. Please text your photos to 330-353-8326.";state.room=0;bind();render();return;}
      state.token=tok;bind();render();
      var fd=new FormData();fd.append('token',tok);fd.append('info','1');
      fetch(API+'/photos',{method:'POST',body:fd}).then(function(r){return r.json();}).then(function(j){if(!j.ok){state.token=null;state.error=j.error||"This photo link isn't valid anymore.";}else{state.street=j.street;state.room=j.room;}render();}).catch(function(){state.token=null;state.error="We couldn't load this page. Please text your photos to 330-353-8326.";render();});
      return;
    }
    var host=document.getElementById('estimate-request');if(!host) return;
    root=host.querySelector('.pe-root');if(!root) return;
    loadDraft();bind();render();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
