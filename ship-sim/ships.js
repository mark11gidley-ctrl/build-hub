'use strict';
// Ship plans. Every ship is drawn in metres, turned into a lattice of plated cells, then handed to the simulator.
const K={FRAME:0,HULL:1,DECK:2,BULK:3,SUPER:4,WOOD:5,ROPE:6,ICE:7,DIAG:8,PRESS:9,MAST:10};
// engine thrust, set so each ship tops out near the speed her kind really made: 25 knots for the liner, 36 for the destroyer, 23 for the battleship, 12 for the tug
const PUSH={liner:3.2,titanic:3.35,ore:1.76,destroyer:5.1,battle:3.1,tanker:4,tug:.39,ferry:1.4,boxes:4.5,carrier:5.7,paddle:.3,uboat:1.45,sub:3.6,trawler:.29,breaker:2.3};
const push=p=>PUSH[p.id]??(p.L<45?.4:p.L<120?1.5:3);
const C={ROOM:0,BOILER:1,ENGINE:2,CARGO:3,COAL:4,BALLAST:5,SOLID:6,FUNNEL:7,FOAM:8};
// m kg/m, s newtons it carries per metre of beam, d stretch before it tears, k stiffness (0 = rigid), l leak, r head of water it holds (m), rho
const MAT={
  hull:{t:25,k:K.HULL,m:380,s:9e6,d:.075,l:0,r:52,rho:7850},
  strake:{t:32,k:K.HULL,m:460,s:13e6,d:.075,l:0,r:60,rho:7850},
  deck:{t:12,k:K.DECK,m:210,s:4.6e6,d:.07,l:.02,r:13,rho:7850},
  tight:{t:15,k:K.DECK,m:240,s:5.5e6,d:.075,l:0,r:26,rho:7850},
  bulk:{t:12,k:K.BULK,m:190,s:3.6e6,d:.08,l:0,r:17,rho:7850},
  wall:{t:6,k:K.SUPER,m:60,s:.8e6,d:.08,l:.22,r:3.5,rho:7850},
  house:{t:8,k:K.SUPER,m:95,s:1.5e6,d:.07,l:.03,r:4.5,rho:7850},
  wood:{t:300,k:K.WOOD,m:150,s:1.7e6,d:.035,l:.00012,r:16,rho:640,f:3},
  plank:{t:75,k:K.WOOD,m:70,s:.7e6,d:.035,l:.03,r:6,rho:640,f:2},
  press:{t:42,k:K.PRESS,m:620,s:26e6,d:.14,l:0,r:310,rho:7850},
  belt:{t:320,k:K.HULL,m:2300,s:5.2e7,d:.05,l:0,r:420,rho:7850},
  adeck:{t:130,k:K.DECK,m:980,s:2.4e7,d:.055,l:0,r:200,rho:7850},
  gun:{t:280,k:K.HULL,m:900,s:3.4e7,d:.05,l:.004,r:200,rho:7850},
  hatch:{t:9,k:K.DECK,m:190,s:7e6,d:.07,l:.004,r:5,rho:7850},
  joint:{t:8,k:K.SUPER,m:60,s:.12e6,d:.6,l:.06,r:5,rho:7850},
  open:{k:K.FRAME,m:36,s:1.1e6,d:.25,l:1,r:0,rho:7850,st:1.6e8},
  spar:{k:K.FRAME,m:30,s:.45e6,d:.12,l:1,r:0,rho:640,st:1e8,f:1},
  ice:{t:2500,k:K.ICE,m:0,s:2.4e6,d:.008,l:1,r:0,rho:917}
};
const DIAG={hull:{m:70,s:3.4e6,d:.11},house:{m:24,s:.75e6,d:.09},wood:{m:30,s:.55e6,d:.045,rho:640,f:1},press:{m:110,s:9e6,d:.16},ice:{m:0,s:1.8e6,d:.008}};
const LOAD={[C.ROOM]:[75,.9,700],[C.BOILER]:[950,3,7800],[C.ENGINE]:[1500,0,7800],[C.CARGO]:[620,.6,1500],[C.COAL]:[800,6,1400],[C.BALLAST]:[0,0,1000],[C.SOLID]:[0,0,917],[C.FUNNEL]:[10,0,7800],[C.FOAM]:[260,0,150]};

class Plan{
  constructor(o){Object.assign(this,{dx:1.5,beam:20,wl:6,style:'steel',str:1},o);this.W=Math.ceil(o.L/this.dx)+2;this.H=Math.ceil(o.top/this.dx)+1;this.t=new Int8Array(this.W*this.H).fill(-1);this.z=new Uint8Array(this.W*this.H);this.eh=new Map();this.ev=new Map();this.polys=[];this.masts=[];this.props=[];this.stays=[];this.paint=o.paint||{};}
  ix(x){return Math.round(x/this.dx)+1} iy(y){return Math.round(y/this.dx)}
  // zone 1 hull, 2 house, 3 funnel, 4 pressure hull, 5 ice
  poly(p,z,type=C.ROOM){this.polys.push({p,z});for(let j=0;j<this.H;j++)for(let i=0;i<this.W;i++){if(inPoly(p,(i-.5)*this.dx,(j+.5)*this.dx)){const k=j*this.W+i;if(this.t[k]<0||z===4){this.t[k]=type;this.z[k]=z}}}return this}
  fill(x0,y0,x1,y1,type){for(let j=this.iy(y0);j<this.iy(y1);j++)for(let i=this.ix(x0);i<this.ix(x1);i++){const k=j*this.W+i;if(i>=0&&i<this.W&&j>=0&&j<this.H&&this.t[k]>=0)this.t[k]=type}return this}
  deck(y,x0,x1,m){const j=this.iy(y);for(let i=this.ix(x0);i<this.ix(x1);i++)this.eh.set(j*this.W+i,m);return this}
  bulk(x,y0,y1,m){const i=this.ix(x);for(let j=this.iy(y0);j<this.iy(y1);j++)this.ev.set(j*this.W+i,m);return this}
  mast(x,y,h,w=.9,stay=[]){this.masts.push({x,y,h,w,stay});return this}
}
function inPoly(p,x,y){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c}
function onSeg(p,x,y){let bd=1e9,bx=x,by=y;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[j],[d,e]=p[i];const vx=d-a,vy=e-b;let t=((x-a)*vx+(y-b)*vy)/(vx*vx+vy*vy||1);t=Math.max(0,Math.min(1,t));const px=a+vx*t,py=b+vy*t,q=(px-x)**2+(py-y)**2;if(q<bd){bd=q;bx=px;by=py}}return[bx,by,Math.sqrt(bd)]}

// Launch a plan: returns the bookkeeping the renderer and crew need.
function mirror(p){const W=p.W,H=p.H,t=p.t.slice(),z=p.z.slice(),L=(W-2)*p.dx,mx=x=>L-x;for(let j=0;j<H;j++)for(let i=0;i<W;i++){p.t[j*W+W-1-i]=t[j*W+i];p.z[j*W+W-1-i]=z[j*W+i]}
  const eh=new Map(),ev=new Map();for(const[k,m]of p.eh){const j=Math.floor(k/W);eh.set(j*W+W-1-k%W,m)}for(const[k,m]of p.ev){const j=Math.floor(k/W),i=W-k%W;if(i<W)ev.set(j*W+i,m)}p.eh=eh;p.ev=ev;
  for(const q of p.polys)q.p=q.p.map(([x,y])=>[mx(x),y]).reverse();p.masts=p.masts.map(m=>({...m,x:mx(m.x),stay:m.stay.map(s=>[mx(s[0]),...s.slice(1)])}));p.props=p.props.map(([x,y])=>[mx(x),y]);if(p.guns)p.guns=p.guns.map(g=>[mx(g[0]),...g.slice(1)]);if(p.skin)p.skin=null;p.mir=1;return p}
function launch(S,plan,px,py,slot,opt={}){
  S.M.slot(slot,plan.dx);S.scon[slot]=plan.conc?1:0;S.sbm[slot]=plan.paint&&plan.paint.cross?16:plan.beam;
  const{W,H,dx,t,z}=plan,M=S.M,node=new Int32Array((W+1)*(H+1)).fill(-1),n0=M.cnt(0),c0=M.cnt(3);
  const at=(i,j)=>i>=0&&j>=0&&i<W&&j<H?t[j*W+i]:-1,zn=(i,j)=>i>=0&&j>=0&&i<W&&j<H?z[j*W+i]:0;
  const X0=[],Y0=[],GX=[],GY=[],mass=[],vol=[],fuel=[],flag=[];
  const nid=(i,j)=>{const k=j*(W+1)+i;if(node[k]<0){node[k]=X0.length;let x=(i-1)*dx,y=j*dx;
      const a=[at(i-1,j-1),at(i,j-1),at(i,j),at(i-1,j)].map(v=>v>=0),zz=Math.max(zn(i-1,j-1),zn(i,j-1),zn(i,j),zn(i-1,j)),hullish=[zn(i-1,j-1),zn(i,j-1),zn(i,j),zn(i-1,j)].includes(1);
      if(!(a[0]&&a[1]&&a[2]&&a[3])&&!plan.noSnap){let b=[x,y,1e9];for(const q of plan.polys){if(hullish&&q.z!==1)continue;const r=onSeg(q.p,x,y);if(r[2]<b[2])b=r}if(b[2]<dx*.72){x=b[0];y=b[1]}}
      GX.push((i-1)*dx);GY.push(j*dx);X0.push(x);Y0.push(y);mass.push(0);vol.push(0);fuel.push(0);flag.push(0)}return node[k]};
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(at(i,j)>=0){nid(i,j);nid(i+1,j);nid(i,j+1);nid(i+1,j+1)}
  // soften hand-built outlines
  const spr=[],edges=[],cells=[],cid=new Int32Array(W*H).fill(-1);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(at(i,j)>=0){cid[j*W+i]=cells.length;cells.push({i,j,ty:at(i,j),z:zn(i,j)})}
  const cx=(i,j)=>i>=0&&j>=0&&i<W&&j<H?cid[j*W+i]:-1;
  const skin=(zz,i,j,vert)=>{if(plan.skins&&plan.skins[zz])return plan.skins[zz];if(zz===1)return plan.style==='wood'?MAT.wood:(j*dx<dx*1.1&&!vert?MAT.strake:MAT.hull);if(zz===4)return MAT.press;if(zz===5)return MAT.ice;if(zz===6)return MAT.gun;if(zz===3)return MAT.house;return plan.style==='wood'?MAT.plank:MAT.house};
  const addEdge=(a,b,cA,cB,m,vert)=>{const s=spr.length;spr.push({a,b,m});edges.push({a,b,s,cA,cB,m,vert})};
  for(let j=0;j<=H;j++)for(let i=0;i<W;i++){const lo=cx(i,j-1),up=cx(i,j);if(lo<0&&up<0)continue;let m=plan.eh.get(j*W+i);const zl=lo>=0?cells[lo].z:0,zu=up>=0?cells[up].z:0;
    if(lo<0||up<0){const c=lo<0?up:lo,zz=cells[c].z;if(!m||zz===1&&lo<0)m=zz===3&&up<0?MAT.open:skin(zz,i,j,0);if(up<0&&zz===1){const o=plan.eh.get(j*W+i)||(plan.style==='wood'?MAT.plank:MAT.deck);m=o.l>.003&&o!==MAT.hatch?{...o,l:plan.style==='wood'?.005:.002}:o}}
    else if(!m)m=zl!==zu?(zl===4||zu===4?MAT.press:zu===3||zl===3?(plan.style==='wood'?MAT.plank:MAT.deck):plan.style==='wood'?MAT.plank:MAT.deck):zl===5?MAT.ice:plan.style==='wood'?MAT.spar:MAT.open;
    addEdge(nid(i,j),nid(i+1,j),lo,up,m,0)}
  for(let j=0;j<H;j++)for(let i=0;i<=W;i++){const l=cx(i-1,j),r=cx(i,j);if(l<0&&r<0)continue;let m=plan.ev.get(j*W+i);const zl=l>=0?cells[l].z:0,zr=r>=0?cells[r].z:0;
    if(l<0||r<0){const c=l<0?r:l;if(!m)m=skin(cells[c].z,i,j,1)}else if(!m)m=zl!==zr?(zl===4||zr===4?MAT.press:MAT.house):zl===5?MAT.ice:plan.style==='wood'?MAT.spar:MAT.open;
    addEdge(nid(i,j),nid(i,j+1),l,r,m,1)}
  // keep the outline smooth without letting snapped corners pinch together
  for(let r=0;r<12;r++){let bad=0;const chk=(a,b,min)=>{if(Math.hypot(X0[a]-X0[b],Y0[a]-Y0[b])<min){bad++;for(const n of[a,b]){X0[n]+=(GX[n]-X0[n])*.35;Y0[n]+=(GY[n]-Y0[n])*.35}}};for(const e of edges)chk(e.a,e.b,dx*.55);for(const c of cells){const n=[nid(c.i,c.j),nid(c.i+1,c.j),nid(c.i+1,c.j+1),nid(c.i,c.j+1)];chk(n[0],n[2],dx*.75);chk(n[1],n[3],dx*.75)}if(!bad)break}
  for(const m of edges){const L=Math.hypot(X0[m.a]-X0[m.b],Y0[m.a]-Y0[m.b]),q=m.m.m*L*.5*(m.m.k===K.FRAME?dx/1.5:1);for(const n of[m.a,m.b]){mass[n]+=q;vol[n]+=q/m.m.rho;if(m.m.f)fuel[n]+=m.m.f*.5}}
  const A=dx*dx;
  for(const c of cells){const n=[nid(c.i,c.j),nid(c.i+1,c.j),nid(c.i+1,c.j+1),nid(c.i,c.j+1)];c.n=n;const d=c.z===5?DIAG.ice:c.z===4||c.z===6?DIAG.press:plan.style==='wood'?DIAG.wood:c.z===1?DIAG.hull:DIAG.house;c.d=[spr.length,spr.length+1];
    for(const[a,b]of[[0,2],[1,3]]){spr.push({a:n[a],b:n[b],m:{k:K.DIAG,s:d.s,d:d.d,st:c.z===5?0:3.2e8}});const q=d.m*dx*.7;for(const e of[a,b]){mass[n[e]]+=q;vol[n[e]]+=q/(d.rho||7850);if(d.f)fuel[n[e]]+=d.f*.3}}
    const l=LOAD[c.ty];let kg=l[0]*(plan.load?.[c.ty]??1);if(c.z===2)kg*=.6;if(c.z===5)kg=850;c.kg=kg*A;c.lr=c.z===5?917:l[2];for(const k of n)fuel[k]+=l[1]*.25*(c.z===5?0:1)}
  // contents, then ballast low in the hull so she floats on her marks, level
  let B=0,Bm=0,Wt=0,Wm=0;const colB=new Float64Array(W),colW=new Float64Array(W);const wl=plan.wl;
  const subm=y=>Math.max(0,Math.min(1,(wl-y)/dx+.5));
  for(const c of cells)if(c.ty!==C.SOLID&&c.ty!==C.FOAM){const n=c.n;const ar=Math.abs((X0[n[1]]+X0[n[2]]-X0[n[0]]-X0[n[3]])*(Y0[n[3]]+Y0[n[2]]-Y0[n[0]]-Y0[n[1]])*.25);const yc=(Y0[n[0]]+Y0[n[1]]+Y0[n[2]]+Y0[n[3]])/4,xc=(X0[n[0]]+X0[n[1]]+X0[n[2]]+X0[n[3]])/4;const f=1025*Math.min(ar,A*1.15)*subm(yc);if(plan.freeflood&&c.z===1)continue;B+=f;Bm+=f*xc;colB[c.i]+=f}
  let cM=0;for(const c of cells)cM+=c.kg;let sW=0;for(let i=0;i<X0.length;i++)sW+=mass[i]-1025*vol[i]*subm(Y0[i]);
  let kC=1;if(!opt.noBallast&&plan.z.some(v=>v!==5)&&sW+cM>B*(plan.bal||.93))kC=Math.max(.02,(B*(plan.bal||.93)-sW)/cM);
  for(const c of cells){const m=c.kg*kC*.25;for(const k of c.n){mass[k]+=m;vol[k]+=m/c.lr}}
  for(let i=0;i<X0.length;i++){const f=mass[i]-1025*vol[i]*subm(Y0[i]);Wt+=f;Wm+=f*X0[i];colW[Math.min(W-1,Math.max(0,Math.round(X0[i]/dx)))]+=f}
  const isIce=cells.every(c=>c.z===5);let info={ok:true,def:B-Wt};
  if(!opt.noBallast&&!isIce&&B-Wt>0){const D=B-Wt,Dm=Bm-Wm;const low=[];for(let i=0;i<W;i++){for(let j=0;j<H;j++){const c=cx(i,j);if(c>=0){low.push([c,i]);break}}}
    const base=low.map(([c,i])=>{let s=0,q=0;for(let k=-6;k<=6;k++)if(i+k>=0&&i+k<W){s+=colB[i+k]-colW[i+k];q++}return cells[c].j*dx>wl?0:Math.max(.12*D/low.length,s/q)});
    let b=base,x=low.map(([c])=>(X0[cells[c].n[0]]+X0[cells[c].n[1]])/2);
    for(let it=0;it<30;it++){let s0=0,s1=0,s2=0;const xm=Dm/D;b.forEach((v,k)=>{const u=(x[k]-xm)/50;s0+=v;s1+=v*u;s2+=v*u*u});const sl=s0>0?-s1/(s2||1):0;b=b.map((v,k)=>Math.max(0,v*(1+sl*(x[k]-xm)/50)));const s=b.reduce((a,v)=>a+v,0);if(!(s>0)){b=b.map(()=>D/b.length);break}b=b.map(v=>v*D/s)}
    low.forEach(([c],k)=>{for(const n of[cells[c].n[0],cells[c].n[1]]){mass[n]+=b[k]*.5*1.08;vol[n]+=b[k]*.5*.08/1025}})}
  for(const p of plan.props){let bd=1e9,b=0;for(let i=0;i<X0.length;i++){const d=(X0[i]-p[0])**2+(Y0[i]-p[1])**2;if(d<bd){bd=d;b=i}}flag[b]=1|slot<<4}
  for(const c of cells)if(c.z===5)for(const n of c.n)flag[n]|=4;
  for(let i=0;i<X0.length;i++)M.addN(px+X0[i],py+Y0[i]-wl,Math.max(20,mass[i]),vol[i],fuel[i],flag[i]);
  const sm=plan.str;// a hull narrows to nothing at the stem and stern, so there is far less steel there to stop a blow
  const L_=(W-2)*dx,fine=plan.paint?.cross||cells.every(c=>c.z===5||c.z===4)?null:x=>{const u=Math.min(x,L_-x)/(L_*.17);return u>=1?1:.16+.84*Math.max(0,u)**1.3};
  const sid=spr.map(s=>M.addS(n0+s.a,n0+s.b,s.m.k,s.m.s*sm*(fine&&s.m.k!==K.PRESS?fine((X0[s.a]+X0[s.b])/2):1),s.m.d,s.m.st||0));
  if(sid[sid.length-1]<0)info.ok=false;
  for(const c of cells)M.addC(...c.n.map(k=>n0+k),sid[c.d[0]],sid[c.d[1]],c.ty,slot);
  const cn=S.i32('ce',(c0+cells.length)*4),nb=S.i32('cnb',(c0+cells.length)*4);for(let i=c0*4;i<(c0+cells.length)*4;i++){cn[i]=-1;nb[i]=-1}
  for(const e of edges){const id=M.addE(n0+e.a,n0+e.b,sid[e.s],e.cA<0?-1:c0+e.cA,e.cB<0?-1:c0+e.cB,e.m.l,e.m.r,e.vert);if(id>=0){S.ethk[id]=e.m.t||0;S.ekind[id]=e.m===MAT.hatch?1:0;e.id=id}
    // cell sides: 0 bottom, 1 right, 2 top, 3 left
    const put=(c,side,o)=>{if(c<0)return;cn[(c0+c)*4+side]=id;nb[(c0+c)*4+side]=o<0?-1:c0+o};
    if(e.vert){put(e.cA,1,e.cB);put(e.cB,3,e.cA)}else{put(e.cA,2,e.cB);put(e.cB,0,e.cA)}}
  // a watertight door at the foot of each bulkhead, one more on the deck above; shut to begin with
  if(plan.style!=='wood')for(const e of edges)if(e.vert&&e.m.k===K.BULK&&e.cA>=0&&e.cB>=0&&e.id>=0){const a=cells[e.cA],b=cells[e.cB];if([C.SOLID,C.FOAM,C.BALLAST].includes(a.ty)||[C.SOLID,C.FOAM,C.BALLAST].includes(b.ty))continue;const f=plan.eh.get(a.j*W+a.i),g=plan.eh.get(b.j*W+b.i);if(!f||!g||f.k===K.FRAME||g.k===K.FRAME)continue;let n=0;for(let j=a.j-1;j>=0;j--)if(plan.eh.get(j*W+a.i)&&plan.ev.get(j*W+b.i)?.k===K.BULK)n++;if(n<2){S.edoor[e.id]=2;S.ekind[e.id]=2}}
  // an armoured deck between two armoured bulkheads makes a citadel. A wide warship has side protection along it: a void about four metres deep, cut into lengths of about twelve
  // a tank that is already full of oil has little room for the sea: what runs in only pushes out something a shade lighter
  if(plan.oil||plan.full)cells.forEach((c,k)=>{if(c.ty===C.CARGO&&c.z===1)S.cq[c0+k]=plan.full<1?plan.full:.24});
  if(plan.fine)cells.forEach((c,k)=>{S.cq[c0+k]=plan.fine((c.i-.5)*dx,(c.j+.5)*dx)});S.M.sideclear(slot);if(plan.style!=='wood'&&!plan.paint?.cross&&plan.beam>=20){const ab=edges.filter(e=>e.vert&&e.cA>=0&&e.cB>=0&&e.m.t>=200&&e.m.k===K.HULL&&cells[e.cA].z===1&&cells[e.cB].z===1).map(e=>cells[e.cB].i),x0=Math.min(...ab),x1=Math.max(...ab);
    const ad=edges.filter(e=>!e.vert&&e.cA>=0&&e.cB>=0&&(e.m.t||0)>=75&&e.m.k===K.DECK&&cells[e.cA].z===1&&cells[e.cB].i>x0&&cells[e.cB].i<x1).map(e=>cells[e.cB].j);
    if(ab.length&&(x1-x0)*dx>=30&&ad.length>8){ad.sort((a,b)=>a-b);const top=ad[ad.length>>1],bb=new Set(edges.filter(e=>e.vert&&e.cA>=0&&e.cB>=0&&(e.m.k===K.BULK||e.m.k===K.HULL)&&cells[e.cB].j*dx<wl*.7).map(e=>cells[e.cB].i));bb.add(x0);bb.add(x1);const cut=[...bb].filter(i=>i>=x0&&i<=x1).sort((a,b)=>a-b),at=[];for(let i=1;i<cut.length;i++){const w=cut[i]-cut[i-1],n=Math.max(1,Math.round(w*dx/12));for(let q=0;q<n;q++)at.push(cut[i-1]+w*q/n)}
      const share=Math.min(4.2,plan.beam*.16)/plan.beam;cells.forEach((c,k)=>{if(c.z!==1||c.i<x0||c.i>=x1)return;const y=(c.j+.5)*dx,mm=y>wl-3.4?(c.j<top?320:150):0;let g=0;while(g+1<at.length&&at[g+1]<=c.i)g++;M.side(c0+k,c.j<top?Math.min(31,g):-1,share,mm)});plan.citadel=1}}
  cells.forEach((c,k)=>{if(c.ty===C.CARGO||c.ty===C.COAL)S.cload[c0+k]=c.kg*kC});
  // spars and rigging
  const near=(x,y,lim=1e9)=>{let bd=lim*lim,b=-1;for(let i=0;i<X0.length;i++){const d=(X0[i]-x)**2+(Y0[i]-y)**2;if(d<bd){bd=d;b=i}}return b};
  for(const m of plan.masts){const n=Math.max(2,Math.round(m.h/(dx*1.2)));const mw=m.w*(plan.style==='wood'?120:70);let pr=null;for(let k=0;k<=n;k++){const y=m.y+m.h*k/n,w=Math.max(m.w,dx)*(1-.4*k/n);const a=M.addN(px+m.x-w/2,py+y-wl,mw,mw/(plan.style==='wood'?600:4200),1,2|slot<<4),b=M.addN(px+m.x+w/2,py+y-wl,mw,mw/(plan.style==='wood'?600:4200),1,2|slot<<4);const f=(p,q,s=1)=>M.addS(p,q,K.MAST,.9e6*s*sm,.05,4e7);f(a,b);
      if(pr){f(pr[0],a);f(pr[1],b);f(pr[0],b);f(pr[1],a)}else for(const q of[[-dx,0],[0,0],[dx,0],[0,-dx]]){const i=near(m.x+q[0],m.y+q[1],dx*2.2);if(i>=0){f(a,n0+i,1.5);f(b,n0+i,1.5)}}pr=[a,b]}
    for(const[sx,sy,fr=1]of m.stay){const i=near(sx,sy,dx*3);if(i<0)continue;const y=m.y+m.h*fr;let bd=1e9,b=0;for(let q=M.cnt(0)-1;q>M.cnt(0)-2*(n+1)-1;q--){const d=Math.abs(S.ny[q]-(py+y-wl));if(d<bd){bd=d;b=q}}M.addS(b,n0+i,K.ROPE,.35e6*sm,.06,3e7)}}
  let ra=near(plan.L*.12,wl),rb=near(plan.L*.88,wl);if(plan.mir)[ra,rb]=[rb,ra];S.i32('refA',8)[slot]=n0+ra;S.i32('refB',8)[slot]=n0+rb;
  {const h=plan.polys.filter(q=>q.z===1),m=plan.L*.5;let top=0;for(const c of cells)if(c.z===1&&Math.abs((c.i-.5)*dx-m)<dx)top=Math.max(top,(c.j+1)*dx);const flat=plan.berg||plan.paint?.cross||plan.paint?.ice||plan.sub||!h.length||plan.beam<4;S.gmt[slot]=flat?0:plan.gm||Math.max(.35,plan.beam*(plan.L<45?.07:.042));S.dkh[slot]=plan.paint?.sub||plan.hl?99:Math.max(.5,top-Y0[ra])}
  const dry_=plan.dry||(plan.cells||plan.mine?0:plan.L<60?.15:plan.style==='wood'?.12:0);if(dry_)for(const e of edges)if(e.id>=0&&(e.cA<0)!==(e.cB<0)&&cells[Math.max(e.cA,e.cB)].z<3)S.eleak[e.id]*=dry_; // bulwarks and battened hatches
  S.seng[slot]=cells.filter(c=>c.ty===C.ENGINE).length;S.sfr[slot]=6e4*Math.max(1,plan.L/90)*push(plan);S.sth[slot]=0;if(plan.oil)cells.forEach((c,k)=>{if(c.ty===C.CARGO&&c.z===1)S.coil[c0+k]=70});
  // guns: given in the plan, or one for every armored turret
  const gl=plan.guns||plan.polys.filter(q=>q.z===6).map(q=>{const xs=q.p.map(v=>v[0]),ys=q.p.map(v=>v[1]),h=Math.max(...ys)-Math.min(...ys);return[(Math.min(...xs)+Math.max(...xs))/2,Math.max(...ys),h>3.4?'ap':'g127']});
  const guns=gl.map(([x,y,arm])=>({n:n0+near(x,y),arm,t:Math.random()*4}));
  const uv=new Float32Array(cells.length*8);cells.forEach((c,k)=>c.n.forEach((n,q)=>{uv[k*8+q*2]=(X0[n]+dx)/(W*dx);uv[k*8+q*2+1]=Y0[n]/(H*dx)}));
  const stacks=[];cells.forEach((c,k)=>{if(c.z===3&&cx(c.i,c.j+1)<0&&cx(c.i-1,c.j+1)<0&&cx(c.i+1,c.j+1)<0&&cx(c.i-2,c.j+1)<0)stacks.push(c0+k)});
  return{plan,hr:Y0[ra],slot,edges,guns,stacks,n0,n1:M.cnt(0),c0,c1:M.cnt(3),cells,cid,uv,info,mass:mass.reduce((a,b)=>a+b,0)*plan.beam/1000,X0,Y0};
}

// ---------- the fleet (all invented ships) ----------
const FLEET=[
{id:'liner',name:'SS Corvina',kind:'Ocean liner, 1909',note:'228 m. Bulkheads stop three decks above the waterline.',make(){
  const L=228,p=new Plan({name:'CORVINA',L,top:42,dx:1.5,beam:26,wl:10.2,str:.82,rivet:1,paint:{hull:'#17191c',boot:'#7a2a22',band:'#d9d2bf',house:'#e9e4d6',fun:'#c98b3c',cap:'#15171a'}});
  p.poly([[14,4.5],[17,1.2],[22,0],[212,0],[219,1.4],[222.5,5],[225,12],[228,21.8],[212,20.4],[190,19.5],[30,19.5],[12,20.3],[0,21.4],[1,18.5],[6,14],[13,9.5]],1);
  p.poly([[26,19.4],[196,19.4],[196,22.6],[26,22.6]],2);p.poly([[40,22.4],[182,22.4],[182,25.6],[40,25.6]],2);p.poly([[52,25.4],[176,25.4],[176,28.6],[52,28.6]],2);p.poly([[164,28.4],[175.5,28.4],[175.5,31.6],[164,31.6]],2);
  for(const x of[74,108,142])p.poly([[x,28.4],[x+7.5,28.4],[x+7.5,42],[x,42]],3,C.FUNNEL);
  p.deck(1.5,14,219,MAT.tight);for(const y of[10.5,13.5,16.5])p.deck(y,0,228,MAT.deck);p.deck(7.5,6,54,MAT.deck);p.deck(7.5,174,226,MAT.deck);p.deck(4.5,186,224,MAT.deck);p.deck(19.5,0,228,{...MAT.deck,s:8.5e6,m:300});p.deck(22.5,26,196,{...MAT.house,m:120,s:2.2e6});p.deck(25.5,40,182,{...MAT.house,m:120,s:1.8e6});
  for(const x of[70.5,135])for(const y of[22.5,25.5,28.5])p.deck(y,x,x+1.5,MAT.joint); // expansion joints: the house is not meant to carry the hull's bending
  for(const x of[22.5,39,54,70.5,87,103.5,120,136.5,153,174,186,198,210])p.bulk(x,1.5,13.5,MAT.bulk);
  for(let x=33;x<220;x+=10.5){p.bulk(x,13.5,19.5,MAT.wall)}for(let x=36;x<190;x+=12)p.bulk(x,19.5,22.5,MAT.wall);for(let x=60;x<170;x+=16.5)p.bulk(x,22.5,25.5,MAT.wall);
  p.fill(54,1.5,87,7.5,C.ENGINE);for(let x=87;x<174;x+=16.5){p.fill(x+3,1.5,x+13.5,6,C.BOILER);p.fill(x,1.5,x+1.5,9,C.COAL)}p.fill(186,1.5,210,7.5,C.CARGO);p.fill(24,1.5,39,7.5,C.CARGO);
  p.props=[[13,4],[14,5]];p.mast(206,20,30,.9,[[226,21.5],[182,25],[152,41]]);p.mast(28,20,28,.9,[[2,21],[44,25],[76,41]]);return p}},
{id:'ore',name:'MV Grey Marigold',kind:'Ore carrier, 1958',note:'186 m. Three huge holds and heavy cargo. She hates big waves.',make(){
  const L=186,p=new Plan({name:'GREY MARIGOLD',L,top:36,dx:1.5,beam:23,wl:8.6,str:.95,load:{[C.CARGO]:1.9},paint:{hull:'#6d2f26',boot:'#33201d',band:'#cfc6b2',house:'#ded8c8',fun:'#2f4a45',cap:'#141617'}});
  p.poly([[8,2.4],[11,0],[176,0],[181,1.5],[183,5],[186,16.8],[176,15.4],[164,14],[20,14],[8,14.3],[0,15],[1,11],[5,7]],1);
  p.poly([[4,13.9],[34,13.9],[34,17.2],[4,17.2]],2);p.poly([[8,17],[31,17],[31,20.2],[8,20.2]],2);p.poly([[11,20],[29,20],[29,23.2],[11,23.2]],2);p.poly([[18,23],[28.5,23],[28.5,26.2],[18,26.2]],2);
  p.poly([[9,20],[15,20],[15,31],[9,31]],3,C.FUNNEL);
  p.deck(1.5,8,182,MAT.tight);p.deck(13.5,0,186,{...MAT.deck,s:8e6,m:320,l:.004});for(const[a,b]of[[40.5,52.5],[58.5,72],[81,93],[99,112.5],[121.5,133.5],[141,153]])p.deck(13.5,a,b,MAT.hatch);
  for(const x of[18,36,76.5,117,157.5,172.5])p.bulk(x,1.5,13.5,{...MAT.bulk,r:18});for(const y of[6,10.5])p.deck(y,0,36,MAT.deck);
  p.fill(18,1.5,36,6,C.ENGINE);p.fill(37.5,1.5,156,7.5,C.CARGO);p.props=[[7,3]];
  for(const x of[56,97,137])p.mast(x,14,13,.8,[[x-16,14],[x+16,14]]);p.mast(23,26,9,.6);return p}},
{id:'destroyer',name:'HMS Thornback',kind:'Destroyer, 1941',note:'111 m. Thin plate, many small compartments.',make(){
  const L=111,p=new Plan({name:'THORNBACK',pennant:'D 48',L,top:26,dx:1,rivet:1,ammo:1,guns:[[89.5,11,'g127'],[16.5,8.5,'g127']],beam:10,wl:3.9,str:.62,paint:{hull:'#7d878c',boot:'#5a2622',band:'#7d878c',house:'#8d979b',fun:'#7d878c',cap:'#24282a',grey:1}});
  p.poly([[1,2.5],[6,.8],[12,0],[98,0],[104,1],[107,4],[111,10.2],[96,9],[82,8.2],[81,6.6],[20,6.2],[2,6.4],[0,5.8]],1);
  p.poly([[70,8],[82,8],[82,11],[70,11]],2);p.poly([[72,10.9],[81,10.9],[81,14],[72,14]],2);p.poly([[73,13.9],[79,13.9],[79,16],[73,16]],2);p.poly([[60,6.3],[72,6.3],[72,8.2],[60,8.2]],2);p.poly([[24,6.1],[36,6.1],[36,8.9],[24,8.9]],2);p.poly([[40,6.2],[48,6.2],[48,8],[40,8]],2);
  p.poly([[62,8],[66,8],[65,16],[61,16]],3,C.FUNNEL);p.poly([[50,6.2],[54,6.2],[53,14],[49,14]],3,C.FUNNEL);
  p.poly([[87,8.6],[92,8.6],[92,11],[87,11]],2,C.CARGO);p.poly([[14,6.1],[19,6.1],[19,8.5],[14,8.5]],2,C.CARGO);
  p.deck(1,4,105,MAT.tight);p.deck(4,0,110,MAT.deck);p.deck(6,0,82,{...MAT.deck,s:6.5e6});
  for(const x of[8,14,21,28,38,48,58,68,76,84,91,98,104])p.bulk(x,1,6,MAT.bulk);
  p.fill(29,1,38,4,C.ENGINE);p.fill(39,1,47,4,C.ENGINE);p.fill(49,1,57,4,C.BOILER);p.fill(59,1,67,4,C.BOILER);p.props=[[4,2],[5,1.4]];
  p.mast(70,11,16,.7,[[109,10],[52,14],[30,9]]);p.mast(37,8,9,.5,[[4,6]]);return p}},
{id:'battle',name:'Ironmaster',kind:'Battleship, 1916',note:'192 m. Thick armor over the magazines and engines. Try to punch it.',make(){
  const L=192,p=new Plan({name:'IRONMASTER',L,top:44,dx:1.5,beam:29,wl:9.4,rivet:1,str:1.3,paint:{hull:'#6f7a7c',boot:'#5a2622',band:'#6f7a7c',house:'#828d8e',fun:'#737e80',cap:'#1d2022',grey:1}});
  p.poly([[5,3],[9,.8],[15,0],[178,0],[184,1.2],[186,4],[189,9],[192,16],[178,15.1],[150,14.8],[118,14.8],[117,13.4],[20,13.4],[3,13.8],[0,12],[2,7.5]],1);
  p.poly([[62,13.3],[118,13.3],[118,17.6],[62,17.6]],2);p.poly([[98,17.4],[116,17.4],[116,22],[98,22]],2);p.poly([[103,21.8],[113,21.8],[113,27],[103,27]],2);p.poly([[68,17.4],[80,17.4],[80,21],[68,21]],2);
  for(const[x,y]of[[20,13.3],[37,13.3],[122,14.7],[141,14.7]])p.poly([[x,y],[x+12,y],[x+12,y+4.6],[x+2,y+4.6],[x,y+3]],6,C.CARGO);p.poly([[39,17.8],[48,17.8],[48,21],[39,21]],6,C.CARGO);p.poly([[124,19.2],[133,19.2],[133,22.4],[124,22.4]],6,C.CARGO);
  p.poly([[84,17.4],[92,17.4],[91,30],[85,30]],3,C.FUNNEL);
  p.deck(1.5,6,186,MAT.tight);p.deck(4.5,3,187,MAT.deck);p.deck(7.5,18,162,MAT.deck);p.deck(10.5,1,190,MAT.adeck);p.deck(13.5,0,120,{...MAT.deck,s:8e6,m:300,t:38});
  for(const x of[18,54,72,90,108,121.5,162])p.bulk(x,1.5,10.5,MAT.bulk);for(const x of[18,162])p.bulk(x,4.5,13.5,MAT.belt);for(const x of[9,36,144,168,175.5,183])p.bulk(x,1.5,10.5,MAT.bulk);for(let x=30;x<116;x+=10.5)p.bulk(x,10.5,13.5,MAT.wall);
  p.fill(18,1.5,30,6,C.CARGO);p.fill(36,1.5,48,6,C.CARGO);p.fill(121.5,1.5,133.5,6,C.CARGO);p.fill(144,1.5,156,6,C.CARGO);p.fill(54,1.5,72,7.5,C.ENGINE);p.fill(73.5,1.5,88.5,6,C.BOILER);p.fill(91.5,1.5,106.5,6,C.BOILER);p.ammo=1;
  p.props=[[7,2],[9,3]];p.mast(108,27,17,1.1,[[184,16],[88,30]]);p.mast(74,21,15,.8,[[6,13.5]]);return p}},
{id:'armour',name:'Ironmaster, cut across',kind:'Armor test section',note:'A slice through the belt. Shells bounce, stick or go through by angle.',make(){
  const L=30,p=new Plan({name:'',L,top:25,dx:.75,beam:20,wl:9,bal:.86,rivet:1,paint:{hull:'#6f7a7c',boot:'#5a2622',band:'#6f7a7c',house:'#828d8e',fun:'#737e80',cap:'#1d2022',cross:1,grey:1}});
  p.poly([[3,.5],[5.5,0],[24.5,0],[27,.5],[29.2,2.4],[30,5],[29.6,14.6],[.4,14.6],[0,5],[.8,2.4]],1);p.poly([[8,14.5],[22,14.5],[22,18.7],[8,18.7]],2);p.poly([[11,18.6],[19,18.6],[19,24],[11,24]],3,C.FUNNEL);
  p.deck(1.5,0,30,MAT.tight);p.deck(11.25,0,30,MAT.adeck);p.deck(14.25,0,30,{...MAT.deck,t:38});p.deck(7.5,5,25,MAT.deck);
  p.bulk(0,6,11.25,MAT.belt);p.bulk(30,6,11.25,MAT.belt);p.bulk(3.75,1.5,11.25,{...MAT.bulk,t:38,s:8e6});p.bulk(26.25,1.5,11.25,{...MAT.bulk,t:38,s:8e6});p.bulk(15,1.5,7.5,MAT.bulk);
  p.fill(5.25,1.5,13.5,6,C.BOILER);p.fill(16.5,1.5,24.75,6,C.BOILER);return p}},
{id:'schooner',name:'Wren’s Folly',kind:'Wooden brig, 1838',note:'48 m of oak and pine. Snaps easily, but the bits float.',make(){
  const L=48,p=new Plan({name:'WREN',L,top:12,dx:.75,beam:9,wl:3.5,style:'wood',str:.5,paint:{hull:'#4a3323',boot:'#7f7352',band:'#c9b78c',house:'#7a5b3a',wood:1,ports:1}});
  p.poly([[2.5,1.2],[4,.2],[40,0],[43.5,1.2],[45.5,4],[48,8.6],[40,7.2],[30,6.4],[12,6.5],[10,8.4],[0,9.2],[1,5]],1);
  p.deck(2.25,2,46,MAT.plank);p.deck(4.5,1,47,MAT.plank);p.deck(6.75,0,12,MAT.plank);for(const x of[10.5,33])p.bulk(x,.75,4.5,MAT.plank);
  p.fill(14,0.75,30,2.25,C.CARGO);p.mast(13,6.4,22,.6,[[0.5,9],[24,21,.6],[7,8]]);p.mast(24,6.4,27,.65,[[13,20,.7],[35,22,.9],[19,6.4],[28,6.4]]);p.mast(35,6.8,23,.6,[[47.5,8.5],[24,20,.6],[40,7.2]]);return p}},
{id:'sub',name:'Nightjar',kind:'Attack submarine, 1962',note:'84 m. Flood her ballast to dive. Mind the depth.',make(){
  const L=84,p=new Plan({name:'NIGHTJAR',pennant:'S 112',L,top:17,dx:1,beam:9,wl:7.4,paint:{hull:'#20262a',boot:'#3a2420',band:'#20262a',house:'#262d31',grey:1,sub:1}});
  p.poly([[0,5],[8,2.4],[18,.6],[28,0],[72,0],[79,1.4],[83,4],[84,5.5],[82,7.6],[77,9.4],[70,10],[22,10],[10,8.4]],1,C.BALLAST);
  p.poly([[14,2],[76,2],[76,8],[14,8]],4);p.poly([[48,9.9],[58,9.9],[57,15.5],[49.5,15.5]],2,C.BALLAST);
  p.rust=.02;p.deck(5,14,76,MAT.deck);for(const x of[24,36,46,58,68])p.bulk(x,2,8,{...MAT.bulk,s:8e6,r:120});p.fill(25,2,36,5,C.ENGINE);p.fill(37,2,45,5,C.ENGINE);p.fill(69,2,76,8,C.CARGO);p.props=[[1,5]];p.mast(53,15.5,4,.4);return p}},
{id:'tug',name:'Little Brute',kind:'Harbor tug, 1974',note:'31 m, short and stiff. Hard to snap, easy to swamp.',make(){
  const L=31,p=new Plan({name:'LITTLE BRUTE',L,top:16,dx:.75,beam:9,wl:3.7,str:.6,paint:{hull:'#1d2b2a',boot:'#8a2f22',band:'#c7462e',house:'#e6dfcd',fun:'#c7462e',cap:'#151718'}});
  p.poly([[2,1.2],[4,0],[26,0],[28.5,1.2],[31,7.4],[25,6.2],[18,5.3],[3,5.2],[0,5.8],[.6,3]],1);p.poly([[9,5.2],[23,5.2],[23,8.3],[9,8.3]],2);p.poly([[15,8.2],[22,8.2],[22,11.3],[15,11.3]],2);p.poly([[10,8.2],[13,8.2],[13,13],[10,13]],3,C.FUNNEL);
  p.deck(.75,2,29,MAT.tight);p.deck(5.25,0,31,MAT.deck);p.bulk(7.5,.75,5.25,MAT.bulk);p.bulk(21,.75,5.25,MAT.bulk);p.fill(8,.75,17,3,C.ENGINE);p.props=[[1.5,1.8]];p.mast(18.5,11.2,6,.4,[[30.5,7.3],[3,5.3]]);return p}},
{id:'section',name:'Corvina, cut across',kind:'Liner cross-section',note:'A slice through the beam. Flood one side and watch her list and roll over.',make(){
  const L=27,p=new Plan({name:'',L,top:31,dx:.75,beam:20,wl:9.8,bal:.8,paint:{hull:'#17191c',boot:'#7a2a22',band:'#d9d2bf',house:'#e9e4d6',fun:'#c98b3c',cap:'#15171a',cross:1}});
  p.poly([[2.2,.5],[4.5,0],[22.5,0],[24.8,.5],[26.6,2.4],[27,5],[27,19.5],[0,19.5],[0,5],[.4,2.4]],1);p.poly([[.75,19.4],[26.25,19.4],[26.25,22.6],[.75,22.6]],2);p.poly([[3,22.4],[24,22.4],[24,25.6],[3,25.6]],2);
  p.poly([[10.5,25.4],[16.5,25.4],[16.5,31],[10.5,31]],3,C.FUNNEL);
  p.deck(1.5,0,27,MAT.tight);for(const y of[10.5,13.5,16.5])p.deck(y,0,27,MAT.deck);p.deck(19.5,0,27,{...MAT.deck,s:7e6});p.deck(22.5,0,27,MAT.house);
  p.bulk(4.5,1.5,10.5,MAT.bulk);p.bulk(22.5,1.5,10.5,MAT.bulk);p.bulk(13.5,1.5,7.5,{...MAT.bulk});p.bulk(13.5,7.5,10.5,MAT.wall);for(const x of[9,18])p.bulk(x,10.5,19.5,MAT.wall);
  p.fill(6,1.5,12,6,C.BOILER);p.fill(15,1.5,21,6,C.BOILER);p.fill(0,1.5,4.5,9,C.COAL);p.fill(22.5,1.5,27,9,C.COAL);return p}}
];
function berg(dx=1.5){const sc=dx/1.5*1.2,L=70*sc,p=new Plan({name:'',L,top:46*sc,dx,beam:40,wl:36*sc,str:1,paint:{ice:1}});const pts=[],r=Math.random;for(let k=0;k<22;k++){const a=k/22*6.283,q=.82+r()*.22;pts.push([35+Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.55*33*q,Math.max(0,(a<Math.PI?30+Math.sin(a)*14*q*(.7+r()*.6):30+Math.sin(a)*30*q))].map(v=>v*sc))}p.poly(pts,5,C.SOLID);p.berg=1;return p}
class Sim{
  static async load(ev){const s=new Sim(),b=Uint8Array.from(atob(KB_WASM),c=>c.charCodeAt(0));const{instance}=await WebAssembly.instantiate(b,{e:{ev:(...a)=>s.ev&&s.ev(...a)}});s.ev=ev;s.M={...instance.exports};s.buf=s.M.memory.buffer;s.srcq=s.arr(Float32Array,'srcq',11200);s.pvel=s.arr(Float32Array,'pvel',6000);s.spow=s.arr(Float32Array,'spow',8);s.slit=s.arr(Float32Array,'slit',8);s.scon=s.arr(Uint8Array,'scon',8);s.wayo=s.arr(Uint8Array,'wayo',11000);s.outv=s.arr(Float32Array,'outv',1);s.nfl=s.arr(Uint8Array,'nfl',11000);s.swk=s.arr(Float32Array,'swk',8);for(const k of['hext','roll','rollv','gmt','dkh','gmn','hmn','loff'])s[k]=s.arr(Float32Array,k,8);s.cq=s.arr(Float32Array,'cq',11000);s.gashn=s.arr(Float32Array,'gashn',1);s.wz=s.arr(Float32Array,'wz',8);s.wv=s.arr(Float32Array,'wv',8);s.eleak=s.arr(Float32Array,'eleak',24000);s.nx=s.arr(Float64Array,'nx',11000);s.ny=s.arr(Float64Array,'ny',11000);s.P=s.f32('P',64);for(const[n,l]of[['nvx',11000],['nvy',11000],['nT',11000],['cfill',11000],['cair',11000],['clv',11000],['ccx',11000],['ccy',11000],['cpg',11000],['oeta',1024],['oflo',1024],['ofoam',1024],['info',8],['sfrc',46000],['sstr',46000],['splast',46000],['pout',12000],['vpos',88000],['vaux',176000],['ntear',11000],['epos',96000],['eaux',48000],['rpos',46000*4]])s[n]=s.f32(n,l);for(const n of['cst','ctype','clit','coil'])s[n]=s.u8(n,11000);for(const n of['sdx','sth','sfr','seng'])s[n]=s.f32(n,8);s.terr=s.f32('terr',1024);s.tmat=s.u8('tmat',1024);s.salive=s.u8('salive',46000);s.rkind=s.u8('rkind',46000);s.skind=s.u8('skind',46000);for(const n of['ethk','ehole','sfat','hit','cload','srest','nfuel','eq','og','ov','hg','hv','nm'])s[n]=s.f32(n,{srest:46000,eq:24000,ethk:24000,ehole:24000,sfat:46000,hit:6,cload:11000,nfuel:11000,nm:11000}[n]||1024);s.sa=s.i32('sa',46000);s.sb=s.i32('sb',46000);s.norig=s.i32('norig',11000);s.epar=s.i32('epar',24000);s.ngone=s.u8('ngone',11000);s.tgen=s.i32('tgen',1);s.nvol=s.f32('nvol',11000);s.hs=s.f32('hs',11000);s.ncn=s.arr(Uint8Array,'ncn',11000);s.bv=s.arr(Float32Array,'bv',4);s.hv=s.f32('hv_',11000);for(const n of['hb','hd','bt'])s[n]=s.f32(n,11000);s.wgrp=s.i32('wgrp',11000);s.wq=s.f32('wq',256);s.sbm=s.f32('sbm',8);s.csrc=s.i32('csrc',11000);s.cd=s.i32('cd',22000);s.cship=s.i32('cship',11000);s.gpos=s.f32('gpos',88000);s.gaux=s.f32('gaux',176000);s.gix=new Uint32Array(s.buf,s.M.gix.value,66000);s.ngix=s.i32('ngix',1);s.pid=s.i32('pid',24000);s.ekind=s.u8('ekind',24000);s.edoor=s.u8('edoor',24000);s.edop=s.f32('edop',24000);s.ebow=s.f32('ebow',24000);s.pkq=s.f32('pkq',4);s.ea=s.i32('ea',24000);s.eb=s.i32('eb',24000);s.ecA=s.i32('ecA',24000);s.ecB=s.i32('ecB',24000);s.ncomp=s.i32('ncomp',11000);s.cnb=s.i32('cnb',44000);s.cnb0=s.i32('cnb0',44000);s.ce=s.i32('ce',44000);s.cn=s.i32('cn',44000);s.es=s.i32('es',24000);s.eop=s.f32('eop',24000);s.M.init();return s}
  arr(T,n,l){return new T(this.buf,this.M[n].value,l)} f32(n,l){return this.arr(Float32Array,n,l)} i32(n,l){return this.arr(Int32Array,n,l)} u8(n,l){return this.arr(Uint8Array,n,l)}
}
if(typeof module!=='undefined')module.exports={push,K,C,MAT,Plan,mirror,launch,FLEET,berg,Sim};
