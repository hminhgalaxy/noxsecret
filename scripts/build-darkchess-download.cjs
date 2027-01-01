// Reconstruct exact signed DarkChess 3.1 APK without re-uploading unchanged NNUE data.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),dir=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8')).outputDirectory;
if(!['public','holiday'].includes(dir))throw Error('Unexpected outputDirectory');
const r=path.join(root,'releases','darkchess-3.1'),m=JSON.parse(fs.readFileSync(path.join(r,'delta.json'),'utf8'));
const patch=fs.readFileSync(path.join(r,'delta.bin'));const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
if(m.base_sha256!=='74992c1e7c1f1cca7ea9bbed4690dce0e6365447ef77c3797c688cb56069b715'||m.target_sha256!=='7f93067dad6cd7c0caadc952080c754283053b63912f1dbce03e07d71bbf92e5'||patch.length!==m.patch_size||sha(patch)!==m.patch_sha256)throw Error('Invalid release manifest');
const output=path.join(root,dir,'downloads','DarkChess_v3.1_Full.apk');fs.mkdirSync(path.dirname(output),{recursive:true});
const base=path.join(root,'.darkchess-base.tmp'),tmp=output+'.tmp';
try{
 const bfd=fs.openSync(base,'w');const bh=crypto.createHash('sha256');let bsize=0;
 try{for(let i=0;i<13;i++){let x=fs.readFileSync(path.join(r,'base-'+String(i).padStart(2,'0')+'.part'));if(x.length!==(i===12?4599272:5505024))throw Error('Invalid part '+i);fs.writeFileSync(bfd,x);bh.update(x);bsize+=x.length;}}finally{fs.closeSync(bfd);}
 if(bsize!==70659560||bh.digest('hex')!==m.base_sha256)throw Error('Base integrity mismatch');
 const src=fs.openSync(base,'r'),dst=fs.openSync(tmp,'w'),outHash=crypto.createHash('sha256'),buf=Buffer.alloc(1024*1024);let written=0;
 try{for(const seg of m.segments){const c=seg.copy||seg.patch;if(!Array.isArray(c)||c.length!==2||!c.every(Number.isSafeInteger)||c[0]<0||c[1]<0)throw Error('Invalid delta segment');let [off,len]=c;if(seg.copy){if(off+len>bsize)throw Error('Copy offset invalid');for(let j=0;j<len;){const n=Math.min(buf.length,len-j);if(fs.readSync(src,buf,0,n,off+j)!==n)throw Error('Incomplete read');const x=buf.subarray(0,n);fs.writeFileSync(dst,x);outHash.update(x);j+=n;written+=n}}else{if(off+len>patch.length)throw Error('Patch offset invalid');const x=patch.subarray(off,off+len);fs.writeFileSync(dst,x);outHash.update(x);written+=x.length;}}}finally{fs.closeSync(src);fs.closeSync(dst);}
 if(written!==70667813||outHash.digest('hex')!==m.target_sha256)throw Error('Final signed APK hash mismatch');fs.renameSync(tmp,output);console.log('DarkChess 3.1 Full APK verified:',written,'bytes');
}finally{for(const p of [base,tmp])try{fs.unlinkSync(p)}catch{}}
