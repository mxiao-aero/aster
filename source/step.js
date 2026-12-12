// ISO 10303-21 (AP214). Independent writer. No tessellation is used in STEP.
// Cubic Bezier patches are encoded as B-splines with clamped end knots.
// Each topological edge is written once; two directed coedges refer to it.
'use strict';
const Step=(()=>{
 const version='Aster civil research layout 1.0';
 const num=x=>{let s=(x*1000).toFixed(8).replace(/0+$/,'');return s==='-0.'?'0.':s};
 const tup=a=>'('+a.join(',')+')',quote=s=>"'"+s.replaceAll("'","''")+"'";
 function write(parts,title='Aster',date=new Date(),options={}){
  if(!Array.isArray(parts)||!parts.length)throw Error('Empty export');
  let out=["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('Parametric civil research layout, millimetres'),'2;1');",
    "FILE_NAME("+quote(title+'.step')+","+quote(date.toISOString().slice(0,19))+",('Aster'),('Research'),"+quote(version)+",'Aster JS','');",
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));","ENDSEC;","DATA;"];
  let id=0;
  function entity(s){let i='#'+(++id);out.push(i+'='+s+';');return i}
  let app=entity("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  entity("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+app+")");
  let pc=entity("PRODUCT_CONTEXT('',"+app+",'mechanical')"),pd=entity("PRODUCT_DEFINITION_CONTEXT('part definition',"+app+",'design')");
  let len=entity("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))"),ang=entity("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))"),
  solidang=entity("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())"),unc=entity("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),"+len+",'distance_accuracy_value','')");
  let context=entity("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+unc+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[len,ang,solidang]+")) REPRESENTATION_CONTEXT('3D',''))");
  let zero=entity("CARTESIAN_POINT('',(0.,0.,0.))"),z=entity("DIRECTION('',(0.,0.,1.))"),x=entity("DIRECTION('',(1.,0.,0.))");
  let axis=entity("AXIS2_PLACEMENT_3D('',"+[zero,z,x]+")");
  function product(name,solid){
   const label=quote(name),p=entity("PRODUCT("+label+","+label+",'',("+pc+"))");
   entity("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,("+p+"))");
   const pdf=entity("PRODUCT_DEFINITION_FORMATION('','',"+p+")"),def=entity("PRODUCT_DEFINITION('design','',"+[pdf,pd]+")");
   const shape=entity("PRODUCT_DEFINITION_SHAPE('','',"+def+")");
   const rep=entity((solid?"ADVANCED_BREP_":"")+"SHAPE_REPRESENTATION("+label+","+tup(solid?[axis,solid]:[axis])+","+context+")");
   entity("SHAPE_DEFINITION_REPRESENTATION("+[shape,rep]+")");return {def,rep}
  }
  const root=parts.length>1?product(title):null;
  const trans=root?entity("ITEM_DEFINED_TRANSFORMATION('','',"+[axis,axis]+")"):null;
  for(let part of parts){
   const {points,edges,patches,name}=part,cache=new Map(),vertices=new Map();
   function pt(a){
    if(!cache.has(a))cache.set(a,entity("CARTESIAN_POINT('',"+tup(a.map(num))+")"));return cache.get(a)
   }
   function vert(i){if(!vertices.has(i))vertices.set(i,entity("VERTEX_POINT('',"+pt(points[i])+")"));return vertices.get(i)}
   const curves=edges.map(e=>entity("B_SPLINE_CURVE_WITH_KNOTS('',3,"+tup(e.cp.map(pt))+",.UNSPECIFIED.,.F.,.F.,(4,4),(0.,1.),.PIECEWISE_BEZIER_KNOTS.)"));
   const surfaces=patches.map(({cp})=>{
    let n=Math.sqrt(cp.length),a=Array.from({length:n},(_,i)=>i);const grid=a.map(i=>tup(a.map(j=>pt(cp[n*j+i]))));
    return entity("B_SPLINE_SURFACE_WITH_KNOTS('',"+[n-1,n-1]+","+tup(grid)+",.UNSPECIFIED.,.F.,.F.,.F.,("+[n,n]+"),("+[n,n]+"),(0.,1.),(0.,1.),.PIECEWISE_BEZIER_KNOTS.)");
   });
   const ed=edges.map((e,i)=>{
    let curve=curves[i];
    if(e.uses.length!==2)throw Error(name+': open or non-manifold edge');
    return entity("EDGE_CURVE('',"+[vert(e.a),vert(e.b),curve]+",.T.)")
   });
   const faces=patches.map(({links,name:region},i)=>{
    const coedges=links.map(j=>entity("ORIENTED_EDGE('',*,*,"+ed[Math.abs(j)-1]+","+(j>0?".T.":".F.")+")"));
    const loop=entity("EDGE_LOOP('',"+tup(coedges)+")"),bound=entity("FACE_OUTER_BOUND('',"+loop+",.T.)");
    const label=region===name?name:region;
    return entity("ADVANCED_FACE("+quote(label)+",("+bound+"),"+surfaces[i]+",.T.)");
   });
   const shell=entity("CLOSED_SHELL("+quote(name)+","+tup(faces)+")"),brep=entity("MANIFOLD_SOLID_BREP("+quote(name)+","+shell+")");
   const child=product(name,brep);
   if(root){
    let occ=entity("NEXT_ASSEMBLY_USAGE_OCCURRENCE("+quote(String(id))+","+quote(name)+",'',"+[root.def,child.def]+",$)");
    let shape=entity("PRODUCT_DEFINITION_SHAPE('','',"+occ+")");
    let rel=entity("(REPRESENTATION_RELATIONSHIP('','',"+[child.rep,root.rep]+") REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION("+trans+") SHAPE_REPRESENTATION_RELATIONSHIP())");
    entity("CONTEXT_DEPENDENT_SHAPE_REPRESENTATION("+[rel,shape]+")")
   }
  }
  out.push('ENDSEC;','END-ISO-10303-21;','');return out.join('\n');
 }
 return {write};
})();
if(typeof module!=='undefined')module.exports=Step;
