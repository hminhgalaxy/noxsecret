const fs=require('node:fs')
for(const path of ['assets','.well-known','index.html','manifest.webmanifest','opensearch.xml','robots.txt','er.original.html'])
 if(fs.existsSync(path)) fs.cpSync(path,'site-dist/'+path,{recursive:true})
fs.cpSync('noel/dist','site-dist/assets/noel',{recursive:true})
