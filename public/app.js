import {login} from './login.js'
const $=id=>document.getElementById(id), api='/api/vault?op=',box=$('loginBox'),vault=$('vault')
let files=[],unlocked=false
async function call(op,body=null,extra=''){
 const r=await fetch(api+op+extra,{credentials:'same-origin',cache:'no-store',method:body===null?'GET':'POST',headers:body===null?{}:{'Content-Type':'application/json'},body:body===null?null:JSON.stringify(body)})
 const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.message||('HTTP '+r.status));return data
}
const setStatus=s=>{$('status').textContent=s}
function countdown(){const d=Math.max(0,Math.floor((Date.UTC(2027,0,16,2)-Date.now())/1000));for(const [id,x] of [['dd',Math.floor(d/86400)],['hh',Math.floor(d/3600)%24],['mm',Math.floor(d/60)%60],['ss',d%60]])$(id).textContent=String(x).padStart(2,'0')}
countdown();setInterval(countdown,1000)
function publicView(on,owner=false){unlocked=on;$('count').hidden=!on&&!owner;$('badge').textContent=on?'PUBLIC COUNTDOWN':'PRIVATE';$('toggle').textContent=on?'Lock access':'Unlock public';$('subtitle').textContent=on?'Coming soon · Một thế giới đang chờ bạn.':'Studio workspace · Quyền truy cập hạn chế.'}
async function open(u){box.hidden=true;vault.hidden=false;document.body.classList.add('owner');$('email').textContent=u.email;publicView(!!u.unlocked,true);try{files=await call('list');render()}catch(e){setStatus(e.message)}}
async function start(){
 const p=await call('public').catch(()=>({unlocked:false}));publicView(p.unlocked)
 const me=await call('me').catch(()=>null);if(me)return open(me)
 login(box,async data=>{await call('login',data);const me=await call('me');if(!me)throw Error('Access denied');await open(me)})
}
$('logout').onclick=async()=>{await call('logout',{});location.reload()}
$('toggle').onclick=async()=>{if(!unlocked&&!confirm('Cho phép mọi người xem countdown? Kho mã nguồn vẫn riêng tư.'))return;try{const r=await call('toggle',{unlocked:!unlocked});publicView(r.unlocked,true)}catch(e){setStatus(e.message)}}
function format(n){return n>1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB'}
function render(){const query=$('search').value.toLowerCase(),el=$('files');el.replaceChildren();$('fileCount').textContent=files.length+' files in private archive';const order=n=>n==='00_READ_FIRST.md'?0:n==='GardenOfDawn_Private_Handoff.zip'?1:n==='GardenOfDawn_Homestead.zip'?2:3;const shown=files.filter(x=>x.name.toLowerCase().includes(query)).sort((a,b)=>order(a.name)-order(b.name)||a.name.localeCompare(b.name))
 if(!shown.length)el.textContent='Không có tệp phù hợp.'
 for(const f of shown){const row=document.createElement('div');row.className='file';const info=document.createElement('div'),name=document.createElement('strong'),small=document.createElement('small'),actions=document.createElement('div');actions.className='actions';name.textContent=f.name;small.textContent=format(f.size);info.className='file-name';const badge=document.createElement('span'),details=document.createElement('div');badge.className='file-badge';badge.textContent=(f.name.split('.').pop()||'FILE').slice(0,4).toUpperCase();details.className='file-details';details.append(name,small);info.append(badge,details);const get=document.createElement('button');get.textContent='Download';get.onclick=()=>download(f,false);actions.append(get)
 if(/\.(txt|md|json|lua|luau)$/i.test(f.name)&&f.size<3000000){const look=document.createElement('button');look.textContent='Read';look.onclick=()=>download(f,true);actions.append(look)}
 row.append(info,actions);el.append(row)}
}
$('search').oninput=render
function decode(b64){const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a}
function encode(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
async function download(f,preview){try{setStatus('Downloading '+f.name);const parts=[];for(let i=0;i<f.count;i++){const data=await call('download',null,'&id='+encodeURIComponent(f.id)+'&n='+i);parts.push(decode(data.data));setStatus('Downloading '+(i+1)+'/'+f.count)}const blob=new Blob(parts,{type:'application/octet-stream'});const a=await blob.arrayBuffer(),h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');if(h!==f.sha256)throw Error('Checksum mismatch');if(preview){$('preview').hidden=false;$('readTools').hidden=false;$('preview').textContent=await blob.text()}else{const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=f.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}setStatus('Verified SHA-256 · '+f.name)}catch(e){setStatus(e.message)}}
$('upload').onchange=async()=>{const input=$('upload');try{for(const f of input.files){if(f.size>100*1048576||!f.size)throw Error('File size unsupported');const id=crypto.randomUUID(),raw=new Uint8Array(await f.arrayBuffer()),count=Math.ceil(f.size/524288),sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');for(let n=0;n<count;n++){await call('chunk',{id,n,data:encode(raw.slice(n*524288,(n+1)*524288))});setStatus(f.name+' '+(n+1)+'/'+count)}await call('finish',{id,name:f.name,size:f.size,count,sha256})}files=await call('list');render();setStatus('Upload complete')}catch(e){setStatus(e.message)}finally{input.value=''}}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('preview').textContent);setStatus('Copied to clipboard')}catch{setStatus('Select text to copy')}}
start()
