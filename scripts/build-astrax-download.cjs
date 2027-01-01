// Assemble the signed Astra Chess X Full APK from immutable Git blobs.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
const dir = config.outputDirectory;
if (!['holiday','public'].includes(dir)) throw new Error('Unexpected output directory');
const dst = path.join(root,dir,'downloads','AstraChessX_v2.0_Full.apk');
fs.mkdirSync(path.dirname(dst),{recursive:true});
const tmp = dst+'.tmp';
const expected = '118a1ef143d206e20bf5ad60e2ca2ca0ce121ba0753cd3bcee12c4d7886aa10c';
const h = crypto.createHash('sha256');let size=0;
try {
  const fd = fs.openSync(tmp,'w');
  try { for (let i=0;i<13;i++) { const chunk=fs.readFileSync(path.join(root,'releases','astrax-2.0','full-'+String(i).padStart(2,'0')+'.part')); if(chunk.length !== (i===12?4738071:5505024)) throw new Error('Invalid chunk '+i); fs.writeFileSync(fd,chunk);h.update(chunk);size+=chunk.length; } } finally { fs.closeSync(fd); }
  if (size!==70798359 || h.digest('hex')!==expected) throw new Error('APK integrity mismatch');
  fs.renameSync(tmp,dst);
  console.log('Astra Chess X Full verified:',size,'bytes');
} catch (err) { try { fs.unlinkSync(tmp); } catch {} throw err; }
