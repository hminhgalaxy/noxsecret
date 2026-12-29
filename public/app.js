import {login} from './login.js'
const $=id=>document.getElementById(id),api='/api/vault?op=',box=$('loginBox'),vault=$('vault')
let files=[],unlocked=false,busy=false
const canonical={bootstrap:'BOOTSTRAP_PROMPT.md',handoff:'HANDOFF_CODE.md',master:'MASTER_PROMPT.md',timeline:'LEGACY_TIMELINE.json'}
const findFile=key=>files.find(f=>f.name.toLowerCase().split('/').pop()===canonical[key].toLowerCase())
async function call(op,body=null,extra=''){
 const r=await fetch(api+op+extra,{credentials:'same-origin',cache:'no-store',method:body===null?'GET':'POST',headers:body===null?{}:{'Content-Type':'application/json'},body:body===null?null:JSON.stringify(body)})
 const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.message||('HTTP '+r.status));return data
}
const setStatus=s=>{$('status').textContent=s}
function countdown(){const d=Math.max(0,Math.floor((Date.UTC(2027,0,16,2)-Date.now())/1000));for(const [id,x] of [['dd',Math.floor(d/86400)],['hh',Math.floor(d/3600)%24],['mm',Math.floor(d/60)%60],['ss',d%60]])$(id).textContent=String(x).padStart(2,'0')}
countdown();setInterval(countdown,1000)
function publicView(on,owner=false){unlocked=on;$('count').hidden=!on&&!owner;$('badge').textContent=on?'PUBLIC COUNTDOWN':'PRIVATE';$('toggle').textContent=on?'Lock access':'Unlock public';$('subtitle').textContent=owner?'Private workspace · Tiếp nối khu vườn của bạn.':on?'Coming soon · Một thế giới đang chờ bạn.':'Studio workspace · Quyền truy cập hạn chế.'}
async function refresh(){files=await call('list');render();await Promise.all([renderTimeline(),renderRecognition()])}
async function open(u){box.hidden=true;vault.hidden=false;document.body.classList.add('owner');$('email').textContent=u.email;publicView(!!u.unlocked,true);try{await refresh()}catch(e){setStatus(e.message)}}
async function start(){
 const p=await call('public').catch(()=>({unlocked:false}));publicView(p.unlocked)
 const me=await call('me').catch(()=>null);if(me)return open(me)
 login(box,async data=>{await call('login',data);const me=await call('me');if(!me)throw Error('Access denied');await open(me)})
}
$('logout').onclick=async()=>{try{await call('logout',{});location.reload()}catch(e){setStatus(e.message)}}
$('toggle').onclick=async()=>{if(!unlocked&&!confirm('Cho phép mọi người xem countdown? Kho mã nguồn vẫn riêng tư.'))return;try{const r=await call('toggle',{unlocked:!unlocked});publicView(r.unlocked,true)}catch(e){setStatus(e.message)}}
function format(n){return n>1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB'}
function render(){
 const query=$('search').value.toLowerCase().trim(),el=$('files');el.replaceChildren();$('fileCount').textContent=files.length+' files in private archive'
 for(const [key,id] of [['bootstrap','copyBootstrap'],['handoff','copyHandoff'],['master','masterPrompt']])$(id).disabled=!findFile(key)
 const order=n=>n.includes('BOOTSTRAP_PROMPT')?0:n.includes('HANDOFF_CODE')?1:n.includes('MASTER_PROMPT')?2:n.includes('LEGACY_TIMELINE')?3:n==='00_READ_FIRST.md'?4:n==='GardenOfDawn_Private_Handoff.zip'?5:n==='GardenOfDawn_Homestead.zip'?6:7
 const shown=files.filter(x=>x.name.toLowerCase().includes(query)).sort((a,b)=>order(a.name)-order(b.name)||a.name.localeCompare(b.name))
 if(!shown.length)el.textContent='Không có tệp phù hợp.'
 for(const f of shown){const row=document.createElement('div');row.className='file';const info=document.createElement('div'),name=document.createElement('strong'),small=document.createElement('small'),actions=document.createElement('div');actions.className='actions';name.textContent=f.name;small.textContent=format(f.size);info.className='file-name';const badge=document.createElement('span'),details=document.createElement('div');badge.className='file-badge';badge.textContent=(f.name.split('.').pop()||'FILE').slice(0,4).toUpperCase();details.className='file-details';details.append(name,small);info.append(badge,details);const get=document.createElement('button');get.textContent='Download';get.onclick=()=>download(f,false);actions.append(get)
 if(/\.(txt|md|json|lua|luau)$/i.test(f.name)&&f.size<3000000){const look=document.createElement('button');look.textContent='Read';look.onclick=()=>download(f,true);actions.append(look)}
 row.append(info,actions);el.append(row)}
}
$('search').oninput=render
function decode(b64){const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a}
function encode(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')
async function fetchVerified(f,notify=false){
 const parts=[];for(let i=0;i<f.count;i++){const data=await call('download',null,'&id='+encodeURIComponent(f.id)+'&n='+i);parts.push(decode(data.data));if(notify)setStatus('Reading '+f.name+' '+(i+1)+'/'+f.count)}
 const blob=new Blob(parts,{type:'application/octet-stream'});const raw=await blob.arrayBuffer();if(raw.byteLength!==f.size||await hash(raw)!==f.sha256)throw Error('Checksum mismatch');return blob
}
function showText(value){$('preview').hidden=false;$('readTools').hidden=false;$('preview').textContent=value}
async function copyText(value){try{await navigator.clipboard.writeText(value);setStatus('Copied to clipboard');return true}catch{showText(value);const range=document.createRange();range.selectNodeContents($('preview'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);setStatus('Text selected · copy it using your device menu');return false}}
async function download(f,preview){if(!f||busy)return;busy=true;try{setStatus('Reading '+f.name);const blob=await fetchVerified(f,true);if(preview){showText(await blob.text())}else{const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=f.name.split('/').pop();link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)}setStatus('Verified SHA-256 · '+f.name)}catch(e){setStatus(e.message)}finally{busy=false}}
async function copyFile(key,button){const f=findFile(key);if(!f||busy)return;busy=true;const label=button.querySelector('.quick-action');try{label.textContent='Reading…';setStatus('Reading '+f.name);const blob=await fetchVerified(f,true);const copied=await copyText(await blob.text());label.textContent=copied?'Copied ✓':'Text selected';setTimeout(()=>{label.textContent='Copy ↗'},2500)}catch(e){setStatus(e.message);label.textContent='Try again'}finally{busy=false}}
$('copyBootstrap').onclick=()=>copyFile('bootstrap',$('copyBootstrap'))
$('copyHandoff').onclick=()=>copyFile('handoff',$('copyHandoff'))
$('masterPrompt').onclick=()=>download(findFile('master'),false)
async function renderRecognition(){const f=findFile('handoff');$('recognition').hidden=true;if(!f)return;try{const txt=await(await fetchVerified(f)).text(),match=txt.match(/^#\s*([A-Z0-9-]{8,100})\s*$/m);if(!match)return;$('recognitionCode').textContent=match[1];$('recognition').hidden=false}catch{}}
$('copyRecognition').onclick=()=>copyText($('recognitionCode').textContent)
async function renderTimeline(){
 const el=$('timelineEntries'),f=findFile('timeline');el.replaceChildren()
 if(!f){const p=document.createElement('p');p.className='timeline-note';p.textContent='Lịch sử dự án đang được bổ sung.';el.append(p);return}
 try{const data=JSON.parse(await(await fetchVerified(f)).text()),entries=Array.isArray(data)?data:data.entries
 if(!Array.isArray(entries))throw Error('Invalid timeline')
 for(const item of entries.slice(0,40)){const row=document.createElement('article');row.className='timeline-entry';const date=document.createElement('time'),title=document.createElement('div'),summary=document.createElement('p');date.className='timeline-date';title.className='timeline-title';date.textContent=String(item.date||'').slice(0,80);title.textContent=String(item.title||'').slice(0,180);summary.textContent=String(item.summary||'').slice(0,1000);row.append(date,title,summary);el.append(row)}
 }catch(e){const p=document.createElement('p');p.className='timeline-note';p.textContent='Không thể tải lịch sử dự án.';el.append(p)}
}
$('upload').onchange=async()=>{const input=$('upload');if(busy)return;busy=true;try{for(const f of input.files){if(f.size>100*1048576||!f.size)throw Error('File size unsupported');const id=crypto.randomUUID(),raw=new Uint8Array(await f.arrayBuffer()),count=Math.ceil(f.size/524288),sha256=await hash(raw);for(let n=0;n<count;n++){await call('chunk',{id,n,data:encode(raw.slice(n*524288,(n+1)*524288))});setStatus(f.name+' '+(n+1)+'/'+count)}await call('finish',{id,name:f.name,size:f.size,count,sha256})}await refresh();setStatus('Upload complete')}catch(e){setStatus(e.message)}finally{busy=false;input.value=''}}
$('copy').onclick=()=>copyText($('preview').textContent)
start()
