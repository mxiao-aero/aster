// Geometry-only beam and shell abstraction for Aster. No material properties,
// section stiffnesses, constraints, load cases or certification assumptions.
'use strict';
const Ideal=(()=>{
 const A=typeof Aster==='undefined'?require('./model.js'):Aster;
 const {unit,cross,dot,mul,sub,add,norm,seq,mix,lerp}=A.math;
 function make(b){
  let nodes=[],members=[],panels=[],mounts=[],hash=new Map(),used=new Set(),ties=[];
  const {m,frameDefs:frames,p}=b;
  function node(x){
   let k=x.map(v=>Math.round(v*1e7)).join('_');
   if(!hash.has(k)){nodes.push([...x]);hash.set(k,nodes.length)}
   return hash.get(k);
  }
  const pos=i=>nodes[i-1];
  function beam(group,i,j){
   let key=Math.min(i,j)+'_'+Math.max(i,j);
   if(i===j||used.has(key))return;
   used.add(key);members.push({group,nodes:[i,j]});
  }
  function link(group,i,j){beam(group,i,j);ties.push({group,nodes:[i,j]})}
  function face(group,a,b,c,d){panels.push({group,nodes:[a,b,c,d]})}
  const near=(arr,x)=>arr.reduce((r,n)=>!r||norm(sub(pos(n),x))<norm(sub(pos(r),x))?n:r,null);
  const grab=(a,x)=>a.reduce((r,v)=>Math.abs(v.x-x)<Math.abs(r.x-x)?v:r);
  // Skip the missing arc at real equipment openings. Span corresponding
  // points with longitudinal members to link the successive frame sections.
  let rows=frames.map(f=>{
   let row=f.points.map((x,i)=>f.active[i]||f.active[(i+23)%24]?node(x):0);
   for(let i=0;i<24;i++)if(f.active[i])beam(f.heavy?'bulkhead':'frame',row[i],row[(i+1)%24]);
   return {x:f.x,row,ids:row.filter(Boolean),f}
  }).filter(x=>x.ids.length);
  function seat(id,x,group){
   let f=grab(rows,x);let n=near(f.ids,pos(id));if(id!==n)link(group,id,n);return n;
  }
  for(let i=1;i<rows.length;i++){
   let a=rows[i-1],b=rows[i];
   for(let j=0;j<24;j++){
    let k=(j+1)%24;
    if(a.row[j]&&b.row[j])beam(j===6||j===18?'longeron':'skin rail',a.row[j],b.row[j]);
    if(a.f.active[j]&&b.f.active[j]){
     let center=(a.x+b.x)*.5;
     // The upper strip is intentionally open over the intake.
     if((j<=2||j>=21)&&center>m.lip&&center<m.xe)continue;
     face('body skin',a.row[j],b.row[j],b.row[k],a.row[k]);
    }
   }
  }
  for(let path of b.railDefs){
   let prev;for(let pt of path){let k=node(pt);seat(k,pt[0],'keel seat');if(prev)beam('keel',prev,k);prev=k}
  }
  // Wing-box node order is lower front, lower rear, upper rear, upper front.
  // Skin and both spar webs share cap lines. The centre box is common to L/R.
  function spanCell(a,b,family){
   for(let i=0;i<4;i++){
    beam(family+' cap',a[i],b[i]);
    const j=(i+1)%4;
    face(family+(i%2?' web':' cover'),a[i],b[i],b[j],a[j]);
   }
  }
  const center=b.crossbox[0].spans.map((pt,j)=>{
   let a=pt,b1=b.crossbox[1].spans[j];
   const q=[node([a[0],a[1],a[2]]),node([b1[0],b1[1],b1[2]]),node([b1[0],b1[1],b1[3]]),node([a[0],a[1],a[3]])];
   if(j===1||j===5)for(let n of q)seat(n,pos(n)[0],'carry-through seat');
   if([0,1,5,6].includes(j))face('centre diaphragm',...q);return q;
  });
  for(let j=1;j<center.length;j++)spanCell(center[j-1],center[j],'centre');
  let wings=[];
  for(let s of [-1,1])for(let tail of [false,true]){
   let name=tail?'tail':'wing',key=name+(s>0?' R':' L');
   let count=tail?5:p.ribs,slices=[0,...seq(count,k=>mix(.027,.944,k/(count-1))),.972];
   const edge=slices.map((t,i)=>{
    if(!tail&&!i)return s>0?center.at(-1):center[0];
    const q=[[p.front,-1],[p.rear,-1],[p.rear,1],[p.front,1]].map(([c,h])=>{
     let x=m.foil(t,c*.01,h*.77,s,tail);
     x[0]=m.foil(t,c*.01,0,s,tail)[0];return node(x)
    });
    if(tail&&i===0){
     const foot=[[0,0],[1,0],[1,1],[0,1]].map(([index,level],j)=>{
      let mount=b.tailSeats.find(x=>x.side===s&&x.index===index);
      let f=grab(rows,mount.x),id=f.row[mount.idx[level]];
      if(!id)return seat(q[j],mount.x,'tail seat fallback');
      link('tail seat',q[j],id);return id;
     });
     for(let j of [0,1]){
      let k=3-j;
      if(foot[j]!==foot[k])face(key+' carry web',foot[j],q[j],q[k],foot[k]);
     }
    }
    face(key+' rib',...q);return q;
   });
   for(let j=1;j<edge.length;j++)s>0?spanCell(edge[j-1],edge[j],key):spanCell(edge[j],edge[j-1],key);
   wings.push({s,tail,key,edge});
  }
  function mount(name,xyz,supports){
   let id=node(xyz);let ids=supports||grab(rows,xyz[0]).ids;
   let order=ids.slice().sort((a,b)=>norm(sub(pos(a),xyz))-norm(sub(pos(b),xyz)));
   const adj=[order[0],order.find(n=>n!==order[0]&&norm(sub(pos(n),pos(order[0])))>.06)||order[1]];
   for(let j of adj)if(j)link('mount tie',id,j);
   mounts.push({name,node:id,supports:adj.filter(Boolean)})
  }
  for(const g of b.gear)mount(g.id+' gear pivot',g.origin);
  for(const box of b.boxes.filter(b=>b.kind==='lab'))for(let j of [0,1]){
   let x=j?box.hi[0]:box.lo[0];
   mount(box.name+(j?' aft':' forward'),[x,(box.hi[1]+box.lo[1])/2,box.lo[2]]);
  }
  for(let t of [.145,.72])for(let s of [-1,1])mount('Engine '+(t<.4?'front':'rear')+(s>0?' R':' L'),[m.xe+p.engineL*t,s*p.engineD*.47,p.engineZ]);
  for(const a of b.actuators){
   let w=wings.find(w=>w.s===a.side&&w.tail===a.tail);
   let aft=w.edge.flatMap(e=>[e[1],e[2]]);
   mount(a.name+' actuator seat',a.head,aft);
   for(let [j,pt] of a.axis.entries())mount(a.name+' hinge '+(j+1),pt,aft)
  }
  const adj=nodes.map(()=>new Set());let minimum=Infinity,minArea=Infinity;
  for(let e of [...members,...panels]){
   let pts=e.nodes.map(pos);
   if(e.nodes.length===4){
    let area=norm(cross(sub(pts[2],pts[0]),sub(pts[3],pts[1])))/2;
    minArea=Math.min(minArea,area)
   }
   for(let i=0;i<pts.length;i++){
    let j=(i+1)%pts.length;adj[e.nodes[i]-1].add(e.nodes[j]);adj[e.nodes[j]-1].add(e.nodes[i]);
    minimum=Math.min(minimum,norm(sub(pts[i],pts[j])));
   }
  }
  const seen=new Set(),sizes=[];
  for(let i=1;i<=nodes.length;i++)if(!seen.has(i)){
   let q=[i];seen.add(i);
   for(let j of q)for(let k of adj[j-1])if(!seen.has(k)){seen.add(k);q.push(k)}
   sizes.push(q.length)
  }
  const diagnostics={components:sizes.length,componentSizes:sizes,unusedNodes:adj.filter(e=>e.size===0).length,minEdge_m:minimum,minQuadArea_m2:minArea,
    repeatedNodeFaces:panels.filter(f=>new Set(f.nodes).size<4).length,
    missingTailSeats:b.tailSeats.filter(x=>!x.supported).length};
  return {units:'m',scope:'Conceptual topology only. Joint ties and end supports are idealizations. Assign physical properties and review connections before analysis.',
   nodes,members,panels,mounts,ties,diagnostics};
 }
 function vtk(f){
  const lines=['# vtk DataFile Version 3.0','Aster conceptual wire and panel model, metres','ASCII','DATASET POLYDATA','POINTS '+f.nodes.length+' double'];
  for(let n of f.nodes)lines.push(n.join(' '));
  for(const [name,a,k] of [['LINES',f.members,2],['POLYGONS',f.panels,4]]){
   lines.push(name+' '+a.length+' '+(a.length*(k+1)));
   for(let e of a)lines.push(k+' '+e.nodes.map(x=>x-1).join(' '));
  }
  const cells=[...f.members,...f.panels],groups=[...new Set(cells.map(x=>x.group))];
  lines.push('CELL_DATA '+cells.length,'SCALARS member_group int 1','LOOKUP_TABLE default');
  cells.forEach(e=>lines.push(String(groups.indexOf(e.group)+1)));
  return lines.join('\n')+'\n'
 }
 function bdf(f){
  let lines=['$ ASTER - geometry include only, SI, free field. No loads, materials or supports.','$ PIDs below are placeholders. Supply PBAR and PSHELL cards independently.'];
  let id=0,pid=0;
  function number(x){return Number(x.toPrecision(8)).toExponential(7).replace('e','E')}
  // Large-field GRID retains coordinates in metres with sub-millimetre resolution.
  let field=(v,n=16)=>String(v).padStart(n,' ');
  f.nodes.forEach(([x,y,z],i)=>{lines.push('GRID*   '+field(i+1)+field('')+field(number(x))+field(number(y))+'*','*       '+field(number(z)))});
  for(let [kind,list] of [['CBAR',f.members],['CQUAD4',f.panels]]){
   for(let group of new Set(list.map(x=>x.group))){
    lines.push('$ PID '+(++pid)+' '+kind+' '+group);
    for(let e of list.filter(e=>e.group===group)){
     let vals=[kind,++id,pid,...e.nodes];
     if(kind==='CBAR'){
      let [a,b]=e.nodes.map(i=>f.nodes[i-1]);vals.push(...(Math.abs(unit(sub(b,a))[2])>.8?['0.','1.','0.']:['0.','0.','1.']));
     }
     lines.push(vals.join(','));
    }
   }
  }
  for(let m of f.mounts)lines.push('$ MOUNT '+m.node+' '+m.name);
  return lines.join('\n')+'\n'
 }
 return {make,vtk,bdf};
})();
if(typeof module!=='undefined')module.exports=Ideal;
