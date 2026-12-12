'use strict';
function Viewer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 unavailable. Open in Safari or Chrome with graphics enabled.');
 const {cross,unit,sub,dot,mul,add,seq,rad,clamp}=Aster.math;
 let showMesh=false,frameModel=null,pick=false,selected=null,isolate=false,marker=null,focusPart=null,hidden=new Set(),fx={wire:false,zebra:false},model,mesh,count,mode=0,zoom=1,az=-38,el=23,pan=[0,0],focus,scale,eye,right,up;
 const program=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 in vec3 P,N;in float K;
 out vec3 v,n;flat out int k;
 uniform vec3 eye,right,up,focus;
 uniform vec2 size,pan;
 void main(){vec3 p=P-focus;v=P;n=N;k=int(K+.5);gl_Position=vec4(vec2(dot(p,right),dot(p,up))*size+pan,-dot(p,eye)*.08,1.);}`],
 [gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 v,n;flat in int k;out vec4 col;
 uniform vec3 eye;
 uniform vec4 dims;
 uniform int mode,wire,zebra,hot,pickId;
 uniform vec4 planeA,planeB,planeC;
 void main(){
 if(mode==2 && v.y<-.001 && (k<=4 || k==13 || k==10 || k==14 || k==11 || k==12 || k==8 || k==6 || k==16 || k==18))discard;
 if(pickId>0){col=vec4(float(pickId%256)/255.,float(pickId/256)/255.,0.,1.);return;}
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec3 paint=vec3(.885,.91,.94),a=vec3(.965,.32,.055),t=vec3(.015,.31,.34);
 float x=v.x/dims.x,y=abs(v.y)/dims.y;
 if(k==0){
 float h=v.z-dims.z*smoothstep(.53,.97,x)+.065-.04*sin(x*11.);
 float band=max(1.-smoothstep(.224,.326,x),smoothstep(.681,.773,x)*(1.-smoothstep(.91,.973,x)));
 if(abs(h)<.026*band && abs(v.y)>.10)paint=t;
 if(x<.086)paint=a;
 }else if(k==1||k==2){
 float r=k==1?y:(v.z-dims.z-.22)/dims.w;
 if(r>.887)paint=a;else if(r>.839&&r<.87)paint=t;
 }else if(k==3)paint=vec3(.055,.082,.10);
 else if(k==5)paint=vec3(.15,.70,.71);
 else if(k==16)paint=vec3(.44,.57,.65);
 else if(k==17)paint=vec3(.68,.75,.82);
 else if(k==18)paint=vec3(.16,.25,.36);
 else if(k==19)paint=vec3(.7,.43,.21);
 else if(k==20)paint=vec3(.32,.58,.59);
 else if(k==6)paint=vec3(.28,.36,.48);
 else if(k==7)paint=vec3(.96,.53,.15);
 else if(k==8)paint=vec3(.47,.38,.70);
 else if(k==9)paint=vec3(.08,.10,.135);
 else if(k==10)paint=vec3(.49,.59,.66);
 else if(k==11)paint=vec3(.13,.40,.47);
 else if(k==12)paint=vec3(.32,.66,.91);
 else if(k==13)paint=vec3(.73,.76,.81);
 else if(k==14)paint=vec3(.62,.70,.75);
 if(k==21)paint=vec3(.075,.34,.42);
 if(k==22)paint=vec3(.13,.52,.59);
 if(k==23)paint=vec3(.9,.42,.12);
 if(k==24)paint=vec3(.97,.69,.16);
 if(k==25)paint=vec3(.36,.47,.58);
 if(k==26)paint=vec3(.38,.54,.69);
 if(k==1){
  float yr=abs(v.y)-planeA.w, eta=yr/(dims.y-planeA.w);
  float u=(v.x-planeA.x-planeA.z*yr)/(planeA.y*mix(1.,planeB.x,eta));
  bool flap=eta<planeB.y;
  float delta=abs(1.-(flap?planeB.z:planeB.w)-u);
  float spanDist=min(min(abs(eta-.052),abs(eta-.935)),abs(eta-planeB.y));
  float w=max(fwidth(u),.001);
  if(eta>.05&&eta<.937&&u>.2){
   float shade=min(smoothstep(0.,w*1.15,delta),delta<.25&&u>=1.-(flap?planeB.z:planeB.w)?smoothstep(0.,max(fwidth(eta),.0004)*1.05,spanDist):1.);
   paint*=.64+.36*shade;
  }
 }
 if(k==15)paint=vec3(.48,.55,.61);float d=dot(N,normalize(vec3(-.4,-.46,1.)));
 float spec=pow(max(0.,dot(N,normalize(eye+normalize(vec3(-.4,-.46,1.))))),58.);
 vec3 rgb=paint*(.675+.134*N.z+.155*d)+.165*spec+vec3(.085,.11,.135)*pow(1.-max(0.,dot(N,eye)),3.);
 if(k==3)rgb=mode==2?vec3(.067,.31,.34):vec3(.049,.067,.093)*(1.15+.6*d);
 if(k==5&&mode==2)rgb=vec3(.23,.75,.78)*(.75+.25*d);
 if(k<=2&&mode==0){
  float rail=dot(reflect(-eye,N),normalize(vec3(.0,.76,.65)));
  rgb+=.077*exp(-180.*pow(abs(rail-.3),2.));
  rgb*=1.-.083*(1.-smoothstep(.0,.36,y))*(1.-smoothstep(.0,.33,abs(x-.53)));
 }
 if(k==4)rgb+=.05;
 if(k==6||k==16||k==17||k==19)rgb+=.14*pow(max(0.,N.z),4.);
 if(zebra>0&&k<=4){
 vec3 V=reflect(-eye,N);float stripe=sin(27.*V.z+6.*V.y);float blur=clamp(fwidth(stripe)*.65,.02,.95);
 rgb=mix(vec3(.07,.145,.19),vec3(.9,.95,.97),smoothstep(-blur,blur,stripe));
 }
 if(mode==2&&k<=4&&!gl_FrontFacing)rgb=vec3(.68,.74,.79);
 if(hot==1)rgb=mix(rgb,vec3(1.,.57,.12),.64);
 col=wire>0?vec4(.057,.22,.27,.53):vec4(rgb,mode==1&&k<=4?.14:1.);
 }`]]){
  let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(program,s)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const U=k=>gl.getUniformLocation(program,k);
 const buffer=gl.createBuffer(),elements=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
 for(let [key,num,i] of [['P',3,0],['N',3,3],['K',1,6]]){
  let a=gl.getAttribLocation(program,key);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,num,gl.FLOAT,false,28,i*4)
 }
 const ids={duct:5,engine:6,lab:7,bay:8,tyre:9,frame:10,spar:11,tank:12,rib:13,control:14,sleeve:16,fan:17,core:19,mount:18,actuator:23,keel:21,bulk:25,carry:21,cap:22,hinge:24,bracket:26};
 function load(b,coarse=false){
  model=b;frameModel=null;let floats=[],idx=[],runs=[],lines=[];
  if(selected&&!model.parts.some(q=>q.name===selected)){
   selected=null;focusPart=null;isolate=false;canvas.dispatchEvent(new CustomEvent('selectpart',{detail:null}));
  }
  for(let part of [...b.parts.slice(1),b.skin]){
   const start=idx.length,ls=lines.length;
   let n=part.linear?1:coarse?2:part===b.skin?5:part.kind==='duct'?4:2;
   const B=seq(n+1,i=>Aster.basis(i/n)),D=seq(n+1,i=>Aster.deriv(i/n));
   for(let {cp,name} of part.patches){
    const k=part===b.skin?(name.startsWith('Wing')?1:name.startsWith('V-tail')?2:/^(Inlet|Outlet)/.test(name)?3:name.startsWith('Dorsal')?4:0):(ids[part.kind]||15);
    let a=floats.length/7;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
     let p=Aster.evalPt(cp,B[i],B[j]),N=unit(cross(Aster.evalPt(cp,D[i],B[j]),Aster.evalPt(cp,B[i],D[j])));
     floats.push(...p,...N,k);
     let a0=a+j*(n+1)+i;if(!i&&j)lines.push(a0-n-1,a0);if(!j&&i)lines.push(a0-1,a0);
     if(i===n&&j)lines.push(a0-n-1,a0);if(j===n&&i)lines.push(a0-1,a0);
     if(i&&j){let d=a+j*(n+1)+i;idx.push(d-n-2,d-n-1,d,d-n-2,d,d-1)}
    }
   }
   runs.push({part,start,len:idx.length-start,ls,ll:lines.length-ls})
  }
  mesh=runs;count=idx.length;gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(floats),gl.STATIC_DRAW);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx.concat(lines)),gl.STATIC_DRAW);
  draw();
 }
 function draw(){
  if(!model)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const p=model.p,theta=az*rad,phi=el*rad;
  eye=[Math.sin(theta)*Math.cos(phi),-Math.cos(theta)*Math.cos(phi),Math.sin(phi)];
  right=[Math.cos(theta),Math.sin(theta),0];up=cross(eye,right);
  let X=[],Y=[];
  for(let q of model.skin.points){X.push(dot(q,right));Y.push(dot(q,up))}
  for(let g of model.gear){X.push(dot(g.axle,right));Y.push(dot(g.axle,up)-g.r)}
  let l=Math.min(...X),r=Math.max(...X),b=Math.min(...Y),t=Math.max(...Y);
  focus=add(mul(right,(l+r)*.5),mul(up,(t+b)*.5));
  const margin=h<490?(mode?150:108):(mode?238:177);
  scale=Math.min(.91*w/(r-l),Math.max(.43*h,h-margin)/(t-b))*zoom;
  if(focusPart){
    if(focusPart.preset)focusPart=presetPoint(focusPart.preset);
    focus=focusPart.pos;scale=Math.min(.78*w/focusPart.r,.62*h/focusPart.r)*zoom
  }
  gl.uniform4f(U('planeA'),model.m.X,model.m.C,Math.tan(p.sweep*rad),model.m.W);
  gl.uniform4f(U('planeB'),p.taper,p.breakPt/100,p.flap/100,p.ail/100);
  for(let [k,v] of Object.entries({eye,right,up,focus}))gl.uniform3fv(U(k),v);
  gl.uniform2f(U('size'),2*scale/w,2*scale/h);gl.uniform2f(U('pan'),pan[0]*2/w,-pan[1]*2/h);
  gl.uniform4f(U('dims'),p.length,p.span/2,p.rise,p.tailLen*Math.sin(p.cant*rad));gl.uniform1i(U('mode'),mode);
  gl.uniform1i(U('zebra'),+fx.zebra);gl.uniform1i(U('wire'),0);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  for(let {part,start,len,ls,ll} of mesh){
   if(showMesh&&mode===3)continue;
   let key=part.name.startsWith('06 ')?'gear':part.name.startsWith('04 ')?'lab':part.name.startsWith('11 ')&&part.kind!=='control'?'actuator':({bay:'gear',mount:'engine',sleeve:'engine',fan:'engine',core:'engine',keel:'frame',bulk:'frame',cap:'spar',carry:'spar'})[part.kind]||part.kind;
   if(pick&&part===model.skin&&mode===1)continue;
   if(isolate&&selected&&part.name!==selected)continue;
   if(mode===3&&!['frame','rib','spar','actuator'].includes(key))continue;
   gl.uniform1i(U('pickId'),pick?model.parts.indexOf(part)+1:0);
   gl.uniform1i(U('hot'),+(selected===part.name));
   if(mode!==0&&hidden.has(key))continue;
   if(mode===0&&part!==model.skin&&!/^(06 )/.test(part.name))continue;
   if(mode===1&&part===model.skin){gl.enable(gl.CULL_FACE);gl.depthMask(false)}
   if(!pick&&fx.wire) {gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1)}
   gl.drawElements(gl.TRIANGLES,len,gl.UNSIGNED_INT,start*4);
   if(!pick&&fx.wire){gl.disable(gl.POLYGON_OFFSET_FILL);gl.uniform1i(U('wire'),1);gl.drawElements(gl.LINES,ll,gl.UNSIGNED_INT,(count+ls)*4);gl.uniform1i(U('wire'),0)}
   gl.disable(gl.CULL_FACE);gl.depthMask(true)
  }
  if(!pick)overlay(w,h,d);
 }
 const info=document.getElementById('overlay'),ctx=info?.getContext('2d');
 const floor=document.getElementById('floor'),shade=floor?.getContext('2d');
 function shadow(w,h,d,proj){
   if(!shade)return;
   if(floor.width!==canvas.width||floor.height!==canvas.height){floor.width=canvas.width;floor.height=canvas.height}
   shade.setTransform(d,0,0,d,0,0);shade.clearRect(0,0,w,h);
   if(focusPart||mode||fx.zebra||el<=1||el>82)return;
   const {m,p,gear}=model,z=-p.leg;
   const cast=([x,y,h])=>proj([x+.165*(h-z),y+.114*(h-z),z]);
   const shape=pts=>{
     shade.beginPath();for(let [j,a] of pts.entries())if(j)shade.lineTo(...cast(a));else shade.moveTo(...cast(a));shade.closePath();shade.fill();
   };
   shade.globalAlpha=.19*Math.min(1,el/14,(83-el)/31);shade.fillStyle='#344456';
   const body=s=>seq(41,i=>m.hull(i*m.L/40,Math.PI/2,s));
   shape([...body(1),...body(-1).reverse()]);
   for(let s of [-1,1])for(let tail of [false,true]){
     let base=tail?m.L*.802:m.X-p.filletFwd-.12;
     let end=tail?m.L*.966:m.X+m.C+p.filletAft;
     shape([[base,s*.21,0],m.foil(0,0,0,s,tail),m.foil(1,0,0,s,tail),m.foil(1,1,0,s,tail),m.foil(0,1,0,s,tail),[end,s*.21,0]]);
   }
   if(p.gear>90)for(let g of gear){
     const [x,y]=proj([g.axle[0],g.axle[1],z]);
     shade.globalAlpha=.52*(p.gear-90)/10;shade.beginPath();shade.ellipse(x,y,g.r*scale*1.65,g.r*scale*.51,0,0,Math.PI*2);shade.fill();
   }
   floor.style.filter='blur('+clamp(scale*.142,4,40)+'px)';
 }
 function overlay(w,h,d){
  if(!ctx)return;
  if(info.width!==canvas.width||info.height!==canvas.height){info.width=canvas.width;info.height=canvas.height}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  function proj(p){let v=sub(p,focus);return [w/2+pan[0]+scale*dot(v,right),h/2+pan[1]-scale*dot(v,up)]}
  shadow(w,h,d,proj);
  function line(pts,paint,width,dash=[]){ctx.strokeStyle=paint;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();pts.forEach((a,i)=>i?ctx.lineTo(...a):ctx.moveTo(...a));ctx.stroke();ctx.setLineDash([])}
  if(mode===2&&!hidden.has('duct')&&!isolate){
   line(model.guides[0].pts.map(proj),'#f5ffff',1.25,[5,3]);
   let {m}=model;
   let list=[['Lip',0],['Bend',m.mid],['Straight',m.finish],['Face',m.xe-m.lip]];
   ctx.font='500 11px system-ui';ctx.textAlign='center';
   if(Math.abs(az)<18&&Math.abs(el)<24)for(let [i,[key,s]] of list.entries()){
    const q=m.duct(s/(m.xe-m.lip));let [x,y]=proj([q.x,q.y,q.z]);
    let dx=[-34,-15,16,57][i],dy=[-43,-79,-105,-68][i];
    let X=x+dx,Y=y+dy;
    line([[x,y],[X,Y+6]],'#225760',1);
    ctx.fillStyle='#133d48';ctx.beginPath();ctx.arc(x,y,2.7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffffffef';ctx.beginPath();ctx.roundRect(X-24,Y-9,48,18,4);ctx.fill();ctx.fillStyle='#164754';ctx.fillText(key,X,Y+4);
   }
  }
  if(showMesh&&mode===3){
    const f=frameModel??=Ideal.make(model);
    const q=f.nodes.map(proj),coord=i=>q[i-1];
    ctx.lineJoin='round';
    for(let cell of f.panels){
     let pts=cell.nodes.map(coord);
     line([...pts,pts[0]],'#627f9180',.65);ctx.fillStyle=cell.group.includes('body')?'#6a9db410':'#39969b17';ctx.fill()
    }
    for(let e of f.members){
     const heavy=/cap|longeron|keel|bulkhead/.test(e.group),tie=/tie|seat/.test(e.group);
     line(e.nodes.map(coord),tie?'#dc6929d9':heavy?'#0a676eec':'#526b7d8a',heavy?1.4:.86)
    }
    for(let [x,y] of q){ctx.fillStyle='#1b4359';ctx.beginPath();ctx.arc(x,y,1.3,0,7);ctx.fill()}
    for(let a of f.mounts){ctx.fillStyle='#ef792c';ctx.strokeStyle='white';ctx.lineWidth=.9;ctx.beginPath();ctx.arc(...coord(a.node),3.4,0,7);ctx.fill();ctx.stroke()}
  }
  if(marker&&mode){
   const [x,y]=proj(marker);
   ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fillStyle='#fa4e1633';ctx.fill();ctx.strokeStyle='#df3a14';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fillStyle='#df3a14';ctx.fill();
  }
  if(mode===3&&!showMesh&&!hidden.has('actuator'))for(let g of model.pivots)line([proj(g.A),proj(g.B)],'#c16314',1.35,[5,3]);
  if(w>555&&h>400){
   let o=[58,h-60];ctx.font='600 10px system-ui';ctx.textAlign='center';
   for(let i=0;i<3;i++){
    let color=['#b8593c','#14847c','#4879a4'][i],a=[right[i],-up[i]],end=add(o,mul(a,26));
    line([o,end],color,1.6);ctx.fillStyle=color;ctx.beginPath();ctx.arc(...end,2.4,0,7);ctx.fill();let s=add(o,mul(a,36));if(Math.hypot(...a)>.2)ctx.fillText('XYZ'[i],s[0],s[1]+3);
   }
  }
 }
 let drag,down;
 function choose(part){
   isolate=false;selected=part?.name||null;marker=null;
   canvas.dispatchEvent(new CustomEvent('selectpart',{detail:part}));draw()
 }
 function solo(q){
   isolate=!isolate;
   if(!isolate){focusPart=null;view();return}
   let a=[0,1,2].map(i=>Math.min(...q.points.map(p=>p[i]))),b=[0,1,2].map(i=>Math.max(...q.points.map(p=>p[i])));
   focusPart={pos:mul(add(a,b),.5),r:Math.max(.16,Math.hypot(...sub(a,b)))};pan=[0,0];zoom=1;draw()
 }
 function target(pt,size=1.4){marker=pt;zoom=1;pan=[0,0];focusPart={pos:pt,r:size};draw()}
 function presetPoint(preset){
   const {m,p}=model,{X,R,L,W,lip,xe}=m;
   const [pos,r]=({
    wing:[[X-.05,-(R+W)*.5,.02],Math.max(1.12,p.blendSpan*2.31)],
    tail:[[L*.827,-(.2+p.tailBlend*.46),.32],.73+p.tailBlend*.41],
    mouth:[[lip+.12,0,m.mouthZ+.05],p.lipW*1.72],
    passage:[[(lip+xe)*.5,0,.245],xe-lip+.62],
    profile:[m.foil(.38,.5,0,-1,false),m.C*1.32]
   })[preset];
   return {pos,r,preset}
 }
 function detail(k){
   const angles={wing:[-45,36],tail:[-48,24],mouth:[-75,13],passage:[0,0],profile:[1,2]};
   [az,el]=angles[k];marker=null;zoom=1;pan=[0,0];focusPart=presetPoint(k);draw();
 }
 function hit(e){
   if(!mode||showMesh)return;
   pick=true;draw();let d=canvas.width/canvas.clientWidth,pixel=new Uint8Array(4);
   gl.readPixels(Math.floor(e.offsetX*d),canvas.height-1-Math.floor(e.offsetY*d),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   pick=false;choose(model.parts[pixel[0]+256*pixel[1]-1]);
 }
 
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY];drag=[e.clientX,e.clientY,e.shiftKey||e.button!==0]};
 canvas.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(drag[2]){pan[0]+=dx;pan[1]+=dy}else{az-=dx*.4;el=clamp(el+dy*.4,-89.9,90)}drag[0]=e.clientX;drag[1]=e.clientY;draw()};
 canvas.oncontextmenu=e=>e.preventDefault();canvas.onpointerup=e=>{if(drag&&!drag[2]&&Math.hypot(down[0]-e.clientX,down[1]-e.clientY)<3)hit(e);drag=null};
 canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{e.preventDefault();let z=clamp(zoom*Math.exp(-e.deltaY*.002),.25,12),f=z/zoom;let x=e.offsetX-canvas.clientWidth/2,y=e.offsetY-canvas.clientHeight/2;pan=[x+f*(pan[0]-x),y+f*(pan[1]-y)];zoom=z;draw()};
 function view(a=-38,e=23){focusPart=null;marker=null;az=a;el=e;zoom=1;pan=[0,0];draw()}
 canvas.ondblclick=()=>view();
 new ResizeObserver(draw).observe(canvas);
 return {load,draw,view,hidden,choose,solo,target,detail,ideal(v){showMesh=v;draw()},snapshot(){return {az,el,zoom,pan,hidden:[...hidden],fx,preset:focusPart?.preset}},restore(q){az=q.az;el=q.el;zoom=q.zoom;pan=q.pan;hidden.clear();q.hidden.forEach(k=>hidden.add(k));fx=q.fx;if(q.preset)focusPart=presetPoint(q.preset);draw()},layer(k){if(hidden.has(k))hidden.delete(k);else hidden.add(k);draw()},effect(k){fx[k]=!fx[k];draw()},fit(){view(az,el)},mode(i){let a=mode;mode=i;showMesh=false;selected=null;isolate=false;marker=null;focusPart=null;if(i===2)view(0,0);else if(a===2)view();else draw()}};
}
