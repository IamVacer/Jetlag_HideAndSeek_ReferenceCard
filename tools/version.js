// Stamps sw.js with a fingerprint of the files it keeps, so phones fetch the new version. Run after every change.
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),crypto=require('crypto');
const f=path.join(R,'sw.js'),s=fs.readFileSync(f,'utf8'),h=crypto.createHash('sha256');
for(const n of eval(/const FILES=(\[.*?\]);/s.exec(s)[1]))h.update(fs.readFileSync(path.join(R,n==='./'?'index.html':n)));
h.update(s.replace(/const VERSION='.*?'/,''));
const v=h.digest('hex').slice(0,10),now=/const VERSION='(.*?)'/.exec(s)[1];
if(process.argv[2]==='check'){if(v!==now){console.error('sw.js is out of date: run node tools/version.js');process.exit(1)}console.log('version '+v+' is current')}
else{fs.writeFileSync(f,s.replace(/const VERSION='.*?'/,`const VERSION='${v}'`));console.log('version '+v)}
