{
/* ============ basics ============ */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('rr:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('rr:'+k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem('rr:'+k)}catch(e){}}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const yr=y=>y<0?Math.abs(y)+' BC':y<1000?'c. '+y+' AD':y;
const fmtT=m=>m<1?'under a minute':m<60?Math.round(m)+' min':(m/60).toFixed(m<600?1:0).replace(/\.0$/,'')+' hr';
const hrs=w=>fmtT(w/250);
let tT;const toast=s=>{$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(tT);tT=setTimeout(()=>$('toast').classList.remove('on'),2200)};
const nice=s=>{s=String(s);if(s!==s.toUpperCase()||!/[A-Z]/.test(s))return s;return s.toLowerCase().replace(/(^|[\s.(—–\-:"“'‘])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\b(Of|The|And|In|A|To|On|At|For|With|By|From)\b/g,(m,_,o)=>o>2?m.toLowerCase():m).replace(/\b([ivxlc]+)\b/gi,m=>/^[ivxlc]+$/i.test(m)&&m.length<6&&!/^(civil|vivid|ill|mix|vic|lid|dim|mill|cliv)$/i.test(m)?m.toUpperCase():m)};

/* IndexedDB for imported files */
const idb={db:null,open(){return this.db||(this.db=new Promise((res,rej)=>{try{const r=indexedDB.open('reading-room',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}))},
 async put(v){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction('files','readwrite');t.objectStore('files').put(v);t.oncomplete=res;t.onerror=()=>rej(t.error)})},
 async get(id){const db=await this.open();return new Promise((res,rej)=>{const r=db.transaction('files').objectStore('files').get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
 async del(id){const db=await this.open();return new Promise(res=>{const t=db.transaction('files','readwrite');t.objectStore('files').delete(id);t.oncomplete=res;t.onerror=res})}};

/* ============ icons ============ */
const SYM={
lens:'<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5 21 21"/>',
paw:'<ellipse cx="12" cy="16" rx="4.5" ry="3.8"/><circle cx="6" cy="10" r="1.8"/><circle cx="9.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/>',
cup:'<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M9 3c-1 2 1 2 0 4M13 3c-1 2 1 2 0 4M4 21h14"/>',
key:'<circle cx="7" cy="12" r="4"/><path d="M11 12h10M18 12v3M21 12v2"/>',
fang:'<path d="M3 6q9 5 18 0"/><path d="M7.5 7.6 9 15l1.5-6.6M13.5 8.4 15 15l1.5-7.4"/>',
bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
mask:'<path d="M3 7c4-2 14-2 18 0 0 7-4 11-9 11S3 14 3 7z"/><path d="M6.5 10.5c1-1 2.5-1 3.5 0M14 10.5c1-1 2.5-1 3.5 0M9 14.5c2 1.3 4 1.3 6 0"/>',
frame:'<rect x="4" y="3" width="16" height="18"/><rect x="7" y="6" width="10" height="12"/><circle cx="12" cy="10.5" r="2"/><path d="M9 17c.5-2 5.5-2 6 0"/>',
eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
moon:'<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
wave:'<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3 1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3 1 4 0"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
planet:'<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10.5" ry="3.5" transform="rotate(-20 12 12)"/>',
mountain:'<path d="M2 20 9 8l4 6 3-4 6 10z"/><path d="m7.3 11 1.7 1.5L10.5 11"/>',
sword:'<path d="M20 3 9 14M17 3h3v3M6 13l5 5M8 16l-5 5"/>',
ship:'<path d="M3 15h18l-3 5H6z"/><path d="M12 3v12M12 4l6 9h-6zM12 6l-5 7h5"/>',
compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
whale:'<path d="M2 13c0-4 5-6 10-5 4 .8 6 4 8.5 2-1 4.5-4.5 7-9.5 7-5 0-9-1.5-9-4z"/><path d="M20.5 10 22 6M20.5 10 17 7.5M12 5c0-1.5 1-2.5 1-2.5M12 5c0-1.5-1-2.5-1-2.5"/><circle cx="7" cy="12" r=".6" fill="currentColor"/>',
tree:'<path d="M12 2 18 11h-3l4 7H5l4-7H6z"/><path d="M12 18v4"/>',
rose:'<path d="M12 13c-3 0-5-2-5-5 2 1 3 0 5-2 2 2 3 3 5 2 0 3-2 5-5 5z"/><path d="M12 13v9M12 17c2-2 4-2 5-1-2 2-4 2-5 1z"/>',
bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0M12 3V2"/>',
raft:'<path d="M3 16h18M3 19h18M5 16v3M9 16v3M13 16v3M17 16v3"/><path d="M12 3v13M12 4l6 8h-6z"/>',
candle:'<rect x="9" y="10" width="6" height="11"/><path d="M12 3c2 2 2 4 0 5-2-1-2-3 0-5zM6 21h12"/>',
quill:'<path d="M20 3C11 5 6 12 5 21"/><path d="M20 3c-1 7-6 11-13 12M9 9l4 1M7 13l4 .5"/>',
crown:'<path d="M3 19h18M3.5 16 2 7l5 4 5-7 5 7 5-4-1.5 9z"/>',
axe:'<path d="M6 21 17 5"/><path d="M14 4c3-1 6 1 7 4l-4 2-4-3z"/>',
cross:'<path d="M12 2v20M6 8h12"/>',
bug:'<ellipse cx="12" cy="14" rx="5" ry="6.5"/><circle cx="12" cy="5.5" r="2.5"/><path d="M7 11H3M7 15H3M7.5 19 4 21M17 11h4M17 15h4M16.5 19l3.5 2M10 3.5 8.5 2M14 3.5 15.5 2M12 8v12"/>',
lotus:'<path d="M12 20c-4 0-8-3-9-6 3 0 6 1 9 6 3-5 6-6 9-6-1 3-5 6-9 6z"/><path d="M12 20c-2.5-3-2.5-9 0-14 2.5 5 2.5 11 0 14z"/>',
star:'<path d="m12 2 3 7h7l-5.5 4.5 2 7.5L12 16.5 5.5 21l2-7.5L2 9h7z"/>',
horse:'<path d="M6 3v9a6 6 0 0 0 12 0V3"/><path d="M4 3h4M16 3h4"/><circle cx="7.5" cy="8" r=".5" fill="currentColor"/><circle cx="16.5" cy="8" r=".5" fill="currentColor"/><circle cx="9" cy="14" r=".5" fill="currentColor"/><circle cx="15" cy="14" r=".5" fill="currentColor"/>',
castle:'<path d="M4 21V8h3v3h3V8h4v3h3V8h3v13z"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>',
lamp:'<path d="M3 13c4 2.5 10 2.5 14 0l4-3h-4.5c-2-2.5-8-2.5-10 0z"/><path d="M10 9.5V8h2v1.5M7 16l1 3h6l1-3"/>',
helmet:'<path d="M4 15a8 8 0 0 1 16 0v6h-5v-6H9v6H4z"/><path d="M12 7V2M10 2h4"/>',
flame:'<path d="M12 2c4 5 6 8 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 3 2 4 3 4 0-3-1-6 0-9z"/>',
feather:'<path d="M20 4C12 4 6 10 6 18l-2 3"/><path d="M6 18c8 0 14-6 14-14M10 14l6-6"/>',
column:'<path d="M4 21h16M5 4h14M6 7h12M7 7v12M12 7v12M17 7v12M5 19h14"/>',
coin:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M12 9v6"/>',
book:'<path d="M4 4h7a2 2 0 0 1 2 2v15a2 2 0 0 0-2-2H4zM20 4h-5a2 2 0 0 0-2 2v15a2 2 0 0 1 2-2h5z"/>',
file:'<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5M9 13h7M9 17h7"/>'};
const sym=(k,sw=1.4)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYM[k]||SYM.book}</svg>`;
const NAV=[['home','Home','<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],['library','Library','<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15-3.5 1z"/>'],['shelf','My Shelf','<path d="M6 3h12v18l-6-4-6 4z"/>'],['words','Words','<path d="M3 19 8 5l5 14M4.8 14h6.4M15 13c0-2 1.5-3 3-3s3 1 3 3v6M21 16c-1-1.5-6-1.5-6 1 0 2.5 5 2.5 6 0"/>'],['stats','Progress','<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],['settings','Settings','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>']];
const navA=([k,n,p])=>`<a href="#${k}" data-v="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg><span>${n}</span></a>`;
$('snav').innerHTML=NAV.map(navA).join('');$('bnav').innerHTML=NAV.filter(n=>n[0]!=='settings').map(navA).join('');

/* ============ themes ============ */
const FONTS={'Cormorant':"'Cormorant Garamond',Georgia,serif",'Cinzel':"'Cinzel',Georgia,serif",'Shippori Mincho':"'Shippori Mincho',Georgia,serif",'Literata':"'Literata',Georgia,serif",'Lora':"'Lora',Georgia,serif",'Spectral':"'Spectral',Georgia,serif",'Atkinson (easy read)':"'Atkinson Hyperlegible',system-ui,sans-serif",'System sans':"system-ui,-apple-system,'Segoe UI',sans-serif"};
const THEMES={
lamplight:{n:'Lamplight',bg:'#120c08',ink:'#f1e4cc',soft:'#b39c7d',card:'#1d140e',line:'#3a2a1c',acc:'#d9a35a',acc2:'#8c2f1f',onacc:'#1a1009',hall1:'#3a2414',hall2:'#22160d',hall3:'#160e08',hallink:'#f1e4cc',hallsoft:'#b39c7d',board:'#5a3a22',gold:'#e2b56a',tf:'Cormorant',bf:'Literata',page:['#1a120c','#e9dcc3','#9c8a70']},
library:{n:'Old Library',bg:'#efe5cf',ink:'#2a1f16',soft:'#6b5a45',card:'#f8f0dd',line:'#d8c8a6',acc:'#b8893a',acc2:'#6e1f22',onacc:'#1b120b',hall1:'#4a2d1b',hall2:'#3b2417',hall3:'#2a180f',hallink:'#eadfc8',hallsoft:'#cdbb98',board:'#6a4329',gold:'#d8b25a',tf:'Cormorant',bf:'Literata',page:['#f3ead7','#2a1f16','#7a6a55']},
gothic:{n:'Gothic',bg:'#16131a',ink:'#e6e0ea',soft:'#9d93a6',card:'#211b27',line:'#3a3242',acc:'#b3203a',acc2:'#8a1428',onacc:'#fff',hall1:'#2e1522',hall2:'#1a1016',hall3:'#0c080c',hallink:'#efe6ee',hallsoft:'#b3a3b3',board:'#3a2a30',gold:'#cfc8d6',tf:'Cinzel',bf:'Spectral',page:['#1a161d','#ddd5e2','#8d8396']},
ink:{n:'Japanese Ink',bg:'#f4efe4',ink:'#1a1a1a',soft:'#5f5a52',card:'#fbf8f1',line:'#ddd4c2',acc:'#c0392b',acc2:'#c0392b',onacc:'#fff',hall1:'#2e2e2e',hall2:'#1e1e1e',hall3:'#121212',hallink:'#f4efe4',hallsoft:'#bdb6a8',board:'#5a4a3a',gold:'#e8dcc4',tf:'Shippori Mincho',bf:'Lora',page:['#f7f3ea','#1c1c1c','#6b665c']},
midnight:{n:'Midnight Study',bg:'#0f1626',ink:'#dfe6f2',soft:'#93a0b8',card:'#172036',line:'#2a3654',acc:'#e0a96d',acc2:'#3d6db5',onacc:'#10131c',hall1:'#1d2b4a',hall2:'#121c33',hall3:'#0a1020',hallink:'#e6ecf7',hallsoft:'#9fb0cc',board:'#2a3a5a',gold:'#e8c08f',tf:'Cormorant',bf:'Literata',page:['#121a2b','#d5ddeb','#8592ab']},
desert:{n:'Desert Scroll',bg:'#f1e3c8',ink:'#3a2414',soft:'#7a5a3a',card:'#f8ecd6',line:'#dcc39a',acc:'#b8552d',acc2:'#2f3f7a',onacc:'#fff',hall1:'#c98a4b',hall2:'#a0592f',hall3:'#5a2e17',hallink:'#fff3e0',hallsoft:'#f6dcbc',board:'#7a4a2a',gold:'#f6dc9f',tf:'Cormorant',bf:'Spectral',page:['#f4e6cb','#3a2414','#80603f']},
forest:{n:'Forest Cabin',bg:'#e9ecdf',ink:'#1f2a1f',soft:'#556455',card:'#f4f6ec',line:'#c9d1bb',acc:'#6f8f3a',acc2:'#2f4a2f',onacc:'#fff',hall1:'#2f4a33',hall2:'#1f3524',hall3:'#142218',hallink:'#eef2e4',hallsoft:'#bccab2',board:'#5a4330',gold:'#dccc8c',tf:'Cormorant',bf:'Lora',page:['#eef0e4','#1f2a1f','#5f6e5f']}};
const PAGES={theme:'Match app theme',paper:['Parchment','#f3ead7','#2a1f16','#7a6a55'],sepia:['Old paper','#e8d6b3','#3a2a1a','#7d6447'],white:['Clean white','#ffffff','#1a1a1a','#666'],grey:['Soft grey','#e2e1dc','#232323','#666'],sage:['Sage','#dde6d5','#1f2a1f','#5a6a5a'],dusk:['Dusk','#2c2e36','#d9d9df','#8b8d99'],night:['Lamp off','#15110d','#d9ccb2','#8a7b62'],black:['Pure black','#000000','#c9c2b4','#7d776c']};
const lum=h=>{const n=parseInt(h.slice(1),16);return((n>>16&255)*.299+(n>>8&255)*.587+(n&255)*.114)/255};
function customTheme(c){const dark=lum(c.bg)<.45,base={...THEMES[dark?'midnight':'library']};const mix=(a,b,p)=>`color-mix(in srgb,${a} ${p}%,${b})`;
 return {...base,n:'My theme',bg:c.bg,ink:c.ink,soft:mix(c.ink,c.bg,62),card:mix(c.bg,dark?'#fff':'#fff',dark?92:60),line:mix(c.ink,c.bg,18),acc:c.acc,acc2:c.acc2||c.acc,onacc:lum(c.acc)>.55?'#141414':'#fff',hall1:mix(c.hall,'#fff',85),hall2:c.hall,hall3:mix(c.hall,'#000',70),hallink:'#f3ece0',hallsoft:mix('#f3ece0',c.hall,70),board:mix(c.hall,'#8a5d3c',55),gold:c.gold||c.acc,tf:c.tf,bf:c.bf,page:[c.bg,c.ink,mix(c.ink,c.bg,60)]}}
const S=Object.assign({theme:'lamplight',custom:{bg:'#efe5cf',ink:'#2a1f16',acc:'#b8893a',acc2:'#6e1f22',hall:'#3b2417',gold:'#d8b25a',tf:'Cormorant',bf:'Literata'},fs:19,lh:1.7,rfont:'theme',pagebg:'theme',mode:'pages',wpm:250,rate:1,voice:'',kids:false,pin:'',goal:12,snd:'',vol:.5,dim:0,warm:0,margin:'normal',align:'left',autoNight:false,awake:true,volKeys:true,bionic:false,spread:true,autoSpeed:4,focusMins:25},store.get('set',{}));
const saveS=()=>store.set('set',S);
if(!S.v3){S.theme='lamplight';S.v3=1;saveS()}
function T(){return S.theme==='custom'?customTheme(S.custom):THEMES[S.theme]||THEMES.library}
function applyTheme(){const t=T(),r=document.documentElement.style;for(const k of ['bg','ink','soft','card','line','acc','acc2','onacc','hall1','hall2','hall3','hallink','hallsoft','board','gold'])r.setProperty('--'+k,t[k]);r.setProperty('--head',lum(t.bg.startsWith('#')?t.bg:'#888888')<.45?'#f6e6c8':t.ink);
 r.setProperty('--tf',FONTS[t.tf]||FONTS.Cormorant);r.setProperty('--bf',FONTS[t.bf]||FONTS.Literata);r.setProperty('--fsBase',S.kids?'18px':'16px');
 document.documentElement.style.colorScheme=lum(t.bg.startsWith('#')?t.bg:'#888888')<.45?'dark':'light';
 const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.content=t.hall3;applyPage()}
const isNight=()=>{const h=new Date().getHours();return h>=19||h<6};
function applyPage(){const t=T(),R=$('reader').style;let pb=S.pagebg;if(S.autoNight&&isNight()&&!['night','black','dusk'].includes(pb))pb='night';let p=pb==='theme'?t.page:(PAGES[pb]||PAGES.paper).slice(1);
 $('dim').style.opacity=S.dim;$('warm').style.opacity=S.warm;const mg={narrow:[14,24,44],normal:[22,40,40],wide:[34,64,34]}[S.margin]||[22,40,40];textEl.style.setProperty('--mx',mg[0]+'px');textEl.style.setProperty('--mw',mg[2]+'em');textEl.style.textAlign=S.align==='justify'?'justify':'';
 R.setProperty('--pbg',p[0]);R.setProperty('--pink',p[1]);R.setProperty('--psoft',p[2]);R.setProperty('--pacc',t.acc);
 R.setProperty('--rf',S.rfont==='theme'?(FONTS[t.bf]||FONTS.Literata):FONTS[S.rfont]);$('text').style.setProperty('--fs',(S.kids?Math.max(S.fs,22):S.fs)+'px');$('text').style.setProperty('--lh',S.lh)}

/* ============ stats + badges ============ */
const ST=Object.assign({days:{},words:0,night:0,finished:{},looked:0,started:{}},store.get('stats',{}));
const saveST=()=>store.set('stats',ST);
function streak(){let n=0;const d=new Date();if(!(ST.days[dayKey(d)]>=60))d.setDate(d.getDate()-1);for(;;){if(ST.days[dayKey(d)]>=60){n++;d.setDate(d.getDate()-1)}else break}return n}
function bestStreak(){const ks=Object.keys(ST.days).filter(k=>ST.days[k]>=60).sort();let best=0,run=0,prev=null;for(const k of ks){const d=new Date(k+'T12:00:00');run=prev&&(d-prev)/864e5<1.5?run+1:1;best=Math.max(best,run);prev=d}return best}
const totalSec=()=>Object.values(ST.days).reduce((a,b)=>a+b,0);
const BADGES=[
 ['first','First page','Open your first book',()=>Object.keys(ST.started).length>0,'book'],
 ['done1','The End','Finish a book',()=>Object.keys(ST.finished).length>=1,'star'],
 ['done5','Bookworm','Finish 5 books',()=>Object.keys(ST.finished).length>=5,'bug'],
 ['done10','Scholar','Finish 10 books',()=>Object.keys(ST.finished).length>=10,'crown'],
 ['s3','Warming up','Read 3 days in a row',()=>bestStreak()>=3,'flame'],
 ['s7','Week of pages','Read 7 days in a row',()=>bestStreak()>=7,'flame'],
 ['s30','Unstoppable','Read 30 days in a row',()=>bestStreak()>=30,'bolt'],
 ['h10','Ten hours','Read for 10 hours in total',()=>totalSec()>=36000,'clock'],
 ['h50','Fifty hours','Read for 50 hours in total',()=>totalSec()>=180000,'clock'],
 ['owl','Night owl','Read between midnight and 4 a.m.',()=>ST.night>0,'moon'],
 ['big','Heavyweight','Finish a book over 200,000 words',()=>Object.keys(ST.finished).some(id=>(byId[id]?.w||0)>200000),'mountain'],
 ['words25','Word collector','Save 25 words',()=>vocab().length>=25,'quill'],
 ['hl10','Highlighter','Make 10 highlights',()=>allHighlights().length>=10,'feather'],
 ['genres','Explorer','Start books in 5 different genres',()=>new Set(Object.keys(ST.started).map(id=>byId[id]?.g).filter(Boolean)).size>=5,'compass'],
 ['own','My own shelf','Open one of your own files',()=>imports().length>0,'file'],
 ['focus10','Deep focus','Finish 10 focus-timer sessions',()=>(ST.focus||0)>=10,'clock'],
 ['chal1','Challenger','Complete a monthly challenge',()=>Object.keys(ST.chal||{}).length>=1,'helmet'],
 ['chal6','Champion','Complete 6 monthly challenges',()=>Object.keys(ST.chal||{}).length>=6,'crown']];
const MG=[['Philosophy','Fresh start','Read 3 hours of philosophy'],['Romance','Month of love','Read 3 hours of romance'],['Mystery','Detective month','Read 3 hours of mystery'],['Poetry & Plays','Stage and verse','Read 2 hours of poetry or plays'],['Adventure','Into the wild','Read 3 hours of adventure'],['Sci-fi','Future worlds','Read 3 hours of science fiction'],["Children's",'Young at heart',"Read 2 hours of children's classics"],['History & Ideas','Big ideas','Read 2 hours of history and ideas'],['Classics','Back to the classics','Read 4 hours of classics'],['Horror','Horror month','Read 3 hours of horror'],['Faith','Faith and wisdom','Read 2 hours of faith books'],['Classics','Winter by the fire','Read 4 hours of classics']];
function challenges(d=new Date()){const m=d.getMonth(),mo=d.getFullYear()+'-'+String(m+1).padStart(2,'0'),g=MG[m],hrsN=+g[2].match(/\d+/)[0];
 const finM=Object.entries(ST.finished).filter(([id,dt])=>dt.startsWith(mo)),daysM=Object.keys(ST.days).filter(k=>k.startsWith(mo)&&ST.days[k]>=60).length,wordsM=vocab().filter(v=>v.t&&dayKey(new Date(v.t)).startsWith(mo)).length,gsec=((ST.gm||{})[mo]||{})[g[0]]||0;
 const fn=m%3+1,dn=[10,15,20][m%3];
 return {mo,list:[
  {id:'g',t:g[1],d:g[2],have:gsec/3600,need:hrsN,unit:'hours'},
  {id:'fin',t:fn>1?'Finisher':'Cross the line',d:`Finish ${fn} book${fn>1?'s':''} this month`,have:finM.length,need:fn,unit:'books'},
  m%2?{id:'days',t:'Steady reader',d:`Read on ${dn} different days`,have:daysM,need:dn,unit:'days'}:{id:'words',t:'Word hunter',d:'Save 10 new words to your Words list',have:wordsM,need:10,unit:'words'}]}}
function checkChallenges(){const c=challenges();ST.chal=ST.chal||{};let nw=null;for(const x of c.list){const k=c.mo+':'+x.id;if(!ST.chal[k]&&x.have>=x.need){ST.chal[k]=today();nw=x}}if(nw){saveST();toast('Challenge complete: '+nw.t+' 🏆');checkBadges()}}
function checkBadges(){const got=store.get('badges',{});let nw=null;for(const b of BADGES){if(!got[b[0]]&&b[3]()){got[b[0]]=today();nw=b}}if(nw){store.set('badges',got);setTimeout(()=>toast('New badge: '+nw[1]+' 🏅'),900)}}
let lastAct=Date.now();const act=()=>lastAct=Date.now();
['pointerdown','keydown','wheel','touchstart'].forEach(e=>document.addEventListener(e,act,{passive:true}));
setInterval(()=>{if(!book||document.visibilityState!=='visible')return;if(Date.now()-lastAct>120000&&!speaking)return;const k=today();ST.days[k]=(ST.days[k]||0)+15;const mo=k.slice(0,7),gg=meta&&meta.g?meta.g:'Your files';ST.gm=ST.gm||{};ST.gm[mo]=ST.gm[mo]||{};ST.gm[mo][gg]=(ST.gm[mo][gg]||0)+15;checkChallenges();const h=new Date().getHours();if(h<4)ST.night++;saveST()},15000);
setInterval(checkBadges,60000);

/* ============ catalog + library ============ */
let CAT=[],byId={};
const imports=()=>store.get('imports',[]);
const status=id=>store.get('st:'+id,'');
const setStatus=(id,s)=>{s?store.set('st:'+id,s):store.del('st:'+id)};
const prog=id=>{const p=store.get('pos:'+id,null);return p?p.f:0};
const visible=()=>S.kids?CAT.filter(b=>b.k):CAT;
function coverHTML(b,cls=''){if(b.imp)return `<div class="cover file ${cls}" style="${b.cover?`background:url(${b.cover}) center/cover`:''}">${b.cover?'':`<span class="ficon">${sym('file',1.2)}</span><span class="t">${esc(b.t)}</span><span class="a">${esc(b.type.toUpperCase())}</span>`}</div>`;
 return `<div class="cover ${cls}" style="--cbg:${b.c}" data-art="${esc(b.id)}"><div class="art"></div><span class="t">${esc(b.t)}</span><span class="a">${esc(b.a)}</span></div>`}
const artCache={};const artHTML=(b,w,h)=>{const k=b.id+'|'+w+'x'+h;return artCache[k]||(artCache[k]=window.ART?ART.scene(ART.kind(b.s,b),{w,h,c:b.c,seed:b.id}):'')};
const artIO=('IntersectionObserver' in window)?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){paintCover(e.target);artIO.unobserve(e.target)}},{rootMargin:'400px'}):null;
function paintCover(el){const b=byId[el.dataset.art];if(!b)return;const a=el.querySelector('.art');if(a&&!a.firstChild)a.innerHTML=artHTML(b,200,300)}
function hydrate(){for(const el of document.querySelectorAll('.cover[data-art]:not([data-o])')){el.dataset.o=1;artIO?artIO.observe(el):paintCover(el)}}
let hyT;new MutationObserver(()=>{clearTimeout(hyT);hyT=setTimeout(hydrate,30)}).observe(document.body,{childList:true,subtree:true});
const QUOTES=[['To be, or not to be: that is the question.','Hamlet'],['There is nothing either good or bad, but thinking makes it so.','Hamlet'],['Happy families are all alike; every unhappy family is unhappy in its own way.','Anna Karenina'],['It is a far, far better thing that I do, than I have ever done.','A Tale of Two Cities'],['Reader, I married him.','Jane Eyre'],['The unexamined life is not worth living.','The Apology of Socrates'],['Midway upon the journey of our life I found myself within a forest dark.','The Divine Comedy'],['We are such stuff as dreams are made on, and our little life is rounded with a sleep.','The Tempest'],['Hope is the thing with feathers that perches in the soul.','Poems of Emily Dickinson'],['I celebrate myself, and sing myself.','Leaves of Grass'],['Curiouser and curiouser!','Alice\'s Adventures in Wonderland'],['It takes all the running you can do, to keep in the same place.','Through the Looking-Glass'],['Second to the right, and straight on till morning.','Peter Pan'],['There is no place like home.','The Wonderful Wizard of Oz'],['The quality of mercy is not strained.','The Merchant of Venice'],['Friends, Romans, countrymen, lend me your ears.','Julius Caesar'],['Some are born great, some achieve greatness, and some have greatness thrust upon them.','Twelfth Night'],['The course of true love never did run smooth.','A Midsummer Night\'s Dream'],['It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.','Pride and Prejudice'],['All warfare is based on deception.','The Art of War'],['Call me Ishmael.','Moby-Dick'],['It was the best of times, it was the worst of times.','A Tale of Two Cities'],['Beware; for I am fearless, and therefore powerful.','Frankenstein'],['The only way to get rid of a temptation is to yield to it.','The Picture of Dorian Gray'],['Wait and hope.','The Count of Monte Cristo'],['All for one, one for all.','The Three Musketeers'],['Whatever our souls are made of, his and mine are the same.','Wuthering Heights'],['I am no bird; and no net ensnares me.','Jane Eyre'],['Men at some time are masters of their fates.','Julius Caesar, Shakespeare'],['Work is love made visible.','The Prophet'],['Mind is the master power that moulds and makes.','As a Man Thinketh'],['Tea is a work of art and needs a master hand to bring out its noblest qualities.','The Book of Tea'],['Rectitude is the power of deciding upon a certain course of conduct in accordance with reason, without wavering.','Bushido']];
function quoteBook(q){const t=q[1].replace(/^after /,'');return CAT.find(b=>b.t===t)}
function dailyQuote(){const hl=allHighlights().filter(h=>h.text.length>30&&h.text.length<220);if(hl.length&&new Date().getDate()%2){const h=hl[new Date().getDate()%hl.length];return [h.text,h.bt]}const d=Math.floor(Date.now()/864e5);return QUOTES[d%QUOTES.length]}
const GENRES=['All','Mystery','Horror','Adventure','Sci-fi','Romance','Classics','Children\'s','Poetry & Plays','Philosophy','Faith','Self-help','History & Ideas'];let gsel='All';
function renderChips(){const gs=S.kids?['All']:GENRES.filter(g=>g==='All'||CAT.some(b=>b.g===g));$('chips').innerHTML=gs.map(g=>`<button class="chip" data-g="${esc(g)}" aria-pressed="${g===gsel}">${esc(g)}</button>`).join('')}
const POP=['The-Adventures-of-Sherlock-Holmes','Pride-and-Prejudice','Dracula','The-Art-of-War','Meditations','Frankenstein','The-Count-of-Monte-Cristo','The-Bible-King-James-Version-Complete','Alice-s-Adventures-in-Wonderland','The-Picture-of-Dorian-Gray','Moby-Dick--or-The-Whale','Crime-and-Punishment','The-Prince','Romeo-and-Juliet','Hamlet-Prince-of-Denmark','Les-Mis-rables','Jane-Eyre','The-Odyssey','Treasure-Island','A-Christmas-Carol','The-Prophet'];
function renderGrid(){const q=$('q').value.trim().toLowerCase(),so=$('sort').value;
 let list=visible().filter(b=>(gsel==='All'||b.g===gsel)&&(!q||(b.t+' '+b.a+' '+b.g).toLowerCase().includes(q)));
 const cmp={pop:(a,b)=>((POP.indexOf(a.id)+1||99)-(POP.indexOf(b.id)+1||99))||a.t.localeCompare(b.t),az:(a,b)=>a.t.replace(/^The /,'').localeCompare(b.t.replace(/^The /,'')),author:(a,b)=>a.a.split(' ').pop().localeCompare(b.a.split(' ').pop()),short:(a,b)=>a.w-b.w,long:(a,b)=>b.w-a.w,old:(a,b)=>a.y-b.y}[so];list.sort(cmp);
 const mine=S.kids?[]:imports().filter(b=>!q||(b.t+' '+b.a).toLowerCase().includes(q));
 $('grid').innerHTML=(mine.length&&gsel==='All'?mine.map(card).join(''):'')+(list.length?list.map(card).join(''):(mine.length?'':'<div class="empty">No books match that search.</div>'))}
const MOODS=[['scary','Something scary',b=>b.g==='Horror'],['love','A love story',b=>b.g==='Romance'],['adventure','An adventure',b=>b.g==='Adventure'||b.g==='Sci-fi'],['mystery','A mystery to solve',b=>b.g==='Mystery'],['deep','Something deep',b=>['Philosophy','Faith','Self-help','History & Ideas'].includes(b.g)],['feelgood','Feel-good',b=>b.g==="Children's"||['Little-Women','Anne-of-Green-Gables','A-Christmas-Carol','The-Wind-in-the-Willows','Pride-and-Prejudice','Emma'].includes(b.id)],['short','A short read',b=>b.w<40000],['any','Anything at all',b=>true]];
let lastMood='any',lastPick=null;
function surprise(){openSheetHTML(`<h4>Surprise me</h4><p class="muted" style="margin-top:0">What are you in the mood for?</p><div class="seg" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${MOODS.map(([k,n])=>`<button data-mood="${k}">${n}</button>`).join('')}</div>`);sheet.onclick=e=>{const m=e.target.closest('[data-mood]');if(m){lastMood=m.dataset.mood;pickSurprise()}}}
function pickSurprise(){const f=MOODS.find(m=>m[0]===lastMood)[2];let pool=visible().filter(b=>f(b)&&status(b.id)!=='done');const fresh=pool.filter(b=>prog(b.id)<0.002&&b.id!==lastPick);if(fresh.length)pool=fresh;if(!pool.length){toast('You have read everything in that mood!');return}const b=pool[Math.floor(Math.random()*pool.length)];lastPick=b.id;
 openSheetHTML(`<div class="sh"><div>${coverHTML(b)}</div><div><div class="muted" style="font-size:13px">Your surprise</div><h3>${esc(b.t)}</h3><div class="by">${esc(b.a)}</div><div class="facts"><span>${esc(b.g)}</span><span>about ${hrs(b.w)}</span></div><p style="margin:0">${esc(b.b)}</p></div></div><div class="acts"><button class="btn" data-read="${esc(b.id)}">Read it</button><button class="btn ghost" id="sAgain">Another one</button><button class="btn ghost" id="sMood">Change mood</button></div>`);
 sheet.onclick=e=>{if(e.target.closest('#sAgain'))pickSurprise();else if(e.target.closest('#sMood'))surprise()}}
const FEAT=[['The-Count-of-Monte-Cristo','Betrayed, buried alive, and back for revenge.'],['Dracula','There are darknesses in life, and there are lights.'],['The-Adventures-of-Sherlock-Holmes','The world’s greatest detective. Twelve impossible cases.'],['The-Art-of-War','Win the battle before you ever fight it.'],['Frankenstein','He gave it life. Then he ran from what he made.'],['Moby-Dick--or-The-Whale','One captain. One white whale. No turning back.'],['Pride-and-Prejudice','First impressions are almost always wrong.'],['Meditations','The private notes of an emperor on staying steady.'],['The-War-of-the-Worlds','No one would have believed it. Then the cylinders fell.'],['Treasure-Island','Fifteen men on a dead man’s chest.'],['Hamlet-Prince-of-Denmark','To be, or not to be.'],['The-Picture-of-Dorian-Gray','Stay young forever. The painting pays the price.'],['Les-Mis-rables','One man’s long road from convict to saint.'],['The-Time-Machine','He travelled to the year 802,701. He did not like what he found.'],['Jane-Eyre','Reader, she will not be anyone’s bird.']];
const KFEAT=[['Alice-s-Adventures-in-Wonderland','Down the rabbit hole, where nothing makes sense.'],['Peter-Pan','Second star to the right, and straight on till morning.'],['The-Wonderful-Wizard-of-Oz','Follow the yellow brick road.'],['Treasure-Island','A map, a parrot, and buried gold.'],['The-Jungle-Book','Raised by wolves, taught by a bear.']];
let featT=0,featI=0;
function renderHome(){const wk=Math.floor(Date.now()/(864e5*3));const pool=(S.kids?KFEAT:FEAT).filter(f=>byId[f[0]]);const feats=[];for(let k=0;k<Math.min(5,pool.length);k++)feats.push(pool[(wk+k*3)%pool.length]);
 const uniq=[...new Map(feats.map(f=>[f[0],f])).values()];
 $('ftrack').innerHTML=uniq.map(([id,tag],k)=>{const b=byId[id],f=prog(id);return `<div class="fslide" data-k="${k}"><div class="art">${artHTML(b,1000,420)}</div><div class="fbody"><div class="lbl">${k?'Featured book':'Book of the week'}</div><h2>${esc(b.t)}</h2><div class="by">${esc(b.a)}</div><p>${esc(tag)}</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" data-open="${esc(id)}" style="color:#f1d59c;border-color:#d9a35a;background:rgba(0,0,0,.25)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-5a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h5z"/></svg>${f>.002?'Continue · '+Math.round(f*100)+'%':'Start reading'} →</button><button class="btn ghost" data-sheet="${esc(id)}" style="color:#e9dcc3;border-color:rgba(233,220,195,.4);background:rgba(0,0,0,.25)">Details</button></div></div></div>`}).join('');
 $('fdots').innerHTML=uniq.map((_,k)=>`<button aria-label="Show featured book ${k+1}" data-fd="${k}" aria-current="${k===0}"></button>`).join('');featI=0;
 clearInterval(featT);featT=setInterval(()=>{if(document.visibilityState!=='visible'||view!=='home'||book)return;if(Date.now()-lastAct<8000)return;featGo((featI+1)%uniq.length)},7000);
 const all=visible(),seenSort=(a,b)=>store.get('seen:'+b.id,0)-store.get('seen:'+a.id,0);
 const lastId=store.get('last',null),last=getMeta(lastId);let H='';
 if(last&&(!S.kids||last.k)){const f=prog(lastId),c=book?null:null,pos=store.get('pos:'+lastId,{}),chap=(()=>{const d=cache[lastId];if(!d||!d.toc.length)return '';let n=0;for(const t of d.toc)if(t[1]<=(pos.i||0))n++;return n?`Chapter ${n} · `:''})();
  H+=`<div class="rowhead"><h3>Continue reading</h3><a href="#shelf">See all →</a></div><button class="contcard" data-open="${esc(lastId)}"><span class="cv">${coverHTML(last)}</span><span style="flex:1;min-width:0"><h4>${esc(last.t)}</h4><span class="by">${esc(last.a||'Your file')}</span><div class="meta2">${chap}${Math.round(f*100)}%</div><div class="bar2"><span style="width:${(f*100).toFixed(1)}%"></span></div></span><span class="play" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span></button>`}
 const mine=[...all,...(S.kids?[]:imports())].filter(b=>b.id!==lastId&&(status(b.id)==='want'||status(b.id)==='reading'||prog(b.id)>.002)&&status(b.id)!=='done').sort(seenSort);
 const row=(t,l,more)=>l.length?`<div class="rowhead"><h3>${t}</h3>${more?`<a href="${more}">See all →</a>`:''}</div><div class="row">${l.map(card).join('')}</div>`:'';
 if(mine.length)H+=row('Your library',mine.slice(0,14),'#shelf');
 if(!S.kids){const c=challenges().list[0];H+=`<a class="chal" href="#stats" style="margin-top:26px"><span style="width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--acc) 22%,transparent);color:var(--gold)"><span style="width:24px;height:24px;display:block">${sym('helmet',1.7)}</span></span><span style="flex:1"><b style="font:600 21px var(--tf)">${esc(c.t)}</b><span class="muted" style="display:block;font-size:14px">${esc(c.d)} · ${c.unit==='hours'?Math.floor(c.have*10)/10:Math.min(c.have,c.need)} of ${c.need} ${c.unit}</span><span class="pct" style="display:block;height:5px;max-width:320px"><span style="width:${Math.min(100,c.have/c.need*100)}%"></span></span></span><span style="color:var(--acc)">→</span></a>`}
 const started=Object.keys(ST.started),gw={};for(const id of started){const g=byId[id]?.g;if(g)gw[g]=(gw[g]||0)+1}
 const day=Math.floor(Date.now()/864e5),shuffle=l=>l.map(b=>[((b.w*7+day*13+b.y)%97),b]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 let rec=all.filter(b=>!ST.started[b.id]&&status(b.id)!=='done');if(started.length)rec=rec.filter(b=>gw[b.g]).sort((a,b)=>(gw[b.g]||0)-(gw[a.g]||0));rec=started.length?rec.slice(0,30):rec.filter(b=>POP.includes(b.id));
 H+=row(started.length?'Recommended for you':'Great places to start',shuffle(rec).slice(0,14),'#library');
 const GROWS=S.kids?[["Children's",'Stories for tonight',b=>b.k]]:[['Mystery','Mysteries and detectives',b=>b.g==='Mystery'],['Horror','Horror for dark nights',b=>b.g==='Horror'],['Adventure','Great adventures',b=>b.g==='Adventure'],['short','Short reads, under 3 hours',b=>b.w<45000],['Poetry & Plays','Shakespeare, poetry and plays',b=>b.g==='Poetry & Plays'],['wisdom','Wisdom, faith and big ideas',b=>['Philosophy','Faith','Self-help','History & Ideas'].includes(b.g)],['Sci-fi','Strange new worlds',b=>b.g==='Sci-fi'],['Romance','Love stories',b=>b.g==='Romance'],["Children's","Children's classics",b=>b.g==="Children's"],['Classics','The great novels',b=>b.g==='Classics']];
 for(const [k,t,f] of GROWS)H+=row(t,shuffle(all.filter(f)).slice(0,14),'#library-'+encodeURIComponent(k));
 const q=dailyQuote(),qb=quoteBook(q);H=`<div class="homequote"><div class="ql">Line of the day</div><div class="qt">“${esc(q[0])}”</div><div class="qs">— ${esc(q[1])}${qb?` · <button class="qlink" data-sheet="${esc(qb.id)}">Read the book</button>`:''}</div></div>`+H;
 $('homeRows').innerHTML=H}
function featGo(k){const tr=$('ftrack'),sl=tr.children[k];if(!sl)return;featI=k;tr.scrollTo({left:sl.offsetLeft,behavior:'smooth'});for(const d of $('fdots').children)d.setAttribute('aria-current',d.dataset.fd==k)}
$('fdots').addEventListener('click',e=>{const d=e.target.closest('[data-fd]');if(d){act();featGo(+d.dataset.fd)}});
$('ftrack').addEventListener('scroll',()=>{const tr=$('ftrack'),k=Math.round(tr.scrollLeft/tr.clientWidth);if(k!==featI){featI=k;for(const d of $('fdots').children)d.setAttribute('aria-current',d.dataset.fd==k)}},{passive:true});
document.addEventListener('click',e=>{const s=e.target.closest('[data-sheet]');if(s)openBookSheet(s.dataset.sheet)});
$('hq').addEventListener('keydown',e=>{if(e.key==='Enter'){$('q').value=$('hq').value;location.hash='#library'}});
$('hq').addEventListener('input',()=>{$('q').value=$('hq').value});

function card(b){const f=prog(b.id),st=status(b.id);return `<button class="book" data-id="${esc(b.id)}">${coverHTML(b)}<div class="meta">${esc(b.imp?'Your file':b.a)} · ${hrs(b.w)}</div>${f>0.002?`<div class="pct"><span style="width:${(f*100).toFixed(1)}%"></span></div>`:''}${st==='done'?'<span class="tag">Finished ✓</span>':st==='want'?'<span class="tag">Want to read</span>':''}</button>`}
$('q').addEventListener('input',renderGrid);$('sort').addEventListener('change',renderGrid);
$('chips').addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;gsel=c.dataset.g;renderChips();renderGrid()});
const getMeta=id=>id&&(byId[id]||imports().find(x=>x.id===id));

/* ============ book sheet ============ */
const veil=$('veil'),sheet=$('sheet');
function openSheetHTML(h){sheet.innerHTML=h;veil.classList.add('on');setTimeout(()=>{const f=sheet.querySelector('[autofocus],button');f&&f.focus({preventScroll:true});sheet.scrollTop=0},30)}
const closeSheet=()=>{veil.classList.remove('on');sheet.onclick=null};
veil.addEventListener('click',e=>{if(e.target===veil||e.target.closest('[data-close]'))closeSheet()});
function openBookSheet(id){const b=getMeta(id);if(!b)return;const f=prog(id),st=status(id);
 openSheetHTML(`<div class="sh"><div>${coverHTML(b)}</div><div><h3>${esc(b.t)}</h3><div class="by">${esc(b.a||'')}</div><div class="facts">${b.imp?`<span>${esc(b.type.toUpperCase())} file</span>${b.pages?`<span>${b.pages} pages</span>`:''}`:`<span>${yr(b.y)}</span><span>${esc(b.g)}</span>`}<span>${Math.round(b.w/1000)}k words</span><span>about ${hrs(b.w)}</span>${b.ch?`<span>${b.ch} chapters</span>`:''}</div><p style="margin:0">${esc(b.b||'Your own file. It stays on this device only.')}</p></div></div>
 <div class="acts"><button class="btn" data-read="${esc(id)}" autofocus>${f>0.002?'Continue · '+Math.round(f*100)+'%':'Start reading'}</button>${f>0.002?`<button class="btn ghost" data-restart="${esc(id)}">From the beginning</button>`:''}</div>
 <div style="margin-top:16px"><div class="muted" style="font-size:13px;margin-bottom:6px">On my shelf</div><div class="seg" id="stseg">${[['want','Want to read'],['reading','Reading'],['done','Finished']].map(([k,n])=>`<button data-st="${k}" aria-pressed="${st===k}">${n}</button>`).join('')}</div></div>
 <div class="acts">${b.imp?`<button class="btn ghost sm" data-delimp="${esc(id)}">Remove file from this device</button>`:''}<button class="btn ghost sm" data-close>Close</button></div>`)}
sheet.addEventListener('click',e=>{const r=e.target.closest('[data-read]');if(r){closeSheet();openBook(r.dataset.read);return}
 const s=e.target.closest('[data-restart]');if(s){closeSheet();store.set('pos:'+s.dataset.restart,{i:0,f:0});openBook(s.dataset.restart);return}
 const t=e.target.closest('[data-st]');if(t){const id=sheet.querySelector('[data-read]').dataset.read,cur=status(id),v=t.dataset.st===cur?'':t.dataset.st;setStatus(id,v);if(v==='done')markFinished(id,false);for(const x of $('stseg').children)x.setAttribute('aria-pressed',x.dataset.st===v);refreshAll();return}
 const d=e.target.closest('[data-delimp]');if(d){removeImport(d.dataset.delimp);closeSheet()}});
document.addEventListener('click',e=>{const b=e.target.closest('.book,.spine');if(b&&!e.target.closest('.sheet')){openBookSheet(b.dataset.id);return}const o=e.target.closest('[data-open]');if(o){openBook(o.dataset.open)}});
function markFinished(id,celebrate=true){if(!ST.finished[id]){ST.finished[id]=today();saveST()}setStatus(id,'done');if(celebrate)toast('Finished “'+(getMeta(id)?.t||'book')+'”! Well done.');checkBadges()}

/* ============ views ============ */
let view='library';
function route(){let h=location.hash.slice(1);if(h.startsWith('library-')){const g=decodeURIComponent(h.slice(8));if(g==='short'){$('sort').value='short';gsel='All'}else if(g==='wisdom'){gsel='Philosophy'}else{gsel=GENRES.includes(g)?g:'All';$('sort').value='pop'}history.replaceState(null,'','#library');h='library'}if(h.startsWith('read-')){const b=CAT.find(x=>slug(x.id)===h.slice(5));if(b&&!book)openBook(b.id);return}
 view=NAV.some(n=>n[0]===h)?h:'home';if(book)closeBook(true);if(view!=='home')clearInterval(featT);
 for(const v of document.querySelectorAll('.view'))v.hidden=v.id!=='v-'+view;
 for(const a of document.querySelectorAll('#snav a,#bnav a')){if(a.dataset.v===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 renderView();window.scrollTo(0,0)}
const slug=id=>id.toLowerCase().replace(/[^a-z0-9]+/g,'-');
function renderView(){$('sidequote').innerHTML=(q=>{const b=quoteBook(q);return `“${esc(q[0])}”<small>— ${b?`<button class="qlink" data-sheet="${esc(b.id)}">${esc(q[1])}</button>`:esc(q[1])}</small>`})(dailyQuote());if(view==='home')renderHome();else if(view==='library'){$('libsub').textContent=S.kids?'Stories for young readers, complete and free.':`${visible().length} classics, complete and unabridged, plus any book you bring yourself.`;renderChips();renderGrid()}else if(view==='shelf')renderShelf();else if(view==='words')renderWords();else if(view==='stats')renderStats();else if(view==='settings')renderSettings()}
function refreshAll(){renderView()}
window.addEventListener('hashchange',route);

function renderShelf(){const all=[...visible(),...(S.kids?[]:imports())];
 const reading=all.filter(b=>status(b.id)!=='done'&&status(b.id)!=='want'&&(status(b.id)==='reading'||prog(b.id)>0.002)).sort((a,b)=>(store.get('seen:'+b.id,0))-(store.get('seen:'+a.id,0)));
 const want=all.filter(b=>status(b.id)==='want'),done=all.filter(b=>status(b.id)==='done'),mine=S.kids?[]:imports();
 const sec=(t,l,e)=>`<div class="sec"><h3>${t} <span class="muted" style="font-size:18px">${l.length}</span></h3>${l.length?`<div class="grid">${l.map(card).join('')}</div>`:`<p class="muted">${e}</p>`}</div>`;
 $('v-shelf').innerHTML=`<h2 style="font-size:40px">My Shelf</h2>`+sec('Reading now',reading,'Open any book and it shows up here.')+sec('Want to read',want,'Tap a book, then “Want to read” to save it for later.')+sec('Finished',done,'Books you finish land here.')+(S.kids?'':sec('Your files',mine,'Open your own PDF, EPUB or text file from the Library and read it with all the same tools.'))}

/* ============ vocabulary ============ */
const vocab=()=>store.get('vocab',[]);
function renderWords(){const v=vocab();const due=v.filter(x=>(x.due||0)<=Date.now());
 $('v-words').innerHTML=`<h2 style="font-size:40px">Words</h2><p class="muted">Every word you look up while reading can be saved here, with the line you found it in. Review them as flashcards.</p>
 <div class="row" style="display:flex;gap:10px;flex-wrap:wrap;margin:14px 0"><button class="btn" id="revBtn" ${v.length?'':'disabled'}>Review ${due.length?due.length+' due':'all'} ${v.length?'':'(save words first)'}</button></div>
 ${v.length?`<div style="display:grid;gap:10px">${v.map((x,i)=>`<div style="background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px"><div style="display:flex;gap:8px;align-items:baseline"><h3 style="font-size:24px;flex:1">${esc(x.w)}</h3><span class="muted" style="font-size:12px">${'★'.repeat(x.box||0)}${'☆'.repeat(5-(x.box||0))}</span><button class="btn ghost sm" data-delw="${i}" aria-label="Remove ${esc(x.w)}">Remove</button></div><div>${x.d.slice(0,2).map(d=>`<i class="muted">${esc(d[0])}</i> ${esc(d[1])}`).join('<br>')}</div>${x.ctx?`<div class="muted" style="font-style:italic;margin-top:6px;font-size:14px">“${esc(x.ctx)}” — ${esc(x.bt||'')}</div>`:''}</div>`).join('')}</div>`:'<p class="empty">No words yet. While reading, select a word and tap “Define”.</p>'}`}
$('v-words').addEventListener('click',e=>{const d=e.target.closest('[data-delw]');if(d){const v=vocab();v.splice(+d.dataset.delw,1);store.set('vocab',v);renderWords();return}if(e.target.closest('#revBtn'))review()});
function review(){let v=vocab();let q=v.map((x,i)=>i).filter(i=>(v[i].due||0)<=Date.now());if(!q.length)q=v.map((x,i)=>i);q.sort(()=>Math.random()-.5);let k=0,flip=false;
 const show=()=>{if(k>=q.length){openSheetHTML(`<h4>All done</h4><p>You reviewed ${q.length} word${q.length>1?'s':''}. Come back tomorrow for the next round.</p><button class="btn" data-close>Close</button>`);renderWords();return}const x=v[q[k]];
  openSheetHTML(`<div class="muted" style="font-size:13px">Card ${k+1} of ${q.length}</div><div style="text-align:center;padding:26px 0"><h3 style="font-size:44px">${esc(x.w)}</h3>${flip?`<div style="margin-top:14px;text-align:left">${x.d.map(d=>`<p style="margin:6px 0"><i class="muted">${esc(d[0])}</i> ${esc(d[1])}</p>`).join('')}${x.ctx?`<p class="muted" style="font-style:italic">“${esc(x.ctx)}”</p>`:''}</div>`:'<p class="muted">Do you know what it means?</p>'}</div>
  <div class="acts">${flip?'<button class="btn ghost" data-rv="again">Again</button><button class="btn" data-rv="good">Got it</button>':'<button class="btn" data-rv="flip" autofocus>Show meaning</button>'}<button class="btn ghost" data-close>Stop</button></div>`)};
 sheet.onclick=e=>{const b=e.target.closest('[data-rv]');if(!b)return;if(b.dataset.rv==='flip'){flip=true;show();return}const x=v[q[k]];x.box=b.dataset.rv==='good'?Math.min(5,(x.box||0)+1):0;x.due=Date.now()+[0,1,3,7,14,30][x.box]*864e5;store.set('vocab',v);k++;flip=false;show()};
 show()}

/* ============ stats view ============ */
function renderStats(){const s=streak(),best=bestStreak(),tot=totalSec(),fin=Object.keys(ST.finished),y=new Date().getFullYear(),finY=fin.filter(id=>ST.finished[id].startsWith(String(y))).length,got=store.get('badges',{});
 const days=[];const d=new Date();d.setDate(d.getDate()-27);for(let i=0;i<28;i++){days.push([dayKey(d),ST.days[dayKey(d)]||0,d.getDay()]);d.setDate(d.getDate()+1)}const mx=Math.max(600,...days.map(x=>x[1]));
 const big=(n,l)=>`<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px"><div style="font:600 40px/1 var(--tf)">${n}</div><div class="muted" style="font-size:14px;margin-top:4px">${l}</div></div>`;
 $('v-stats').innerHTML=`<h2 style="font-size:40px">${s?`${s}-day reading streak 🔥`:'Start a reading streak today'}</h2><p class="muted">A day counts when you read for at least a minute. Best streak: ${best} day${best===1?'':'s'}.</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:16px">${big(fmtT(tot/60),'time spent reading')}${big(Math.round(ST.words/275).toLocaleString(),'pages read (about)')}${big(fin.length,'books finished')}${big(vocab().length,'words saved')}</div>
 <div class="sec"><h3>${new Date().toLocaleString('en',{month:'long'})} challenges</h3><p class="muted" style="margin-top:0">New challenges every month. Each one you complete counts toward the Challenger and Champion badges.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">${challenges().list.map(x=>{const done=x.have>=x.need,p=Math.min(100,x.have/x.need*100);return `<div style="background:var(--card);border:1px solid ${done?'var(--acc)':'var(--line)'};border-radius:14px;padding:14px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font:600 22px var(--tf)">${esc(x.t)}</b><span>${done?'🏆':''}</span></div><div class="muted" style="font-size:14px">${esc(x.d)}</div><div class="pct" style="height:8px;margin-top:10px"><span style="width:${p}%"></span></div><div class="muted" style="font-size:13px;margin-top:4px">${x.unit==='hours'?(Math.floor(x.have*10)/10):Math.min(x.have,x.need)} of ${x.need} ${x.unit}</div></div>`}).join('')}</div></div>
 <div class="sec"><h3>Last 4 weeks</h3><div style="display:flex;gap:4px;align-items:flex-end;height:120px;margin-top:10px">${days.map(x=>`<div title="${x[0]}: ${fmtT(x[1]/60)}" style="flex:1;height:${Math.max(3,x[1]/mx*100)}%;background:${x[1]>=60?'var(--acc)':'var(--line)'};border-radius:3px 3px 0 0"></div>`).join('')}</div><div class="muted" style="display:flex;justify-content:space-between;font-size:12px;margin-top:4px"><span>4 weeks ago</span><span>Today</span></div></div>
 <div class="sec"><h3>${y} reading goal</h3><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px"><span style="font:600 30px var(--tf)">${finY} of ${S.goal} books</span><div class="pct" style="flex:1 1 200px;height:10px;margin:0"><span style="width:${Math.min(100,finY/S.goal*100)}%"></span></div><label class="muted" style="font-size:14px">Goal <input id="goalIn" type="number" min="1" max="365" value="${S.goal}" style="width:90px;display:inline-block"></label></div></div>
 <div class="sec"><h3>Badges <span class="muted" style="font-size:18px">${Object.keys(got).length} of ${BADGES.length}</span></h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-top:10px">${BADGES.map(b=>`<div style="background:var(--card);border:1px solid ${got[b[0]]?'var(--acc)':'var(--line)'};border-radius:14px;padding:14px;text-align:center;${got[b[0]]?'':'opacity:.55'}"><div style="width:54px;height:54px;margin:auto;border-radius:50%;display:grid;place-items:center;background:${got[b[0]]?'var(--acc)':'var(--line)'};color:${got[b[0]]?'var(--onacc)':'var(--soft)'}"><span style="width:28px;height:28px;display:block">${sym(b[4],1.8)}</span></div><div style="font-weight:600;margin-top:8px">${esc(b[1])}</div><div class="muted" style="font-size:13px">${got[b[0]]?'Earned '+got[b[0]]:esc(b[2])}</div></div>`).join('')}</div></div>`;
 $('goalIn').addEventListener('change',e=>{S.goal=Math.max(1,+e.target.value||12);saveS();renderStats()})}

/* ============ settings view ============ */
function themeSwatch(k,t){return `<button data-th="${k}" aria-pressed="${S.theme===k}" style="text-align:left;padding:0;overflow:hidden;border-radius:12px;border:2px solid ${S.theme===k?'var(--acc)':'var(--line)'};background:${t.bg};color:${t.ink}"><div style="height:46px;background:linear-gradient(90deg,${t.hall3},${t.hall1});display:flex;align-items:flex-end;gap:3px;padding:0 10px">${[t.acc,t.acc2,t.gold,t.board].map((c,i)=>`<i style="width:12px;height:${24+i*5}px;background:${c};display:block;border-radius:2px 2px 0 0"></i>`).join('')}</div><div style="padding:8px 10px;font-family:${FONTS[t.tf]};font-size:19px;font-weight:600">${esc(t.n)}</div></button>`}
function renderSettings(){const c=S.custom,fsel=(id,v)=>`<select id="${id}">${Object.keys(FONTS).map(f=>`<option ${f===v?'selected':''}>${esc(f)}</option>`).join('')}</select>`,col=(k,l)=>`<label style="display:flex;align-items:center;gap:8px;font-size:14px"><input type="color" data-cc="${k}" value="${c[k]}" style="width:44px;height:44px;border:0;background:none;padding:0"> ${l}</label>`;
 $('v-settings').innerHTML=`<h2 style="font-size:40px">Settings</h2>
 <div class="sec"><h3>Theme</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-top:10px">${Object.entries(THEMES).map(([k,t])=>themeSwatch(k,t)).join('')}${themeSwatch('custom',customTheme(c))}</div></div>
 <div class="sec"><h3>Theme builder</h3><p class="muted" style="margin-top:0">Mix your own colours and fonts. Changes apply as you go and are saved as “My theme”.</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px">${col('bg','Background')}${col('ink','Text')}${col('acc','Accent')}${col('acc2','Second accent')}${col('hall','Shelf and header')}${col('gold','Gold details')}</div>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:12px"><label><span class="muted" style="font-size:13px">Title font</span>${fsel('ctf',c.tf)}</label><label><span class="muted" style="font-size:13px">Body font</span>${fsel('cbf',c.bf)}</label></div></div>
 <div class="sec"><h3>Reading</h3><div style="display:grid;gap:14px;margin-top:8px;max-width:640px">
  <div><div class="muted" style="font-size:13px;margin-bottom:6px">How pages move</div><div class="seg" id="modeSeg"><button data-m="pages" aria-pressed="${S.mode==='pages'}">Turn pages</button><button data-m="scroll" aria-pressed="${S.mode==='scroll'}">Scroll</button></div></div>
  ${[['bionic','Easy reading (bold word starts)'],['awake','Keep the screen on while reading'],['spread','Two pages side by side on wide screens'],['volKeys','Volume buttons turn pages (Android app)']].map(([k,n])=>`<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-tog="${k}" ${S[k]?'checked':''} style="width:22px;height:22px;accent-color:var(--acc)"> ${n}</label>`).join('')}
  <div><div class="muted" style="font-size:13px;margin-bottom:6px">Your reading speed (used for “time left”): ${S.wpm} words per minute</div><input type="range" id="wpmIn" min="120" max="500" step="10" value="${S.wpm}" style="width:100%;accent-color:var(--acc)"></div></div></div>
 <div class="sec"><h3>Kids mode</h3><p class="muted" style="margin-top:0">Shows only children's books, with bigger text. A 4-digit PIN is needed to turn it off.</p><button class="btn ${S.kids?'':'ghost'}" id="kidsBtn">${S.kids?'Turn off kids mode':'Turn on kids mode'}</button></div>
 <div class="sec"><h3>Backup</h3><p class="muted" style="margin-top:0">Your progress, highlights, words and badges live on this device. Copy a backup code to move them to another phone or keep them safe. Your own files are not included.</p><div class="row" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" id="bkCopy">Copy backup code</button><button class="btn ghost" id="bkLoad">Restore from a code</button></div></div>
 <div class="sec"><h3>About</h3><div style="display:flex;gap:16px;align-items:center;margin:8px 0 12px"><img src="brand.svg" alt="" width="64" height="64"><div><b style="font:600 22px var(--tf);letter-spacing:.12em">BLACK RABBIT</b><div class="muted" style="font-size:14px">The Reading Room · version 3</div></div></div><p class="muted" style="margin-top:0">© 2026 Black Rabbit. All rights reserved. The Reading Room app, its design, cover art and code are owned by Black Rabbit.</p><p class="muted">The ${CAT.length} built-in books are in the public domain. Dictionary definitions from WordNet 3.1, © Princeton University. PDF reading uses PDF.js (Apache License 2.0) and EPUB reading uses JSZip (MIT License). Fonts are used under the SIL Open Font License.</p></div>`}
$('v-settings').addEventListener('click',e=>{const th=e.target.closest('[data-th]');if(th){S.theme=th.dataset.th;saveS();applyTheme();renderSettings();return}
 const m=e.target.closest('[data-m]');if(m){S.mode=m.dataset.m;saveS();renderSettings();return}
 if(e.target.closest('#kidsBtn'))toggleKids();
 if(e.target.closest('#bkCopy')){const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('rr:')&&k!=='rr:imports')o[k]=localStorage.getItem(k)}const code=btoa(unescape(encodeURIComponent(JSON.stringify(o))));copyText(code,'Backup code copied. Paste it somewhere safe.')}
 if(e.target.closest('#bkLoad')){openSheetHTML(`<h4>Restore from a backup code</h4><p class="muted">This replaces the progress on this device.</p><textarea id="bkTxt" rows="5" placeholder="Paste your backup code"></textarea><div class="acts"><button class="btn" id="bkGo">Restore</button><button class="btn ghost" data-close>Cancel</button></div>`);
  $('bkGo').onclick=()=>{try{const o=JSON.parse(decodeURIComponent(escape(atob($('bkTxt').value.trim()))));for(const k in o)if(k.startsWith('rr:'))localStorage.setItem(k,o[k]);toast('Restored. Reloading…');setTimeout(()=>location.reload(),700)}catch(err){toast('That code did not work. Check you copied all of it.')}}}});
$('v-settings').addEventListener('input',e=>{const cc=e.target.dataset.cc;if(cc){S.custom[cc]=e.target.value;S.theme='custom';saveS();applyTheme();return}
 if(e.target.id==='ctf'||e.target.id==='cbf'){S.custom[e.target.id==='ctf'?'tf':'bf']=e.target.value;S.theme='custom';saveS();applyTheme();renderSettings();return}
 if(e.target.id==='wpmIn'){S.wpm=+e.target.value;saveS();e.target.previousElementSibling.textContent=`Your reading speed (used for “time left”): ${S.wpm} words per minute`}});
$('v-settings').addEventListener('change',e=>{if(e.target.dataset.cc)renderSettings();const tg=e.target.dataset.tog;if(tg){S[tg]=e.target.checked;saveS();toast('Saved')}});
function copyText(t,msg){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast(msg||'Copied'),()=>{openSheetHTML(`<h4>Copy this</h4><textarea rows="8" readonly>${esc(t)}</textarea><div class="acts"><button class="btn" data-close>Done</button></div>`);setTimeout(()=>{const a=sheet.querySelector('textarea');a.focus();a.select()},50)})}
function toggleKids(){if(!S.kids){openSheetHTML(`<h4>Turn on kids mode</h4><p>Choose a 4-digit PIN. You will need it to turn kids mode off.</p><input id="pin1" type="password" inputmode="numeric" maxlength="4" placeholder="PIN" autofocus><div class="acts"><button class="btn" id="pinGo">Turn on</button><button class="btn ghost" data-close>Cancel</button></div>`);
  $('pinGo').onclick=()=>{const p=$('pin1').value;if(!/^\d{4}$/.test(p)){toast('Use exactly 4 numbers');return}S.kids=true;S.pin=p;saveS();closeSheet();applyKids();toast('Kids mode is on')}}
 else{openSheetHTML(`<h4>Turn off kids mode</h4><input id="pin2" type="password" inputmode="numeric" maxlength="4" placeholder="Enter PIN" autofocus><div class="acts"><button class="btn" id="pinOff">Turn off</button><button class="btn ghost" data-close>Cancel</button></div>`);
  $('pinOff').onclick=()=>{if($('pin2').value===S.pin){S.kids=false;saveS();closeSheet();applyKids();toast('Kids mode is off')}else toast('Wrong PIN')}}}
function applyKids(){$('kidsbadge').hidden=$('kidsbadge2').hidden=!S.kids;gsel='All';applyTheme();renderView()}

/* ============ reader core ============ */
const cache={};let cur=null,meta=null,book=null,lo=0,hi=0,curI=0,pageN=0,paged=false,pdfOrig=false;
const reader=$('reader'),pageEl=$('page'),textEl=$('text');
async function fetchJSON(url,onp){const res=await fetch(url);if(!res.ok)throw new Error(res.status);const rd=res.body&&res.body.getReader?res.body.getReader():null;if(!rd)return res.json();const parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;parts.push(value);onp&&onp(n)}const all=new Uint8Array(n);let o=0;for(const p of parts){all.set(p,o);o+=p.length}return JSON.parse(new TextDecoder().decode(all))}
function prepBook(d){d.tocAt=new Set(d.toc.map(t=>t[1]));d.wc=new Uint32Array(d.p.length+1);for(let i=0;i<d.p.length;i++){const x=d.p[i];d.wc[i+1]=d.wc[i]+(typeof x==='string'?x:x.h).split(/\s+/).length}return d}
async function loadBook(id){if(cache[id])return cache[id];let d;
 if(id.startsWith('imp:')){const r=await idb.get(id);if(!r)throw new Error('missing');d=r.data;d.file=r.file}
 else d=await fetchJSON('books/'+encodeURIComponent(id)+'.json',n=>{const l=textEl.querySelector('.loading');if(l)l.textContent='Taking it off the shelf… '+Math.round(n/1024)+' KB'});
 return cache[id]=prepBook(d)}
const HL=()=>store.get('hl:'+cur,[]);
let hlByPara={};function indexHL(){hlByPara={};for(const h of HL())(hlByPara[h.i]||(hlByPara[h.i]=[])).push(h)}
function addT(el,str){if(!S.bionic||!str){el.append(str);return}const parts=str.split(/([A-Za-zÀ-ÿ’']+)/);for(let k=0;k<parts.length;k++){const w=parts[k];if(k%2&&w.length>1){const n=Math.ceil(w.length*.45),b=document.createElement('b');b.textContent=w.slice(0,n);el.append(b,w.slice(n))}else if(w)el.append(w)}}
function para(i){const x=book.p[i];let el;
 if(typeof x==='string'){el=document.createElement('p');if(x.includes('\n'))el.className='v';const hs=hlByPara[i];
  if(hs&&hs.length){let pos=0;for(const h of [...hs].sort((a,b)=>a.s-b.s)){if(h.s<pos)continue;addT(el,x.slice(pos,h.s));const m=document.createElement('mark');m.className=h.c+(h.note?' n':'');m.dataset.h=h.id;addT(m,x.slice(h.s,h.e));el.append(m);pos=h.e}addT(el,x.slice(pos))}else addT(el,x)}
 else if(book.tocAt.has(i)){el=document.createElement('h2');el.textContent=nice(x.h)}
 else{el=document.createElement('p');el.className='hd';el.textContent=x.h}
 el.dataset.i=i;return el}
function frag(a,b){const f=document.createDocumentFragment();for(let i=a;i<b;i++)f.appendChild(para(i));return f}
const chunkEnd=a=>{let w=0,i=a;while(i<book.p.length&&(w<9000||i-a<20)&&i-a<260){w+=book.wc[i+1]-book.wc[i];i++}return i};
const chunkStart=b=>{let w=0,i=b;while(i>0&&(w<9000||b-i<20)&&b-i<260){i--;w+=book.wc[i+1]-book.wc[i]}return i};
/* page geometry */
let PW=0,spread=false;
function setupPaged(){const w=pageEl.clientWidth,h=pageEl.clientHeight,mg={narrow:[14,24],normal:[20,40],wide:[30,64]}[S.margin]||[20,40],pad=w<600?mg[0]:mg[1];spread=S.spread&&w>=900&&w>h*1.1;const maxw=spread?Math.min(w,1500):Math.min(w,760);PW=maxw;textEl.style.width=maxw+'px';textEl.style.margin='0 auto';textEl.style.padding=`26px ${pad}px`;textEl.style.columnWidth=(spread?(maxw-4*pad)/2:maxw-2*pad)+'px';textEl.style.columnGap=(2*pad)+'px';pageEl.classList.toggle('spread',spread)}
function clearPagedStyles(){for(const k of ['width','margin','padding','columnWidth','columnGap'])textEl.style[k]=''}
const pageCount=()=>Math.max(1,Math.round(textEl.scrollWidth/PW));
function showPage(n){pageN=Math.max(0,Math.min(n,pageCount()-1));textEl.scrollLeft=pageN*PW;readPos()}
function renderAt(i,atEnd){i=Math.max(0,Math.min(i,book.p.length-1));indexHL();textEl.textContent='';
 if(paged){lo=atEnd?chunkStart(i+1):i;hi=atEnd?i+1:chunkEnd(i);textEl.appendChild(frag(lo,hi));setupPaged();
  if(atEnd)showPage(pageCount()-1);else{showPage(0)}}
 else{lo=Math.max(0,i-30);hi=chunkEnd(i);textEl.appendChild(frag(lo,hi));const el=textEl.querySelector(`[data-i="${i}"]`);pageEl.scrollTop=el?el.offsetTop-12:0;curI=i;afterMove()}}
function goTo(i,flash){if(paged&&i>=lo&&i<hi){const el=textEl.querySelector(`[data-i="${i}"]`);if(el){showPage(Math.floor((el.offsetLeft-0)/PW));flash&&flashEl(el);return}}renderAt(i);if(flash)setTimeout(()=>{const el=textEl.querySelector(`[data-i="${i}"]`);el&&flashEl(el)},60)}
const flashEl=el=>{el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')};
function nextPage(){if(!paged){pageEl.scrollBy({top:pageEl.clientHeight*.9,behavior:'smooth'});return}if(pageN<pageCount()-1)showPage(pageN+1);else if(hi<book.p.length){renderAt(hi)}else endOfBook()}
function prevPage(){if(!paged){pageEl.scrollBy({top:-pageEl.clientHeight*.9,behavior:'smooth'});return}if(pageN>0)showPage(pageN-1);else if(lo>0)renderAt(lo-1,true)}
function readPos(){if(!paged)return;const x0=pageN*PW+2;let best=null;for(const el of textEl.children){if(el.offsetLeft<=x0+ (PW*0.2))best=el;else if(el.offsetLeft>x0+PW)break}
 /* offsetLeft in columns ≈ column position */ if(best){curI=+best.dataset.i}afterMove()}
let lastI=-1;
function afterMove(){const n=book.p.length,f=n>1?curI/(n-1):0;$('rpct').textContent=Math.round(f*100)+'%';$('rslide').value=Math.round(f*1000);const c=chapterOf(curI);$('rch').textContent=c?nice(c[0]):'';
 const nx=book.toc.find(t=>t[1]>curI),endI=nx?nx[1]:n,wl=book.wc[endI]-book.wc[curI];$('rleft').textContent=fmtT(wl/S.wpm)+' left in '+(nx||c?'chapter':'book');
 if(lastI>=0&&curI>lastI&&curI-lastI<60){ST.words+=book.wc[curI]-book.wc[lastI];saveST()}lastI=curI;
 store.set('pos:'+cur,{i:curI,f});store.set('last',cur);store.set('seen:'+cur,Date.now());if(f>0.985&&status(cur)!=='done'&&!pdfOrig)setTimeout(()=>{if(book&&curI/(n-1)>0.985&&status(cur)!=='done')markFinished(cur)},1500)}
function endOfBook(){if(status(cur)!=='done')markFinished(cur);else toast('You have reached the end')}
function chapterOf(i){let c=null;for(const t of book.toc){if(t[1]<=i)c=t;else break}return c}
let tick=0;
pageEl.addEventListener('scroll',()=>{if(paged||pdfOrig||tick)return;tick=requestAnimationFrame(()=>{tick=0;if(!book)return;
 if(hi<book.p.length&&pageEl.scrollTop+pageEl.clientHeight>pageEl.scrollHeight-1600){const n=chunkEnd(hi);textEl.appendChild(frag(hi,n));hi=n}
 if(lo>0&&pageEl.scrollTop<1200){const n=chunkStart(lo),h0=pageEl.scrollHeight;textEl.insertBefore(frag(n,lo),textEl.firstChild);lo=n;pageEl.scrollTop+=pageEl.scrollHeight-h0}
 const r=pageEl.getBoundingClientRect();const el=document.elementFromPoint(r.left+r.width/2,r.top+30);const p=el&&el.closest('[data-i]');if(p){curI=+p.dataset.i;afterMove()}})},{passive:true});
let slideT;$('rslide').addEventListener('input',e=>{if(pdfOrig){const pg=Math.round(e.target.value/1000*(pdfDoc.numPages-1));$('rpct').textContent='Page '+(pg+1);clearTimeout(slideT);slideT=setTimeout(()=>pdfGoto(pg),150);return}
 const i=Math.round(e.target.value/1000*(book.p.length-1));$('rpct').textContent=Math.round(e.target.value/10)+'%';const c=chapterOf(i);$('rch').textContent=c?nice(c[0]):'';clearTimeout(slideT);slideT=setTimeout(()=>{lastI=-1;renderAt(i)},120)});
/* taps + swipes */
$('tzl').addEventListener('click',()=>{if(!window.getSelection().toString())prevPage()});
$('tzr').addEventListener('click',()=>{if(!window.getSelection().toString())nextPage()});
let sx=null,sy=0;pageEl.addEventListener('touchstart',e=>{if(e.touches.length===1){sx=e.touches[0].clientX;sy=e.touches[0].clientY}},{passive:true});
pageEl.addEventListener('touchend',e=>{if(sx==null||!paged)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;sx=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5&&!window.getSelection().toString()){dx<0?nextPage():prevPage()}},{passive:true});
document.addEventListener('keydown',e=>{if(!book||e.target.closest('input,textarea,select'))return;if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'){if(paged||e.key!==' '){e.preventDefault();nextPage()}}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();prevPage()}});
let rsT;window.addEventListener('resize',()=>{if(!book||!paged)return;clearTimeout(rsT);rsT=setTimeout(()=>renderAt(curI),200)});

async function openBook(id){const m=getMeta(id);if(!m){toast('That book is not on this device any more');return}
 stopSpeak();cur=id;meta=m;book=null;pdfOrig=false;textEl.classList.remove('pdfmode');lastI=-1;$('rttl').textContent=m.t;reader.classList.add('on');document.body.style.overflow='hidden';applyPage();
 textEl.innerHTML='<div class="loading">Taking it off the shelf…</div>';pageEl.className='page';clearPagedStyles();
 try{book=await loadBook(id)}catch(err){textEl.innerHTML='<div class="loading">This book could not be opened. Check your connection and try again.</div>';return}
 if(cur!==id)return;if(!ST.started[id]){ST.started[id]=today();saveST()}if(!status(id))setStatus(id,'reading');
 if(!id.startsWith('imp:'))history.replaceState(null,'','#read-'+slug(id));
 const p=store.get('pos:'+id,{i:0});
 if(book.scanned||(m.type==='pdf'&&store.get('pdfmode:'+id,book.scanned?'orig':'text')==='orig')){await openPdfOriginal(p.pg||0);return}
 setMode();renderAt(Math.min(p.i||0,book.p.length-1));keepAwake();if(window.RRNative)try{RRNative.setVolumeKeys(!!S.volKeys)}catch(e){};checkBadges()}
function setMode(){paged=S.mode==='pages';pageEl.className='page '+(paged?'paged':'scroll');if(auto.on)startAuto();$('tzl').hidden=$('tzr').hidden=!paged;textEl.scrollLeft=0}
function closeBook(fromRoute){stopSpeak();stopSound();stopAuto();releaseAwake();if(window.RRNative)try{RRNative.setVolumeKeys(false)}catch(e){};reader.classList.remove('on');$('drawer').classList.remove('on');hideSel();$('defbox').hidden=true;document.body.style.overflow='';book=null;cur=null;if(!fromRoute){if(location.hash.startsWith('#read-'))history.replaceState(null,'','#'+view);renderView()}}
$('rback').addEventListener('click',()=>closeBook());
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('defbox').hidden){$('defbox').hidden=true;return}if(veil.classList.contains('on')){closeSheet();return}if($('drawer').classList.contains('on')){$('drawer').classList.remove('on');return}if(book)closeBook()});

/* ============ drawer: chapters / search / notes / text ============ */
let tab='toc';
const TABS=[['text','Display'],['tools','Tools'],['toc','Chapters'],['find','Search'],['notes','Notes']];
function openDrawer(t){tab=t;renderDrawer();$('drawer').classList.add('on')}
$('rmenu').addEventListener('click',()=>book&&openDrawer(tab==='text'?'toc':tab));$('rdisp').addEventListener('click',()=>book&&openDrawer('text'));
$('dclose').addEventListener('click',()=>$('drawer').classList.remove('on'));
$('dtabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;renderDrawer()}});
let lastFind='';
function renderDrawer(){$('dtabs').innerHTML=TABS.map(([k,n])=>`<button data-t="${k}" aria-pressed="${tab===k}">${n}</button>`).join('');const L=$('dlist');
 if(tab==='toc'){if(pdfOrig){L.innerHTML=(book.toc.length?book.toc:[]).map(t=>`<button class="it" data-pg="${pageOfPara(t[1])}">${esc(nice(t[0]))}<small>Page ${pageOfPara(t[1])+1}</small></button>`).join('')||'<p class="dpad muted">This PDF has no chapter list. Use the slider to move between pages.</p>';return}
  const c=chapterOf(curI);L.innerHTML=book.toc.length?book.toc.map(t=>`<button class="it" data-go="${t[1]}" aria-current="${c===t}">${esc(nice(t[0]))}<small>${fmtT(((book.toc.find(x=>x[1]>t[1])||[0,book.p.length])[1]>t[1]?book.wc[(book.toc.find(x=>x[1]>t[1])||[0,book.p.length])[1]]-book.wc[t[1]]:0)/S.wpm)}</small></button>`).join(''):'<p class="dpad muted">This book has no chapter list. Use the slider at the bottom to move around.</p>';const a=L.querySelector('[aria-current=true]');a&&a.scrollIntoView({block:'center'})}
 else if(tab==='find'){L.innerHTML=`<div class="dpad"><input type="search" id="findIn" placeholder="Find a word or name" value="${esc(lastFind)}"></div><div id="findRes"></div>`;const fi=$('findIn');fi.focus();let ft;fi.addEventListener('input',()=>{clearTimeout(ft);ft=setTimeout(()=>doFind(fi.value),250)});if(lastFind)doFind(lastFind)}
 else if(tab==='tools'){const tg=(id,on,label,sub)=>`<label style="display:flex;gap:10px;align-items:flex-start;font-size:15px"><input type="checkbox" id="${id}" ${on?'checked':''} style="width:22px;height:22px;flex:none;accent-color:var(--acc);margin-top:2px"><span>${label}${sub?`<small class="muted" style="display:block;font-size:13px">${sub}</small>`:''}</span></label>`;
  L.innerHTML=`<div class="dpad">
  <div><label class="l">Auto-scroll</label><p class="muted" style="margin:0 0 8px;font-size:13px">${paged?'Pages turn by themselves.':'The page moves up slowly by itself.'} Read hands-free.</p><div class="seg"><button id="autoGo">${auto.on?'Stop auto-scroll':'Start auto-scroll'}</button></div><label class="l" style="margin-top:10px">Speed: <span id="asLbl">${S.autoSpeed}</span> of 10</label><input type="range" id="asIn" min="1" max="10" step="1" value="${S.autoSpeed}" style="width:100%;accent-color:var(--acc)"></div>
  <div><label class="l">Focus timer</label><p class="muted" style="margin:0 0 8px;font-size:13px">Read for a set time, then get a gentle reminder to rest your eyes for 5 minutes.</p><div class="seg">${focus?`<button id="focusStop">Stop timer (${fmtClock(focus.end-Date.now())} left)</button>`:[15,25,45,60].map(m=>`<button data-focus="${m}">${m} min</button>`).join('')}</div><p class="muted" style="font-size:13px;margin:6px 0 0">Focus sessions done: ${ST.focus||0}</p></div>
  ${tg('bionicT',S.bionic,'Easy reading','The first part of each word is in bold, so your eyes move faster. Helps with focus and dyslexia.')}
  ${tg('awakeT',S.awake,'Keep the screen on while reading',wakeOK?'':'Not available in this browser. It will work in the Android app.')}
  ${tg('spreadT',S.spread,'Two pages side by side on wide screens','For tablets in landscape and computers, in page-turn mode.')}
  ${tg('volT',S.volKeys,'Volume buttons turn pages','Volume down goes forward, volume up goes back. Works in the Android app.')}
  </div>`}
 else if(tab==='notes'){const hs=HL().sort((a,b)=>a.i-b.i||a.s-b.s),bm=store.get('marks:'+cur,[]);
  L.innerHTML=`<div class="dpad" style="padding-bottom:4px"><div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="expNotes" ${hs.length?'':'disabled'}>Copy all highlights and notes</button></div></div>
  <div class="dpad" style="padding:8px 16px 0"><b>Bookmarks</b></div>${bm.length?bm.map((x,k)=>`<button class="it" data-go="${x.i}">${esc(x.s)}<small>${Math.round(x.f*100)}% · ${esc(nice(x.c||''))}</small></button>`).join(''):'<p class="dpad muted" style="padding-top:4px">Tap the bookmark icon at the top to mark your spot.</p>'}
  <div class="dpad" style="padding:8px 16px 0"><b>Highlights and notes</b></div>${hs.length?hs.map(h=>`<button class="it" data-go="${h.i}"><span style="border-left:4px solid ${({y:'#e8c23a',g:'#6ebe6e',b:'#64a0e6',p:'#e678a0'})[h.c]};padding-left:8px;display:block">${esc(h.text.slice(0,180))}${h.text.length>180?'…':''}</span>${h.note?`<small style="margin-top:4px">📝 ${esc(h.note)}</small>`:''}</button>`).join(''):'<p class="dpad muted" style="padding-top:4px">Select any text while reading to highlight it or add a note.</p>'}`;
  const ex=$('expNotes');ex&&ex.addEventListener('click',()=>copyText(`${meta.t}${meta.a?' — '+meta.a:''}\n\n`+hs.map(h=>`“${h.text}”${h.note?'\n   Note: '+h.note:''}`).join('\n\n'),'Copied. Paste it anywhere.'))}
 else{const isPdf=meta.type==='pdf';L.innerHTML=`<div class="dpad">
  ${isPdf?`<div><label class="l">PDF view</label><div class="seg"><button data-pm="text" aria-pressed="${!pdfOrig}" ${book.scanned?'disabled':''}>Reading mode</button><button data-pm="orig" aria-pressed="${pdfOrig}">Original pages</button></div>${book.scanned?'<p class="muted" style="font-size:13px">This PDF is scanned images, so only original pages are available.</p>':''}</div>`:''}
  ${pdfOrig?`<div><label class="l">Zoom</label><div class="seg"><button data-zm="-1">−</button><button data-zm="0">Fit</button><button data-zm="1">+</button></div></div><div><label class="l">Night pages</label><div class="seg"><button data-inv="0" aria-pressed="${!S.pdfInv}">Normal</button><button data-inv="1" aria-pressed="${!!S.pdfInv}">Inverted (dark)</button></div></div>`:`
`}
  <div><label class="l">Page colour</label><div style="display:flex;flex-wrap:wrap;gap:10px">${Object.entries(PAGES).map(([k,v])=>{const c=k==='theme'?T().page:v.slice(1);return `<button data-pb="${k}" aria-pressed="${S.pagebg===k}" aria-label="${esc(k==='theme'?v:v[0])}" title="${esc(k==='theme'?v:v[0])}" style="width:52px;height:52px;border-radius:50%;background:${c[0]};color:${c[1]};border:2px solid ${S.pagebg===k?'var(--acc)':'var(--line)'};box-shadow:${S.pagebg===k?'0 0 0 2px var(--acc)':'none'};font:600 18px var(--tf)">${k==='theme'?'✦':'Aa'}</button>`}).join('')}</div>
   <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px"><input type="checkbox" id="autoNight" ${S.autoNight?'checked':''} style="width:20px;height:20px;accent-color:var(--acc)"> Dark pages automatically from 7 p.m. to 6 a.m.</label></div>
  <div><label class="l">Brightness</label><input type="range" id="dimIn" min="0" max="0.7" step="0.05" value="${S.dim}" style="width:100%;accent-color:var(--acc);direction:rtl" aria-label="Brightness"></div>
  <div><label class="l">Warm light (easier on the eyes at night)</label><input type="range" id="warmIn" min="0" max="0.6" step="0.05" value="${S.warm}" style="width:100%;accent-color:var(--acc)" aria-label="Warm light"></div>
  <div><label class="l">Text size</label><div class="seg"><button data-fs="-1" aria-label="Smaller text">A−</button><button disabled style="opacity:1">${S.fs}px</button><button data-fs="1" aria-label="Bigger text">A+</button></div></div>
  <div><label class="l">Line spacing</label><div class="seg">${[[1.45,'Tight'],[1.7,'Normal'],[2,'Airy']].map(([v,n])=>`<button data-lh="${v}" aria-pressed="${S.lh==v}">${n}</button>`).join('')}</div></div>
  <div><label class="l">Margins</label><div class="seg">${[['narrow','Narrow'],['normal','Normal'],['wide','Wide']].map(([v,n])=>`<button data-mg="${v}" aria-pressed="${S.margin===v}">${n}</button>`).join('')}</div></div>
  <div><label class="l">Alignment</label><div class="seg"><button data-al="left" aria-pressed="${S.align!=='justify'}">Left</button><button data-al="justify" aria-pressed="${S.align==='justify'}">Justified</button></div></div>
  <div><label class="l">Typeface</label><select id="rfontSel"><option value="theme">Theme's font</option>${Object.keys(FONTS).map(f=>`<option ${S.rfont===f?'selected':''}>${esc(f)}</option>`).join('')}</select></div>
  <div><label class="l">Pages</label><div class="seg"><button data-md="pages" aria-pressed="${S.mode==='pages'}">Turn pages</button><button data-md="scroll" aria-pressed="${S.mode==='scroll'}">Scroll</button></div></div>
  <div><label class="l">App theme</label><div class="seg">${Object.entries(THEMES).map(([k,t])=>`<button data-ath="${k}" aria-pressed="${S.theme===k}" style="background:${t.hall2};color:${t.hallink};border-color:${S.theme===k?'var(--acc)':t.hall2}">${esc(t.n)}</button>`).join('')}${S.theme==='custom'?'<button aria-pressed="true">My theme</button>':''}</div></div>
  <div><label class="l">Your reading speed: <span id="wpmLbl">${S.wpm}</span> words a minute (for “time left”)</label><input type="range" id="wpmIn2" min="120" max="500" step="10" value="${S.wpm}" style="width:100%;accent-color:var(--acc)"></div>
  <div><button class="btn ghost sm" id="dispReset">Reset display to default</button></div></div>`;
  const rs=$('rfontSel');rs&&(rs.value=S.rfont,rs.addEventListener('change',()=>{if(pdfOrig)return;const k=curI;S.rfont=rs.value;saveS();applyPage();renderAt(k)}))}}
function doFind(q){lastFind=q;const R=$('findRes');if(!R)return;q=q.trim().toLowerCase();if(q.length<2){R.innerHTML='';return}const out=[];
 for(let i=0;i<book.p.length&&out.length<300;i++){const x=book.p[i],t=typeof x==='string'?x:x.h,k=t.toLowerCase().indexOf(q);if(k>=0){const a=Math.max(0,k-50);out.push([i,(a?'…':'')+t.slice(a,k),t.slice(k,k+q.length),t.slice(k+q.length,k+q.length+70)+'…'])}}
 R.innerHTML=`<p class="dpad muted" style="padding-top:0;padding-bottom:4px">${out.length>=300?'300+':out.length} result${out.length===1?'':'s'}</p>`+out.map(([i,a,b,c])=>{const ch=chapterOf(i);return `<button class="it" data-go="${i}">${esc(a)}<b style="background:color-mix(in srgb,var(--acc) 35%,transparent)">${esc(b)}</b>${esc(c)}<small>${ch?esc(nice(ch[0])):''} · ${Math.round(i/(book.p.length-1)*100)}%</small></button>`}).join('')}
$('dlist').addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){$('drawer').classList.remove('on');lastI=-1;if(pdfOrig){pdfGoto(pageOfPara(+g.dataset.go));return}goTo(+g.dataset.go,true);return}
 const pg=e.target.closest('[data-pg]');if(pg){$('drawer').classList.remove('on');pdfGoto(+pg.dataset.pg);return}
 if(pdfOrig&&e.target.closest('[data-fs],[data-lh],[data-md],[data-mg],[data-al]')){toast('Switch the PDF to reading mode to change the text');return}
 const mg=e.target.closest('[data-mg]');if(mg){const k=curI;S.margin=mg.dataset.mg;saveS();applyPage();renderAt(k);renderDrawer();return}
 const al=e.target.closest('[data-al]');if(al){const k=curI;S.align=al.dataset.al;saveS();applyPage();if(paged)renderAt(k);renderDrawer();return}
 const ath=e.target.closest('[data-ath]');if(ath){S.theme=ath.dataset.ath;saveS();applyTheme();renderDrawer();return}
 if(e.target.closest('#dispReset')){const k=curI;Object.assign(S,{fs:19,lh:1.7,rfont:'theme',pagebg:'theme',dim:0,warm:0,margin:'normal',align:'left',autoNight:false});saveS();applyPage();if(!pdfOrig)renderAt(k);renderDrawer();toast('Display reset');return}
 const fs=e.target.closest('[data-fs]');if(fs){const k=curI;S.fs=Math.max(14,Math.min(32,S.fs+ +fs.dataset.fs));saveS();applyPage();renderAt(k);renderDrawer();return}
 const lh=e.target.closest('[data-lh]');if(lh){const k=curI;S.lh=+lh.dataset.lh;saveS();applyPage();renderAt(k);renderDrawer();return}
 const md=e.target.closest('[data-md]');if(md){const k=curI;S.mode=md.dataset.md;saveS();setMode();clearPagedStyles();renderAt(k);renderDrawer();return}
 const pb=e.target.closest('[data-pb]');if(pb){S.pagebg=pb.dataset.pb;saveS();applyPage();renderDrawer();return}
 const pm=e.target.closest('[data-pm]');if(pm){store.set('pdfmode:'+cur,pm.dataset.pm);$('drawer').classList.remove('on');if(pm.dataset.pm==='orig'){openPdfOriginal(pageOfPara(curI))}else{closePdfOriginal();setMode();renderAt(book.pageStart[pdfPage]||0)}return}
 const zm=e.target.closest('[data-zm]');if(zm){pdfZoom=zm.dataset.zm==='0'?1:Math.max(.6,Math.min(3,pdfZoom+(+zm.dataset.zm)*.25));buildPdfPages(pdfPage);return}
 const inv=e.target.closest('[data-inv]');if(inv){S.pdfInv=inv.dataset.inv==='1';saveS();$('text').querySelector('.pdfpages')?.classList.toggle('inv',S.pdfInv);renderDrawer()}});

$('dlist').addEventListener('input',e=>{const id=e.target.id;
 if(id==='dimIn'){S.dim=+e.target.value;saveS();applyPage()}else if(id==='warmIn'){S.warm=+e.target.value;saveS();applyPage()}
 else if(id==='wpmIn2'){S.wpm=+e.target.value;saveS();$('wpmLbl').textContent=S.wpm;if(!pdfOrig)afterMove()}
 else if(id==='autoNight'){S.autoNight=e.target.checked;saveS();applyPage()}});
$('dlist').addEventListener('change',e=>{const id=e.target.id,on=e.target.checked;
 if(id==='bionicT'){const k=curI;S.bionic=on;saveS();if(!pdfOrig)renderAt(k)}
 else if(id==='awakeT'){S.awake=on;saveS();on?keepAwake():releaseAwake()}
 else if(id==='spreadT'){const k=curI;S.spread=on;saveS();if(paged)renderAt(k)}
 else if(id==='volT'){S.volKeys=on;saveS();if(window.RRNative)try{RRNative.setVolumeKeys(on)}catch(e){}}});
$('dlist').addEventListener('click',e=>{if(e.target.closest('#autoGo')){$('drawer').classList.remove('on');auto.on?stopAuto():startAuto();return}
 const f=e.target.closest('[data-focus]');if(f){startFocus(+f.dataset.focus);$('drawer').classList.remove('on');return}
 if(e.target.closest('#focusStop')){stopFocus();renderDrawer()}});
$('dlist').addEventListener('input',e=>{if(e.target.id==='asIn'){S.autoSpeed=+e.target.value;saveS();$('asLbl').textContent=S.autoSpeed;renderAutobar()}});

/* ============ auto-scroll ============ */
const auto={on:false,paused:false,raf:0,last:0,acc:0,next:0};
function startAuto(){if(!book||pdfOrig&&false)return;auto.on=true;auto.paused=false;auto.last=performance.now();auto.acc=0;auto.next=Date.now()+pageSecs()*1000;cancelAnimationFrame(auto.raf);auto.raf=requestAnimationFrame(autoStep);renderAutobar()}
function stopAuto(){auto.on=false;cancelAnimationFrame(auto.raf);$('autobar').hidden=true}
const pageSecs=()=>{if(!paged)return 0;let w=0;const x0=pageN*PW;for(const el of textEl.children){const l=el.offsetLeft;if(l>=x0-2&&l<x0+PW-2)w+=(el.textContent.split(/\s+/).length)}w=Math.max(60,w);return Math.max(6,w/(S.wpm*(0.6+S.autoSpeed*0.12))*60)};
function autoStep(t){if(!auto.on)return;const dt=Math.min(100,t-auto.last);auto.last=t;if(!auto.paused&&book){
 if(pdfOrig||!paged){auto.acc+=dt/1000*(S.autoSpeed*7);if(auto.acc>=1){const n=Math.floor(auto.acc);auto.acc-=n;const before=pageEl.scrollTop;pageEl.scrollTop+=n;if(pageEl.scrollTop===before&&hi>=book.p.length){stopAuto();toast('Auto-scroll reached the end')}}act()}
 else if(Date.now()>=auto.next){nextPage();auto.next=Date.now()+pageSecs()*1000;act()}}
 if(paged&&!auto.paused){const s=$('abLeft');if(s)s.textContent='next page in '+Math.max(0,Math.ceil((auto.next-Date.now())/1000))+'s'}
 auto.raf=requestAnimationFrame(autoStep)}
function renderAutobar(){if(!auto.on)return;const b=$('autobar');b.hidden=false;b.innerHTML=`<button class="ib" id="abPause" aria-label="${auto.paused?'Resume':'Pause'}">${auto.paused?'▶':'❚❚'}</button><span>Auto-scroll · speed ${S.autoSpeed}${paged?' · <i id="abLeft"></i>':''}</span><button class="ib" id="abSlow" aria-label="Slower">−</button><button class="ib" id="abFast" aria-label="Faster">+</button><button class="ib" id="abStop" aria-label="Stop auto-scroll">✕</button>`;
 $('abPause').onclick=()=>{auto.paused=!auto.paused;if(!auto.paused)auto.next=Date.now()+pageSecs()*1000;renderAutobar()};$('abStop').onclick=stopAuto;
 $('abSlow').onclick=()=>{S.autoSpeed=Math.max(1,S.autoSpeed-1);saveS();auto.next=Date.now()+pageSecs()*1000;renderAutobar()};$('abFast').onclick=()=>{S.autoSpeed=Math.min(10,S.autoSpeed+1);saveS();auto.next=Date.now()+pageSecs()*1000;renderAutobar()}}

/* ============ keep screen on ============ */
let wl=null;const wakeOK=!!window.RRNative||'wakeLock' in navigator;
async function keepAwake(){if(window.RRNative){try{RRNative.keepAwake(!!(S.awake&&book))}catch(e){}return}if(!S.awake||!book||!wakeOK||document.visibilityState!=='visible')return;try{wl=await navigator.wakeLock.request('screen')}catch(e){wl=null}}
function releaseAwake(){if(window.RRNative){try{RRNative.keepAwake(false)}catch(e){}}if(wl){try{wl.release()}catch(e){}wl=null}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&book)keepAwake()});

/* ============ volume buttons (Android app) ============ */
document.addEventListener('keydown',e=>{if(!book||!S.volKeys)return;if(e.key==='AudioVolumeDown'||e.key==='VolumeDown'){e.preventDefault();nextPage()}else if(e.key==='AudioVolumeUp'||e.key==='VolumeUp'){e.preventDefault();prevPage()}});
window.readingRoomVolume=d=>{if(book&&S.volKeys)d>0?prevPage():nextPage()};

/* ============ focus timer ============ */
let focus=null,focusT=0;const fmtClock=ms=>{ms=Math.max(0,ms);const m=Math.floor(ms/60000),s=Math.floor(ms%60000/1000);return m+':'+String(s).padStart(2,'0')};
function chime(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();AC.resume();const t=AC.currentTime;[660,880,990].forEach((f,k)=>{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+k*.25);g.gain.linearRampToValueAtTime(.12,t+k*.25+.02);g.gain.exponentialRampToValueAtTime(.0001,t+k*.25+1.2);o.connect(g);g.connect(AC.destination);o.start(t+k*.25);o.stop(t+k*.25+1.3)})}catch(e){}}
function startFocus(m,phase='read'){S.focusMins=m;saveS();focus={end:Date.now()+m*60000,phase,mins:m};clearInterval(focusT);focusT=setInterval(focusTick,1000);focusTick();if(phase==='read')toast(`Focus timer: ${m} minutes. Enjoy your reading.`)}
function stopFocus(){focus=null;clearInterval(focusT);$('rfocus').textContent=''}
function focusTick(){if(!focus)return;const left=focus.end-Date.now();$('rfocus').textContent=(focus.phase==='read'?'⏱ ':'☕ ')+fmtClock(left);if(left>0)return;
 chime();if(focus.phase==='read'){ST.focus=(ST.focus||0)+1;saveST();checkBadges();const m=focus.mins;stopFocus();stopAuto();if(speaking)stopSpeak();
  openSheetHTML(`<h4>Nice focus 👏</h4><p>You read for ${m} minutes. Rest your eyes for 5 minutes: look at something far away, stretch, drink some water.</p><div class="acts"><button class="btn" id="brkGo">Start 5-minute break</button><button class="btn ghost" id="brkSkip">Keep reading</button></div>`);
  $('brkGo').onclick=()=>{closeSheet();startFocus(5,'break');focus.next=m};$('brkSkip').onclick=()=>{closeSheet();startFocus(m)}}
 else{const m=focus.next||S.focusMins;stopFocus();openSheetHTML(`<h4>Break's over</h4><p>Ready for another round?</p><div class="acts"><button class="btn" id="fAgain">Read for ${m} more minutes</button><button class="btn ghost" data-close>Just read</button></div>`);$('fAgain').onclick=()=>{closeSheet();startFocus(m)}}}

/* bookmarks */
$('rmark').addEventListener('click',()=>{if(!book)return;const m=store.get('marks:'+cur,[]);const i=pdfOrig?(book.pageStart[pdfPage]||0):curI;const x=book.p[i]||'';const s=pdfOrig?'Page '+(pdfPage+1):((typeof x==='string'?x:x.h).slice(0,90)+'…');const c=chapterOf(i);
 if(m.some(k=>k.i===i)){toast('Already bookmarked');return}m.push({i,f:i/Math.max(1,book.p.length-1),s,c:c?c[0]:''});m.sort((a,b)=>a.i-b.i);store.set('marks:'+cur,m);toast('Bookmarked')});

/* ============ selection: highlight / note / define / quote ============ */
const selbar=$('selbar');let selInfo=null;
function hideSel(){selbar.hidden=true;selInfo=null}
function selRange(){const s=window.getSelection();if(!s.rangeCount||s.isCollapsed)return null;const r=s.getRangeAt(0);if(!textEl.contains(r.commonAncestorContainer))return null;
 const sp=(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement).closest('[data-i]');if(!sp)return null;const i=+sp.dataset.i;if(typeof book.p[i]!=='string')return null;
 const pre=document.createRange();pre.selectNodeContents(sp);pre.setEnd(r.startContainer,r.startOffset);const s0=pre.toString().length;
 let e0;const ep=(r.endContainer.nodeType===1?r.endContainer:r.endContainer.parentElement).closest('[data-i]');if(ep===sp){const p2=document.createRange();p2.selectNodeContents(sp);p2.setEnd(r.endContainer,r.endOffset);e0=p2.toString().length}else e0=book.p[i].length;
 const txt=book.p[i].slice(s0,e0);if(!txt.trim())return null;return {i,s:s0,e:e0,text:txt,rect:r.getBoundingClientRect()}}
function placeBar(rect){const rr=reader.getBoundingClientRect();selbar.hidden=false;const bw=selbar.offsetWidth,bh=selbar.offsetHeight;let x=rect.left+rect.width/2-bw/2-rr.left,y=rect.top-rr.top-bh-10;if(y<56)y=rect.bottom-rr.top+10;selbar.style.left=Math.max(6,Math.min(x,rr.width-bw-6))+'px';selbar.style.top=y+'px'}
const DOTS={y:'#e8c23a',g:'#6ebe6e',b:'#64a0e6',p:'#e678a0'};
function showSelBar(){const info=selRange();if(!info){hideSel();return}selInfo=info;const oneWord=/^\s*[A-Za-z’'-]+\s*$/.test(info.text)&&info.text.trim().length<30;
 selbar.innerHTML=Object.entries(DOTS).map(([k,c])=>`<button data-hc="${k}" aria-label="Highlight ${k}"><span class="dot" style="background:${c}"></span></button>`).join('')+(oneWord?'<button data-sa="define">Define</button>':'')+'<button data-sa="note">Note</button><button data-sa="copy">Copy</button><button data-sa="quote">Quote image</button><button data-sa="speak">Listen</button>';placeBar(info.rect)}
let selT;document.addEventListener('selectionchange',()=>{if(!book||pdfOrig)return;clearTimeout(selT);selT=setTimeout(()=>{if(selbar.dataset.mode==='edit'&&!window.getSelection().toString())return;selbar.dataset.mode='';showSelBar()},350)});
function addHL(info,c,note){const hs=HL().filter(h=>!(h.i===info.i&&h.s<info.e&&h.e>info.s));const h={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),i:info.i,s:info.s,e:info.e,c,note:note||'',text:info.text,bt:meta.t,t:Date.now()};hs.push(h);store.set('hl:'+cur,hs);rerenderPara(info.i);checkBadges();return h}
function rerenderPara(i){indexHL();const el=textEl.querySelector(`[data-i="${i}"]`);if(el){const n=para(i);el.replaceWith(n)}if(paged)readPos()}
const allHighlights=()=>{const out=[];for(let k=0;k<localStorage.length;k++){const key=localStorage.key(k);if(key&&key.startsWith('rr:hl:'))try{out.push(...JSON.parse(localStorage.getItem(key)))}catch(e){}}return out};
selbar.addEventListener('pointerdown',e=>e.preventDefault());
selbar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(selbar.dataset.mode==='edit'){const id=selbar.dataset.h,hs=HL(),h=hs.find(x=>x.id===id);if(!h)return hideSel();
  if(b.dataset.hc){h.c=b.dataset.hc;store.set('hl:'+cur,hs);rerenderPara(h.i);hideSel()}
  else if(b.dataset.sa==='del'){store.set('hl:'+cur,hs.filter(x=>x.id!==id));rerenderPara(h.i);hideSel();toast('Highlight removed')}
  else if(b.dataset.sa==='note'){hideSel();noteEditor(h)}
  else if(b.dataset.sa==='quote'){hideSel();quoteImage(h.text)}
  else if(b.dataset.sa==='copy'){hideSel();copyText(h.text)}
  return}
 const info=selInfo;if(!info)return;
 if(b.dataset.hc){addHL(info,b.dataset.hc);window.getSelection().removeAllRanges();hideSel();return}
 const a=b.dataset.sa;window.getSelection().removeAllRanges();hideSel();
 if(a==='define')define(info.text.trim(),info);else if(a==='note'){const h=addHL(info,'y');noteEditor(h)}else if(a==='copy')copyText(info.text+(meta?`\n— ${meta.t}`:''),'Copied');else if(a==='quote')quoteImage(info.text);else if(a==='speak')startSpeak(info.i)});
textEl.addEventListener('click',e=>{const m=e.target.closest('mark');if(!m||window.getSelection().toString())return;const h=HL().find(x=>x.id===m.dataset.h);if(!h)return;selbar.dataset.mode='edit';selbar.dataset.h=h.id;
 selbar.innerHTML=Object.entries(DOTS).map(([k,c])=>`<button data-hc="${k}" aria-label="Change colour"><span class="dot" style="background:${c};${h.c===k?'box-shadow:0 0 0 2px #fff':''}"></span></button>`).join('')+`<button data-sa="note">${h.note?'Edit note':'Add note'}</button><button data-sa="copy">Copy</button><button data-sa="quote">Quote image</button><button data-sa="del">Remove</button>`;placeBar(m.getBoundingClientRect());e.stopPropagation()});
document.addEventListener('pointerdown',e=>{if(!selbar.hidden&&!e.target.closest('#selbar')&&!e.target.closest('mark')){if(selbar.dataset.mode==='edit'){selbar.dataset.mode='';hideSel()}}});
function noteEditor(h){openSheetHTML(`<h4>Note</h4><blockquote class="muted" style="margin:0 0 10px;font-style:italic">“${esc(h.text.slice(0,240))}${h.text.length>240?'…':''}”</blockquote><textarea id="noteTxt" rows="5" placeholder="Write your thoughts" autofocus>${esc(h.note)}</textarea><div class="acts"><button class="btn" id="noteSave">Save note</button><button class="btn ghost" data-close>Cancel</button></div>`);
 $('noteSave').onclick=()=>{const hs=HL(),x=hs.find(y=>y.id===h.id);if(x){x.note=$('noteTxt').value.trim();store.set('hl:'+cur,hs);rerenderPara(x.i)}closeSheet();toast('Note saved')}}

/* dictionary */
const dcache={};
const IRR={had:'have',has:'have',was:'be',were:'be',is:'be',am:'be',are:'be',been:'be',went:'go',gone:'go',saw:'see',seen:'see',came:'come',made:'make',said:'say',took:'take',taken:'take',thought:'think',knew:'know',known:'know',felt:'feel',found:'find',gave:'give',given:'give',told:'tell',left:'leave',men:'man',women:'woman',children:'child',feet:'foot',teeth:'tooth',mice:'mouse',began:'begin',begun:'begin',brought:'bring',bought:'buy',caught:'catch',chose:'choose',drew:'draw',drank:'drink',drove:'drive',ate:'eat',fell:'fall',fought:'fight',flew:'fly',forgot:'forget',froze:'freeze',got:'get',grew:'grow',heard:'hear',held:'hold',kept:'keep',laid:'lay',led:'lead',lay:'lie',lost:'lose',meant:'mean',met:'meet',paid:'pay',ran:'run',rang:'ring',rose:'rise',sang:'sing',sat:'sit',slept:'sleep',spoke:'speak',spoken:'speak',stood:'stand',stole:'steal',struck:'strike',swore:'swear',taught:'teach',threw:'throw',understood:'understand',woke:'wake',wore:'wear',won:'win',wrote:'write',written:'write',did:'do',done:'do',better:'good',best:'good',worse:'bad',worst:'bad',sought:'seek',wept:'weep',bade:'bid',dwelt:'dwell',slew:'slay',slain:'slay',thou:'you',thee:'you',thy:'your',hath:'have',doth:'do'};
function stems(w){const o=[w];if(IRR[w])o.push(IRR[w]);const r=[['ies','y'],['ied','y'],['es',''],['s',''],['ed',''],['ed','e'],['ing',''],['ing','e'],['er',''],['est',''],['ly',''],['ness',''],['ful','']];for(const[s,p]of r)if(w.endsWith(s)&&w.length-s.length>=3)o.push(w.slice(0,-s.length)+p);const m=w.match(/^(.*?)(.)\2(ed|ing)$/);if(m)o.push(m[1]+m[2]);return o}
async function lookup(w){w=w.toLowerCase().replace(/[’']s$/,'').replace(/[^a-z-]/g,'');if(!w)return null;const L=w[0];try{if(!dcache[L])dcache[L]=await fetchJSON('dict/'+L+'.json')}catch(e){return 'offline'}for(const s of stems(w)){const d=dcache[L][s]||(dcache[s[0]]&&dcache[s[0]][s]);if(d)return {w:s,d}}return null}
async function define(word,info){const box=$('defbox');box.hidden=false;box.innerHTML=`<h4>${esc(word)}</h4><p class="muted">Looking it up…</p>`;const r=await lookup(word);ST.looked++;saveST();
 if(r==='offline'){box.innerHTML=`<h4>${esc(word)}</h4><p class="muted">The dictionary could not load. Check your connection.</p><div class="acts"><button class="btn ghost sm" id="defX">Close</button></div>`;$('defX').onclick=()=>box.hidden=true;return}
 if(!r){box.innerHTML=`<h4>${esc(word)}</h4><p class="muted">No definition found. It may be an old spelling or a name.</p><div class="acts"><button class="btn ghost sm" id="defX">Close</button></div>`;$('defX').onclick=()=>box.hidden=true;return}
 const saved=vocab().some(v=>v.w===r.w);const ctx=info?sentenceAround(book.p[info.i],info.s):'';
 box.innerHTML=`<h4>${esc(r.w)}</h4><ol>${r.d.map(d=>`<li><i>${esc(d[0])}</i>${esc(d[1])}</li>`).join('')}</ol><div class="acts"><button class="btn sm" id="defSave" ${saved?'disabled':''}>${saved?'Saved to Words':'Save word'}</button><button class="btn ghost sm" id="defX">Close</button></div>`;
 $('defX').onclick=()=>box.hidden=true;$('defSave').onclick=()=>{const v=vocab();v.unshift({w:r.w,d:r.d,ctx,bt:meta.t,t:Date.now(),box:0,due:0});store.set('vocab',v);$('defSave').textContent='Saved to Words';$('defSave').disabled=true;checkBadges()}}
function sentenceAround(t,pos){if(typeof t!=='string')return'';let a=Math.max(t.lastIndexOf('. ',pos),t.lastIndexOf('? ',pos),t.lastIndexOf('! ',pos));a=a<0?0:a+2;let b=t.slice(pos).search(/[.?!](\s|$)/);b=b<0?t.length:pos+b+1;let s=t.slice(a,b);return s.length>220?s.slice(0,217)+'…':s}

/* quote image */
async function quoteImage(text){text=text.trim().replace(/\s+/g,' ');if(text.length>420)text=text.slice(0,417)+'…';const t=T(),cv=document.createElement('canvas');cv.width=1080;cv.height=1350;const x=cv.getContext('2d');
 try{await document.fonts.load('600 60px "Cormorant Garamond"')}catch(e){}
 const g=x.createLinearGradient(0,0,0,1350);g.addColorStop(0,t.hall1);g.addColorStop(1,t.hall3);x.fillStyle=g;x.fillRect(0,0,1080,1350);
 x.strokeStyle=t.gold;x.lineWidth=3;x.strokeRect(50,50,980,1250);x.lineWidth=1;x.strokeRect(64,64,952,1222);
 x.fillStyle=t.gold;x.font='600 160px "Cormorant Garamond", Georgia, serif';x.fillText('“',110,250);
 let size=text.length>250?50:text.length>120?60:72;x.font=`500 ${size}px "Cormorant Garamond", Georgia, serif`;x.fillStyle=t.hallink;
 const words=text.split(' '),lines=[];let line='';for(const w of words){const tt=line?line+' '+w:w;if(x.measureText(tt).width>860&&line){lines.push(line);line=w}else line=tt}lines.push(line);
 const lh=size*1.3,y0=Math.max(320,675-lines.length*lh/2);lines.forEach((l,k)=>x.fillText(l,110,y0+k*lh));
 x.fillStyle=t.gold;x.font='italic 500 40px "Cormorant Garamond", Georgia, serif';x.fillText('— '+meta.t+(meta.a&&!meta.imp?', '+meta.a:''),110,Math.min(1180,y0+lines.length*lh+60));
 x.font='600 30px "Cormorant Garamond", Georgia, serif';x.fillStyle=t.hallsoft;x.fillText('The Reading Room',110,1240);
 cv.toBlob(bl=>{const u=URL.createObjectURL(bl);openSheetHTML(`<h4>Quote image</h4><img src="${u}" alt="Quote card" style="width:100%;border-radius:10px;display:block"><p class="muted" style="font-size:14px">Press and hold the image to save or share it (on a computer, right-click it).</p><div class="acts"><button class="btn ghost" id="qCopy">Copy the text</button><button class="btn" data-close>Done</button></div>`);$('qCopy').onclick=()=>copyText(`“${text}”\n— ${meta.t}`)},'image/png')}

/* ============ read aloud ============ */
/* Two engines: the device's own voice (speechSynthesis) or the Claude voice (tts capability), whichever this viewer has. */
let speaking=false,spIdx=0,sleepAt=0,sleepEndCh=null,voices=[],CT=null,ctBatchEnd=0,spGen=0;
const synth=window.speechSynthesis;
function loadVoices(){voices=synth?synth.getVoices().filter(v=>/^en/i.test(v.lang)):[]}if(synth){loadVoices();try{synth.onvoiceschanged=loadVoices}catch(e){}}
if(window.claude&&window.claude.use)window.claude.use('tts').then(t=>{CT=t;if(CT&&CT.onLine)CT.onLine(({id})=>{if(id!=null&&speaking){const i=+String(id).split('.')[0];if(i!==spIdx){spIdx=i;markSpeak(i)}}})}).catch(()=>{});
const CVOICES=[['buttery','Claude · Warm'],['airy','Claude · Light'],['glassy','Claude · Clear'],['rounded','Claude · Deep']];
const NTTS=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.TextToSpeech;
const useClaude=()=>!NTTS()&&CT&&(S.voice.startsWith('claude:')||!synth||!voices.length);
$('rspeak').addEventListener('click',()=>{if(!book)return;if(speaking)stopSpeak();else startSpeak(curI)});
function startSpeak(i){if(pdfOrig){toast('Switch the PDF to reading mode to listen');return}if(NTTS()){stopSpeak(true);speaking=true;spIdx=i;spGen++;$('rspeak').setAttribute('aria-pressed','true');renderPlaybar();nativePara(spGen);return}if(!CT&&!(synth&&voices.length)){if(synth){loadVoices();if(!voices.length){toast('This device has no reading voice installed. Try again in a moment, or install a text-to-speech voice in your phone settings.');return}}else{toast('Read aloud is not available here yet');return}}
 stopSpeak(true);speaking=true;spIdx=i;spGen++;$('rspeak').setAttribute('aria-pressed','true');renderPlaybar();useClaude()?claudeBatch(i,spGen):speakPara()}
function markSpeak(i){for(const e of textEl.querySelectorAll('.speak'))e.classList.remove('speak');goTo(i);const el=textEl.querySelector(`[data-i="${i}"]`);if(el){el.classList.add('speak');if(!paged){const r=el.getBoundingClientRect(),pr=pageEl.getBoundingClientRect();if(r.top<pr.top||r.top>pr.bottom-120)pageEl.scrollTo({top:el.offsetTop-80,behavior:'smooth'})}}curI=i;afterMove();act();
 if(sleepAt&&Date.now()>sleepAt){stopSpeak();toast('Sleep timer: stopped reading')}else if(sleepEndCh!=null&&i>=sleepEndCh){stopSpeak();toast('End of chapter: stopped reading')}}
const ptext=i=>{const x=book.p[i];return typeof x==='string'?x:x.h};
function sentences(t,max){return (t.match(/[^.!?;]+[.!?;]*["”’)]*\s*/g)||[t]).reduce((a,s)=>{if(a.length&&(a[a.length-1]+s).length<max)a[a.length-1]+=s;else a.push(s);return a},[])}
async function claudeBatch(i,gen){if(!speaking||gen!==spGen)return;if(i>=book.p.length){stopSpeak();endOfBook();return}
 const lines=[];let j=i;while(j<book.p.length&&j<i+10){sentences(ptext(j),1800).forEach((s,k)=>lines.push({text:s,id:j+'.'+k}));j++}
 const v=S.voice.startsWith('claude:')?S.voice.slice(7):undefined;markSpeak(i);
 try{await CT.speak(lines.map(l=>({...l,voice:v,rate:Math.max(.7,Math.min(1.5,S.rate))})));if(speaking&&gen===spGen)claudeBatch(j,gen)}
 catch(e){if(gen!==spGen)return;const c=e&&e.code;if(c==='rate_limited'){toast('Too many requests. Waiting a moment…');setTimeout(()=>claudeBatch(spIdx,gen),4000)}else if(c==='not_granted'){stopSpeak();toast('Read aloud is turned off for this app in your Claude settings')}else stopSpeak()}}
async function nativePara(gen){const T=NTTS();while(speaking&&gen===spGen&&book){if(spIdx>=book.p.length){stopSpeak();endOfBook();return}markSpeak(spIdx);if(!speaking)return;for(const s of sentences(ptext(spIdx),400)){if(!speaking||gen!==spGen)return;try{await T.speak({text:s,lang:'en-GB',rate:S.rate,pitch:1,volume:1,category:'playback'})}catch(e){if(gen===spGen){stopSpeak();toast('Read aloud stopped: no voice on this phone')}return}}if(gen===spGen)spIdx++}}
function speakPara(){if(!speaking||!book)return;if(spIdx>=book.p.length){stopSpeak();endOfBook();return}markSpeak(spIdx);if(!speaking)return;const q=sentences(ptext(spIdx),220);const gen=spGen;
 const next=()=>{if(!speaking||gen!==spGen)return;if(!q.length){spIdx++;speakPara();return}const u=new SpeechSynthesisUtterance(q.shift());u.rate=S.rate;const vv=voices.find(x=>x.name===S.voice);if(vv)u.voice=vv;u.lang=vv?vv.lang:'en-GB';u.onend=next;u.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled')next()};synth.speak(u)};next()}
function stopSpeak(keep){spGen++;try{const T=NTTS();T&&T.stop()}catch(e){}if(synth)try{synth.cancel()}catch(e){}if(CT)try{CT.stop()}catch(e){}speaking=false;if(!keep){$('playbar').hidden=true;sleepAt=0;sleepEndCh=null}$('rspeak').setAttribute('aria-pressed','false');for(const e of textEl.querySelectorAll('.speak'))e.classList.remove('speak')}
function renderPlaybar(){const pb=$('playbar');pb.hidden=false;const opts=[...(CT?CVOICES.map(([k,n])=>[`claude:${k}`,n]):[]),...voices.map(v=>[v.name,v.name])];
 pb.innerHTML=`<button class="ib" id="pbStop" aria-label="Stop reading">■</button><span>Reading aloud${sleepAt?' · stops in '+Math.max(1,Math.round((sleepAt-Date.now())/60000))+' min':sleepEndCh!=null?' · stops at chapter end':''}</span>
 <select id="pbRate" aria-label="Speed" style="width:auto;padding:6px">${[.75,.9,1,1.15,1.3,1.5].map(r=>`<option value="${r}" ${S.rate==r?'selected':''}>${r}×</option>`).join('')}</select>
 ${opts.length>1?`<select id="pbVoice" aria-label="Voice" style="width:auto;max-width:160px;padding:6px">${opts.map(([v,n])=>`<option value="${esc(v)}" ${S.voice===v?'selected':''}>${esc(n)}</option>`).join('')}</select>`:''}
 <select id="pbSleep" aria-label="Sleep timer" style="width:auto;padding:6px"><option value="">Sleep timer</option><option value="10">10 min</option><option value="20">20 min</option><option value="30">30 min</option><option value="60">1 hour</option><option value="ch">End of chapter</option></select>`;
 $('pbStop').onclick=()=>stopSpeak();$('pbRate').onchange=e=>{S.rate=+e.target.value;saveS();restartSpeak()};const pv=$('pbVoice');if(pv)pv.onchange=e=>{S.voice=e.target.value;saveS();restartSpeak()};
 $('pbSleep').onchange=e=>{const v=e.target.value;sleepAt=0;sleepEndCh=null;if(v==='ch'){const nx=book.toc.find(t=>t[1]>spIdx);sleepEndCh=nx?nx[1]:book.p.length}else if(v)sleepAt=Date.now()+v*60000;renderPlaybar()}}
function restartSpeak(){if(speaking){const i=spIdx;startSpeak(i)}}
setInterval(()=>{if(speaking&&sleepAt){if(Date.now()>sleepAt){stopSpeak();toast('Sleep timer: stopped reading')}else renderPlaybar()}},30000);

/* ============ background sounds (generated, no downloads) ============ */
let AC=null,sndNodes=[],sndMaster=null,sndTimer=null;
const SOUNDS=[['rain','Rain on the window'],['fire','Crackling fireplace'],['waves','Ocean waves'],['library','Quiet library'],['night','Night crickets']];
$('rsound').addEventListener('click',()=>{openSheetHTML(`<h4>Background sounds</h4><p class="muted" style="margin-top:0">Made live on your device, so they use no data.</p><div class="seg" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${SOUNDS.map(([k,n])=>`<button data-snd="${k}" aria-pressed="${S.snd===k&&!!AC&&sndNodes.length>0}">${n}</button>`).join('')}<button data-snd="" aria-pressed="false">Off</button></div><label class="muted" style="display:block;margin-top:14px;font-size:13px">Volume<input type="range" id="sndVol" min="0" max="1" step=".05" value="${S.vol}" style="width:100%;accent-color:var(--acc)"></label><div class="acts"><button class="btn" data-close>Done</button></div>`);
 sheet.querySelector('.seg').onclick=e=>{const b=e.target.closest('[data-snd]');if(!b)return;S.snd=b.dataset.snd;saveS();startSound(S.snd);for(const x of sheet.querySelectorAll('[data-snd]'))x.setAttribute('aria-pressed',x===b&&!!S.snd);$('rsound').setAttribute('aria-pressed',!!S.snd)};
 $('sndVol').oninput=e=>{S.vol=+e.target.value;saveS();if(sndMaster)sndMaster.gain.value=S.vol*.6}});
function noiseBuf(type){const len=AC.sampleRate*4,b=AC.createBuffer(1,len,AC.sampleRate),d=b.getChannelData(0);let l=0,b0=0,b1=0,b2=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;if(type==='brown'){l=(l+.02*w)/1.02;d[i]=l*3.5}else if(type==='pink'){b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.11}else d[i]=w}return b}
function loopSrc(type){const s=AC.createBufferSource();s.buffer=noiseBuf(type);s.loop=true;s.start();sndNodes.push(s);return s}
function filt(t,f,q){const n=AC.createBiquadFilter();n.type=t;n.frequency.value=f;if(q)n.Q.value=q;return n}
function chain(...n){for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n[n.length-1]}
function stopSound(){clearInterval(sndTimer);for(const n of sndNodes)try{n.stop()}catch(e){}sndNodes=[];if(sndMaster){sndMaster.disconnect();sndMaster=null}$('rsound').setAttribute('aria-pressed','false')}
function burst(dur,f,g,type='bandpass'){if(!sndMaster)return;const s=AC.createBufferSource();s.buffer=AC._white||(AC._white=noiseBuf('white'));const fl=filt(type,f,1.2),ga=AC.createGain(),t=AC.currentTime;ga.gain.setValueAtTime(0,t);ga.gain.linearRampToValueAtTime(g,t+.004);ga.gain.exponentialRampToValueAtTime(.0001,t+dur);chain(s,fl,ga,sndMaster);s.start(t,Math.random()*3,dur+.05)}
function tone(f,dur,g){if(!sndMaster)return;const o=AC.createOscillator(),ga=AC.createGain(),t=AC.currentTime;o.frequency.value=f;ga.gain.setValueAtTime(0,t);ga.gain.linearRampToValueAtTime(g,t+.01);ga.gain.exponentialRampToValueAtTime(.0001,t+dur);chain(o,ga,sndMaster);o.start(t);o.stop(t+dur+.05)}
function startSound(k){stopSound();if(!k)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();AC.resume()}catch(e){toast('Sound is not supported here');return}
 sndMaster=AC.createGain();sndMaster.gain.value=S.vol*.6;sndMaster.connect(AC.destination);const g=v=>{const n=AC.createGain();n.gain.value=v;return n};
 if(k==='rain'){chain(loopSrc('pink'),filt('highpass',400),filt('lowpass',6000),g(.55),sndMaster);chain(loopSrc('brown'),filt('lowpass',300),g(.25),sndMaster);sndTimer=setInterval(()=>{for(let n=0;n<3;n++)if(Math.random()<.7)setTimeout(()=>burst(.03+Math.random()*.04,2500+Math.random()*4000,.05+Math.random()*.08,'highpass'),Math.random()*90)},100)}
 if(k==='fire'){chain(loopSrc('brown'),filt('lowpass',500),g(.7),sndMaster);sndTimer=setInterval(()=>{if(Math.random()<.45)burst(.01+Math.random()*.03,1500+Math.random()*3000,.15+Math.random()*.35);if(Math.random()<.06)burst(.15,300,.25,'lowpass')},70)}
 if(k==='waves'){const lfo=AC.createOscillator(),lg=AC.createGain(),wg=AC.createGain();wg.gain.value=.35;lfo.frequency.value=.09;lg.gain.value=.3;chain(lfo,lg,wg.gain);lfo.start();sndNodes.push(lfo);chain(loopSrc('pink'),filt('lowpass',1200),wg,sndMaster);chain(loopSrc('brown'),filt('lowpass',200),g(.3),sndMaster)}
 if(k==='library'){chain(loopSrc('brown'),filt('lowpass',180),g(.35),sndMaster);let c=0;sndTimer=setInterval(()=>{c++;tone(c%2?1800:1500,.04,.025);if(Math.random()<.015)burst(.6,2500,.03,'bandpass')},1000)}
 if(k==='night'){chain(loopSrc('brown'),filt('lowpass',250),g(.25),sndMaster);sndTimer=setInterval(()=>{if(Math.random()<.55){const f=4200+Math.random()*600;for(let n=0;n<3;n++)setTimeout(()=>tone(f,.05,.03),n*70)}},400)}
 $('rsound').setAttribute('aria-pressed','true')}

/* ============ import your own files ============ */
$('importBtn').addEventListener('click',()=>$('fileIn').click());$('surpriseBtn').addEventListener('click',surprise);$('surpriseBtn2').addEventListener('click',surprise);
$('fileIn').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await importFile(f)}catch(err){console.error(err);openSheetHTML(`<h4>Could not open that file</h4><p>${esc(err.message||'The file may be damaged or protected.')}</p><div class="acts"><button class="btn" data-close>OK</button></div>`)}});
const HEAD=/^(CHAPTER|Chapter|BOOK|Book|PART|Part|ACT|Act|SCENE|STAVE|LETTER|Letter|VOLUME|Volume|PREFACE|Preface|INTRODUCTION|Introduction|EPILOGUE|Epilogue|PROLOGUE|Prologue|Unit|UNIT|Lesson|LESSON|Section|SECTION)\b|^[IVXLC]+\.?$|^\d+\.?$/;
function splitText(t){t=t.replace(/\r\n?/g,'\n');const blocks=t.split(/\n\s*\n/).map(b=>b.trim()).filter(Boolean);const p=[],toc=[];
 for(const b of blocks){const lines=b.split('\n');const txt=lines.length>1&&lines.filter(l=>/^\s{2,}/.test(l)).length>=2?lines.map(l=>l.trim()).join('\n'):b.replace(/\s+/g,' ');
  if(txt.length<80&&!txt.includes('\n')&&(HEAD.test(txt)||(txt===txt.toUpperCase()&&/[A-Z]{3}/.test(txt)))){toc.push([txt.slice(0,70),p.length]);p.push({h:txt})}else p.push(txt)}
 return finish(p,toc)}
function finish(p,toc){const words=p.reduce((a,x)=>a+(typeof x==='string'?x:x.h).split(/\s+/).length,0);return {p:p.length?p:['(This file has no readable text.)'],toc,w:words}}
async function parseEpub(file){if(!window.JSZip)throw new Error('The EPUB reader is still loading. Try again in a moment.');const z=await JSZip.loadAsync(file);const rd=async n=>{const f=z.file(n)||z.file(decodeURIComponent(n));return f?f.async('string'):null};
 const cont=new DOMParser().parseFromString(await rd('META-INF/container.xml'),'application/xml');const opfPath=cont.querySelector('rootfile').getAttribute('full-path');const base=opfPath.includes('/')?opfPath.replace(/[^/]+$/,''):'';
 const opf=new DOMParser().parseFromString(await rd(opfPath),'application/xml');const man={};for(const it of opf.getElementsByTagName('item'))man[it.getAttribute('id')]={h:it.getAttribute('href'),t:it.getAttribute('media-type'),pr:it.getAttribute('properties')||''};
 const title=(opf.getElementsByTagName('dc:title')[0]||opf.getElementsByTagName('title')[0])?.textContent?.trim(),author=(opf.getElementsByTagName('dc:creator')[0]||opf.getElementsByTagName('creator')[0])?.textContent?.trim();
 const p=[],toc=[];const resolve=h=>{const parts=(base+h).split('/'),o=[];for(const x of parts){if(x==='..')o.pop();else if(x!=='.')o.push(x)}return o.join('/')};
 for(const ir of opf.getElementsByTagName('itemref')){const it=man[ir.getAttribute('idref')];if(!it||!/html/.test(it.t))continue;const src=await rd(resolve(it.h.split('#')[0]));if(!src)continue;
  const doc=new DOMParser().parseFromString(src,'text/html');for(const el of doc.body?doc.body.querySelectorAll('h1,h2,h3,h4,p,li,pre,blockquote:not(:has(p))'):[]){if(el.closest('li')&&el.tagName!=='LI')continue;const t=el.textContent.replace(/\s+/g,' ').trim();if(!t)continue;if(/^H[1-4]$/.test(el.tagName)){if(el.tagName<'H4')toc.push([t.slice(0,70),p.length]);p.push({h:t})}else p.push(t)}}
 let cover=null;try{let cid=Object.entries(man).find(([k,v])=>/cover-image/.test(v.pr))?.[0];if(!cid){const m=[...opf.getElementsByTagName('meta')].find(m=>m.getAttribute('name')==='cover');cid=m&&m.getAttribute('content')}
  if(cid&&man[cid]&&/image/.test(man[cid].t)){const bl=await z.file(resolve(man[cid].h)).async('blob');cover=await thumb(bl)}}catch(e){}
 return {...finish(p,toc),title,author,cover}}
async function thumb(blob){const u=URL.createObjectURL(blob);const im=new Image();await new Promise((r,j)=>{im.onload=r;im.onerror=j;im.src=u});const c=document.createElement('canvas');c.width=240;c.height=Math.round(240*im.height/im.width);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);return c.toDataURL('image/jpeg',.75)}
let pdfjsP=null;function pdfjs(){return pdfjsP||(pdfjsP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='lib/pdf.min.js';s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js';res(window.pdfjsLib)};s.onerror=()=>rej(new Error('The PDF reader could not load. Check your connection.'));document.head.appendChild(s)}))}
async function parsePdf(file,onp){const lib=await pdfjs();const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;const p=[],pageStart=[],toc=[];let chars=0;
 for(let n=1;n<=doc.numPages;n++){onp(n,doc.numPages);const pg=await doc.getPage(n);const tc=await pg.getTextContent();pageStart.push(p.length);
  const lines=[];let ly=null,line='',gaps=[];for(const it of tc.items){if(!('str' in it))continue;const y=it.transform[5];if(ly!==null&&Math.abs(y-ly)>2){lines.push([line.trim(),ly]);gaps.push(Math.abs(y-ly));line=''}line+=it.str;ly=y}if(line.trim())lines.push([line.trim(),ly]);
  const med=gaps.sort((a,b)=>a-b)[Math.floor(gaps.length/2)]||12;let para='';for(let k=0;k<lines.length;k++){const [t]=lines[k];chars+=t.length;if(!t)continue;const gap=k?Math.abs(lines[k-1][1]-lines[k][1]):0;
   if(para&&(gap>med*1.45||/^(\s*[•\-–]|\d+\.\s)/.test(t))){p.push(para.trim());para=''}para+=(para&&!para.endsWith('-')?' ':'')+(para.endsWith('-')?t:t);if(para.endsWith('-'))para=para.slice(0,-1)}if(para.trim())p.push(para.trim());pg.cleanup()}
 try{const ol=await doc.getOutline();if(ol)for(const o of ol.slice(0,400)){let dest=o.dest;if(typeof dest==='string')dest=await doc.getDestination(dest);if(dest&&dest[0]){const idx=await doc.getPageIndex(dest[0]);toc.push([o.title.slice(0,70),pageStart[idx]||0])}}}catch(e){}
 const scanned=chars<doc.numPages*40;if(!toc.length&&!scanned&&doc.numPages>1)for(let n=0;n<doc.numPages;n+=Math.max(1,Math.round(doc.numPages/60)))toc.push(['Page '+(n+1),pageStart[n]]);
 const info=(await doc.getMetadata().catch(()=>({})))?.info||{};let cover=null;try{const pg=await doc.getPage(1),vp=pg.getViewport({scale:1}),sc=240/vp.width,c=document.createElement('canvas');c.width=240;c.height=Math.round(vp.height*sc);await pg.render({canvasContext:c.getContext('2d'),viewport:pg.getViewport({scale:sc})}).promise;cover=c.toDataURL('image/jpeg',.7)}catch(e){}
 toc.sort((a,b)=>a[1]-b[1]);const r=finish(p,toc);return {...r,pageStart,pages:doc.numPages,scanned,title:info.Title,author:info.Author,cover}}
async function importFile(f){const ext=(f.name.split('.').pop()||'').toLowerCase();if(!['pdf','epub','txt'].includes(ext))throw new Error('Only PDF, EPUB and TXT files can be opened.');if(f.size>200*1024*1024)throw new Error('That file is over 200 MB, which is too big to open on a phone.');
 openSheetHTML(`<h4>Opening your file</h4><p id="impMsg">Reading “${esc(f.name)}”…</p><div class="pct" style="height:8px"><span id="impBar" style="width:5%"></span></div>`);
 let d;if(ext==='txt')d=splitText(await f.text());else if(ext==='epub')d=await parseEpub(f);else d=await parsePdf(f,(n,N)=>{const m=$('impMsg');if(m)m.textContent=`Reading page ${n} of ${N}…`;const b=$('impBar');if(b)b.style.width=(n/N*100)+'%'});
 const id='imp:'+Date.now().toString(36);const title=(d.title&&d.title.length>1&&!/^untitled|microsoft word/i.test(d.title)?d.title:f.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ')).slice(0,100);
 const metaRec={id,imp:1,t:title,a:d.author||'',type:ext,w:d.w,ch:d.toc.length,pages:d.pages||0,cover:d.cover||null,added:Date.now()};const data={p:d.p,toc:d.toc,w:d.w,pageStart:d.pageStart,pages:d.pages,scanned:!!d.scanned};
 try{await idb.put({id,file:ext==='pdf'?f:null,data})}catch(e){throw new Error('There is not enough storage space on this device to keep that file.')}
 const list=imports();list.unshift(metaRec);store.set('imports',list);closeSheet();checkBadges();renderView();toast(d.scanned?'Added. This PDF is scanned, so it opens as original pages.':'Added to your files');openBook(id)}
async function removeImport(id){await idb.del(id);store.set('imports',imports().filter(x=>x.id!==id));for(const k of ['pos:','hl:','marks:','st:','seen:','pdfmode:'])store.del(k+id);delete cache[id];renderView();toast('File removed from this device')}

/* PDF original pages */
let pdfDoc=null,pdfPage=0,pdfZoom=1,pdfObs=null;
const pageOfPara=i=>{const ps=book.pageStart||[0];let lo2=0;for(let k=0;k<ps.length;k++){if(ps[k]<=i)lo2=k;else break}return lo2};
async function openPdfOriginal(pg){stopSpeak();if(!book.file){toast('The original file is missing');return}const lib=await pdfjs();if(!pdfDoc||pdfDoc._rid!==cur){pdfDoc=await lib.getDocument({data:await book.file.arrayBuffer()}).promise;pdfDoc._rid=cur}
 pdfOrig=true;paged=false;pageEl.className='page scroll';textEl.classList.add('pdfmode');$('tzl').hidden=$('tzr').hidden=true;clearPagedStyles();buildPdfPages(pg)}
function closePdfOriginal(){pdfOrig=false;textEl.classList.remove('pdfmode');pdfObs&&pdfObs.disconnect();textEl.textContent=''}
async function buildPdfPages(pg){const first=await pdfDoc.getPage(1),vp=first.getViewport({scale:1}),W=Math.min(pageEl.clientWidth-16,900)*pdfZoom,ratio=vp.height/vp.width;
 textEl.innerHTML=`<div class="pdfpages${S.pdfInv?' inv':''}">${Array.from({length:pdfDoc.numPages},(_,k)=>`<div class="pg" data-pg="${k}" style="width:${W}px;height:${W*ratio}px"><span class="pn">${k+1}</span></div>`).join('')}</div>`;
 pdfObs&&pdfObs.disconnect();pdfObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)drawPdfPage(e.target)},{root:pageEl,rootMargin:'800px 0px'});for(const el of textEl.querySelectorAll('.pg'))pdfObs.observe(el);pdfGoto(pg)}
async function drawPdfPage(el){if(el.dataset.done)return;el.dataset.done=1;const pg=await pdfDoc.getPage(+el.dataset.pg+1),w=el.clientWidth,vp1=pg.getViewport({scale:1}),dpr=Math.min(2,window.devicePixelRatio||1),vp=pg.getViewport({scale:w/vp1.width*dpr});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;el.style.height='auto';el.prepend(c);await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}
function pdfGoto(pg){const el=textEl.querySelector(`.pg[data-pg="${pg}"]`);if(el)pageEl.scrollTop=el.offsetTop-8;pdfPage=pg;pdfPos()}
function pdfPos(){const N=pdfDoc.numPages;$('rpct').textContent='Page '+(pdfPage+1)+' of '+N;$('rslide').value=Math.round(pdfPage/Math.max(1,N-1)*1000);$('rleft').textContent='';$('rch').textContent='';curI=(book.pageStart||[])[pdfPage]||0;const c=chapterOf(curI);$('rch').textContent=c?nice(c[0]):'';store.set('pos:'+cur,{i:curI,f:pdfPage/Math.max(1,N-1),pg:pdfPage});store.set('last',cur);store.set('seen:'+cur,Date.now())}
pageEl.addEventListener('scroll',()=>{if(!pdfOrig)return;const els=textEl.querySelectorAll('.pg');const top=pageEl.scrollTop+pageEl.clientHeight*.3;let k=0;for(const el of els){if(el.offsetTop<=top)k=+el.dataset.pg;else break}if(k!==pdfPage){pdfPage=k;pdfPos()}},{passive:true});

/* ============ Android back button ============ */
try{const AppP=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;if(AppP)AppP.addListener('backButton',()=>{if(!$('defbox').hidden){$('defbox').hidden=true;return}if(!selbar.hidden){hideSel();return}if(veil.classList.contains('on')){closeSheet();return}if($('drawer').classList.contains('on')){$('drawer').classList.remove('on');return}if(book){closeBook();return}if(view!=='home'){location.hash='#home';return}AppP.exitApp()})}catch(e){}
/* ============ start ============ */
applyTheme();$('kidsbadge').hidden=$('kidsbadge2').hidden=!S.kids;
fetchJSON('catalog.json').then(c=>{CAT=c;byId=Object.fromEntries(CAT.map(b=>[b.id,b]));if(!location.hash)history.replaceState(null,'','#home');route()}).catch(()=>{$('grid').innerHTML='<div class="empty">The library could not load. Check your connection and refresh.</div>'});
}
