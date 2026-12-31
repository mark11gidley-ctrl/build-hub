// Going back in time. Once a second the whole scene is written down; the damage box only keeps the corner that changed.
import*as T from'./three.module.min.js';
const SKIP=new Set(['S','sea','m0','cv0','room0','rooms0','cx','cy','cz','perm','gp','ez','floor','hard','E','walls','st','ord','cap','rb','ar','ev','LV','eta','fbuf','wbuf','I','den']),SHARE=new Set(['cm','cb','room','open','pm','cv','strength','crack','hurt']);
const deep=v=>{if(v===null||typeof v!=='object')return v;if(ArrayBuffer.isView(v))return v.slice();if(Array.isArray(v))return v.map(deep);if(v instanceof Set)return new Set(v);if(v instanceof Map)return new Map(v);const o=Object.create(Object.getPrototypeOf(v));for(const k in v)o[k]=deep(v[k]);return o};
const same=(a,b)=>{if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
const keep=(v,o)=>Array.isArray(v)?v.map((q,i)=>keep(q,o&&o[i])):same(v,o)?o:v.slice();
export class Rewind{
  constructor(g){this.g=g;this.h=[];this.c=0;this.max=48}
  clear(){this.h=[];this.c=0;for(const s of this.g.ships){s.sv.rd=null;s.sv.shadow=null}}
  get left(){return this.h.length}
  tick(dt){if((this.c-=dt)>0)return;this.c=1;this.snap()}
  box(sv,D,src){const n=sv.V.n,w=D[3]-D[0]+1,h=D[4]-D[1]+1,d=D[5]-D[2]+1,B=new Uint8Array(w*h*d*4);for(let k=0,o=0;k<d;k++)for(let j=0;j<h;j++,o+=w*4){const q=(((D[2]+k)*n[1]+D[1]+j)*n[0]+D[0])*4;B.set(src.subarray(q,q+w*4),o)}return B}
  put(sv,D,B,dst){const n=sv.V.n,w=D[3]-D[0]+1,h=D[4]-D[1]+1,d=D[5]-D[2]+1;for(let k=0,o=0;k<d;k++)for(let j=0;j<h;j++,o+=w*4)dst.set(B.subarray(o,o+w*4),(((D[2]+k)*n[1]+D[1]+j)*n[0]+D[0])*4)}
  // what changed in the damage box since the last page belongs to that page
  bank(p){for(const s of this.g.ships){const sv=s.sv,D=sv.rd,A=sv.dmg.image.data;if(!sv.shadow){sv.shadow=A.slice();sv.rd=null;continue}if(!D)continue;if(p){const q=p.s.find(q=>q.v===s);if(q)q.vox={D:[...D],B:this.box(sv,D,sv.shadow)}}this.put(sv,D,this.box(sv,D,A),sv.shadow);sv.rd=null}}
  snap(){const g=this.g;for(const s of g.ships)for(const e of s.extra)e.userData.t??=g.t;const L=this.h[this.h.length-1];if(L&&(L.s.length!==g.ships.length||L.s.some((q,i)=>q.v!==g.ships[i])))this.clear();const P=this.h[this.h.length-1];this.bank(P);
    const o={t:g.t,sea:g.sea.t,s:g.ships.map((s,i)=>{const m=s.sim,q=P&&P.s[i].sim,S={};for(const k of Object.keys(m)){const v=m[k];if(SKIP.has(k)||typeof v==='function')continue;S[k]=SHARE.has(k)?keep(v,q&&q[k]):deep(v)}const sv=s.sv;
      return{v:s,sim:S,mach:s.mach.map(m=>({...m})),log:s.log.length,shift:s.shift,ice:s.ice,hitby:s.hitby,rudder:s.rudder,thr:s.thr,dead:s.dead,dark:s.dark,lights:s.lights,cr:s.cr?{...s.cr}:null,boats:s.boats.map(b=>({on:b.on,dn:b.dn,lost:b.lost,p:[...b.p],v:[...b.v],yaw:b.yaw})),fun:[...sv.funOn],off:new Set(sv.wireOff),dam:sv.dam.slice(),hot:sv.hot.map(h=>h.toArray()),pt:sv.bodies.map(b=>[b.petals.count,b.petals.count?b.petals.instanceMatrix.array.slice(0,b.petals.count*16):null]),pads:s.pads?s.pads.map(e=>({...e})):null}}),
      fires:g.fires.map(f=>({...f,l:[...f.l]})),crew:g.crew.p.map(c=>({...c,p:[...c.p],v:[...c.v]})),lost:g.crew.lost,safe:g.crew.safe};this.h.push(o);if(this.h.length>this.max)this.h.shift()}
  // step back to the last page, or the one before it if we are already standing on it
  back(){const g=this.g,h=this.h;if(!h.length)return false;const L=h[h.length-1],age=g.t-L.t;this.load(L);if(age<.35&&h.length>1){h.pop();this.load(h[h.length-1])}return h.length>1}
  // between two pages the hulls glide
  glide(u){const h=this.h;if(h.length<2)return;const a=h[h.length-1],b=h[h.length-2];a.s.forEach((q,i)=>{const B=b.s[i],m=q.v.sim;if(!B||B.sim.bodies.length!==m.bodies.length)return;m.bodies.forEach((o,k)=>{const x=q.sim.bodies[k],y=B.sim.bodies[k];if(!x||!y)return;for(let n=0;n<3;n++)o.p[n]=x.p[n]+(y.p[n]-x.p[n])*u;for(let n=0;n<9;n++)o.R[n]=x.R[n]+(y.R[n]-x.R[n])*u})});this.g.sea.t=a.sea+(b.sea-a.sea)*u}
  load(o){const g=this.g,v=g.v,dt=g.t-o.t;this.bank(o);
    for(const q of o.s){const s=q.v,m=s.sim,sv=s.sv;if(!g.ships.includes(s))continue;for(const k in q.sim)m[k]=SHARE.has(k)?(Array.isArray(q.sim[k])?q.sim[k].map(a=>a.slice()):q.sim[k].slice()):deep(q.sim[k]);if(same(m.cm,m.m0))m.cm=m.m0;m.ev.length=0;m.regroup();
      s.mach.forEach((a,i)=>{for(const k of Object.keys(a))if(!(k in q.mach[i]))delete a[k];Object.assign(a,q.mach[i])});s.log.length=Math.min(s.log.length,q.log);for(const k of['shift','ice','hitby','rudder','thr','dead','dark','lights'])s[k]=q[k];s.cr=q.cr?{...q.cr}:null;s.pour=null;q.boats.forEach((b,i)=>Object.assign(s.boats[i],b,{p:[...b.p],v:[...b.v]}));
      while(sv.bodies.length>m.bodies.length){const b=sv.bodies.pop();for(const e of s.extra)if(e.parent===b.g)sv.bodies[0].g.add(e);v.solid.remove(b.g)}for(const b of sv.bodies)b.x0=b.x1=NaN;sv.funOn=[...q.fun];if(sv.wireOff.size!==q.off.size){sv.wireOff=new Set(q.off);sv.wg=null;const w=sv.wires();for(const b of sv.bodies)b.w.geometry=w}sv.dam.set(q.dam);q.hot.forEach((h,i)=>sv.hot[i].fromArray(h));sv.bodies.forEach((b,i)=>{const p=q.pt[i];b.petals.count=p?p[0]:0;if(p&&p[1]){b.petals.instanceMatrix.array.set(p[1]);b.petals.instanceMatrix.needsUpdate=true}});
      if(q.vox){this.put(sv,q.vox.D,q.vox.B,sv.dmg.image.data);this.put(sv,q.vox.D,q.vox.B,sv.shadow);const D=q.vox.D;sv.mark(D.slice(0,3),D.slice(3));sv.rd=null;q.vox=null}
      if(s.pads&&q.pads){s.pads.length=0;s.pads.push(...q.pads.map(e=>({...e})))}else if(s.pads)s.pads.length=0;
      for(let i=s.extra.length-1;i>=0;i--){const e=s.extra[i];if((e.userData.t??0)>o.t){e.parent&&e.parent.remove(e);s.extra.splice(i,1)}}}
    g.t=o.t;g.sea.t=o.sea;g.fires=o.fires.map(f=>({...f,l:[...f.l]}));g.crew.p=o.crew.map(c=>({...c,p:[...c.p],v:[...c.v]}));g.crew.lost=o.lost;g.crew.safe=o.safe;
    for(const f of g.falling)v.solid.remove(f.mesh);g.falling=[];for(const s of g.shots)s.m&&v.solid.remove(s.m);g.shots=[];g.later=[];g.pl=[];g.flot=[];for(const m of g.mines.filter(m=>m.t<dt))v.solid.remove(m.m);g.mines=g.mines.filter(m=>m.t>=dt);for(const m of g.mines)m.t-=dt;v.fx.n=0;g.shake=0;g.fl=0;g.white=0;g.acc=0;const A=g.acts;A.jobs=A.jobs.filter(j=>j.t>dt&&(j.t-=dt,true));A.back&&A.back(o.t);this.c=1}
}
