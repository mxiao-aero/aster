// Aster — civil atmospheric research demonstrator. Independent, metre-based loft kernel.
// x runs from nose to tail, +y is starboard, +z is up. Every patch uses u-major rows (u advances fastest).
'use strict';
const Aster = (() => {
const {sin,cos,sqrt,abs,min,max,PI,pow,hypot}=Math, rad=PI/180;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,t)=>a.map(x=>x*t),
 dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 norm=a=>hypot(...a), unit=a=>mul(a,1/(norm(a)||1)), mix=(a,b,t)=>a+(b-a)*t,
 lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)), mean=a=>mul(a.reduce(add),1/a.length),
 clamp=(a,b,c)=>max(b,min(c,a)), seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)), wrap=(i,n)=>(i+n)%n,
 sig=x=>clamp(x,0,1)**2*(3-2*clamp(x,0,1)), spow=(x,p)=>Math.sign(x)*abs(x)**p;
const schema={},groups={};
function group(name,rows){
 groups[name]=[];
 for(const [id,label,value,lo,hi,step,unit='',hint=''] of rows){
   schema[id]={id,label,value,lo,hi,step,unit,hint,group:name};groups[name].push(id);
 }
}
group('Fuselage',[
 ['length','Body length',6.6,5.9,7.4,.05,'m'],['width','Body width',.83,.72,.98,.01,'m'],
 ['height','Body depth',.82,.72,1,.01,'m'],['full','Sidewall fullness',2.35,1.9,3,.05,'','Superellipse exponent. A value of 2 gives an elliptical section.'],
 ['nose','Nose fullness',1,.75,1.22,.01,'×'],['rise','Aft rise',.105,.04,.17,.005,'m'],
 ['noseBlunt','Nose tip bluntness',1,0,1,.01,'','1 = rounded tip (baseline). 0 = the body closes to a point; the first 11% of the length becomes an ogive.']]);
group('Body section',[
 ['bodyStyle','Section style',0,0,1,1,'','0 = round superellipse (baseline). 1 = chined: upper and lower lobes meet at a sharp side chine.'],
 ['chineZ','Chine height',-.2,-.4,.4,.01,'× depth','Chine height above the section centre, as a fraction of the half-depth.'],
 ['upFlare','Upper sidewall angle',22,0,35,.5,'°','Inward lean of the upper sidewall at the chine, from vertical (tumblehome).'],
 ['lowFlare','Lower sidewall angle',40,0,50,.5,'°','Inward lean of the lower sidewall at the chine, from vertical.'],
 ['crownFull','Crown fullness',2.3,1.6,3.2,.05,'','Superellipse exponent of the upper lobe. 2 is elliptical; higher is boxier.'],
 ['keelFull','Keel fullness',2.3,1.6,3.2,.05,'','Superellipse exponent of the lower lobe.'],
 ['chineRun','Nose chine run',14,2,40,.5,'% L','Distance from the nose tip over which the chine grows from tangent to full sidewall angles.']]);
group('Main wing',[
 ['span','Wingspan',9.4,7.8,11.6,.05,'m'],['root','Root leading edge',34,32,36,.5,'% L'],
 ['chord','Root chord',30,28,32,.5,'% L'],['taper','Tip / root chord',.21,.14,.36,.01,''],
 ['sweep','Leading-edge sweep',19,10,28,.5,'°'],['dih','Dihedral',3,0,7,.25,'°'],
 ['twist','Tip twist',-2.5,-6,2,.25,'°'],['flap','Flap chord',26,18,33,1,'% c'],['breakPt','Flap to aileron',59,48,70,1,'% span'],['ail','Aileron chord',21,15,29,1,'% c']]);
group('Airfoils',[
 ['thick','Root thickness',12,9,16,.25,'% c'],['camber','Root camber',2,0,4,.1,'% c'],
 ['camberPos','Root camber station',40,25,60,1,'% c'],['tipThick','Tip thickness',10,8,15,.25,'% c'],
 ['tipCamber','Tip camber',0,0,4,.1,'% c'],['tipPos','Tip camber station',40,25,60,1,'% c']]);
group('Wing fairing',[
 ['blendSpan','Runout beyond body',.50,.29,.84,.01,'m','Span to the first full airfoil from the maximum body half-width.'],
 ['filletFwd','Leading-edge extension',.18,.06,.31,.005,'m'],['filletAft','Trailing-edge extension',.115,.035,.21,.005,'m'],
 ['blendUp','Upper shoulder',31,25,38,.5,'°'],['blendDown','Lower shoulder',25,20,34,.5,'°'],
 ['blendBias','Blend fullness',.53,.32,.76,.01,'','Tangent-handle bias of the fairing section.'],
 ['planFillet','Planform fillet',0,0,1,.01,'','0 = wing and V-tail leading and trailing edges run straight into the body; the fairing only blends over and under. 1 = the original curved planform fillets.']]);
group('V-tail',[
 ['tailBlend','Tail root runout',.255,.17,.39,.005,'m'],['tailLead','Tail leading blend',.105,.05,.18,.005,'m'],['tailLen','Panel length',1.27,1.03,1.62,.01,'m'],['cant','V angle above level',43,30,60,1,'°'],
 ['tailSweep','Panel sweep',28,14,39,.5,'°'],['tailTaper','Panel taper',.37,.23,.54,.01,''],
 ['rud','Ruddervator chord',25,17,34,1,'% c']]);
group('Dorsal inlet',[
 ['lipX','Lip station',44,38,47,.25,'% L'],['lipW','Mouth width',.46,.37,.53,.005,'m'],
 ['lipH','Mouth height',.185,.14,.235,.005,'m'],
 ['shroud','Fairing side allowance',.026,0,.108,.002,'m'],['lipRadius','Lip semiaxis',8,4,13,.25,'mm','Transverse semiaxis of the rolled edge on the construction sections.'],
 ['ellipse','Axial / radial lip',1.42,.85,2.3,.02,'×'],['lipRound','Corner rounding',.14,0,.46,.01,''],
 ['entry','Entry run',.225,.17,.315,.005,'m'],['straight','Engine straight',.185,.07,.32,.005,'m'],
 ['soft','Bend tangent',1.45,.6,2,.025,'×'],['gap','Diverter gap',.055,.035,.095,.005,'m'],
 ['bend','Bend station',49,34,65,1,'% bend','Relative to the curved interval between straight portions.'],
 ['drop','Bend height',.29,.16,.43,.005,'m','Height of the duct centre at the intermediate station.'],
 ['neck','Mid-section area scale',.88,.72,1.14,.01,'×'],['offset','Lateral offset',0,-.09,.09,.005,'m'],
 ['divSweep','Diverter wedge angle',0,0,35,.5,'°','Plan half-angle of the boundary-layer diverter under the lip. 0 = flat shelf (baseline); larger values form a forward-pointing wedge that spills the boundary layer sideways.'],
 ['divRound','Wedge nose rounding',.35,0,1,.01,'','Rounding of the wedge apex. 0 = sharp V.'],
 ['cheekFull','Cheek blend fullness',1.7,.8,3,.05,'','How quickly the fairing cheeks turn from the body into the inlet walls. Higher = fuller shoulder, lower = longer, softer blend.'],
 ['cheekBulge','Cheek bulge',1,.5,2,.05,'×','Scale of the outward and upward crown on the fairing cheeks.']]);
group('Engine envelope',[
 ['engineX','Engine face',66,61,72,.25,'% L'],['engineZ','Vertical position',.06,-.015,.14,.005,'m'],
 ['engineD','Case diameter',.365,.28,.45,.005,'m'],['engineL','Case length',1.02,.75,1.26,.01,'m']]);
group('Landing gear',[
 ['gear','Extension',100,0,100,1,'%','Illustrative folding poses. The external loft is the clean, gear-up skin.'],
 ['noseX','Nose pivot',17,15,21,.25,'% L'],['mainX','Main pivots',56,50,57,.25,'% L'],
 ['track','Wheel track',1.32,1.08,1.62,.02,'m'],['leg','Ground offset',.94,.83,1.09,.01,'m'],
 ['wheel','Main tyre diameter',.30,.245,.34,.005,'m'],['well','Bay allowance',.025,.015,.055,.005,'m']]);
group('Science bay',[
 ['bayX','Rack centre',35.5,30,43,.5,'% L'],['bayL','Rack length',.60,.54,1.13,.01,'m'],
 ['bayW','Rack width',.42,.30,.60,.01,'m'],['bayH','Rack height',.31,.23,.44,.01,'m'],
 ['bayZ','Rack height offset',0,-.08,.11,.005,'m']]);
group('Wing structure',[
 ['ribs','Ribs per wing',10,6,16,1,''],['front','Forward spar',22,16,30,1,'% c'],
 ['rear','Rear spar',59,48,64,1,'% c'],['tankIn','Tank start',15,11,26,1,'% span'],
 ['tankOut','Tank end',54,36,70,1,'% span'],['frames','Extra body frames',4,0,15,1,''],['frameDepth','Frame depth',.072,.045,.103,.001,'m'],['capWidth','Cap width',33,19,49,1,'mm'],
 ['web','Web thickness',8,4,14,1,'mm']]);
group('Hinges & actuators',[
 ['flapDef','Flap pose',0,0,35,1,'°'],['ailDef','Aileron pose',0,-20,20,1,'°'],['rvDef','Tail pose',0,-20,20,1,'°'],
 ['actD','Actuator diameter',36,16,58,1,'mm'],['flapServo','Flap actuator',49,12,87,1,'% panel'],
 ['ailServo','Aileron actuator',54,12,87,1,'% panel'],['rvServo','Tail actuator',37,12,87,1,'% panel']]);
const tables=typeof AsterSections!=='undefined'?AsterSections:require('./sections.js');
const naca6=Object.keys(tables);
const bank=naca6.map(key=>[1,2].map(col=>tables[key].map(r=>[sqrt(r[0]),r[col]])));
for(let e of ['root','tip']){
 function extra(id,value,lo,hi,step){schema[id]={id,label:id,value,lo,hi,step,unit:'',group:'Airfoils'}}
 extra(e+'Family',0,0,naca6.length+1,1);
 for(let h of ['U','L'])for(let i=0;i<6;i++)extra(e+h+i,(h==='U'?1:-1)*[.174,.154,.151,.125,.141,.135][i],-.65,.65,.001);
}
const defaults=Object.fromEntries(Object.entries(schema).map(([k,v])=>[k,v.value]));
function params(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected a parameter object');
 let p={...defaults};
 for(const [k,x] of Object.entries(input)){
  if(!Object.hasOwn(schema,k))throw Error('Unknown parameter '+k);
  const s=schema[k];
  if(!Number.isFinite(x)||x<s.lo-1e-9||x>s.hi+1e-9||(s.step===1&&!Number.isInteger(x)))throw Error(k+' must be in ['+s.lo+', '+s.hi+']'+(s.step===1?' and whole':''));
  p[k]=clamp(x,s.lo,s.hi);
 }
 return p;
}
// Cubic Bezier extraction from a shared quadrilateral control net.
// On regular cells this is the uniform tensor cubic B-spline mask. Both incident
// patches use the same edge controls. Irregular corners share a tangent plane.
class Cage{
 constructor(name,kind,linear=false){this.name=name;this.kind=kind;this.linear=linear;this.v=[];this.f=[];this.names=[];this.tag=name;this.creases=[]}
 point(p){if(!p.every(Number.isFinite))throw Error('Invalid point '+this.name);this.v.push(p);return this.v.length-1}
 ring(coords){return coords.map(x=>this.point(x))}
 quad(a,b,c,d){this.f.push([a,b,c,d]);this.names.push(this.tag)}
 bridge(a,b){if(a.length!==b.length)throw Error('Section mismatch');a.forEach((x,i)=>{let j=(i+1)%a.length;this.quad(x,a[j],b[j],b[i])})}
 // Fill each end by a Coons grid, so there is no zero-radius pole or collapsed face.
 tip(loop){
  let mid=[loop[0],...seq(7,j=>this.point(lerp(this.v[loop[j+2]],this.v[loop[18-j]],.5))),loop[10]];
  for(let i=0;i<8;i++){
   this.quad(mid[i],loop[i+1],loop[i+2],mid[i+1]);
   this.quad(mid[i],mid[i+1],loop[18-i],loop[19-i]);
  }
 }
 planar(loop){
  this.flatEnd={loop,start:this.f.length,last:this.v.length};
  let center=mean(loop.map(i=>this.v[i])),n=loop.length/4;
  let inner=this.ring(loop.map((id,i)=>{
   let j=Math.floor(i/n)*n;
   return lerp(center,lerp(this.v[loop[j]],this.v[loop[(j+n)%loop.length]],(i-j)/n),.62)
  }));
  this.bridge(loop,inner);this.cap(inner);
 }
 cap(loop){
  let n=loop.length/4;
  if(!Number.isInteger(n))throw Error('Cap requires four equal arcs');
  const g=seq(n+1,()=>[]),P=(i,j)=>this.v[g[i][j]];
  for(let i=0;i<=n;i++){
   g[i][0]=loop[i];g[n][i]=loop[n+i];g[n-i][n]=loop[2*n+i];g[0][n-i]=loop[(3*n+i)%(4*n)];
  }
  for(let i=1;i<n;i++)for(let j=1;j<n;j++){
   let s=i/n,t=j/n;
   let u=lerp(P(0,j),P(n,j),s),v=lerp(P(i,0),P(i,n),t);
   g[i][j]=this.point(sub(add(u,v),lerp(lerp(P(0,0),P(n,0),s),lerp(P(0,n),P(n,n),s),t)));
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)this.quad(g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]);
 }
 loft(rings,labels){
  let first,prev;
  rings.forEach((r,i)=>{let ids=this.ring(r);this.tag=labels?.[i]||this.name;if(prev)this.bridge(prev,ids);else first=ids;prev=ids});
  this.tag=this.name;this.cap(first);this.cap(prev);
 }
 finish(){
  let {v,f,names,linear}=this,edges=new Map(),edgeList=[],idx=(a,b)=>min(a,b)*v.length+max(a,b);
  const ef=f.map((q,k)=>q.map((a,i)=>{
   let b=q[(i+1)%4],key=idx(a,b),e=edges.get(key);
   if(!e){e={i:edges.size,a,b,uses:[]};edges.set(key,e);edgeList.push(e)}
   e.uses.push([k,e.a===a?1:-1]);return e
  }));
  if(edgeList.some(e=>e.uses.length!==2))throw Error('Non-manifold control net: '+this.name);
  const sign=[1],queue=[0];
  for(let k of queue)for(let e of ef[k]){
   let [[a,u],[b,w]]=e.uses,j=a===k?b:a,s=-sign[k]*u*w;
   if(!sign[j]){sign[j]=s;queue.push(j)}else if(sign[j]!==s)throw Error('Nonorientable net');
  }
  if(queue.length!==f.length)throw Error('Disconnected net');
  let vol=0;
  f.forEach(([a,b,c,d],k)=>vol+=sign[k]*dot(v[a],cross(sub(v[b],v[d]),sub(v[c],v[a]))));
  f.forEach((q,k)=>{if(sign[k]*vol<0)q.reverse()});
  const E=(a,b)=>edges.get(idx(a,b)),inc=seq(v.length,()=>[]),around=seq(v.length,()=>[]);
  for(let e of edgeList){around[e.a].push(e);around[e.b].push(e)}
  const inner=f.map((q,k)=>q.map((a,i)=>{
   const b=q[(i+1)%4],c=q[(i+2)%4],d=q[(i+3)%4];
   let t=lerp(lerp(v[a],v[b],1/3),lerp(v[d],v[c],1/3),1/3);inc[a].push(t);return t;
  }));
  const p=v.map((x,i)=>linear||!inc[i].length?x:mean(inc[i]));
  // Sharp feature lines (e.g. a fuselage chine): each crease is a polyline of
  // vertex ids. Along it the surface follows the uniform cubic B-spline of the
  // crease points alone, so the two sides share the curve but not a tangent.
  const sharp=new Set();
  if(!linear)for(const line of this.creases){
   for(let k=0;k+1<line.length;k++){const e=E(line[k],line[k+1]);if(e)sharp.add(e)}
   for(let k=1;k+1<line.length;k++){
    const i=line[k];if(around[i].length!==4||!E(line[k-1],i)||!E(i,line[k+1]))continue;
    p[i]=add(mul(v[i],2/3),mul(add(v[line[k-1]],v[line[k+1]]),1/6));
   }
  }
  for(const e of edgeList){
   let cp=a=>linear?lerp(v[a],v[a===e.a?e.b:e.a],1/3):mean(e.uses.map(([k])=>inner[k][f[k].indexOf(a)]));
   e.cp=sharp.has(e)?[p[e.a],lerp(v[e.a],v[e.b],1/3),lerp(v[e.a],v[e.b],2/3),p[e.b]]:[p[e.a],cp(e.a),cp(e.b),p[e.b]];
   if(sharp.has(e))e.crease=true;
  }
  // Around an extraordinary point the first Fourier pair supplies a common
  // tangent plane. The incident derivatives form an affine image of a regular fan.
  const odd=[],ep=new Set();
  const termination=this.flatEnd,flatLoop=termination?new Set(termination.loop):null;
  if(termination){
   const ids=termination.loop,n=ids.length;for(let i=termination.last;i<v.length;i++)p[i]=v[i];
   for(const [j,i] of ids.entries()){
    const a=v[ids[wrap(j-1,n)]],b=v[i],d=v[ids[(j+1)%n]];
    p[i]=add(mul(b,2/3),mul(add(a,d),1/6));
   }
   for(const e of edgeList){
    const a=flatLoop.has(e.a),b=flatLoop.has(e.b);
    if(a&&b&&ids.includes(e.b)&&[1,n-1].includes(abs(ids.indexOf(e.a)-ids.indexOf(e.b)))){
      e.cp=[p[e.a],lerp(v[e.a],v[e.b],1/3),lerp(v[e.a],v[e.b],2/3),p[e.b]];e.crease=true;
    }else if(a||b||e.a>=termination.last||e.b>=termination.last){
      if(e.uses.every(([k])=>k>=termination.start))e.cp=[p[e.a],lerp(p[e.a],p[e.b],1/3),lerp(p[e.a],p[e.b],2/3),p[e.b]];
      else{
       let j=a?0:3,t=a?1:-1;
       e.cp[j]=p[a?e.a:e.b];e.cp[j+t]=lerp(e.cp[j],e.cp[j+3*t],1/3);
      }
    }
   }
   for(let k=termination.start;k<f.length;k++)inner[k]=f[k].map((a,i)=>{
    const q=f[k];return lerp(lerp(p[a],p[q[(i+1)%4]],1/3),lerp(p[q[(i+3)%4]],p[q[(i+2)%4]],1/3),1/3);
   });
  }
  if(!linear)around.forEach((es,i)=>{
   let n=es.length;if(n===4||!n||flatLoop?.has(i)||i>=termination?.last)return;
   if(!(n%2))throw Error('Unsupported even extraordinary valence');
   let fan=[],e=es[0];
   do{
    let k=e.uses.map(x=>x[0]).find(j=>f[j][(f[j].indexOf(i)+1)%4]===(e.a===i?e.b:e.a));
    let q=f[k],j=q.indexOf(i),g=E(i,q[(j+3)%4]);
    fan.push({e,k,j,g});ep.add(k);e=g;
   }while(e!==es[0]&&fan.length<n);
   if(fan.length!==n)throw Error('Broken vertex star');
   const d=fan.map(({e})=>sub(e.cp[e.a===i?1:2],p[i]));
   fan.forEach(({e},j)=>{
    const t=d.map((w,l)=>mul(w,2*cos(2*PI*(l-j)/n)/n)).reduce(add);
    e.cp[e.a===i?1:2]=add(p[i],t);
   });
   odd.push({i,fan});
  });
  const patches=f.map((q,k)=>{
   let cp=Array(16),links=[];
   q.forEach((a,i)=>{
    let b=q[(i+1)%4],e=E(a,b),s=a===e.a,ix=[0,3,15,12][i],step=[1,4,-1,-4][i];links.push(s?e.i+1:-e.i-1);
    cp[ix]=p[a];cp[ix+step]=e.cp[s?1:2];cp[ix+step*2]=e.cp[s?2:1];cp[[5,6,10,9][i]]=inner[k][i]
   });
   return {cp,links,name:names[k]};
  });
  // Match transverse derivatives along each nonregular edge so that their
  // sum is h(s) P'(s), a vector in the shared tangent plane. A cubic h and
  // quadratic P' require degree five. The boundary curve itself stays cubic.
  // At an odd vertex solve T[i-1] + T[i] = (h P')'(0) for the corner twists.
  if(odd.length){
   const elev=v=>{let a=[v[0]];for(let j=1;j<v.length;j++)a.push(lerp(v[j],v[j-1],j/v.length));a.push(v.at(-1));return a};
   const raise=v=>elev(elev(v));
   const net=(P,n)=>seq(n,j=>P.slice(n*j,n*j+n));
   const transpose=P=>P[0].map((_,i)=>P.map(row=>row[i]));
   for(const k of ep)patches[k].cp=transpose(transpose(net(patches[k].cp,4).map(raise)).map(raise)).flat();
   for(const {i,fan} of odd){
    const n=fan.length,h=2*cos(2*PI/n),d=fan.map(({e})=>sub(e.cp[e.a===i?1:2],p[i]));
    const old=fan.map(({k,j},l)=>mul(sub(sub(sub(inner[k][j],p[i]),d[l]),d[(l+1)%n]),9));
    const rhs=fan.map(({e},j)=>{
     const a=e.a===i?0:1,pp=mul(sub(sub(e.cp[a?1:2],p[i]),mul(d[j],2)),6);
     const dp=mul(d[j],3),v=mul(pp,h);
     let slope=dot(sub(add(old[j],old[wrap(j-1,n)]),v),dp)/dot(dp,dp);
     slope=clamp(slope,-4,4);
     (e.junction??=[])[a]=[h,h+slope/3];
     return add(v,mul(dp,slope));
    });
    fan.forEach(({k,j},l)=>{
     let twist=mul(rhs.map((_,t)=>mul(rhs[(l+n-t)%n],t%2?-1:1)).reduce(add),.5);
     let cp=patches[k].cp,idx=[7,10,28,25][j];
     cp[idx]=add(add(p[i],mul(add(d[l],d[(l+1)%n]),.6)),mul(twist,.04));
    });
   }
   for(const e of edgeList)if(e.junction){
    let h=[...(e.junction[0]||[0,0]),...(e.junction[1]||[0,0]).slice().reverse().map(x=>-x)];
    let dp=seq(3,i=>mul(sub(e.cp[i+1],e.cp[i]),3));
    for(let t of [2,3]){
     const controls=e.uses.map(([k])=>{
      let {links,cp}=patches[k],j=links.findIndex(x=>abs(x)===e.i+1);
      let outer=[0,5,35,30][j]+(links[j]>0?t:5-t)*[1,6,-1,-6][j];
      let inner=outer+[6,-1,-6,1][j];return {cp,inner,d:sub(cp[inner],cp[outer])}
     });
     let goal=dp.map((v,k)=>mul(v,h[t-k]*[1,3,3,1][t-k]*[1,2,1][k]/50)).reduce(add);
     let delta=mul(sub(goal,add(controls[0].d,controls[1].d)),.5);
     for(const {cp,inner} of controls)cp[inner]=add(cp[inner],delta);
    }
   }
  }
  return {name:this.name,kind:this.kind,linear,points:p,edges:edgeList,patches};
 }
}
function basis(t){const a=1-t;let r=[a*a*a,3*t*a*a,3*t*t*a,t*t*t];r.b=b5(t);return r}
function deriv(t){let a=1-t;let r=[-3*a*a,3*a*a-6*a*t,6*a*t-3*t*t,3*t*t];r.b=d5(t);return r}
function b5(t){let a=1-t;return [a**5,5*t*a**4,10*t*t*a**3,10*t**3*a*a,5*t**4*a,t**5]}
function d5(t){let a=1-t,r=[0,a**4,4*t*a**3,6*t*t*a*a,4*t**3*a,t**4,0];return seq(6,i=>5*(r[i]-r[i+1]))}
function evalPt(cp,U,V){
 if(cp.length===36){
  let a=U.b,b=V.b;
  let x=0,y=0,z=0;for(let j=0,k=0;j<6;j++)for(let i=0;i<6;i++,k++){let p=cp[k],w=a[i]*b[j];x+=p[0]*w;y+=p[1]*w;z+=p[2]*w}
  return [x,y,z]
 }
 let x=0,y=0,z=0;for(let j=0,k=0;j<4;j++)for(let i=0;i<4;i++,k++){let p=cp[k],w=U[i]*V[j];x+=p[0]*w;y+=p[1]*w;z+=p[2]*w}
 return [x,y,z]
}
function point(cp,u,v){return evalPt(cp,basis(u),basis(v))}
function normal(cp,u,v){return unit(cross(evalPt(cp,deriv(u),basis(v)),evalPt(cp,basis(u),deriv(v))))}
function interp(rows,t){
 let k=0;while(k<rows.length-2 && t>rows[k+1][0]) k++;
 const [x,y]=rows[k],[x2,y2]=rows[k+1],h=x2-x,s=clamp((t-x)/h,0,1);
 function slope(i){
  let d=j=>(rows[j+1][1]-rows[j][1])/(rows[j+1][0]-rows[j][0]);
  if(i===0)return d(0);if(i===rows.length-1)return d(i-1);
  let a=d(i-1),b=d(i);return a*b<=0?0:2*a*b/(a+b);
 }
 return mix(y,y2,sig(s))+h*s*(1-s)*((1-s)*slope(k)-s*slope(k+1));
}
function bernstein(x){
 const k=sqrt(x)*(1-x);
 return [1,5,10,10,5,1].map((b,i)=>k*b*x**i*(1-x)**(5-i));
}
// Least-squares conversion for the two sides of a section; a small
// diagonal regularizer prevents large shape coefficients on short chords.
function asCST(p,end){
 if(p[end+'Family']===1)return {...p};
 const m=master(p),q={...p,[end+'Family']:1};
 for(let sign of [1,-1]){
  let M=seq(6,i=>seq(7,j=>i===j?.00001:0));
  for(let i=1;i<121;i++){
   let u=(1-cos(i*PI/121))/2,[x,y]=m.endpoint(end,u,sign),w=bernstein(clamp(x,0,1));
   for(let r=0;r<6;r++)for(let c=0;c<7;c++)M[r][c]+=w[r]*(c===6?y:w[c]);
  }
  for(let i=0;i<6;i++){
   M[i]=mul(M[i],1/M[i][i]);for(let j=0;j<6;j++)if(i!==j)M[j]=sub(M[j],mul(M[i],M[j][i]));
  }
  for(let i=0;i<6;i++)q[end+(sign===1?'U':'L')+i]=+clamp(M[i][6],-.64,.64).toFixed(6);
 }
 return q;
}
function master(input){
 const p=params(input),L=p.length,R=p.width/2,H=p.height/2,B=p.span/2,C=L*p.chord/100,X=L*p.root/100;
 const profile=[[0,.055],[.006,.145],[.018,.254],[.05,.438],[.11,.655],[.20,.841],[.31,.947],[.46,1],[.55,.99],[.65,.92],[.73,.82],[.81,.713],[.9,.55],[.965,.39],[1,.328]];
 function section(x){
  const t=x/L,r=interp(profile,t)*(1+(p.nose-1)*Math.sin(PI*clamp(t/.32,0,1))**2)*mix(max(.015,clamp(t/.11,0,1)**.62),1,p.noseBlunt),
  z=p.rise*sig((t-.53)/.45)-.022*(1-sig(t/.27)),e=2/(2+(p.full-2)*sig(t/.22)*sig((1-t)/.28));
  const taper=sig(t/.22)*sig((1-t)/.28),ramp=sig(t/max(.005,p.chineRun/100));
  return {y:R*r,z,h:H*r*(1-.11*Math.sin(PI*clamp(t/.38,0,1))+.035*sig((t-.54)/.22)),e,
   chined:p.bodyStyle===1,c:p.chineZ,eU:2/(2+(p.crownFull-2)*taper),eL:2/(2+(p.keelFull-2)*taper),
   tU:Math.tan(p.upFlare*rad*ramp),tL:Math.tan(p.lowFlare*rad*ramp)};
 }
 function hull(x,a,s=1){
  const S=section(x),{y,z,h,e}=S;
  if(!S.chined)return [x,s*y*spow(sin(a),e),z+h*spow(cos(a),e)];
  // Chined section: two superellipse lobes meet at the side chine (a = 90°).
  // Each lobe is pinched near the chine by w(u) = u(1-u), u = height from
  // the chine over lobe height. w'(0) = 1 tilts the sidewall by the flare
  // angle; w(1) = 0 keeps the crown and keel width.
  const up=cos(a)>=0,zc=z+S.c*h,lobe=up?h*(1-S.c):h*(1+S.c),ex=up?S.eU:S.eL,k=min(3,(up?S.tU:S.tL)*lobe/y);
  const yy=y*spow(sin(a),ex),dz=lobe*abs(cos(a))**ex,u=dz/lobe;
  return [x,s*yy*(1-k*u*(1-u)),up?zc+dz:zc-dz];
 }
 const chordNodes=[0,.046,.145,.29,.47,.65,.81,.935,1],wingStart=9,tailStart=21;
 const xs=[0,.005,.014,.032,.062,.107,.17,.23,.28].map(x=>L*x)
  .concat(chordNodes.map(c=>X+c*C),[.701,.734,.764].map(x=>x*L),chordNodes.map(c=>(.802+c*.163)*L),[.984*L,.997*L,L]);
 const W=R+p.blendSpan;
 function plan(t,tail=false){
  let y=t*(tail?p.tailLen:B-W);
  const foot=hull(.802*L,PI/4);
  let chord=(tail?.169*L-.7*p.tailBlend*Math.tan(p.tailSweep*rad)-.75*p.tailLead:C)*mix(1,tail?p.tailTaper:p.taper,t);
  let le=(tail?.802*L+p.tailLead+p.tailBlend*Math.tan(p.tailSweep*rad):X)+y*Math.tan(rad*(tail?p.tailSweep:p.sweep));
  const a=tail?p.cant*rad:p.dih*rad;
  return {t,tail,le,chord,z:tail?foot[2]+(p.tailBlend+y)*sin(a):.012+y*Math.tan(a),y:tail?foot[1]+(p.tailBlend+y)*cos(a):W+y,
    twist:t*(tail?0:p.twist)*rad,thick:tail?.096:mix(p.thick,p.tipThick,t)/100,camber:tail?0:mix(p.camber,p.tipCamber,t)*.01,center:mix(p.camberPos,p.tipPos,t)*.01};
 }
 // Independent chord, camber, relative thickness and washout laws.
 function four(a,u,side){
  // NACA four-digit generating law, finite trailing edge, normal thickness offsets.
  const c=a.center,m=a.camber,den=u<c?c*c:(1-c)**2,dx=u-c;
  const y=m*(1-dx*dx/den),angle=Math.atan(-2*m*dx/den);
  const w=side*5*a.thick*(.2969*sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1015*u**4);
  return [u-w*sin(angle),y+w*cos(angle)];
 }
 function endpoint(end,u,side){
  const f=p[end+'Family'],k=end==='root'?0:1;
  if(!f)return four(plan(k),u,side);
  let top,bottom;
  if(f===1){
   const w=bernstein(u);top=0;bottom=0;
   for(let i=0;i<6;i++){top+=p[end+'U'+i]*w[i];bottom+=p[end+'L'+i]*w[i]}
  }else{
   let tab=bank[f-2];top=interp(tab[0],sqrt(clamp(u,0,1)));bottom=interp(tab[1],sqrt(clamp(u,0,1)));
  }
  // Preserve the selected ordinates on the section chart. Only the geometry
  // receives a small trailing-edge closure allowance, applied in foil().
  return [u,mix(bottom,top,(1+side)/2)];
 }
 function profilePoint(a,u,side){
  if(a.tail||(p.rootFamily===0&&p.tipFamily===0))return four(a,u,side);
  return lerp(endpoint('root',u,side),endpoint('tip',u,side),a.t)
 }
 function foil(t,u,side,sign=1,tail=false){
  let a=plan(t,tail),phi=tail?p.cant*rad:0;
  let [cx,cz]=profilePoint(a,u,side);
  if(!tail)cz+=side*.00098*mix(+(p.rootFamily>0),+(p.tipFamily>0),t)*u**6;
  let dy=(cx-.25)*a.chord,dh=cz*a.chord;
  let h=dy*sin(a.twist)+dh*cos(a.twist),x=a.le+a.chord*.25+dy*cos(a.twist)-dh*sin(a.twist);
  return [x,sign*(a.y-h*sin(phi)),a.z+h*cos(phi)];
 }
 const lip=p.lipX*.01*L,xe=p.engineX*.01*L,xh=lip+p.entry,mouthZ=H*1.023+p.gap;
 const rawShape=[[-.88,.025],[-.52,.002],[0,0],[.52,.002],[.88,.025],[.984,.10],[1,.30],[.97,.57],[.86,.80],[.68,.93],[.50,.98],[.25,1],[0,1.005],[-.25,1],[-.5,.98],[-.68,.93],[-.86,.80],[-.97,.57],[-1,.30],[-.984,.1]];
 const shape=rawShape.map(([y,h],i)=>{
  let a=PI-(i-2)*PI/10;return [mix(y,sin(a),p.lipRound),mix(h,.475+.5*cos(a),p.lipRound)]
 });
 const ra=p.lipRadius*.001,rx=ra*p.ellipse;
 let rim=shape.map(([y,z])=>[lip+.012*y*y,p.lipW*.5*y,mouthZ+p.lipH*z]);
 const faceZ=p.engineZ,frontZ=mouthZ+p.lipH*.475,run=xe-lip;
 const endR=p.engineD*.411,start=p.entry,finish=run-p.straight,mid=mix(start,finish,p.bend/100);
 const slope=-p.soft*min((frontZ-p.drop)/(mid-start),(p.drop-faceZ)/(finish-mid));
 // Two quintic Hermite pieces with zero second derivatives at both
 // straight junctions and at the shared, movable intermediate station.
 function interp5(u,a,b,m0,m1){
   return a+(b-a)*u**3*(10+u*(-15+6*u))+m0*u*(1+u*u*(-6+u*(8-3*u)))+m1*u**3*(-4+u*(7-3*u))
 }
 function duct(t){
  let x=t*run,s=clamp((x-start)/(finish-start),0,1),k=s*s*s*(10-15*s+6*s*s),w=1+(sqrt(p.neck)-1)*sin(k*PI)**2;
  let z=x<=start?frontZ:x>=finish?faceZ:x<=mid?
    interp5((x-start)/(mid-start),frontZ,p.drop,0,slope*(mid-start)):
    interp5((x-mid)/(finish-mid),p.drop,faceZ,slope*(finish-mid),0);
  return {x:x+lip,y:p.offset*sin(k*PI)**2,z,w:w*mix(p.lipW*.5-2*ra,endR,k),h:w*mix(p.lipH*.5-2*ra,endR,k),k,wScale:w}
 }
 // The duct and the integral skin share the same station sets from lip to engine.
 // Corner correspondence is maintained from the rounded rectangle to the round interface.
 function passage(t){
  let d=duct(t);return shape.map(([y,h],i)=>{
   let th=PI-(i-2)*PI/10;
   return [d.x,d.y+d.w*mix(y,sin(th),d.k),d.z+d.h*mix((h-.475)*2,cos(th),d.k)]
  })
 }
 function ductPoint(t,a){let j=wrap(Math.round(2+(PI-a)*10/PI),20);return passage(t)[j]}
 const entry=[-90,-64,-41,-20,0,20,41,64,90].map(angle=>{
  let dr=ra*(1+sin(angle*rad));
  return shape.map(([u,v])=>[lip+.012*u*u+rx*(1-cos(angle*rad)),(p.lipW*.5-dr)*u,frontZ+(v-.475)*(p.lipH-2*dr)])
 });
 const stationsX=[.055,mix(.055,start,.45),start,...seq(10,i=>mix(start,mid,(i+1)/10)),
  ...seq(10,i=>mix(mid,finish,(i+1)/10)),...seq(5,i=>mix(finish,run,(i+1)/5))];
 const tunnel=stationsX.map(x=>passage(x/run));
 const runner=[...entry.slice(5),...tunnel];
 return {p,L,R,H,B,C,X,W,section,hull,plan,foil,profilePoint,endpoint,xs,wingStart,tailStart,lip,xh,xe,mouthZ,duct,ductPoint,passage,runner,tunnel,entry,rim,shape,rx,stationsX,start,finish,mid};
}
function outer(m){
 const {p,L,B,X,R,H,hull,xs,wingStart,tailStart,foil,lip,mouthZ}=m;
 const c=new Cage('01 Clean envelope','skin'),N=24;
 // Redistribute the crown stations with the inlet, keeping the wing tracks independent.
 const crown=xs.slice();
 for(let i=9;i<=12;i++)crown[i]=mix(xs[8],m.xh-.207,(i-8)/4);
 crown[13]=m.xh-.072;
 for(let i=14;i<=20;i++)crown[i]=mix(m.xh,xs[20],(i-14)/6);
 // Wing/body guide rails on the crown, shoulder, flank and keel. Keep
 // enough body station spacing when the user requests a very long extension.
 const guide=xs.slice();
 const pf=p.planFillet,tanLE=Math.tan(p.sweep*rad);
 const teSlope=tanLE-(1-p.taper)*m.C/(B-m.W);
 // Straight-in limit: extend the leading and trailing edges inboard until they meet the body side.
 const meet=(x0,slope)=>{let x=x0;for(let n=0;n<4;n++)x=x0-(m.W-m.section(x).y)*slope;return x};
 let left=mix(meet(X,tanLE),X-p.filletFwd-p.blendSpan*tanLE,pf);
 let right=min(.738*L,mix(meet(X+m.C,teSlope),X+m.C+p.filletAft-p.blendSpan*min(.0,teSlope),pf));
 for(let j=6;j<9;j++)guide[j]=mix(xs[5],left,(j-5)/4);
 for(let j=9;j<=17;j++)guide[j]=mix(left,right,(xs[j]-X)/m.C);
 for(let j=18;j<21;j++)guide[j]=mix(right,xs[21],(j-17)/4);
 // V-tail: the same straight-in law, measured along the canted panel span.
 const t0=m.plan(0,true),t1=m.plan(1,true),tLen=p.tailLen;
 const tLE=t0.le-p.tailBlend*(t1.le-t0.le)/tLen;
 const tTE=min(.975*L,t0.le+t0.chord-p.tailBlend*((t1.le+t1.chord)-(t0.le+t0.chord))/tLen);
 const chordAt=[0,.046,.145,.29,.47,.65,.81,.935,1];
 const tguide=xs.map((x,j)=>j>=tailStart&&j<tailStart+9?mix(tLE,tTE,chordAt[j-tailStart]):x);
 const grid=xs.map((x,j)=>c.ring(seq(N,i=>{
  const h=min(i,N-i),side=h<=6?p.blendUp:p.blendDown,offset=abs(h-6);
  const a=sig((j-5)/4)*sig((21-j)/4),b=sig((h-2)/3)*sig((10-h)/3);
  const angle=(15*h+(h<6?-1:1)*(side-15)*[0,1,.61,.34,0][min(4,offset)]*a)*rad;
  let xx=mix(mix(crown[j],x,sig((h-2)/3)),guide[j],b);
  // Rounded approach to the apex of each body-side leading-edge trace.
  if(j>=8&&j<=12)xx-=pf*(0.068+.45*p.filletFwd)*[.38,1,.55,.22,0][j-8]*[1,.12,0][min(2,offset)];
  if(j>=tailStart&&j<tailStart+9)xx=mix(xx,tguide[j],(1-pf)*[1,.6,.15,0][min(3,abs(h-3))]);
  if(j>=20&&j<=23)xx-=pf*0.08*[.14,1,.56,.16][j-20]*[1,.10,0][min(2,abs(h-3))];
  return hull(xx,angle,i>N/2?-1:1);
 })));
 const at=(i,j)=>grid[i][wrap(j,N)];
 if(p.bodyStyle===1)for(const j of [N/4,3*N/4]){
  // Chine lines run from the nose ring to the wing apex and from the wing
  // trailing-edge trace to the outlet. The wing cut-out interrupts them.
  c.creases.push(seq(wingStart+1,i=>at(i,j)),seq(xs.length-wingStart-8,i=>at(wingStart+8+i,j)));
 }
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<N;j++){
  let a=min(j+.5,N-j-.5);
  if((i>=wingStart&&i<wingStart+8&&a>5&&a<7)||(i>=tailStart&&i<tailStart+8&&a>2&&a<4)||(i>=14&&i<20&&a<2))continue;
  c.tag='Body / '+(i<wingStart?'Forebody':i<tailStart?'Centre':'Aft');
  c.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1));
 }
 c.tag='Body / Nose';c.cap(grid[0]);c.tag='Outlet / Closure';c.cap(grid.at(-1));
 for(let tail of [false,true])for(let s of [1,-1]){
  const start=tail?tailStart:wingStart,j=tail?3:6,A=(i,k)=>at(start+i,(j+k)*s);
  let loop=[A(0,0),...seq(9,i=>A(i,-1)),A(8,0),...seq(9,i=>A(8-i,1))];

  function perimeter(t){
   const P=(u,k)=>foil(t,u,k,s,tail);
   const uH=1-.01*(tail?p.rud:mix(p.flap,p.ail,sig((t-p.breakPt*.01+.078)/.156)));
   const uc=[.013,.067,.175,.339,.524,uH,mix(uH,1,.5),mix(uH,1,.834),.996];
   const raw=[P(0,0),...uc.map(u=>P(u,1)),P(1.001,0),...uc.map(u=>P(u,-1)).reverse()];
   // B-spline control offsets reduce chordwise smoothing error on the stack.
   return raw.map((v,i)=>add(v,mul(sub(v,lerp(raw[wrap(i-1,20)],raw[(i+1)%20],.5)),i===10?.085:.29)));
  }
  const name=(tail?'V-tail':'Wing')+(s>0?' / R':' / L');
  const root=perimeter(0);
  c.tag=name+' / Fairing';
  {
   // Blend stack, bounded by a trace on the body and a full section. A
   // tangent handle in the streamwise direction is used at each end of the trace.
   const body=loop.map(id=>c.v[id]),delta=perimeter(.04);
   const cubic=body.map((pt,k)=>{
    const u=min(k,20-k)/10,edge=k===0||k===10,near=sig(1-u*2.5),aft=sig(1-(1-u)*2.5);
    const prev=k===0?at(start-1,j*s):k===10?at(start+9,j*s):at(start+(k<10?k-1:19-k),(k<10?j-2:j+2)*s);
    let toward=unit(sub(pt,c.v[prev]));
    let strength=(tail?.32:p.blendBias)*min(tail?.17:.33,norm(sub(pt,root[k]))*.56);
    if(!edge){
     const sameStation=at(start+(k<10?k-1:19-k),j*s);
     strength=min(strength,.58*norm(sub(pt,c.v[sameStation])));
    }
    let q=add(pt,mul(toward,strength));
    q[0]=mix(pt[0],root[k][0],.14+.38*near+.185*aft);
    // Use a longer tangent on both sides of the nose trace. Limit
    // the control distances to avoid a reverse sweep at a short runout.
    if(k===0)q[0]=mix(pt[0],root[k][0],.60);
    if(k===1||k===19)q[0]=mix(pt[0],root[k][0],.45);
    if(edge)q[1]=pt[1]+(q[0]-pt[0])*toward[1]/toward[0];
    let v=sub(delta[k],root[k]),pull=tail?p.tailBlend*.338:(.20+.34*p.blendBias)*p.blendSpan;
    pull=mix(pull,(tail?.64*p.tailBlend:(.58+.125*p.blendBias)*p.blendSpan),near);
    let a=add(root[k],mul(v,-pull/(tail?p.tailLen:B-m.W)/.04));
    // Without a planform fillet the leading- and trailing-edge rails are straight lines.
    if(pf<1&&(k===0||k===10))q=lerp(lerp(pt,a,1/3),q,pf);
    return [pt,q,a,root[k]];
   });
   for(const w of [.155,.34,.53,.715,.875]){
    const h=basis(w),v=c.ring(cubic.map(q=>q.map((x,i)=>mul(x,h[i])).reduce(add)));
    c.bridge(loop,v);loop=v;
   }
  }
  let steps=tail?[0,.043,.136,.3,.55,.79,.94,.985,.998,1]:[0,.052,.14,.25,mix(.25,p.breakPt/100,.53),p.breakPt/100,mix(p.breakPt/100,.935,.48),mix(p.breakPt/100,.935,.81),.935,.984,.998,1];
  for(let t of steps){
   let pts=perimeter(t);
   if(t>.98){let f=sig((t-.98)/.02);pts=pts.map((pt,k)=>{
    let ctr=foil(t,.50,0,s,tail);return lerp(pt,ctr,.041*f);
   })}
   let next=c.ring(pts);
   for(let k=0;k<20;k++){
    let a=min(k,19-k),l=(k+1)%20;
    c.tag=name+' / '+(t===0?'Fairing':a>=6&&t>.052&&t<=.935?(tail?'Ruddervator':(t*100<=p.breakPt?'Flap':'Aileron')):k<10?'Upper':'Lower');
    c.quad(loop[k],loop[l],next[l],next[k]);
   }
   loop=next;
  }
  c.tag=name+' / Tip';c.tip(loop);
 }
 // The dorsal fairing is sewn into a rectangular opening in the body net.
 // Closed at the engine interface. No cap crosses the intake mouth.
 const start=14,end=20;
 let loop=[...seq(4,i=>at(start,i-2)),...seq(6,i=>at(start+i,2)),...seq(4,i=>at(end,2-i)),...seq(6,i=>at(end-i,-2))];
 const {shape,rim}=m;
 const base=loop.map(i=>c.v[i]);
 function connect(pts,tag){c.tag=tag;let ids=c.ring(pts);c.bridge(loop,ids);loop=ids}
 for(let t of [.04,.08,.14,.30,.54,.83,.954]){
  connect(base.map((v,k)=>{
   let [u,h]=shape[k],a=lerp(v,rim[k],t);
   a[2]=mix(v[2],rim[k][2],sig(t))+h*.029*sin(t*PI);
   a[1]=mix(v[1],rim[k][1],sig(t))+.019*sin(t*PI)*u;
   let d=min(k-4,20-k);
   let v0=t===.04?.05:t===.08?.40:t===.14?.79:t===.30?.92:.96+.04*t;
   if(k>4){
     let w=sig(1-(d-1)/5);
     a[2]=mix(a[2],mix(v[2],rim[k][2],v0),w);
     a[1]=mix(v[1],rim[k][1],t)-.012*u*sin(PI*t)*(.45+.55*w);
     a[0]=mix(a[0],mix(v[0],rim[k][0],t<.25?0:t===.30?.17:t),w);
     if(d>=1&&d<=6){
      let h0=v[2];
      let goal=mix(h0,rim[k][2],t)+.02*p.cheekBulge*sin(PI*t);
      let wall=mix(h0,rim[k][2],v0);
      a[2]=mix(goal,wall,Math.pow(1-(d-1)/5,p.cheekFull));
      a[1]=mix(v[1],rim[k][1],t)+.009*u*sin(PI*t);
     }
   }
   if(k<=4){

    a[0]=mix(v[0],rim[k][0],t===.04?-.131:t===.08?-.134:t===.14?-.048:t===.30?.178:t);
    a[2]=mix(v[2],rim[k][2],t===.04?.05:t===.08?.40:t===.14?.79:t===.30?.92:.96+.04*t);
    a[1]=mix(v[1],rim[k][1],t)-.008*u*sin(PI*t);
   }
   if(k>4){
    const f=sig((d-1)/2),g=sin(PI*t)*sig((t-.19)/.55);
    a[1]+=.082*p.cheekBulge*u*sig((d+.35)/1.95)*g;
    a[1]+=(u<0?-1:1)*(p.shroud+max(0,p.lipW-.45)*.46)*sin(PI*t)*sig((d+.3)/1.6)*sig(abs(u)*4);
    a[2]+=.067*p.cheekBulge*h*f*g;
   }
   if(k>4&&d>=1){
    // The exposed cheeks may grow with a wider mouth. The explicit
    // allowance lets the designer recover clearance without moving the route.
    a[1]+=u*sig((d+.5)/2.5)*(.009+abs(p.offset)*.55)*sin(t*PI);
   }
   a[0]+=m.rx*t**5;
   if(p.divSweep>0){
    // Boundary-layer diverter wedge: the floor under the lip is swept back
    // from a forward apex on the centreline. The offset fades into the cheeks
    // and vanishes at the lip, so the mouth itself is unchanged.
    const rr=.5*p.divRound,uu=k<=4?u:Math.sign(u||1),fade=k<=4?1:max(0,1-d/3);
    const wedge=p.lipW*.5*Math.tan(p.divSweep*rad)*(sqrt(uu*uu+rr*rr)-rr)/(sqrt(1+rr*rr)-rr);
    a[0]+=(wedge-.4*p.lipW*.5*Math.tan(p.divSweep*rad))*fade*sin(PI*min(1,t/.954))**.6;
   }
   return a;
  }),'Dorsal / Fairing');
 }
 for(const [i,ring] of m.entry.entries())connect(ring,i<6?'Dorsal / Lip':'Inlet / Bellmouth');
 for(const [i,ring] of m.tunnel.entries())connect(ring,i<3?'Inlet / Entry':'Inlet / Passage');
 c.tag='Inlet / Engine face';c.planar(loop);
 return c.finish();
}
// Packaging members are separate closed envelopes. No boolean is used on the aerodynamic skin.
function layout(m){
 const {p,L,B,C,X,W,R,H,section,foil,plan,xe,lip,ductPoint}=m;
 const parts=[],boxes=[],gear=[],checks=[],guides=[],web=p.web*.001;
 function addPart(c){let part=c.finish();parts.push(part);return part}
 function solid(name,kind,rings,smooth=false){let c=new Cage(name,kind,!smooth);c.loft(rings);return addPart(c)}
 const ax=(x,y,z)=>[x,y,z], rect=(x,y0,y1,z0,z1)=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
 function box(name,kind,lo,hi){
  let part=solid(name,kind,[lo[0],hi[0]].map(x=>rect(x,lo[1],hi[1],lo[2],hi[2])));
  let b={name,kind,lo,hi,part};boxes.push(b);return b
 }
 function shaft(name,kind,a,b,r,r2=r,n=8){
  const w=unit(sub(b,a)),u=unit(cross(w,abs(w[2])>.86?[0,1,0]:[0,0,1])),v=cross(w,u);
  return solid(name,kind,[0,.04,.96,1].map(t=>seq(n,i=>add(lerp(a,b,t),mul(add(mul(u,cos(i*2*PI/n)),mul(v,sin(i*2*PI/n))),mix(r,r2,t))))),true)
 }
 const runner=m.runner;
 const air=new Cage('02 Intake / Duct volume','duct');let prev;
 for(let pts of runner){let v=air.ring(pts);if(!prev)air.cap(v);else air.bridge(prev,v);prev=v}
 air.planar(prev);addPart(air);
 guides.push({name:'Inlet centreline',pts:seq(57,i=>{let d=m.duct(i/56);return [d.x,d.y,d.z]})});
 const z=p.engineZ,D=p.engineD,E=p.engineL,tailZ=section(L).z;
 function axial(name,kind,rows){return solid(name,kind,rows.map(([x,r,h])=>seq(16,i=>[x,r*sin(i*PI/8),h+r*cos(i*PI/8)])),true)}
 const engineRows=[[0,.43],[.018,.485],[.06,.51],[.29,.51],[.39,.475],[.52,.47],[.81,.43],[.95,.403],[1,.35]].map(([u,r])=>[xe+E*u,D*r,z]);
 // Annular packaging shells keep the bore visible in the section view.
 function annulus(name,kind,rows,res=16){
  const c=new Cage(name,kind),rr=rows.map(([x,r,h])=>c.ring(seq(res,i=>[x,r*sin(i*PI*2/res),h+r*cos(i*PI*2/res)])));
  rr.forEach((a,i)=>c.bridge(a,rr[(i+1)%rr.length]));return addPart(c);
 }
 function caseShell(name,rows,thick,kind='engine'){
  let inner=rows.slice().reverse().map(([x,r,h])=>[x,r-thick,h]);
  return annulus('03 Engine / '+name,kind,[...rows,...inner]);
 }
 const rows=a=>a.map(([t,r])=>[xe+t*E,D*r,z]);
 caseShell('Fan housing',rows([[0,.474],[.008,.505],[.049,.516],[.145,.516],[.174,.496],[.183,.492]]),.017);
 caseShell('Bypass sleeve',rows([[.178,.484],[.196,.481],[.32,.466],[.48,.434],[.62,.404],[.73,.382],[.754,.37]]),.009,'sleeve');
 axial('03 Engine / Spinner','fan',rows([[.003,.009],[.01,.064],[.037,.123],[.065,.144],[.098,.151],[.137,.15]]));
 axial('03 Engine / Core','core',rows([[.125,.14],[.154,.231],[.23,.272],[.29,.259],[.35,.216],[.49,.202],[.528,.252],[.64,.27],[.692,.264],[.752,.248],[.79,.207],[.84,.193],[.95,.104],[.974,.022]]));
 for(let [i,loc] of [[.02,.523],[.159,.527],[.325,.482],[.615,.421],[.721,.391],[.812,.365],[.956,.32]].entries()){
  const [t,r]=loc;
  caseShell('Flange '+(i+1),rows([[t-.011,r-.006],[t-.009,r],[t+.009,r],[t+.011,r-.006]]),.011,'mount')
 }
 for(let i=0;i<16;i++){
  let a=2*PI*i/16;
  function Q(t,r,f){return [xe+E*t,D*r*sin(a+f),z+D*r*cos(a+f)]}
  solid('03 Engine / Fan segment '+(i+1),'fan',[[.139,.086,-.07],[.31,.078,.045],[.443,.098,.235]].map(([r,x,v])=>[Q(x-.022,r,v-.044),Q(x-.018,r,v-.058),Q(x+.022,r,v+.05),Q(x+.018,r,v+.064)]))
 }
 const xout=max(xe+E+.08,L*.995);
 const outRows=seq(8,i=>[mix(xe+E,xout,i/7),mix(D*.302,H*.246,i/7),mix(z,tailZ,sig(i/7))]);
 caseShell('Rear casing',rows([[.738,.365],[.752,.365],[.794,.359],[.917,.325],[.975,.308],[1,.305]]),.012);
 caseShell('Tailpipe',outRows,.007,'sleeve');
 const xc=p.bayX*L*.01;
 const rack=box('04 Atmospheric instrument rack','lab',[xc-p.bayL/2,-p.bayW/2,p.bayZ-p.bayH/2],[xc+p.bayL/2,p.bayW/2,p.bayZ+p.bayH/2]);
 const ins=box('04 Data recorder','lab',[.077*L,-.102,-.071],[.13*L,.102,.074]);
 const batt=box('04 Electrical enclosure','lab',[.202*L,-.138,.066],[.275*L,.138,.205]);
 // Folded and extended poses share a pivot and a fixed pivot-to-axle length.
 for(let s of [0,-1,1]){
  const main=!!s,id=main?(s<0?'Left main':'Right main'):'Nose',w=p.wheel*(main?1:.776),r=w*.5;
  const origin=[L*(main?p.mainX:p.noseX)*.01,s*.192,main?-.132:-.121];
  const down=[origin[0]+(main?.035:-.045),s*p.track/2,-p.leg+r],v=sub(down,origin),len=norm(v),flat=[main?-len:len,0,0];
  const stowed=add(origin,flat),a=p.gear*.01*PI/2,b=unit(v),proj=unit(sub(b,mul(unit(flat),dot(unit(flat),b))));
  const ang=Math.acos(dot(unit(flat),b))*p.gear*.01;
  const axle=add(origin,add(mul(flat,cos(ang)),mul(proj,len*sin(ang)))),bayW=w*.168+p.well,half=r+p.well;
  const lo=[main?stowed[0]-half:origin[0]-.055,origin[1]-bayW,origin[2]-half],hi=[main?origin[0]+.055:stowed[0]+half,origin[1]+bayW,origin[2]+half];
  const well=box('05 '+id+' / Well','bay',lo,hi);
  gear.push({id,origin,stowed,down,axle,r,well});
  const name='06 '+id+' / ';
  let q=lerp(origin,axle,.57),legEnd=add(axle,[0,-(s||1)*w*.19,.008]);
  shaft(name+'Upper strut','strut',origin,q,.031,.026);
  shaft(name+'Lower strut','piston',q,legEnd,.020,.019);
  shaft(name+'Trunnion','mount',add(origin,[0,-.063,0]),add(origin,[0,.063,0]),.037);
  shaft(name+'Axle','piston',add(axle,[0,-w*.23,0]),add(axle,[0,w*.23,0]),.027);
  let pivot=lerp(origin,q,.68),joint=add(lerp(pivot,legEnd,.45),[.071,0,.004]);
  shaft(name+'Link A','strut',pivot,joint,.012);shaft(name+'Link B','strut',joint,lerp(pivot,legEnd,.85),.012);
  const c=new Cage(name+'Tyre','tyre');let rings=seq(16,i=>c.ring(seq(8,j=>{
   let h=r*(.765+.262*cos(j*PI/4)),y=r*.32*sin(j*PI/4);return add(axle,[h*cos(i*PI/8),y,h*sin(i*PI/8)]);
  })));
  rings.forEach((ring,i)=>c.bridge(ring,rings[(i+1)%16]));addPart(c);
  shaft(name+'Hub','hub',add(axle,[0,-w*.126,0]),add(axle,[0,w*.126,0]),r*.55,r*.55,12);
 }
 // Major body stations attach to equipment, spar webs and landing gear, with
 // secondary frames distributed through the largest unframed intervals.
 const spars=[p.front*.01,p.rear*.01],sparX=spars.map(u=>X+u*C);
 const frameDefs=[],railDefs=[],crossbox=[],actuators=[],pivots=[],tailSeats=[];
 function station(x,name,heavy=true){
  const near=frameDefs.find(f=>abs(f.x-x)<.028);
  if(near){if(name.includes('carry-through'))near.x=x;near.name+=' + '+name;near.heavy=near.heavy||heavy}
  else frameDefs.push({x,name,heavy});
 }
 station(.064*L,'Forward closure');station(ins.hi[0]+.02,'Recorder aft');
 station(gear[0].origin[0],'Nose trunnion');station(batt.hi[0]+.021,'Electrical aft');
 station(rack.lo[0]-.021,'Rack forward');station(rack.hi[0]+.021,'Rack aft');
 station(sparX[0],'Front carry-through');station(sparX[1],'Aft carry-through');
 station(gear[1].origin[0],'Main trunnions');station(xe-.045,'Engine interface');
 station(xe+.145*E,'Forward engine mount');station(xe+.72*E,'Aft engine mount');
 station(min(.907*L,xe+E+.038),'Aft intercept');station(.938*L,'Tail post');
 const tailStations=spars.map(c=>L*(.802+.163*c));
 tailStations.forEach((x,i)=>station(x,(i?'Aft':'Forward')+' V-tail fitting'));
 for(let j=0;j<p.frames;j++){
  frameDefs.sort((a,b)=>a.x-b.x);
  let l=frameDefs.reduce((k,f,i)=>i&&f.x-frameDefs[i-1].x>frameDefs[k].x-frameDefs[k-1].x?i:k,1);
  station((frameDefs[l-1].x+frameDefs[l].x)/2,'Intermediate '+(j+1),false);
 }
 frameDefs.sort((a,b)=>a.x-b.x);
 const sectors=24;
 for(const [idx,f] of frameDefs.entries()){
  const x=f.x,th=(f.heavy?1.52:1)*web;
  f.depth=f.heavy?p.frameDepth:.064;
  f.th=th;
  const h=section(x),label='07 '+String(idx+1).padStart(2,'0')+' / '+f.name;
  const ringPoint=(j,s)=>{let a=m.hull(x,j*2*PI/sectors);return [x,a[1]*s,mix(h.z,a[2],s)]};
  let inner=max(.48,.958-f.depth/min(h.y,h.h)),outer=.958;
  const minSpace=boxes.filter(b=>x>=b.lo[0]-.012&&x<=b.hi[0]+.012);
  const blocked=(j)=>{
   const [_,y,z1]=ringPoint(j,inner),a=2*PI*j/sectors;
   if(x>m.xh-.015&&x<xe+.015){
    let d=m.duct(clamp((x-lip)/(xe-lip),0,1));
    if(abs(y-d.y)<d.w+.019&&z1<d.z+d.h+.028&&cos(a)>.1&&d.z-d.h<h.z+h.h+.05)return true
   }
   if(x>xe-.085&&x<xe+E+.02&&hypot(y,z1-p.engineZ)<D*.536+.014)return true;
   if(x>xe+E&&hypot(y,z1-mix(z,tailZ,sig((x-xe-E)/(xout-xe-E))))<mix(D*.305,H*.245,clamp((x-xe-E)/(xout-xe-E),0,1))+.008)return true;
   if(minSpace.some(b=>y>=b.lo[1]-.018&&y<=b.hi[1]+.018&&z1>=b.lo[2]-.024&&z1<=b.hi[2]+.024))return true;
   return false;
  };
  if(x>=xe+E+.018){
   // Locally reduce ring depth to stay outside the tailpipe at the taper.
   while(inner<.898&&seq(sectors*2,j=>blocked(j/2)).some(Boolean))inner+=.012;
  }
  f.points=seq(sectors,j=>ringPoint(j,(outer+inner)/2));
  f.active=seq(sectors,j=>![0,.5,1].some(u=>blocked(j+u)));
  if(!f.active.some(Boolean)){
   // Preserve a narrow, open reference ring at the tail where the pipe consumes the bore.
   inner=.91;f.active=seq(sectors,j=>![0,.5,1].some(u=>blocked(j+u)));f.points=seq(sectors,j=>ringPoint(j,(outer+inner)/2));
  }
  const ring=j=>[[outer,-1],[outer,1],[inner,1],[inner,-1]].map(([r,d])=>add(ringPoint(j,r),[d*th/2,0,0]));
  const kind=f.heavy?'bulk':'frame';
  if(!idx)solid(label+' / Diaphragm','bulk',[-.5,.5].map(q=>seq(sectors,j=>add(ringPoint(j,inner),[q*web,0,0]))));
  if(f.active.every(Boolean)){
   const c=new Cage(label,kind,true),loops=seq(sectors,i=>c.ring(ring(i)));
   loops.forEach((q,i)=>c.bridge(q,loops[(i+1)%sectors]));addPart(c)
  }else{
   const start=f.active.indexOf(false)+1;let rows=[],k=1;
   for(let i=start;i<start+sectors;i++){
    if(f.active[i%sectors]){if(!rows.length)rows.push(ring(i));rows.push(ring(i+1))}
    else if(rows.length){solid(label+' / Arc '+k++,kind,rows);rows=[]}
   }
  }
 }
 // Continuous, paired lower rails. Ring references and rail coordinates are
 // exported for the midsurface/beam idealization as well as the CAD members.
 for(const s of [-1,1]){
  let stations=frameDefs.filter(f=>f.x>.13*L&&f.x<.84*L);
  let path=stations.map(f=>{let h=section(f.x);return [f.x,s*mix(.111,.058,sig((f.x/L-.305)/.064)),h.z-h.h*.865]});
  railDefs.push(path);
  solid('07 Keel / '+(s>0?'R':'L'),'keel',path.map(([x,y,z])=>rect(x,y-.008,y+.008,z-.013,z+.013)));
  const track=frameDefs.map(f=>f.points[s>0?6:18]);
  solid('07 Side longeron / '+(s>0?'R':'L'),'keel',track.map(([x,y,z])=>rect(x,y-.009,y+.009,z-.012,z+.012)));
  const y=s*(p.bayW*.5-.019),zr=rack.lo[2]-.012;
  solid('04 Rack support / '+(s>0?'R':'L'),'bracket',[rack.lo[0]-.021,rack.hi[0]+.021].map(x=>rect(x,y-.012,y+.012,zr-.011,zr+.011)));
 }
 for(let [key,frames] of [['Forward',frameDefs.filter(f=>f.x<lip)],['Aft',frameDefs.filter(f=>f.x>xe)]]){
  if(frames.length>1)solid('07 Crown rail / '+key,'keel',frames.map(f=>{let [x,y,z]=f.points[0];return rect(x,y-.009,y+.009,z-.010,z+.010)}));
 }
 // Common web heights on centre box and adjacent panels. The lower edge
 // of the aft web steps over the two stowed-gear volumes.
 const capW=p.capWidth/1000;
 for(let [i,c] of spars.entries()){
  let label='08 Centre / '+(i?'Aft':'Forward'),x=sparX[i],h0=foil(0,c,-.77)[2],h1=foil(0,c,.77)[2];
  let top=gear[1].well.hi[2];
  let rawLow=i?max(top+.024,h0):h0,stepLow=min(h1-.018,rawLow);
  let y0=min(W*.53,gear[1].well.hi[1]+.052),y1=(y0+W)*.5;
  let spans=[-W,-y1,-y0,0,y0,y1,W].map(y=>[x,y,mix(stepLow,h0,sig((abs(y)-y0)/(W-y0))),h1]);
  crossbox.push({name:label,spans,rawLow,h1});
  function region(th,lo,hi,desc){
   return solid(label+desc,'carry',spans.map(([x,y,z0,z1])=>{
    let l=lo(z0,z1),h=hi(z0,z1);
    return [[x-th,y,l],[x+th,y,l],[x+th,y,h],[x-th,y,h]]
   }))
  }
  region(web*.5,(a,b)=>a,(a,b)=>b,' web');
  region(capW*.5,(a,b)=>a-web,(a,b)=>a,' lower cap');
  region(capW*.5,(a,b)=>b,(a,b)=>b+web,' upper cap');
 }
 for(let s of [-1,1])for(let j of [0,1]){
  const y=s*(R-.03),lo=sparX[0],hi=sparX[1];
  const h=crossbox.map(q=>q.spans[3][2+j]);
  solid('08 Centre / Tie '+(s<0?'L':'R')+(j?' upper':' lower'),'carry',[lo,hi].map((x,i)=>rect(x,y-.016,y+.016,h[i]-.006,h[i]+.006)))
 }
 function frameMember(name,kind,side,tail,ts,range,scale){
  let arr=ts.map(t=>{
   let [u,v]=range(t);
   return [[u,-1],[v,-1],[v,1],[u,1]].map(([q,h])=>foil(t,q,h*scale,side,tail));
  });
  return solid(name,kind,arr);
 }
 let tankVolume=0;
 for(let side of [-1,1])for(let tail of [false,true]){
  let key=(side<0?'L':'R')+' / '+(tail?'Tail':'Wing'),span=tail?p.tailLen:B-W,n=tail?5:p.ribs;
  const spar=spars;
  const ribLoc=seq(n,k=>mix(.027,.944,k/(n-1))),d=.5*web/span;
  for(const [i,c] of spar.entries()){
   const name='08 '+key+(i?' aft':' front'),ts=[0,...ribLoc,.972];
   const webRows=ts.map(t=>{
    let mid=foil(t,c,0,side,tail),du=web/2;
    return [[-du,-1],[du,-1],[du,1],[-du,1]].map(([x,h])=>{let a=foil(t,c,h*.77,side,tail);a[0]=mid[0]+x;return a});
   });
   solid(name+' web','spar',webRows);
   if(tail){
    // The inboard carry webs use the same two frame nodes as the idealization.
    const x=tailStations[i];
    let f=frameDefs.reduce((a,b)=>abs(a.x-x)<=abs(b.x-x)?a:b);
    const idx=[4,2].map(j=>wrap(side*j,sectors));
    const foot=idx.map(j=>f.points[j]);
    const outer=[-.77,.77].map(h=>foil(0,c,h,side,true));
    let root=[[-1,0],[1,0],[1,1],[-1,1]].map(([a,h])=>add(foot[h],[a*web*.5,0,0]));
    solid(name+' carry web','carry',[root,webRows[0]]);
    for(let j of [0,1]){
     let ring=(q,w)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,d])=>add(q,[a*capW*.5,-d*w*side*sin(p.cant*rad),d*w*cos(p.cant*rad)]));
     solid(name+(j?' upper':' lower')+' fitting','carry',[ring(foot[j],web*.68),ring(outer[j],web*.48)]);
    }
    tailSeats.push({side,index:i,idx,x:f.x,foot,outer,supported:idx.every(j=>f.active[j]||f.active[wrap(j-1,sectors)])});
   }
   for(let sign of [-1,1]){
    let rings=ts.map(t=>{
     let depth=norm(sub(foil(t,c,1,side,tail),foil(t,c,-1,side,tail))),half=min(capW*.5,plan(t,tail).chord*.028);
     let end=.77+min(.103,web*2/depth);
     return [[-half,.77],[half,.77],[half,end],[-half,end]].map(([x,h])=>{
      let a=foil(t,c,h*sign,side,tail);a[0]=foil(t,c,0,side,tail)[0]+x;return a})
    });
    solid(name+(sign>0?' upper cap':' lower cap'),'cap',rings)
   }
  }
  for(let [i,t] of ribLoc.entries()){
   const h=1-(tail?p.rud:(t*100<p.breakPt?p.flap:p.ail))*.01-.016;
   const strip=[.014,.04,.085,.13,spar[0],mix(spar[0],spar[1],.25),mix(spar[0],spar[1],.50),mix(spar[0],spar[1],.75),spar[1],mix(spar[1],h,.5),h];
   const id='09 '+key+' rib '+String(i+1).padStart(2,'0');
   // An actual web opening between the spar caps. Rectangular web strips
   // on either side of the continuous rim are conformed to the airfoil.
   const c=new Cage(id,'rib',true);
   const g=[-1,1].map(q=>strip.map(x=>[-.82,-.485,.485,.82].map(r=>c.point(foil(t+q*d,x,r,side,tail)))));
   const open=(u,k)=>u>=5&&u<7&&k===1;
   for(let u=0;u<strip.length-1;u++)for(let k=0;k<3;k++){
    if(open(u,k))continue;
    let row=g.map(p=>[p[u][k],p[u+1][k],p[u+1][k+1],p[u][k+1]]);
    for(let r of row)c.quad(...r);
    for(let [j,edge] of [k===0||open(u,k-1),u===strip.length-2||open(u+1,k),k===2||open(u,k+1),u===0||open(u-1,k)].entries()){
     if(edge){let l=(j+1)%4;c.quad(row[0][j],row[0][l],row[1][l],row[1][j])}
    }
   }
   addPart(c);
  }
  if(!tail){
   const a=p.tankIn/100,b=p.tankOut/100;
   let cuts=[a,...ribLoc.filter(t=>t>a&&t<b),b],j=0;
   for(let i=1;i<cuts.length;i++){
    let l=cuts[i-1]+d+.003,h=cuts[i]-d-.003;if(h-l<.012)continue;
    let ts=seq(4,k=>mix(l,h,k/3)),part=frameMember('10 '+key+' tank '+String(++j).padStart(2,'0'),'tank',side,false,ts,()=>[spar[0]+.03,spar[1]-.03],.642);
    tankVolume+=volume(part,2)
   }
  }
  // Separate planform envelopes for moving surfaces, with hinge and span limits.
  let zones=tail?[[.065,.932,p.rud,'Ruddervator']]:[[.052,p.breakPt*.01-.009,p.flap,'Flap'],[p.breakPt*.01+.009,.935,p.ail,'Aileron']];
  for(let [lo,hi,w,name] of zones){
   const ts=seq(10,i=>mix(lo,hi,i/9)),u=1-w/100,pre='11 '+key+' '+name;
   const hinge=ts.map(t=>foil(t,u,0,side,tail)),A=hinge[0],B=hinge.at(-1),axis=unit(sub(B,A));
   const angle=(tail?p.rvDef:name==='Flap'?p.flapDef:side*p.ailDef)*rad*side;
   function rotate(pt,a){
    let v=sub(pt,A);return add(A,add(add(mul(v,cos(a)),mul(cross(axis,v),sin(a))),mul(axis,dot(v,axis)*(1-cos(a)))))
   }
   const moving=ts.map(t=>[[u+.006,-.74],[.982,-.74],[.982,.74],[u+.006,.74]].map(([s,r])=>rotate(foil(t,s,r,side,tail),angle)));
   solid(pre+' panel','control',moving);
   guides.push({name,pts:hinge});
   pivots.push({name:pre,A,B,angle,ts,lo,hi,side,tail,u});
   shaft(pre+' hinge','hinge',A,B,.004,.003);
   for(let t of [.08,.92]){
    let a=lerp(A,B,t),f=foil(mix(lo,hi,t),spar[1],0,side,tail);
    shaft(pre+' hinge tie '+(t<.5?'A':'B'),'bracket',f,a,.006,.004);
   }
   let f=tail?p.rvServo:name==='Flap'?p.flapServo:p.ailServo;
   let t=mix(lo,hi,f/100),ch=plan(t,tail).chord,start=spar[1]+.011;
   let last=u-.019,r=p.actD*.0005*(tail?.52:name==='Flap'?1:.64);
   let head=foil(t,start,0,side,tail),tip=foil(t,last,0,side,tail),m1=lerp(head,tip,.635);
   let horn=foil(t,u+.022,-.75,side,tail),joint=rotate(horn,angle);
   shaft(pre+' actuator','actuator',head,m1,r,r);
   shaft(pre+' rod','piston',m1,joint,r*.42,r*.42);
   actuators.push({name:pre,head,tip,m1,horn,joint,r,side,t,tail,span,ribLoc,web,angle,
    travel:seq(11,i=>rotate(horn,angle*i/10)),chord:ch,u,window:last-start,axis:[A,B]});
  }
 }
 const axis=(A,B)=>max(...A.lo.map((x,i)=>max(x-B.hi[i],B.lo[i]-A.hi[i])));
 const check=(name,value,desc)=>{
   const pos={'Rack to wheel wells':[rack.hi[0],0,rack.lo[2]],'Rack to electronics':[rack.lo[0],0,0],'Equipment to body':[xc,0,0],'Clearance between main wells':gear[1].origin,'Powerplant to body':[xe,0,z],'Case to aft taper':[xe+E,0,z],'Route to equipment':m.passage(.5)[2],'Route below spine':m.passage(.25)[12],'Spar to hinge':pivots[0].A};
   checks.push({name,value,desc,ok:value>=-1e-7,at:pos[name]})
 };
 const minimum=(arr,fn)=>min(...arr.map(fn));
 const bodyClear=([x,y,z])=>{
  let h=section(x);
  if(h.chined){
   const ring=seq(72,j=>m.hull(x,j*PI/36)).map(q=>[q[1],q[2]]);let d=Infinity,inside=false;
   for(let j=0;j<72;j++){
    const [ay,az]=ring[j],[by,bz]=ring[(j+1)%72],dy=by-ay,dz=bz-az,t=clamp(((y-ay)*dy+(z-az)*dz)/(dy*dy+dz*dz||1),0,1);
    d=min(d,hypot(y-ay-t*dy,z-az-t*dz));
    if((az>z)!==(bz>z)&&y<ay+(z-az)*dy/dz)inside=!inside;
   }
   return inside?d:-d;
  }return (1-((abs(y)/h.y)**(2/h.e)+(abs(z-h.z)/h.h)**(2/h.e))**(h.e/2))*min(h.h,h.y);
 };
 const corners=b=>seq(8,i=>b.lo.map((a,j)=>i&(1<<j)?b.hi[j]:a));
 check('Rack to wheel wells',minimum(gear,g=>axis(rack,g.well)),'Signed separation of axis-aligned bounding boxes.');
 check('Rack to electronics',min(axis(rack,batt),axis(rack,ins)),'Box separation to recorder and electrical enclosure.');
 check('Equipment to body',minimum(boxes.flatMap(corners),bodyClear),'Approximate radial margin of each equipment and bay corner to the master body section.');
 check('Clearance between main wells',axis(gear[1].well,gear[2].well),'Left and right stowage envelopes.');
 check('Powerplant to body',minimum([...engineRows,...outRows],([x,r,h])=>minimum(seq(16,j=>[x,r*sin(j*PI/8),h+r*cos(j*PI/8)]),bodyClear)),'Sampled case and tailpipe margin to body sections.');
 check('Case to aft taper',L*.92-xe-E,'Space ahead of the aft taper at 92% body length.');
 let points=seq(61,i=>m.passage(i/60)).flat();
 let toBox=(a,b)=>max(...a.map((x,i)=>max(b.lo[i]-x,x-b.hi[i])));
 check('Route to equipment',minimum(points,a=>minimum(boxes,b=>toBox(a,b))),'Sampled duct envelope against science equipment and wheel wells.');
 check('Route below spine',minimum(points.filter(a=>a[0]>m.xh+.02),a=>{
  let h=section(a[0]),upper=h.h+h.z+(p.lipH+p.gap+.063)*sig((.767*L-a[0])/(.767*L-lip));
  return min(upper-a[2],h.y-abs(a[1]),a[2]-h.z+h.h);
 }),'Approximate height and width check aft of the intake cutout.');
 check('Spar to hinge',(.99-max(p.flap,p.ail,p.rud)*.01-p.rear*.01)*min(C*p.taper,.163*L*p.tailTaper),'Smallest chordwise gap between rear spar reference and hinge allowance.');
 // Signed packaging screens. Explicit joint pairs are excluded: the
 // bearings, their supports, the case bands and tank ribs make contact by design.
 function worst(name,rows,desc){
  let row=rows.reduce((a,x)=>x.v<a.v?x:a,{v:1e6});
  if(!row.at)return;
  checks.push({name,value:row.v,ok:row.v>=-1e-7,at:row.at,
   desc:desc+(row.item?' Limiting pair — '+row.item+'.':'')});
 }
 worst('Rack to carry-through',crossbox.map(c=>{
  const q=c.spans[3],box={lo:[q[0]-capW/2,-W,q[2]-web],hi:[q[0]+capW/2,W,q[3]+web]};
  return {v:axis(rack,box),at:[q[0],0,q[2]],item:c.name}
 }),'Inboard web and cap envelope against the instrument rack.');
 worst('Carry-through web depth',crossbox.map(c=>({v:c.h1-c.rawLow-.018,at:[c.spans[3][0],0,c.rawLow],item:c.name})),
  'Remaining centre web height after the wheel-well step and 18 mm modelling allowance.');
 worst('Duct to centre box',crossbox.flatMap(c=>{
  let q=c.spans[3];return points.filter(a=>abs(a[0]-q[0])<capW/2+.016).map(a=>({v:a[2]-q[3]-web,at:a,item:c.name}))
 }),'Duct stations within the spar cap band against the upper cap.');
 const swing=[],railCheck=[],actCheck=[],actSpace=[],hornCheck=[],ctrlCheck=[];
 for(let g of gear){
  let d=unit(sub(g.down,g.origin)),l=norm(sub(g.stowed,g.origin)),e=unit(sub(g.stowed,g.origin)),ang=Math.acos(dot(d,e)),w=unit(sub(d,mul(e,dot(e,d))));
  for(let j=0;j<=32;j++){
   let t=ang*j/32,pt=add(g.origin,add(mul(e,l*cos(t)),mul(w,l*sin(t))));
   let bounds={lo:sub(pt,[g.r,g.r*.36,g.r]),hi:add(pt,[g.r,g.r*.36,g.r])};
   for(let b of [ins,batt,rack])swing.push({v:axis(bounds,b),at:pt,item:g.id+' tyre and '+b.name.slice(3)});
   for(let path of railDefs){
    for(let i=1;i<path.length;i++){
     let a=path[i-1],v=path[i];if(pt[0]<a[0]-g.r||pt[0]>v[0]+g.r)continue;
     let y=Math.abs(pt[1]-a[1])-g.r*.36-.008;
     let z=lerp(a,v,clamp((pt[0]-a[0])/(v[0]-a[0]),0,1))[2];
     railCheck.push({v:max(y,abs(pt[2]-z)-g.r-.013),at:pt,item:g.id+' tyre and keel'})
    }
   }
  }
 }
 worst('Wheel sweep to equipment',swing,'Tyre-box motion at 33 poses between stowed and extended. No door linkage.');
 worst('Wheel sweep to keel',railCheck,'Wheel envelopes relative to the two lower rails.');
 for(let a of actuators){
  let item=a.name.slice(3),closest=minimum(a.ribLoc,t=>abs(a.t-t)*a.span);
  actCheck.push({v:closest-a.r-web/2,at:a.m1,item});
  for(let t of seq(11,i=>i/10)){
   let u=mix(p.rear/100+.011,a.u-.019,t*.635);
   let thick=norm(sub(foil(a.t,u,1,a.side,a.tail),foil(a.t,u,-1,a.side,a.tail)));
   actSpace.push({v:.46*thick-a.r,at:lerp(a.head,a.m1,t),item});
  }
  for(let pt of a.travel){
   let u=a.tail?dot(sub(pt,a.head),[0,a.side*cos(p.cant*rad),sin(p.cant*rad)]):a.side*(pt[1]-a.head[1]);
   hornCheck.push({v:minimum(a.ribLoc,t=>abs((a.t-t)*a.span+u))-web/2-a.r*.42,at:pt,item});
   ctrlCheck.push({v:pt[0]-a.m1[0]-a.r*.42,at:pt,item})
  }
 }
 worst('Actuator to rib webs',actCheck,'Spanwise gap from cylinder to nearest rib.');
 worst('Actuator to skin',actSpace,'Section thickness allowance around the cylinder.');
 worst('Link sweep to ribs',hornCheck,'Spanwise gap at 11 poses from neutral to selected deflection.');
 worst('Rod travel',ctrlCheck,'Axial projection beyond the actuator barrel, over 11 poses.');
 const bayCheck=[];
 for(let c of crossbox)for(let g of gear){
  let q=c.spans[3],b=g.well;
  bayCheck.push({v:axis({lo:[q[0]-capW*.5,-W,q[2]-web],hi:[q[0]+capW*.5,W,q[3]+web]},b),at:[q[0],g.origin[1],q[2]],item:c.name+' and '+g.id})
 }
 worst('Carry-through to wells',bayCheck,'Bounding volume of each inboard crossmember relative to wells.');
 let wingArea=(B-W)*C*(1+p.taper)+2*W*C;
 const metrics={body_length_m:L,span_m:p.span,reference_area_m2:wingArea,aspect_ratio:p.span**2/wingArea,
   case_end_m:xe+E,science_rack_l:p.bayH*p.bayL*p.bayW*1000,tank_envelopes_l:tankVolume*1000,
   route_length_m:guides[0].pts.slice(1).reduce((s,a,i)=>s+norm(sub(a,guides[0].pts[i])),0),
   external_volume_m3:0,alerts:checks.filter(c=>!c.ok).length};
 return {parts,checks,metrics,guides,gear,boxes,frameDefs,railDefs,sparX,crossbox,pivots,actuators,tailSeats};
}
function volume(part,n=3){
 let sum=0,b=seq(n+1,i=>basis(i/n));
 for(let {cp} of part.patches){
  let last;
  for(let j=0;j<=n;j++){
   let line=b.map(u=>evalPt(cp,u,b[j]));
   if(j)for(let i=0;i<n;i++){
    let a=last[i],d=line[i+1];sum+=dot(a,cross(sub(last[i+1],line[i]),sub(d,a)));
   }
   last=line;
  }
 }
 return sum/6;
}
function build(input={},volumeSamples=0){
 const m=master(input);
 for(let end of ['root','tip'])if(m.p[end+'Family']===1)for(let i=1;i<100;i++){
  let u=i/100;if(m.endpoint(end,u,1)[1]-m.endpoint(end,u,-1)[1]<.005*sqrt(u)*(1-u))throw Error('CST surfaces too close at '+end);
 }
 const skin=outer(m),out=layout(m);
 out.parts.unshift(skin);
 out.metrics.external_volume_m3=volumeSamples?volume(skin,volumeSamples):null;
 return {...out,m,p:m.p,skin};
}
// __KERNEL_END__
return {build,params,bernstein,asCST,naca6,master,outer,defaults,schema,groups,point,normal,evalPt,volume,basis,deriv,math:{unit,cross,dot,mul,add,sub,lerp,mean,norm,clamp,mix,seq,rad}};
})();
if(typeof module!=='undefined')module.exports=Aster;
