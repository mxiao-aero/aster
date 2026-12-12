'use strict';
(()=>{
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],icons={
 undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',redo:'M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
 reset:'M4 3v6h6M4 9a9 9 0 1 1 0 7',open:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8H3Z',save:'M4 4h13l3 3v13H4V4ZM8 4v6h8V4M8 20v-6h8v6',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',box:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10',
 layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 split:'M9 4H4v16h5M15 4h5v16h-5M12 2v20M5 10l4-4m-4 9 4-4m-4 9 4-4',
 fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',mesh:'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',
 bands:'M3 21C3 11 13 13 13 3m-5 18C8 11 18 13 18 3m-5 18c0-6 6-9 8-11M3 12c3-3 5-5 5-9',
 image:'M3 4h18v16H3zM4 17l5-5 4 4 3-3 5 5M16 8a1 1 0 1 0 .01 0',
 check:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12l3 3 6-6',close:'M6 6l12 12M18 6 6 18'};
function icon(n){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>'}
all('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)));
const {schema,defaults,groups}=Aster;
let p={...defaults},undo=[],redo=[],b,dirty=false,timer,refine,frame,active='shape',mode=0,opened='Main wing',lastQ,reference=null,first,toastTime;
const r=Viewer($('canvas'));
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTime);toastTime=setTimeout(()=>$('toast').classList.remove('show'),3500)}
function modal(title,html,wide=false){$('modalTitle').textContent=title;$('modalBody').innerHTML=html;$('modal').classList.toggle('wide',wide);if(!$('modal').open)$('modal').showModal()}
$('close').onclick=()=>$('modal').close();
$('modal').onclick=e=>{if(e.target===$('modal')&&e.target.getBoundingClientRect().left>e.clientX)$('modal').close()};
const fixed=(x,d=2)=>Number(x).toFixed(d),prec=s=>Math.max(String(s.step).split('.')[1]?.length||0,String(s.value).split('.')[1]?.length||0);
const label=(k,v)=>Number(v.toFixed(Math.max(prec(schema[k]),3)));
const downloads=(name,data,mime='application/json')=>{
 let u=URL.createObjectURL(new Blob([data],{type:mime}));let a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)
};
function saveJson(name,x){downloads(name+'.json',JSON.stringify(x,null,2)+'\n')}
function state(){return {format:'aster-1',parameters:{...p}}}
function updateUI(){
 let n=Object.keys(p).filter(k=>p[k]!==defaults[k]).length;
 $('status').textContent=n?n+' edit'+(n===1?'':'s'):'Baseline';
 $('undo').disabled=undo.length===0;$('redo').disabled=redo.length===0;$('reset').disabled=!n;
 if($('ar')){$('ar').value=fixed(p.lipW/p.lipH,3);$('art').textContent='Width to height';}
 updateFoils();if(active==='shape')for(let [k,s] of Object.entries(schema)){
  let sl=$('s'+k);if(!sl)continue;
  sl.value=p[k];sl.style.setProperty('--pos',100*(p[k]-s.lo)/(s.hi-s.lo)+'%');
  if($('n'+k)!==document.activeElement)$('n'+k).value=label(k,p[k]);
  sl.parentElement.classList.toggle('changed',p[k]!==defaults[k]);
 }
}
function meta(){
 const m=b.metrics,alerts=m.alerts;
 $('partcount').textContent=b.parts.length+' bodies';$('notices').textContent=alerts||'';
 $('stats').innerHTML=[['Span',fixed(p.span)+' m'],['Length',fixed(p.length)+' m'],['Wing area',fixed(m.reference_area_m2)+' m²'],['Aspect ratio',fixed(m.aspect_ratio)],['Tank volume',fixed(m.tank_envelopes_l,1)+' L']].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+
 '<button id="checklink" class="'+(alerts?'warn':'ok')+'">'+icon('check')+(alerts?alerts+' layout alert'+(alerts===1?'':'s'):b.checks.length+' checks passed')+'</button>';
 $('checklink').onclick=()=>tab('checks');
}
function rebuild(coarse=false){
 cancelAnimationFrame(frame);clearTimeout(refine);dirty=false;
 try{
  if(!b||Object.keys(p).some(k=>p[k]!==b.p[k])){b=Aster.build(p);lastQ=null}
  r.load(b,coarse);meta();updateUI();
  if(coarse)refine=setTimeout(()=>rebuild(),155);
  if(active!=='shape')panel();
 }catch(e){toast(e.message);console.error(e)}
}
function commit(q){
 const next=Aster.params(q);
 if(next.rootFamily===1||next.tipFamily===1)Aster.build(next);
 undo.push({...p});if(undo.length>100)undo.shift();redo.length=0;p=next;rebuild();
}
function edit(k,v,move=false){
 const s=schema[k];if(!Number.isFinite(v))return updateUI();
 let x=Aster.math.clamp(s.step===1?Math.round(v):+v.toFixed(5),s.lo,s.hi);
 if(x===p[k]){updateUI();return}
 if(!first){undo.push({...p});if(undo.length>100)undo.shift();redo.length=0;first=true}
 p[k]=x;
 updateUI();if(!move){first=false;rebuild();return}
 if(!dirty){dirty=true;frame=requestAnimationFrame(()=>rebuild(true))}
}
function finish(){first=false;if(dirty)rebuild()}
function history(from,to){if(!from.length)return;to.push({...p});p=from.pop();rebuild()}
$('undo').onclick=()=>history(undo,redo);$('redo').onclick=()=>history(redo,undo);$('reset').onclick=()=>commit(defaults);
$('save').onclick=()=>saveJson('Aster-design',state());$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{let data=JSON.parse(await e.target.files[0].text());let q=Aster.params(data.parameters||data);commit(q);toast('Design loaded')}catch(err){toast(err.message)}finally{e.target.value=''}};
function tab(k){active=k;all('[data-tab]').forEach(el=>el.classList.toggle('active',el.dataset.tab===k));panel();$('editor').scrollTop=0}
all('[data-tab]').forEach(e=>e.onclick=()=>tab(e.dataset.tab));
function field(k){
 const s=schema[k],attrs=' min="'+s.lo+'" max="'+s.hi+'" step="'+s.step+'" ';
 return '<div class="field" title="'+(s.hint||s.label)+' · '+s.lo+' – '+s.hi+' '+s.unit+'"><div class="label"><label for="n'+k+'">'+s.label+'</label><span class="value"><input id="n'+k+'" type="number"'+attrs+'><span>'+s.unit+'</span></span></div><input type="range" id="s'+k+'" aria-label="'+s.label+'"'+attrs+'></div>'
}
let foilEnd='root',grab=null;
function airfoils(){
 const opts=['0009','0010','0012','0015','1409','1410','1412','2410','2412','2414','2415','3410','3412','4410','4412','4415','4512'];
 return '<div class="foils">'+['Root','Tip'].map((title,i)=>'<div><label for="pf'+i+'">'+title+'</label><select id="pf'+i+'"><option value="">Custom 4-digit</option><option value="CST">CST · editable</option><optgroup label="NACA four digit">'+
 opts.filter(v=>i||+v.slice(2)>=9).map(v=>'<option value="'+v+'">NACA '+v+'</option>').join('')+'</optgroup><optgroup label="NACA six series">'+Aster.naca6.map((key,j)=>'<option value="S'+j+'">NACA '+key+'</option>').join('')+'</optgroup></select></div>').join('')+
 '</div><svg id="sections" aria-label="Root and tip section comparison" viewBox="0 0 300 90"></svg><div id="csttools"><button id="croot">Edit root</button><button id="ctip">Edit tip</button><button id="dat">Save .dat</button></div>'+
 '<p id="profileNote" class="small"></p><svg id="cstChart" viewBox="0 0 320 182" aria-label="Draggable CST ordinates"></svg><div id="cstfields"></div><p id="shapeNote" class="small"></p>'
}
const anchors=[.042,.2,.397,.59,.78,.933];
function updateFoils(){
 if(!$('sections'))return;
 const m=Aster.master(p);
 let html='<path d="M8 48H292" stroke="#9dafba" stroke-dasharray="3 3"/>';
 for(let i=0;i<=1;i++){
  const end=i?'tip':'root',f=p[end+'Family'];
  let a=m.plan(i),q=Math.round(a.thick*100),c=+(a.camber*100).toFixed(4),s=c?+(a.center*10).toFixed(4):0;
  let v=String(c)+s+String(q).padStart(2,'0');
  let sel=$('pf'+i);sel.value=f?(f===1?'CST':'S'+(f-2)):Number.isInteger(c)&&Number.isInteger(s)&&Math.abs(a.thick*100-q)<1e-6&&[...sel.options].some(o=>o.value===v)?v:'';
  const edge=side=>Array.from({length:101},(_,j)=>m.endpoint(end,(1-Math.cos(Math.PI*j/100))/2,side));
  let pts=[...edge(1),...edge(-1).reverse()].map(([x,y])=>(8+284*x).toFixed(2)+','+(48-284*y).toFixed(2));
  html+='<path d="M'+pts.join('L')+'Z" stroke="'+(i?'#d36333':'#007a75')+'" stroke-width="1.4" fill="'+(i?'#ea6c2112':'#00696312')+'"/>';
  for(let id of (i?['tipThick','tipCamber','tipPos']:['thick','camber','camberPos']))$('s'+id).parentElement.hidden=!!f;
  $('c'+end).classList.toggle('active',end===foilEnd);
 }
 $('sections').innerHTML=html;
 const e=foilEnd,editable=p[e+'Family']===1,chart=$('cstChart');
 chart.style.display=editable?'block':'none';
 $('profileNote').innerHTML=editable?'Drag a dot vertically to change a CST weight. The chart exaggerates height.':'<button class="action" id="convert">Fit '+e+' to CST</button>';
 if(!editable)$('convert').onclick=()=>commit(Aster.asCST(p,e));
 $('shapeNote').textContent=p.rootFamily>1||p.tipFamily>1?'Tabulated 6-series ordinates from PDAS. The loft adds a small trailing-edge closure.':'The chart shows generating sections. The skin rounds the trailing edge.';
 $('cstfields').hidden=!editable;
 if(!editable)return;
 let d='<path stroke="#c8d8df" stroke-width="1" d="M8 96H312 M8 52H312M8 140H312"/>';
 for(let j=0;j<2;j++){
  let sign=j?-1:1,col=j?'#d26533':'#007872';
  const pt=x=>[8+304*x,96-646*m.endpoint(e,x,sign)[1]];
  const curve=Array.from({length:151},(_,i)=>pt((1-Math.cos(Math.PI*i/150))/2).map(x=>x.toFixed(2)).join(','));
  d+='<path d="M'+curve.join('L')+'" fill="none" stroke="'+col+'" stroke-width="1.8"/>';
  anchors.forEach((x,i)=>{
   let [cx,cy]=pt(x),k=e+(j?'L':'U')+i;
   d+='<circle data-ct="'+k+'" cx="'+cx+'" cy="'+cy+'" r="5.3" fill="white" stroke="'+col+'" stroke-width="2.3"><title>'+k+' '+p[k]+'</title></circle>';
  });
 }
 chart.innerHTML=d;
 if($('cstfields').dataset.end!==e){
  $('cstfields').dataset.end=e;
  $('cstfields').innerHTML=['U','L'].map(h=>'<div>'+anchors.map((_,i)=>'<label>'+h+i+'<input type="number" step=".005" min="-.65" max=".65" id="'+e+h+i+'"></label>').join('')+'</div>').join('');
  all('#cstfields input').forEach(el=>el.onchange=()=>{setWeight(el.id,el.valueAsNumber,false);el.value=p[el.id]});
 }
 all('#cstfields input').forEach(el=>{if(el!==document.activeElement)el.value=fixed(p[el.id],4)})
}
function setWeight(k,value,drag){
 let i=k.slice(-1),e=k.slice(0,-2),upper=k.at(-2)==='U',other=p[e+(upper?'L':'U')+i];
 if(!Number.isFinite(value))return;
 let lo=upper?Math.max(-.25,other+.035):-.46,hi=upper?.54:Math.min(.25,other-.035);
 edit(k,Aster.math.clamp(value,lo,hi),drag);
}
function bindFoil(){
 const svg=$('cstChart');
 for(let i=0;i<=1;i++){
  const e=i?'tip':'root';
  $('pf'+i).onchange=ev=>{
   foilEnd=e;const v=ev.target.value;
   if(v==='CST')return commit(Aster.asCST(p,e));
   let [a,s,d]=i?['tipCamber','tipPos','tipThick']:['camber','camberPos','thick'];
   if(v.startsWith('S')){let j=+v.slice(1);return commit({...p,[e+'Family']:2+j,[d]:+Aster.naca6[j].slice(-2)})}
   const q=v?{[a]:+v[0],[s]:Number(v[1])*10||40,[d]:+v.slice(2)}:{};
   commit({...p,...q,[e+'Family']:0});
  };
  $('c'+e).onclick=()=>{foilEnd=e;updateFoils()};
 }
 svg.onpointerdown=ev=>{
  const k=ev.target.dataset.ct;if(!k)return;ev.preventDefault();
  let j=Number(k.slice(-1)),scale=svg.getBoundingClientRect().width/320;
  grab={k,y:ev.clientY,value:p[k],factor:1/(646*scale*Aster.bernstein(anchors[j])[j])};
  svg.setPointerCapture(ev.pointerId);
 };
 svg.onpointermove=ev=>{if(grab)setWeight(grab.k,grab.value-(ev.clientY-grab.y)*grab.factor,true)};
 svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=()=>{if(grab){grab=null;finish()}};
 $('dat').onclick=()=>{
  let m=Aster.master(p),pts=[];
  for(let i=-100;i<=100;i++){
   let x=.5-.5*Math.cos(Math.PI*i/100);
   pts.push(m.endpoint(foilEnd,x,i<=0?1:-1).map(x=>fixed(x,8)).join('  '));
  }
  downloads('Aster-'+foilEnd+'.dat','Aster '+foilEnd+'\n'+pts.join('\n')+'\n','text/plain');
 };
}
function metric(k,v){return '<div class="metric"><span>'+k+'</span><b>'+v+'</b></div>'}
function detailTools(name){
 const labels={wing:'Wing root',tail:'Tail root',mouth:'Inlet lip',passage:'Duct cutaway'};
 const items=({'Wing fairing':['wing'],'V-tail':['tail'],'Dorsal inlet':['mouth','passage'],'Engine envelope':['passage']})[name];
 if(!items)return '';
 return '<div class="detailTools">'+items.map(k=>'<button data-detail="'+k+'">'+icon('fit')+labels[k]+'</button>').join('')+'</div>';
}
function panel(){
 let pane=$('editor');
 if(active==='shape'){
  pane.innerHTML='<div class="list">'+Object.entries(groups).map(([name,ids])=>'<details '+(opened===name?'open':'')+'><summary>'+name+'<small>'+String(ids.length).padStart(2,'0')+'</small></summary>'+detailTools(name)+(name==='Airfoils'?airfoils():name==='Dorsal inlet'?'<div class="label"><label id="art" for="ar">Width to height</label><span class="value"><input type="number" step=".01" id="ar"><span>W/H</span></span></div><p class="small">Ratio changes the width first, then the height within range.</p>':'')+ids.map(field).join('')+'</details>').join('')+'</div>';
  all('summary').forEach((e,i)=>e.onclick=ev=>{
   ev.preventDefault();let open=e.parentNode.open;all('details').forEach(d=>d.open=false);
   e.parentNode.open=!open;opened=open?'':Object.keys(groups)[i];if(!open)pane.scrollTop=e.offsetTop-pane.offsetTop-5;
  });
  $('ar').onchange=e=>{let x=e.target.valueAsNumber;if(!x||x<0){updateUI();return}let w=Aster.math.clamp(p.lipH*x,.37,.53),h=Aster.math.clamp(w/x,.14,.235);commit({...p,lipW:w,lipH:h})};
  all('[data-detail]').forEach(el=>el.onclick=()=>{
   let k=el.dataset.detail;
   if(k==='passage')for(const id of ['skin','duct','engine'])r.hidden.delete(id);
   setMode(k==='passage'?2:0);r.detail(k);
  });
  bindFoil();
  for(let k of Object.keys(p)){
   let el=$('s'+k),box=$('n'+k);if(!el)continue;
   el.oninput=()=>edit(k,+el.value,true);
   el.onchange=el.onblur=finish;
   el.ondblclick=()=>edit(k,defaults[k]);
   box.onchange=()=>{edit(k,box.valueAsNumber);box.value=label(k,p[k])};
   box.onkeydown=e=>{if(e.key==='Enter')box.blur()};
  }
  updateUI();
 }else if(active==='checks'){
  pane.innerHTML='<div class="list"><h3>Layout checks</h3><p>Signed estimates in millimetres. A negative value flags a packaging conflict. These tests do not cover every part pair.</p>'+[...b.checks].sort((a,b)=>a.ok-b.ok).map(c=>'<div class="checks"><div class="head">'+c.name+'<b class="'+(c.ok?'ok':'warn')+'">'+(c.value>0?'+':'')+fixed(c.value*1000,1)+' mm</b></div><p>'+c.desc+'</p>'+(c.at?'<button class="locate" data-locate="'+b.checks.indexOf(c)+'">Locate in 3D ↗</button>':'')+'</div>').join('')+'<button class="action" id="inspect">Inspect outer loft</button></div>';
  $('inspect').onclick=inspect;
  all('[data-locate]').forEach(e=>e.onclick=()=>{let q=b.checks[+e.dataset.locate];r.hidden.clear();setMode(1);r.view(-16,18);r.target(q.at,1.56)});
 }else{
  let m=b.metrics,a=reference?.metrics;
  let rows=[['Span','span_m','m'],['Body length','body_length_m','m'],['Reference area','reference_area_m2','m²'],['Aspect ratio','aspect_ratio',''],['Tank envelopes','tank_envelopes_l','L'],['Instrument rack','science_rack_l','L'],['Intake path','route_length_m','m'],['Case end','case_end_m','m'],['Alerts','alerts','']];
  pane.innerHTML='<div class="list"><h3>Geometry study</h3><p>'+(a?'Differences are relative to the pinned design.':'Pin a design, edit its parameters and return here to see the differences.')+'</p>'+
  rows.map(([name,k,u])=>metric(name,fixed(m[k],k==='alerts'?0:3)+' '+u+(a?' <small>'+(m[k]-a[k]>=0?'+':'')+fixed(m[k]-a[k],3)+'</small>':''))).join('')+
  '<h3>Design comparison</h3><button class="action" id="pin">'+(a?'Replace pinned design':'Pin current design')+'</button>'+(a?'<button class="action" id="return">Restore pinned design</button>':'')+
  '<button class="action" id="json">Download study JSON</button><button id="fead" class="action">Structural idealization & exports</button><h3>Model scope</h3><p>Original civil demonstrator. Dimensions are assumed. Internal parts are layout volumes. The exterior includes the inlet passage to a planar engine-face closure, a capped outlet and a clean belly. The gear poses do not simulate doors or mechanical actuation.</p></div>';
  $('fead').onclick=feaDialog;$('pin').onclick=()=>{reference={...state(),metrics:{...m}};panel()};if(a)$('return').onclick=()=>commit(reference.parameters);
  $('json').onclick=()=>saveJson('Aster-study',{...state(),metrics:m,checks:b.checks,reference});
 }
}
function saveIdeal(kind){
 const frame=Ideal.make(b);
 if(kind==='json')saveJson('Aster-idealization',{...state(),...frame});
 else downloads('Aster-structure.'+kind,Ideal[kind](frame),'text/plain')
}
function feaDialog(){
 const frame=Ideal.make(b),d=frame.diagnostics;
 modal('Structural idealization','<p>Beam axes and shell references update with the aircraft. Orange dots indicate attachment locations.</p>'+
 metric('Nodes',frame.nodes.length)+metric('Beam lines',frame.members.length)+metric('Quad panels',frame.panels.length)+metric('Attachment locations',frame.mounts.length)+
 metric('Connected components',d.components)+metric('Unused nodes',d.unusedNodes)+metric('Minimum member or edge',fixed(d.minEdge_m*1000,2)+' mm')+
 '<p>Geometry only. Review the shell normals, joint assumptions and cutouts. Add section properties, materials, constraints and loads before solving.</p>'+
 '<button class="action" id="feaV">VTK geometry<small>Line and panel cells · metres</small></button><button class="action" id="feaB">Nastran geometry include<small>GRID, CBAR and CQUAD4 with placeholder property IDs</small></button><button class="action" id="feaJ">Connectivity JSON<small>Member groups, ties, mounts, parameters and checks</small></button>');
 $('feaV').onclick=()=>saveIdeal('vtk');$('feaB').onclick=()=>saveIdeal('bdf');$('feaJ').onclick=()=>saveIdeal('json')
}
function setMode(i){
 mode=i;r.mode(i);$('hint').textContent=i?'Click a part to select　 ·　 Drag to orbit　 ·　 Shift-drag to pan':'Drag to orbit　 ·　 Scroll to zoom　 ·　 Shift-drag to pan';all('[data-mode]').forEach(e=>e.classList.toggle('active',+e.dataset.mode===i));
 $('selection').hidden=true;
 $('layers').innerHTML='';
 if(i===3){
  let a=document.createElement('button');a.textContent='FE idealization';a.className='fe';
  a.onclick=()=>{let selected=a.classList.toggle('on');r.choose();r.ideal(selected);all('#layers button:not(.fe)').forEach(e=>e.hidden=selected);
   $('hint').textContent=selected?'Beam axes  ·  Shell panels  ·  Orange attachment points':'Click a part to select　 ·　 Drag to orbit　 ·　 Shift-drag to pan'};
  let e=document.createElement('button');e.textContent='FE exports ↗';e.className='fe';e.onclick=feaDialog;$('layers').append(a,e)
 }
 if(i&&r.layer)for(let [title,color,key] of [['Skin','#c4cdd6','skin'],['Intake','#26a59e','duct'],['Engine','#4d6178','engine'],['Instruments','#df862d','lab'],['Gear','#8370ad','gear'],['Frames','#748fa6','frame'],['Spars','#216173','spar'],['Ribs','#aebdca','rib'],['Actuators','#da791c','actuator'],['Tanks','#459bcc','tank'],['Controls','#a3b2c0','control']]){
  if(i===3&&!['frame','spar','rib','actuator'].includes(key))continue;
  let e=document.createElement('button');e.innerHTML='<i class="sw" style="background:'+color+'"></i>'+title;e.classList.toggle('off',r.hidden.has(key));
  e.onclick=()=>{r.layer(key);e.classList.toggle('off',r.hidden.has(key))};$('layers').append(e)
 }
}
$('canvas').addEventListener('selectpart',e=>{
 let q=e.detail,sel=$('selection');sel.hidden=!q;if(!q)return;
 sel.innerHTML='<b></b><button id="solo">Isolate</button><button id="one">STEP</button><button id="unpick" aria-label="Clear selection">'+icon('close')+'</button>';
 sel.querySelector('b').textContent=q.name;
 $('solo').onclick=()=>{let b2=b.parts.find(x=>x.name===q.name);if(!b2)return;r.solo(b2);$('solo').textContent=$('solo').textContent==='Isolate'?'Show all':'Isolate'};
 $('one').onclick=()=>{let part=b.parts.find(x=>x.name===q.name);if(!part)return;if(part===b.skin){$('export').click();return}downloads('Aster-'+part.name.replace(/[^a-z0-9]+/gi,'-')+'.step',Step.write([part],part.name),'application/step')};
 $('unpick').onclick=()=>{r.choose();r.fit()};
});
all('[data-mode]').forEach(e=>e.onclick=()=>setMode(+e.dataset.mode));
all('[data-view]').forEach(e=>e.onclick=()=>r.view(...e.dataset.view.split(',').map(Number)));
$('fit').onclick=()=>r.fit();for(let key of ['wire','zebra'])$(key).onclick=()=>{$(key).classList.toggle('active');r.effect(key)};
function audit(){if(!lastQ)lastQ=Quality.scan(b.skin,5,true);return lastQ}
function busy(title,action){
 modal(title,'<p id="busy">Checking surface joins and sampled crossings…</p>');
 setTimeout(()=>{try{action(audit())}catch(err){$('modalBody').textContent=err.message;console.error(err)}},65)
}
const ok=Quality.passes;
function inspect(){busy('Outer loft inspection',q=>{
 $('modalBody').innerHTML='<p class="'+(ok(q)?'ok':'warn')+'">'+(ok(q)?'The sampled checks passed.':'Review the flagged geometry before export.')+'</p>'+
 (q.crossingRegions.length?'<p class="warn">'+q.crossingRegions.join('<br>')+'</p>':'')+
 (q.normalReversals.length?'<p class="warn">'+[...new Set(q.normalReversals.map(x=>x.name))].join(', ')+'</p>':'')+
 metric('Exterior faces',q.faces)+metric('Shared edges',q.edges)+metric('Unbalanced edges',q.unbalanced)+metric('Largest edge gap',fixed(q.edgeGap*1000,6)+' mm')+
 metric('Normal reversals',q.normalReversals.length)+metric('Sampled crossings',q.crosses.length)+metric('Max smooth join angle',fixed(q.maxJoinAngle,3)+'°')+
 metric('Sampled surface area',fixed(q.sampledArea,3)+' m²')+metric('Sampled enclosed volume',fixed(q.sampledVolume,3)+' m³')+
 '<p>Five intervals per face direction. The engine-face boundary is an intentional crease. Numerical sampling cannot prove mesh readiness or rule out all intersections.</p>'+
 '<button class="action" id="audit">Save inspection JSON</button>';
 $('audit').onclick=()=>saveJson('Aster-inspection',{...state(),quality:q,checks:b.checks})
})}
$('quality').onclick=inspect;
$('export').onclick=()=>{
 modal('Export STEP','<p>AP214 · millimetres · named boundary surfaces</p>'+[
 ['Clean exterior','One closed solid, open mouth, internal duct to engine-face cover, capped rear and gear omitted.'],
 ['Layout assembly',b.parts.length+' solids including the clean envelope and the current gear pose.'],
 ['Internal layout','All components except the enclosing skin.'],
 ['Inlet route','Separate duct envelope for layout review.'],['Structure','Frames, bulkheads, longerons, spars, spar caps, centre box and ribs.']].map(([n,d],i)=>'<button class="action" data-step="'+i+'">'+n+'<small>'+d+'</small></button>').join('')+
 '<button class="action" id="fe">Conceptual FE geometry<small>VTK, Nastran include and connectivity JSON</small></button><p>Layout envelopes may overlap intentionally. Use the clean exterior for downstream external geometry checks.</p>');
 $('fe').onclick=feaDialog;
 all('[data-step]').forEach(e=>e.onclick=()=>{
  let i=+e.dataset.step,name='Aster-'+['exterior','assembly','internals','intake','structure'][i];
  const print=q=>{
   if(i<2&&!ok(q)){$('modalBody').innerHTML='<p class="warn">The surface check flagged this combination. Restore the last design or inspect the loft to identify the affected faces.</p><button class="action" id="debug">Inspect outer loft</button>';$('debug').onclick=inspect;return}
   let parts=[[b.skin],b.parts,b.parts.slice(1),b.parts.filter(pt=>pt.kind==='duct'),b.parts.filter(pt=>/^0[789] /.test(pt.name))][i];
   downloads(name+'.step',Step.write(parts,name),'application/step');$('modal').close();toast('STEP prepared · '+parts.length+' solid'+(parts.length===1?'':'s'))
  };if(i<2)busy('Preparing '+name,print);else print(null)
 });
};
$('ref').onclick=()=>{
 modal('Concept references','<div style="position:relative;line-height:0"><img style="width:100%" src="@@DORSAL@@" alt="Dorsal reference"><img id="oldref" style="width:100%;position:absolute;inset:0;clip-path:inset(0 100% 0 0)" src="@@POD@@" alt="Pod reference"></div><input id="wipe" type="range" min="0" max="100" value="0" aria-label="Reveal original pod"><div class="head" style="justify-content:space-between"><span>Dorsal intake</span><span>Original pod</span></div><p>Drag to compare the two reference renders. These are concept images. The 3D model uses independent loft geometry.</p>',true);
 $('wipe').oninput=()=>{let x=$('wipe').value;$('oldref').style.clipPath='inset(0 '+(100-x)+'% 0 0)';$('wipe').style.setProperty('--pos',x+'%')};$('wipe').oninput()
};
window.addEventListener('keydown',e=>{
 if($('modal').open||e.target.tagName==='INPUT')return;
 if(e.metaKey||e.ctrlKey){if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}return}
 if(['1','2','3','4'].includes(e.key))setMode(+e.key-1);if(e.key==='f')r.fit();
});
window.addEventListener('pagehide',()=>{
 try{sessionStorage.setItem('aster-preview',JSON.stringify({...state(),undo,redo,reference,mode,active,opened,foilEnd,scroll:$('editor').scrollTop,view:r.snapshot()}))}catch{}
});
{
 try{let q=sessionStorage.getItem('aster-preview');if(q){let a=JSON.parse(q);p=Aster.params(a.parameters||a);if(a.view){undo=a.undo||[];redo=a.redo||[];opened=a.opened;reference=a.reference;foilEnd=a.foilEnd||'root';window.saved=a}sessionStorage.removeItem('aster-preview')}}catch{}
}
panel();rebuild();if(window.saved){let a=window.saved;tab(a.active);r.restore(a.view);setMode(a.mode);r.restore(a.view);for(let k of ['wire','zebra'])$(k).classList.toggle('active',a.view.fx[k]);$('editor').scrollTop=a.scroll}
// LIVE
})();
