import fs from 'node:fs'
const files={}
for(const f of fs.readdirSync('public',{recursive:true})){
 if(fs.statSync('public/'+f).isFile()){
 const type=({js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',webmanifest:'application/manifest+json',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'})[f.split('.').pop()]||'text/plain'
 files['/'+f.replaceAll('\\','/')]=[type,fs.readFileSync('public/'+f).toString('base64')]
 }
}
fs.writeFileSync('worker/index.js','const assets='+JSON.stringify(files)+';\n'+fs.readFileSync('worker/api.txt','utf8'))
