#!/usr/bin/env node
// Batch and stdin interface. Node standard library only.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const A=require('./source/model.js'),Q=require('./source/quality.js'),F=require('./source/ideal.js'),Step=require('./source/step.js');
function evaluate(config={},options={}){
 const b=A.build(config.parameters??config);
 const q=options.skipAudit?null:Q.scan(b.skin,options.samples||5,true);
 const ideal=F.make(b);
 const diagnostics=ideal.diagnostics;
 const metrics={...b.metrics,external_volume_m3:q?.sampledVolume??null,outer_area_m2:q?.sampledArea??null,
   mouth_ratio:b.p.lipW/b.p.lipH,bodies:b.parts.length,faces:b.skin.patches.length,nodes:ideal.nodes.length,
   lines:ideal.members.length,panels:ideal.panels.length,components:diagnostics.components,
   geometry_pass:q?+Q.passes(q):null,layout_pass:+b.checks.every(c=>c.ok),min_layout_margin_m:Math.min(...b.checks.map(c=>c.value))};
 const result={parameters:b.p,metrics,checks:b.checks,inspection:q,structural_topology:diagnostics};
 return {result,model:b,ideal};
}
function cli(){
 const args=process.argv.slice(2);
 const flag=k=>args.includes('--'+k);
 const value=k=>{let i=args.indexOf('--'+k);return i<0?null:args[i+1]};
 const print=x=>console.log(JSON.stringify(x,null,2));
 const json=x=>JSON.stringify(x,null,2)+'\n';
 const get=x=>JSON.parse(fs.readFileSync(x==='-'?0:x,'utf8'));
 if(flag('help'))return console.log('node study.cjs [--input file.json|-] [--out directory] [--step] [--assembly] [--internals] [--fea] [--samples 5] [--quick] [--schema]');
 if(flag('schema'))return print({format:'aster-1',units:'metres unless labelled otherwise',schema:A.schema,airfoilFamily:['NACA 4-digit','CST',...A.naca6]});
 const output=value('out'),input=value('input')?get(value('input')):{};
 if(!input||typeof input!=='object')throw Error('Supply a parameter object or list of cases.');
 const batch=Array.isArray(input)?input:input.cases||[input];
 if(!Array.isArray(batch)||!batch.length)throw Error('An input case is required');
 const step=flag('step')||flag('assembly')||flag('internals'),samples=Number(value('samples')||5);
 if(!Number.isInteger(samples)||samples<3||samples>15)throw Error('Choose 3–15 sample intervals');
 if(flag('quick')&&step)throw Error('STEP requires the geometry inspection. Remove --quick.');
 if(!output&&(step||flag('fea')))throw Error('Set --out to a new folder when requesting files');
 if(output)fs.mkdirSync(output,{recursive:true});
 let failed=0,results=[];
 for(const [j,c] of batch.entries()){
  const id='case-'+String(j+1).padStart(3,'0');
  const dir=batch.length===1?output:output&&path.join(output,id);
  const write=(fn,data)=>fs.writeFileSync(path.join(dir,fn),data);
  if(dir)fs.mkdirSync(dir,{recursive:true});
  try{
   const p=input.cases?{...(input.base||{}),...(c.parameters||c)}:c;
   const {model,ideal,result}=evaluate(p,{samples,skipAudit:flag('quick')});
   if(dir){
    write('parameters.json',json({format:'aster-1',parameters:model.p}));
    write('report.json',json(result));
    if(flag('fea')){
     write('structure.json',json(ideal));write('structure.vtk',F.vtk(ideal));write('structure.bdf',F.bdf(ideal));
    }
    write('duct-stations.csv',['x_m,y_m,z_m,construction_width_m,construction_height_m',...model.m.stationsX.map(x=>{
     const d=model.m.duct(x/(model.m.xe-model.m.lip));return [d.x,d.y,d.z,d.w*2,d.h*2].join(',')
    })].join('\n')+'\n');
    if(step){
     for(let file of ['exterior','assembly','internals'])if(flag(file==='exterior'?'step':file)&&fs.existsSync(path.join(dir,file+'.step')))throw Error('A STEP already exists in '+dir+'. Choose a fresh output folder.');
     if(result.metrics.geometry_pass){
      const stamp=new Date('2026-12-11T00:00:00Z');
      if(flag('step'))write('exterior.step',Step.write([model.skin],'Aster-exterior',stamp));
      if(flag('assembly'))write('assembly.step',Step.write(model.parts,'Aster-assembly',stamp));
      if(flag('internals'))write('internals.step',Step.write(model.parts.slice(1),'Aster-internals',stamp));
     }else{failed++;console.error(id+' skipped STEP due to geometry flags. See report.json.')}
    }
   }
   results.push({id,...result});
  }catch(err){failed++;results.push({id,error:err.message});console.error(id+': '+err.message)}
 }
 if(output){
  const keys=Object.keys(results.find(x=>x.metrics)?.metrics||{});
  const cols=Object.keys(A.defaults);
  let csv=[['id','error',...keys,...cols].join(',')];
  for(let r of results)csv.push([r.id,'"'+(r.error||'').replaceAll('"','""')+'"',...keys.map(k=>r.metrics?.[k]),...cols.map(k=>r.parameters?.[k])].join(','));
  fs.writeFileSync(path.join(output,'summary.csv'),csv.join('\n')+'\n');
  print({output,cases:results.length,failed,metrics:results.length===1?results[0].metrics:undefined});
 }else print(results.length===1?results[0]:results);
 if(failed)process.exitCode=2;
}
if(require.main===module){try{cli()}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={evaluate};
