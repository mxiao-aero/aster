const fs=require('fs'),path=require('path');process.chdir(__dirname);
let read=name=>fs.readFileSync(name,'utf8'),image=name=>'data:image/png;base64,'+fs.readFileSync('../assets/'+name).toString('base64');
let src=['sections','model','quality','ideal','step','view','app'].map(n=>read(n+'.js')).join('\n;\n');
let html=read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*CODE*/',()=>src).replace('@@DORSAL@@',()=>image('research-uav-dorsal.png')).replace('@@POD@@',()=>image('research-uav.png'));
if(process.argv.includes('--live'))html=html.replace('// LIVE',`if(location.hostname==='127.0.0.1'){
 let version;setInterval(async()=>{try{let n=await (await fetch('/version')).text();if(version&&version!==n&&!first&&!$('modal').open){sessionStorage.setItem('aster-preview',JSON.stringify({...state(),undo,redo,reference,mode,active,opened,foilEnd,scroll:$('editor').scrollTop,view:r.snapshot()}));location.reload()}else if(!version)version=n}catch{}},3300)
}`);
fs.writeFileSync('../Aster.tmp',html);fs.renameSync('../Aster.tmp','../Aster.html');
