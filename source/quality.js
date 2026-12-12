// Discrete screens for patch folds, boundary mismatch and transverse crossings.
// These screens are not proofs of injectivity or of downstream mesh suitability.
'use strict';
const Quality=(()=>{
 const A=typeof Aster==='undefined'?require('./model.js'):Aster;
 const {sub,dot,cross,unit,norm,seq,clamp}=A.math;
 const {basis,evalPt,deriv}=A;
 const borders=[[0,1,2,3],[3,7,11,15],[15,14,13,12],[12,8,4,0]];
 function scan(part,n=4,collisions=false){
  let netError=0,jMin=Infinity,folds=[],flats=[],vol=0,area=0,angles=[],wrong=0,flips=0;
  let bs=seq(n+1,i=>basis(i/n)),ds=seq(n+1,i=>deriv(i/n));
  let triangles=[],sample=[],counts=new Int16Array(part.edges.length);
  const tri=(a,b,c,k)=>{
   let nor=cross(sub(b,a),sub(c,a));area+=norm(nor)/2;vol+=dot(a,nor)/6;
   if(!collisions)return;
   let lo=[0,1,2].map(i=>Math.min(a[i],b[i],c[i])),hi=[0,1,2].map(i=>Math.max(a[i],b[i],c[i]));
   triangles.push({lo,hi,k,p:[a,b,c],nor:unit(nor)})
  };
  const idx=[i=>i,i=>n+i*(n+1),i=>n*(n+1)+n-i,i=>(n-i)*(n+1)];
  for(let [k,{cp,links,name}] of part.patches.entries()){
   let normals=[],center=A.normal(cp,.5,.5),md=1,prev;
   for(let j=0;j<=n;j++){
    let row=[];
    for(let i=0;i<=n;i++){
     let du=evalPt(cp,ds[i],bs[j]),dv=evalPt(cp,bs[i],ds[j]),N=cross(du,dv),len=norm(N),nu=unit(N);
     normals.push(nu);jMin=Math.min(jMin,len);md=Math.min(md,dot(nu,center));
     let p=evalPt(cp,bs[i],bs[j]);row.push(p);
     if(j&&i){tri(prev[i-1],prev[i],p,k);tri(prev[i-1],p,row[i-1],k)}
    }
    prev=row
   }
   if(md<0)folds.push({k,name,cos:md});
   if(md<.15)flats.push(k);
   links.forEach((j,i)=>{
    let id=Math.abs(j)-1,e=part.edges[id],orientation=j>0?1:-1;
    counts[id]+=orientation;
    let ns=[];
    let r=cp.length===36?6:4, curve=e.cp;
    if(r===6)for(let z=4;z<=5;z++){
     let q=curve;curve=seq(z+1,k=>!k?q[0]:k===z?q[z-1]:A.math.lerp(q[k],q[k-1],k/z))
    }
    for(let l=0;l<r;l++){
     let a=cp[[0,r-1,r*r-1,r*r-r][i]+l*[1,r,-1,-r][i]],b=curve[j>0?l:r-1-l];if(a!==b)netError=Math.max(netError,norm(sub(a,b)));
    }
    for(let l=0;l<=n;l++)ns.push(normals[idx[i](j>0?l:n-l)]);
    if(sample[id]&&!e.crease){
     let cosine=Math.min(...ns.map((x,l)=>dot(x,sample[id][l])));
     angles.push([Math.acos(clamp(cosine,-1,1))*180/Math.PI,k,id]);
     if(cosine<0)flips++;
    }else sample[id]=ns
   })
  }
  wrong=counts.filter(x=>x!==0).length;
  angles.sort((a,b)=>b[0]-a[0]);
  let crosses=collisions?intersections(triangles):null;
  return {faces:part.patches.length,edges:part.edges.length,unbalanced:wrong,edgeGap:netError,minJacobian:jMin,
    normalReversals:folds,nearTurns:flats,creaseEdges:part.edges.filter(e=>e.crease).length,
    crossingRegions:crosses?[...new Set(crosses.map(pair=>pair.split('/').map(i=>part.patches[+i].name).join(' vs ')))]:[],
    maxJoinAngle:angles[0][0],worstJoins:angles.slice(0,8),
    largeJoins:angles.filter(a=>a[0]>1).length,reversedJoins:flips,sampledArea:area,sampledVolume:vol,crosses};
 }
 function intersections(ts){
  const same=(a,b)=>a.lo[0]>b.hi[0]||b.lo[0]>a.hi[0]||a.lo[1]>b.hi[1]||b.lo[1]>a.hi[1]||a.lo[2]>b.hi[2]||b.lo[2]>a.hi[2];
  function tree(t){
   let lo=[1e6,1e6,1e6],hi=[-1e6,-1e6,-1e6];
   for(let p of t)for(let j=0;j<3;j++){if(p.lo[j]<lo[j])lo[j]=p.lo[j];if(p.hi[j]>hi[j])hi[j]=p.hi[j]}
   if(t.length<10)return {lo,hi,t};
   let w=sub(hi,lo),j=w.indexOf(Math.max(...w)),c=(hi[j]+lo[j])*.5;
   let a=[],b=[];for(let p of t)((p.lo[j]+p.hi[j])*.5<c?a:b).push(p);
   if(!a.length||!b.length){a=t.slice(0,t.length>>1);b=t.slice(t.length>>1)}
   return {lo,hi,a:tree(a),b:tree(b)}
  }
  const hits=new Set();
  function through(p,t){
   const [a,b,c]=t.p,n=t.nor;
   let d0=dot(n,sub(p[0],a)),d1=dot(n,sub(p[1],a)),d2=dot(n,sub(p[2],a));
   if(Math.min(d0,d1,d2)>-1e-9||Math.max(d0,d1,d2)<1e-9)return false;
   let ds=[d0,d1,d2];
   for(let i=0;i<3;i++){
    let j=(i+1)%3;if(ds[i]*ds[j]>=0)continue;
    let x=A.math.lerp(p[i],p[j],ds[i]/(ds[i]-ds[j]));
    if(dot(n,cross(sub(b,a),sub(x,a)))>1e-13 && dot(n,cross(sub(c,b),sub(x,b)))>1e-13 && dot(n,cross(sub(a,c),sub(x,c)))>1e-13)return true
   }
   return false
  }
  function test(u,v){
   if(same(u,v))return;
   if(u===v&&!u.t){test(u.a,u.a);test(u.a,u.b);test(u.b,u.b)}
   else if(!u.t){test(u.a,v);test(u.b,v)}
   else if(!v.t){test(u,v.a);test(u,v.b)}
   else for(let i=0;i<u.t.length;i++)for(let j=u===v?i+1:0;j<v.t.length;j++){
    let a=u.t[i],b=v.t[j];
    if(!same(a,b)&&(through(a.p,b)||through(b.p,a)))hits.add(Math.min(a.k,b.k)+'/'+Math.max(a.k,b.k))
   }
  }
  let root=tree(ts);test(root,root);return [...hits]
 }
 const passes=q=>!!q&&!!q.crosses&&!(q.unbalanced||q.edgeGap>1e-8||q.minJacobian<1e-10||q.normalReversals.length||q.crosses.length||q.reversedJoins||q.sampledVolume<=0);
 return {scan,passes};
})();
if(typeof module!=='undefined')module.exports=Quality;
