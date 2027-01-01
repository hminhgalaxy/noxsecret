// Derive the exact signed v3.3 APK from the already verified v3.2 Full build.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),dir=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8')).outputDirectory;
if(!['holiday','public'].includes(dir))throw Error('Unexpected outputDirectory');
const folder=path.join(root,dir,'downloads'),release=path.join(root,'releases','darkchess-3.3');
const m=JSON.parse(fs.readFileSync(path.join(release,'delta.json'),'utf8'));
const base=fs.readFileSync(path.join(folder,'DarkChess_v3.2_Full.apk')),patch=fs.readFileSync(path.join(release,'delta.bin')),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
if(base.length!==70787380||sha(base)!=='7c97851c0df2d244b8e0169798432d0e4243d1dbd8af92efc92015f42b13e9cd'||m.base_sha256!==sha(base)||m.target_sha256!=='192a553d38f4e74b20e76c4d31dcd5632ac34b9832f9ff1d857f1c9fb386ddb7'||patch.length!==m.patch_size||sha(patch)!==m.patch_sha256)throw Error('Release integrity mismatch');
const output=path.join(folder,'DarkChess_v3.3_Full.apk'),tmp=output+'.tmp',h=crypto.createHash('sha256');let size=0;
try{const fd=fs.openSync(tmp,'w');try{for(const seg of m.segments){let c=seg.copy||seg.patch;if(!Array.isArray(c)||c.length!==2||!c.every(Number.isSafeInteger)||c[0]<0||c[1]<0)throw Error('Invalid segment');let [off,len]=c,b=seg.copy?base:patch;if(off+len>b.length)throw Error('Offset out of bounds');let x=b.subarray(off,off+len);fs.writeFileSync(fd,x);h.update(x);size+=x.length;}}finally{fs.closeSync(fd);}if(size!==70795572||h.digest('hex')!==m.target_sha256)throw Error('Final APK integrity mismatch');fs.renameSync(tmp,output);console.log('DarkChess 3.3 Full APK verified:',size);}finally{try{fs.unlinkSync(tmp)}catch{}}
