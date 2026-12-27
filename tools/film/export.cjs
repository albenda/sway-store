// bakes the site's own hammock/bag geometry and choreography for Blender
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1200,height:750}});p.on('pageerror',e=>console.log(e.message));
await p.goto('http://127.0.0.1:8124/t.html?w=1200&h=750');await p.waitForFunction(()=>document.title=='ok');
const r=await p.evaluate(()=>{
 const enc=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
 const mats=new Map(),kind=m=>{const h=S.h;if(m===h.clothMat)return'cloth';const c=m.color.getHexString();return({'17181b':'steel','0c0c0d':'cap','c9cdd2':'zinc','efe6d2':'rope','1b1c20':'bag','0d0d10':'trim'})[c]||(m.map?'label':'x'+c)};
 const list=[];[S.h.root,S.bag.g].forEach((r,k)=>r.traverse(o=>{if(o.isMesh)list.push([o,k])}));
 const vis=o=>{for(;o&&o!==S.s;o=o.parent)if(!o.visible)return false;return true};
 const geo=list.map(([o,k])=>{const g=o.geometry,ix=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:g.attributes.position.count},(_,i)=>i);return{kind:kind(o.material),bag:k,pos:enc(new Float32Array(g.attributes.position.array)),uv:g.attributes.uv?enc(new Float32Array(g.attributes.uv.array)):null,idx:enc(ix)}});
 const ci=list.findIndex(([o])=>o===S.h.cloth);
 const cl=S.h.cloth,base=cl.geometry.attributes.position.array,mo=cl.geometry.morphAttributes.position.map(a=>a.array);let last='',cid=-1;const cloths=[];
 const frame=(p,th)=>{S.p=p;S.th=th;S.t=5;S.layout();S.s.updateMatrixWorld(true);
  const inf=cl.morphTargetInfluences.map(x=>+x.toFixed(4)),key=inf.join();if(key!==last){last=key;const a=new Float32Array(base.length);for(let i=0;i<a.length;i++)a[i]=base[i]+inf[0]*(mo[0][i]-base[i])+inf[1]*(mo[1][i]-base[i]);cloths.push(enc(a));cid=cloths.length-1}
  return{p,th,cloth:cid,o:list.map(([o])=>vis(o)?Array.from(o.matrixWorld.elements):0)}};
 const lin=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
 const shots={F:lin(-.4,.4,21).map(t=>frame(0,t)),P:lin(.055,.365,46).map(p=>frame(p,0)),B:lin(.405,.61,40).map(p=>frame(p,0)),
  S:lin(-.3,.3,13).map(t=>frame(.64,t)),D:lin(-.3,.3,13).map(t=>frame(.735,t)),L:lin(-.18,.18,9).map(t=>frame(.83,t)),N:lin(-.3,.3,13).map(t=>frame(.97,t))};
 return JSON.stringify({ci,geo,cloths,shots})});
fs.writeFileSync('/tmp/w/ph/sway.json',r);const d=JSON.parse(r);console.log(r.length/1e6,d.geo.length,[...new Set(d.geo.map(g=>g.kind))],d.cloths.length,d.geo.filter(g=>g.kind[0]=='x').length);await b.close()})()
