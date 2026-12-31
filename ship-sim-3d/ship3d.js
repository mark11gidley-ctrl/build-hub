// Builds the ship you see: plating, decks, promenades, funnels, boats, rigging, and the rooms inside her.
// Everything goes into one kind of mesh, cut into 16 lengths so a broken half can be drawn on its own.
import*as H from'./hull.js';
const{HL,DECK,half,cdeck,sheer,SUPER,PROM,FC,PP,HW}=H,PI=Math.PI;
// materials, read by the ship's shader
export const M={HULL:0,WHITE:1,CSIDE:2,BSIDE:3,HOUSE:4,DECK:5,FUNNEL:6,PLAIN:7,GLASS:8,CABIN:9,STEEL:10,FLOOR:11,WOOD:12,BRASS:13,CANVAS:14,DARK:15,GLASSW:16,ICE:17,BED:18,NAME:19,BOX:20,SAIL:21,SDECK:22,ORE:23,PROM:25,BALC:26};
let S=5;const R=()=>(S=(S*16807)%2147483647)/2147483647;
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const hex=c=>{const n=parseInt(c.slice(1),16);return[n>>16,n>>8&255,n&255]};
export const lift=(x,y)=>(cdeck(x)-19.7)*cl((y-9.5)/10,0,1);
const dk=(x,y)=>y+lift(x,y);
export const NC=16;let SP=null;const cid=x=>SP.chunk(x);const hf=(x,y)=>SP.half(x,y);export const useSpec=s=>{SP=s};export{hex,Geo,cl,R as rnd};export const seed=v=>{S=v};
class Geo{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.x0=1e9;this.x1=-1e9}}
export class Kit{
  constructor(){this.g=[...Array(NC)].map(()=>new Geo());this.wires=[]}
  // one convex face; v: [[x,y,z],...], smooth normals optional
  face(v,m,col='#ffffff',uv,ns){let nx=0,ny=0,nz=0,cx=0;const n=v.length;for(let i=0;i<n;i++){const a=v[i],b=v[(i+1)%n];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1]);cx+=a[0]}const l=Math.hypot(nx,ny,nz)||1;if(l<1e-7)return;const g=this.g[cid(cx/n)],s=g.p.length/3,c=typeof col==='string'?hex(col):col;for(let i=0;i<n;i++){const a=v[i],q=ns?ns[i]:null;g.p.push(a[0],a[1],a[2]);if(q)g.n.push(q[0]*127,q[1]*127,q[2]*127,0);else g.n.push(nx/l*127,ny/l*127,nz/l*127,0);g.u.push(uv?uv[i][0]:0,uv?uv[i][1]:0);g.c.push(c[0],c[1],c[2],m);if(a[0]<g.x0)g.x0=a[0];if(a[0]>g.x1)g.x1=a[0]}for(let i=1;i<n-1;i++)g.i.push(s,s+i,s+i+1)}
  box(x0,x1,y0,y1,z0,z1,m,c,skip=''){const f=(k,v,w,h)=>{if(!skip.includes(k))this.face(v,m,c,[[0,0],[w,0],[w,h],[0,h]])};const X=x1-x0,Y=y1-y0,Z=z1-z0;
    f('t',[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],X,Z);f('b',[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],X,Z);f('s',[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],X,Y);f('p',[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],X,Y);f('f',[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],Z,Y);f('a',[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],Z,Y)}
  // tube through points, each [x,y,z,radius]
  tube(P,seg,m,c,sx=1,cap=0){const rings=[];for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];let d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d);d=d.map(v=>v/l);let u=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];const dt=u[0]*d[0]+u[1]*d[1]+u[2]*d[2];u=u.map((v,k)=>v-d[k]*dt);l=Math.hypot(...u);u=u.map(v=>v/l);const w=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];const r=[];for(let k=0;k<=seg;k++){const t=k/seg*PI*2,A=Math.cos(t)*sx,B=Math.sin(t),n=[0,1,2].map(j=>u[j]*Math.cos(t)/sx+w[j]*B),nl=Math.hypot(...n);r.push([[0,1,2].map(j=>P[i][j]+(u[j]*A+w[j]*B)*P[i][3]),n.map(v=>v/nl),t*P[i][3]])}rings.push(r)}let len=0;
    for(let i=0;i<P.length-1;i++){const L=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1],P[i+1][2]-P[i][2]);for(let k=0;k<seg;k++){const a=rings[i][k],b=rings[i][k+1],e=rings[i+1][k+1],d=rings[i+1][k];this.face([a[0],b[0],e[0],d[0]],m,c,[[a[2],len],[b[2],len],[e[2],len+L],[d[2],len+L]],[a[1],b[1],e[1],d[1]])}len+=L}
    if(cap)for(const i of[0,P.length-1])this.face(rings[i].slice(0,seg).map(v=>v[0]),m,c)}
  wire(a,b,w=.03,c='#1b1c1d'){this.wires.push([a,b,w,hex(c)])}
  // a rail: posts and bars along a line of points
  rail(P,h=1.1,bars=3,c='#e8e4d8',gap=1.6){for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];for(let k=1;k<=bars;k++){const y=h*k/bars;this.wire([a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],k===bars?.055:.03,c)}const L=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.round(L/gap));for(let j=0;j<n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;this.wire([x,y,z],[x,y+h,z],.045,c)}}}
  // floor of a deck between two frames, following the hull
  deck(x0,x1,y,m,c,inset=0,step=3,wf){const n=Math.max(1,Math.round((x1-x0)/step));for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,ya=typeof y==='function'?y(a):SP.lines?dk(a,y):y,yb=typeof y==='function'?y(b):SP.lines?dk(b,y):y,ha=Math.max(0,(wf?wf(a):hf(a,ya))-inset),hb=Math.max(0,(wf?wf(b):hf(b,yb))-inset);if(ha+hb<.05)continue;const K=4;for(let k=0;k<K;k++){const s=-1+2*k/K,t=-1+2*(k+1)/K;const u=[[a,ya,ha*s],[a,ya,ha*t],[b,yb,hb*t],[b,yb,hb*s]];this.face(u,m,c,u.map(q=>[q[0],q[2]]))}}}
  // wall across the ship
  cross(x,y0,y1,m,c,inset=.05){const K=6,ys=[0,1,2,3].map(i=>y0+(y1-y0)*i/3);for(let j=0;j<3;j++)for(let k=0;k<K;k++){const a=-1+2*k/K,b=-1+2*(k+1)/K,h0=Math.max(0,hf(x,ys[j])-inset),h1=Math.max(0,hf(x,ys[j+1])-inset);if(h0+h1<.05)continue;const v=[[x,ys[j],h0*a],[x,ys[j],h0*b],[x,ys[j+1],h1*b],[x,ys[j+1],h1*a]];this.face(v,m,c,v.map(q=>[q[2],q[1]-y0]))}}
}
export function buildTitanic(spec){useSpec(spec);const k=new Kit(),out=new Kit(),W='#ebe7dc',teak='#a58763';S=5;
  // ---- shell plating
  {const nu=170,Y=[0,0,0,0,.18,.5,1,1.7,2.5,3.4,4.6,6,7.4,8.8,10.2,11.6,13,14.4,15.8,17.2,18.6,19.7],st=[0,.25,.5,.75];
    const us=[];for(let i=0;i<=nu;i++){const t=i/nu;us.push(t<.5?.5*Math.pow(2*t,1.25):1-.5*Math.pow(2-2*t,1.25))}
    const top=x=>sheer(x);
    const at=(u,j,sd)=>{const yb=Y[Math.min(j,Y.length-1)];let y=yb,x=H.stern(y)+(H.stem(y)-H.stern(y))*u;if(yb>10){const s=(yb-10)/9.7;for(let n=0;n<3;n++){y=10+s*(cdeck(x)-10);x=H.stern(y)+(H.stem(y)-H.stern(y))*u}}let z=u<=0||u>=1?0:half(x,y);if(j<3)z=half(x,0)*[0,.33,.67][j];return[x,y,z*sd]};
    for(const sd of[1,-1]){const G=[];for(let i=0;i<=nu;i++){const row=[];let g=0,pv=null;for(let j=0;j<Y.length;j++){const v=at(us[i],j,sd);if(pv)g+=Math.hypot(v[1]-pv[1],v[2]-pv[2]);row.push([v,g]);pv=v}G.push(row)}
      const N=(i,j)=>{const a=G[Math.max(0,i-1)][j][0],b=G[Math.min(nu,i+1)][j][0],c=G[i][Math.max(0,j-1)][0],d=G[i][Math.min(Y.length-1,j+1)][0],e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n);if(l<1e-6)return[0,-1,0];n=n.map(v=>v/l*(sd>0?1:-1)*1);if(n[2]*sd<-.02&&n[1]>-.5)n=n.map(v=>-v);return n};
      const nn=G.map((r,i)=>r.map((_,j)=>N(i,j)));
      for(let i=0;i<nu;i++)for(let j=0;j<Y.length-1;j++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];const v=q.map(([a,b])=>G[a][b][0]);if(Math.abs(v[0][2])+Math.abs(v[1][2])+Math.abs(v[2][2])+Math.abs(v[3][2])<.01)continue;k.face(v,M.HULL,W,q.map(([a,b])=>[G[a][b][1],cdeck(G[a][b][0][0])]),q.map(([a,b])=>nn[a][b]))}
      // raised forecastle and poop: the same skin carried one deck up, with a low bulwark
      for(const[x0,x1,n]of[[FC,134.2,26],[-134.4,PP,22]])for(let i=0;i<n;i++){const f=t=>x0+(x1-x0)*(x0>0?1-Math.pow(1-t,1.5):Math.pow(t,1.5));const a=f(i/n),b=f((i+1)/n);for(let j=0;j<2;j++){const ya=cdeck(a)+j*1.6,yb=cdeck(b)+j*1.6,v=[[a,ya],[b,yb],[b,yb+1.6],[a,ya+1.6]].map(([x,y])=>[x,y,half(x,y)*sd]);if(sd<0)v.reverse();k.face(v,M.HULL,W,v.map(q=>[30+q[1]-cdeck(q[0]),cdeck(q[0])]))}}}
  }
  // ---- weather decks
  const fdk=x=>cdeck(x)+2.75;k.deck(FC,133.6,fdk,M.DECK,teak,.05,2.5);k.deck(-134.2,PP,fdk,M.DECK,teak,.05,2.5);k.deck(SUPER[1],FC,x=>cdeck(x),M.DECK,teak,.05,2.5);k.deck(PP,SUPER[0],x=>cdeck(x),M.DECK,teak,.05,2.5);
  const cross=(x,y0,y1,m,c,w,bow=0)=>{const K=8;for(let i=0;i<K;i++){const a=-1+2*i/K,b=-1+2*(i+1)/K,X=t=>x+bow*(1-t*t),v=[[X(a),y0,w*a],[X(b),y0,w*b],[X(b),y1,w*b],[X(a),y1,w*a]];k.face(v,m,c,v.map(q=>[q[2]+50,q[1]-y0]))}};
  cross(FC,cdeck(FC),fdk(FC),M.HOUSE,W,half(FC,22));cross(PP,cdeck(PP),fdk(PP),M.HOUSE,W,half(PP,21));
  // ---- superstructure: C and B deck sides flush with the hull, A deck promenade, boat deck
  const hb=x=>half(x,19.7),side=(x0,x1,ya,yb,m,c,off=0,step=3)=>{const n=Math.round((x1-x0)/step);for(const sd of[1,-1])for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,v=[[a,ya],[b,ya],[b,yb],[a,yb]].map(([x,y])=>[x,dk(x,y),(hb(x)+off)*sd]);if(sd>0)k.face(v,m,c,[[a,0],[b,0],[b,yb-ya],[a,yb-ya]]);else k.face([v[1],v[0],v[3],v[2]],m,c,[[b,0],[a,0],[a,yb-ya],[b,yb-ya]])}};
  side(SUPER[0],SUPER[1],19.6,22.5,M.CSIDE,W);side(SUPER[0],SUPER[1],22.5,25.3,M.BSIDE,W);
  cross(SUPER[1],cdeck(SUPER[1]),dk(80,25.3),M.HOUSE,W,hb(80),1.2);cross(SUPER[0],cdeck(SUPER[0]),dk(-87,25.3),M.HOUSE,W,hb(-87.5));
  k.deck(SUPER[0],SUPER[1]+.4,25.3,M.DECK,teak,-.12,3,hb);side(SUPER[0],SUPER[1],25.05,25.3,M.WHITE,W,.13);
  // A deck: solid bulwark, open colonnade aft, screened with tall windows forward; the house wall stands back in the shade
  const SP=-1.5;side(PROM[0],PROM[1],25.3,26.37,M.WHITE,W);side(SP,PROM[1],26.37,28,M.GLASSW,W);side(PROM[0],SP,27.7,28.0,M.WHITE,W);
  for(const sd of[1,-1]){for(let x=PROM[0]+.5;x<SP;x+=2.75){const z=hb(x)*sd,y=dk(x,0);k.box(x-.07,x+.07,y+26.37,y+27.8,z-.08,z+.08,M.WHITE,W,'tb')}
    for(let i=0;i<50;i++){const x0=PROM[0]+3,x1=PROM[1]-3,a=x0+(x1-x0)*i/50,b=x0+(x1-x0)*(i+1)/50,w=x=>(hb(x)-3.4)*sd,v=[[a,dk(a,25.3),w(a)],[b,dk(b,25.3),w(b)],[b,dk(b,28.1),w(b)],[a,dk(a,28.1),w(a)]];k.face(v,M.HOUSE,'#dcd7c9',[[a,0],[b,0],[b,2.8],[a,2.8]])}}
  cross(PROM[1],dk(75,25.3),dk(75,28.2),M.GLASSW,W,hb(75),1);cross(PROM[0],dk(-77,25.3),dk(-77,26.4),M.WHITE,W,hb(-77));for(const x of[PROM[0]+3])cross(x,dk(x,25.3),dk(x,28.1),M.HOUSE,'#dcd7c9',hb(x)-3.4);
  k.deck(PROM[0],PROM[1]+.8,28.2,M.DECK,teak,-.3,3,hb);k.deck(PROM[0],PROM[1]+.8,27.95,M.WHITE,'#d8d4c8',-.3,3,hb);side(PROM[0],PROM[1]+.8,27.95,28.2,M.WHITE,W,.3);cross(PROM[0],dk(-77,27.95),dk(-77,28.2),M.WHITE,W,hb(-77)+.3);cross(PROM[1]+.8,dk(75,27.95),dk(75,28.2),M.WHITE,W,hb(75)+.3);
  // houses on the boat deck
  const house=(a,b,w,y0,y1,c=W)=>{const Y=dk((a+b)/2,0);k.box(a,b,y0+Y,y1+Y,-w,w,M.HOUSE,c,'tb');k.box(a-.35,b+.35,y1+Y-.02,y1+Y+.16,-w-.35,w+.35,M.WHITE,'#d9d5c9')};
  H.HOUSES.forEach(([a,b],i)=>{if(i<5)house(a,b,i===2?7.4:HW,28.2,31.1)});H.CAS.forEach(([a,b])=>house(a,b,5.2,28.2,31.3));
  // officers' quarters, wheelhouse, bridge and its wings
  house(51.5,65.5,6.2,28.2,30.9);{const Y=dk(70,0);k.box(65.5,70.2,28.2+Y,31+Y,-4.6,4.6,M.HOUSE,'#c9b48c','tb');k.box(65,71,31+Y,31.18+Y,-5.4,5.4,M.WHITE,'#d9d5c9');k.box(66,69.8,31.18+Y,31.9+Y,-1.6,1.6,M.WOOD,'#8a6238');
    const by=28.2+Y;for(const z of[-1,1]){k.box(71.5,74.6,by,by+2.5,z*13.1-1.2,z*13.1+1.2,M.HOUSE,W,'t');k.box(71.2,74.9,by+2.5,by+2.65,z*13.1-1.5,z*13.1+1.5,M.WHITE,'#d9d5c9')}k.box(74.6,74.8,by,by+1.25,-14.2,14.2,M.WHITE,W);k.box(71.4,74.9,by+2.42,by+2.55,-6.2,6.2,M.CANVAS,'#e6e2d6');for(const z of[-6,-2,2,6])k.wire([74.7,by+1.2,z],[74.7,by+2.45,z],.08,'#e8e4d8');
    for(const[x,z]of[[73.4,-3],[73.4,3],[73.2,0],[73.6,-5]]){k.tube([[x,by,z,.17],[x,by+.95,z,.15]],8,M.BRASS,'#c79a4a');k.tube([[x,by+.95,z,.28],[x,by+1.15,z,.28]],10,M.BRASS,'#d8ad5c',1,1)}}
  // glass domes over the two grand staircases, skylights, raised roofs
  const dome=(x,w,l,y)=>{const Y=dk(x,y),n=12,m=5;for(let j=0;j<m;j++)for(let i=0;i<n;i++){const f=(i,j)=>{const a=i/n*PI*2,t=j/m*PI/2;return[x+Math.cos(a)*Math.cos(t)*l,Y+Math.sin(t)*1.5,Math.sin(a)*Math.cos(t)*w]};k.face([f(i,j),f(i+1,j),f(i+1,j+1),f(i,j+1)],M.GLASS,'#cfd8d6')}};dome(44,3,3.6,31.2);dome(-20,2.6,3,31.2);
  for(const[a,b,w,h]of[[29,46,4,1],[-5,14,4.6,1.1],[-52,-42,3.4,.9],[-74,-62,3.4,.8]]){const Y=dk((a+b)/2,31.2);k.box(a,b,Y,Y+h,-w,w,M.HOUSE,'#d8d3c5','tb');k.box(a-.2,b+.2,Y+h,Y+h+.12,-w-.2,w+.2,M.WHITE,'#c9c5b9')}
  // ---- funnels: 62 ft of buff plate, black at the top, raked aft
  const funs=[];H.FUN.forEach((x,fi)=>{const ko=k;{const k=new Kit();funs.push(k);k.wires=ko.wires;const y0=dk(x,29),y1=y0+23.4,rk=3.75,seg=28,ry=2.9,rx=3.7,ring=(y,s=1)=>{const f=(y-y0)/(y1-y0),r=[];for(let i=0;i<=seg;i++){const a=i/seg*PI*2;r.push([[x-f*rk+Math.cos(a)*rx*s,y,Math.sin(a)*ry*s],[Math.cos(a)/rx*3,.15,Math.sin(a)/ry*3]])}return r},Q=[];for(let j=0;j<=12;j++)Q.push(ring(y0+(y1-y0)*j/12));
    for(let j=0;j<12;j++)for(let i=0;i<seg;i++){const q=[Q[j][i],Q[j][i+1],Q[j+1][i+1],Q[j+1][i]],ns=q.map(v=>{const l=Math.hypot(...v[1]);return v[1].map(a=>a/l)});k.face(q.map(v=>v[0]),M.FUNNEL,'#c29a62',[[i/seg*21,j/12*23.4],[(i+1)/seg*21,j/12*23.4],[(i+1)/seg*21,(j+1)/12*23.4],[i/seg*21,(j+1)/12*23.4]],ns)}
    // lip, and the dark throat inside
    const a=ring(y1),b=ring(y1+.12,1.05),c=ring(y1-.5,1.05),d=ring(y1-7,.93),e=ring(y1,.93);for(let i=0;i<seg;i++){k.face([c[i][0],c[i+1][0],b[i+1][0],b[i][0]],M.PLAIN,'#17181a');k.face([b[i][0],b[i+1][0],e[i+1][0],e[i][0]],M.PLAIN,'#1c1d1f');k.face([e[i][0],e[i+1][0],d[i+1][0],d[i][0]],M.DARK,'#0a0a0a')}k.face(d.slice(0,seg).map(v=>v[0]),M.DARK,'#050505');
    for(const[u,z,h]of[[.96,.9,1.02],[.96,-.9,1.02],[-.97,1.2,.97],[-.97,-1.2,.97]]){const P=[];for(let j=0;j<=4;j++){const f=j/4*h;P.push([x-f*rk+u*rx*1.03+(u>0?.12:-.12),y0+(y1-y0)*f,z,.17])}k.tube(P,6,M.BRASS,'#9c7a45')}
    k.box(x+rx*.6-2.4,x+rx*.6-1.6,y0+14.4,y0+14.6,-2.2,2.2,M.PLAIN,'#222426');for(let q=0;q<8;q++){const t=(q+.5)/8*PI*2,s=Math.sin(t),c2=Math.cos(t);if(Math.abs(s)<.3)continue;k.wire([x-rk*.80+c2*rx,y0+18.7,s*ry],[x+c2*13-2,dk(x,28.3),Math.sign(s)*Math.min(12.4,5+Math.abs(s)*9)],.05,'#2a2a2a');k.wires[k.wires.length-1].f=fi}}});
  // ---- lifeboats and davits: 8 a side, 4 forward and 4 aft
  const boats=[];for(const sd of[1,-1])for(const bx of[61.5,71.5,81,91,171,180.5,190,200]){const x=bx-HL,Y=dk(x,28.2);boats.push([x,Y+1.05,sd*(hb(x)-1.35),sd,1]);for(const e of[-3.9,3.9]){const z=sd*(hb(x)-.25);const P=[[x+e,Y,z,.13]];for(let i=0;i<=6;i++){const a=i/6*PI*.62;P.push([x+e,Y+2.5+Math.sin(a)*1.5,z-sd*(1-Math.cos(a))*-1.25*-1,.11-.005*i])}k.tube(P,6,M.WHITE,W);const t=P[P.length-1];k.wire([t[0],t[1],t[2]],[x+e*.82,Y+1.9,sd*(hb(x)-1.35)],.05,'#c8b78c')}for(const e of[-2.4,2.4])k.box(x+e-.12,x+e+.12,Y,Y+.75,sd*(hb(x)-1.35)-1,sd*(hb(x)-1.35)+1,M.WOOD,'#c9c2ae')}
  // ---- vents, winches, capstans, hatches, cranes
  const vent=(x,z,y,h=2.4,r=.42)=>{const Y=dk(x,y);k.tube([[x,Y,z,r*.8],[x,Y+h*.7,z,r*.8],[x+r*.3,Y+h*.95,z,r],[x+r*1.4,Y+h*1.05,z,r*1.25]],9,M.WHITE,W);k.tube([[x+r*1.38,Y+h*1.05,z,r*1.1],[x+r*1.3,Y+h*1.05,z,.02]],9,M.DARK,'#5a1d16')};
  for(const[x,z]of[[-57,3.5],[-57,-3.5],[-38,5],[-38,-5],[-14.5,4],[-14.5,-4],[-9,3],[12,-5.5],[18.5,3.4],[18.5,-3.4],[27,4],[27,-4],[49.5,3],[49.5,-3]])vent(x,z,28.2,3.6,.5);for(const[x,z]of[[104,2.6],[104,-2.6],[100.4,4],[100.4,-4]])vent(x,z,22.4,2.6,.42);for(const[x,z]of[[-108,3],[-108,-3]])vent(x,z,22.3,2.2,.36);
  const fan=(x,z,w=1.5)=>{const Y=dk(x,28.2);k.box(x-w,x+w,Y,Y+1.9,z-1,z+1,M.HOUSE,'#dfdbcf','tb');k.box(x-w-.1,x+w+.1,Y+1.9,Y+2.02,z-1.1,z+1.1,M.WHITE,'#cfcbbf')};for(const x of[-49,-31,2,8,36,47.5])for(const s of[1,-1])fan(x,s*8.6);
  const hatch=(x0,x1,w,y)=>{const Y=y((x0+x1)/2);k.box(x0,x1,Y,Y+.75,-w,w,M.WHITE,'#d8d3c4','tb');k.face([[x0,Y+.76,w],[x1,Y+.76,w],[x1,Y+.76,-w],[x0,Y+.76,-w]],M.CANVAS,'#8d8468',[[x0,0],[x1,0],[x1,9],[x0,9]])};hatch(106.5,110.5,2.1,fdk);hatch(98,101,1.7,fdk);hatch(83,92,2.9,cdeck);hatch(-100,-96,2.5,cdeck);hatch(-94,-90,2.5,cdeck);
  const crane=(x,z,yf,ang,len=10.5,el=.72)=>{const Y=yf(x),c='#dcd8cc';k.tube([[x,Y,z,.55],[x,Y+1.1,z,.5],[x,Y+4.6,z,.32]],9,M.WHITE,c);k.box(x-.9,x+.9,Y+1,Y+2.2,z-.8,z+.8,M.PLAIN,'#c8c3b4');const X=Math.cos(ang),Z=Math.sin(ang),e=[x+X*len*Math.cos(el),Y+1.6+len*Math.sin(el),z+Z*len*Math.cos(el)];k.tube([[x,Y+1.6,z,.2],[e[0],e[1],e[2],.12]],6,M.WHITE,c);k.wire([x,Y+4.6,z],e,.05);k.wire(e,[e[0],e[1]-3,e[2]],.05)};
  crane(82,8.5,cdeck,0,9,.35);crane(82,-8.5,cdeck,0,9,.35);crane(-89.5,8.5,cdeck,PI,9,.4);crane(-89.5,-8.5,cdeck,PI,9,.4);crane(-104.5,6,fdk,.0,9,.5);crane(-104.5,-6,fdk,0,9,.5);crane(-80.5,10,x=>dk(x,25.3),PI,8,.5);crane(-80.5,-10,x=>dk(x,25.3),PI,8,.5);
  {const f=x=>fdk(x);for(const[x,z]of[[118,2.3],[118,-2.3],[113.5,3.2],[113.5,-3.2],[-120,3],[-120,-3],[-112,5],[-112,-5]]){const Y=f(x);k.tube([[x,Y,z,.6],[x,Y+.25,z,.45],[x,Y+.8,z,.36],[x,Y+1,z,.55]],10,M.PLAIN,'#4a4c4c',1,1)}
    for(const x of[122,116,109,103,-106,-116,-124])for(const s of[1,-1]){const z=s*Math.max(.8,half(x,22)-1),Y=f(x);for(const e of[-.6,.6])k.tube([[x+e,Y,z,.2],[x+e,Y+.75,z,.2]],7,M.PLAIN,'#2c2e2f',1,1)}
    for(const s of[1,-1]){k.tube([[118.3,f(118)+.12,s*1.5,.17],[123,f(123)+.1,s*1.3,.17],[127.2,f(127)+.05,s*1.6,.17]],5,M.PLAIN,'#26282a');// breakwater
      k.face([[108.5,f(108),0],[104.6,f(104.6),s*6.4],[104.6,f(104.6)+1.05,s*6.4],[108.5,f(108)+1.05,0]],M.WHITE,W);
      // bower anchor in its hawse
      const ax=122,ay=19.6+lift(122,20),az=half(ax,ay)*s;k.tube([[ax+.4,ay+1.6,az*1.02+s*.12,.62],[ax+.4,ay+1.6,az*.95,.6]],12,M.DARK,'#050606',1,1);k.tube([[ax+.3,ay+1.5,az+s*.35,.17],[ax,ay-1.1,az-s*.02,.2]],6,M.PLAIN,'#1d1f20');k.box(ax-1.3,ax+1.3,ay-1.5,ay-.95,az-s*.1-.28,az-s*.1+.28,M.PLAIN,'#1d1f20');for(const e of[-1.1,1.1])k.tube([[ax+e,ay-1.3,az,.2],[ax+e*1.05,ay+.2,az+s*.32,.09]],5,M.PLAIN,'#1d1f20')}
    k.tube([[128.4,f(128),0,.16],[128.4,f(128)+3.2,0,.14],[131.4,f(128)+4.1,0,.1]],6,M.PLAIN,'#d9d5c9');
    // docking bridge on the poop, stern flagstaff
    const Y=f(-116);k.box(-117.4,-114.6,Y+2.5,Y+2.65,-11.6,11.6,M.DECK,teak);for(const z of[-10.5,-6,6,10.5])for(const x of[-117.1,-114.9])k.wire([x,Y,z],[x,Y+2.5,z],.12,'#e8e4d8');k.rail([[-117.3,Y+2.65,-11.5],[-117.3,Y+2.65,11.5]]);k.rail([[-114.7,Y+2.65,-11.5],[-114.7,Y+2.65,11.5]]);k.rail([[-117.3,Y+2.65,11.5],[-114.7,Y+2.65,11.5]]);k.rail([[-117.3,Y+2.65,-11.5],[-114.7,Y+2.65,-11.5]]);k.box(-117,-115,Y+2.65,Y+4.9,-1.4,1.4,M.HOUSE,W,'b');
    k.wire([-133.6,f(-133),0],[-135.4,f(-133)+7.5,0],.11,'#b99b62');
    for(let x=-110;x>-128;x-=4)for(const z of[-3.2,0,3.2])k.box(x,x+1.8,Y+.0+lift(x,22)-lift(-116,22),Y+.42+lift(x,22)-lift(-116,22),z-.3,z+.3,M.WOOD,'#8a6238')}
  // deck seats and collapsible boats
  for(const s of[1,-1])for(let x=-28;x<30;x+=5.2){const Y=dk(x,28.2);k.box(x,x+2,Y+.35,Y+.45,s*(HW+1.2)-.3,s*(HW+1.2)+.3,M.WOOD,'#9a7248');k.box(x,x+2,Y+.45,Y+.95,s*(HW+.95)-.05,s*(HW+.95)+.05,M.WOOD,'#9a7248')}
  // ---- masts, crow's nest, stays, aerial
  const mast=(x,yb,ht,rk)=>{const P=[];for(let i=0;i<=6;i++){const f=i/6;P.push([x-f*rk,yb+ht*f,0,.48-.34*f])}k.tube(P,9,M.FUNNEL,'#b98f58');return[x-rk,yb+ht,0]};
  const fm=mast(94.5,cdeck(94.5),47,7.8),mm=mast(-87.5,cdeck(-87.5),46,7.6);{const f=.36,x=94.5-7.8*f,y=cdeck(94.5)+47*f;k.tube([[x+.7,y,0,.95],[x+.7,y+1.15,0,1.02]],12,M.PLAIN,'#d8d2c0');k.tube([[x+.7,y,0,.95],[x+.7,y-.05,0,.02]],12,M.WOOD,'#8a6238');k.tube([[x+.9,y+1.8,0,.16],[x+.9,y+2.2,0,.2]],8,M.BRASS,'#d8ad5c',1,1)}
  const st=(a,b,w=.06)=>k.wire(a,b,w,'#262524');st(fm,[131.5,fdk(131),0]);st([fm[0]+2,fm[1]-12,0],[122,fdk(122),0]);st(mm,[-133.5,fdk(-133),0]);st([mm[0]-1,mm[1]-10,0],[-122,fdk(-122),0]);st(fm,[60,dk(60,31),0]);st(mm,[-61,dk(-61,31.5),0]);
  for(const s of[1,-1])for(let i=0;i<6;i++){st([94.5-7.8*.8,cdeck(94.5)+47*.8,s*.2],[94-i*1.9,cdeck(90)+(94-i*1.9>FC?2.75:0),s*(half(92-i*2,20)-.2)],.05);st([-87.5-7.6*.8,cdeck(-87)+46*.8,s*.2],[-88.5-i*1.9,cdeck(-90),s*(half(-88-i*2,20)-.2)],.05)}
  for(const s of[1,-1])for(let r=1;r<13;r++){const f=r/16,a=[94-(1.7)*f,0,0],y=cdeck(92)+r*1.15*1.6,fr=(y-cdeck(92))/(47*.8),z=(half(90,20)-.2)*(1-fr);st([94-fr*6.2,y,s*z],[84.5+fr*3.6,y,s*z],.035)}
  for(const z of[-1.8,-.6,.6,1.8]){const a=[fm[0]+.4,fm[1]-1.2,z],b=[mm[0]+.4,mm[1]-1.2,z];let p=a;for(let i=1;i<=14;i++){const t=i/14,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(PI*t)*4,z];k.wire(p,q,.035,'#3a3936');p=q}}for(const m of[fm,mm])k.wire([m[0]+.4,m[1]-1.2,-2],[m[0]+.4,m[1]-1.2,2],.1,'#8a6238');
  // ---- rails
  const run=(x0,x1,yf,zf,step=3)=>{for(const s of[1,-1]){const P=[];const n=Math.round(Math.abs(x1-x0)/step);for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;P.push([x,yf(x),s*zf(x)])}k.rail(P)}};
  run(FC,133.4,fdk,x=>Math.max(.05,half(x,24.2)-.1),2.2);run(-134,PP,fdk,x=>Math.max(.1,half(x,22.4)-.1),2.2);run(-102.3,-88,cdeck,x=>half(x,19.8)-.1);run(80.5,96.3,cdeck,x=>half(x,20.6)-.1);run(-87.4,-77.6,x=>dk(x,25.3),x=>hb(x)-.1);run(76,79.8,x=>dk(x,25.3),x=>hb(x)-.1);k.rail([[80.3,dk(80,25.3),-hb(80)],[81.3,dk(80,25.3),0],[80.3,dk(80,25.3),hb(80)]]);k.rail([[-87.4,dk(-87,25.3),-hb(-87)],[-87.4,dk(-87,25.3),hb(-87)]]);k.rail([[FC+.1,fdk(FC),-half(FC,22)],[FC+.1,fdk(FC),half(FC,22)]]);k.rail([[PP-.1,fdk(PP),-half(PP,21)],[PP-.1,fdk(PP),half(PP,21)]]);
  run(-38.5,31.5,x=>dk(x,28.2),x=>hb(x)+.15);k.rail([[-77.4,dk(-77,28.2),-hb(-77)],[-77.4,dk(-77,28.2),hb(-77)]]);
  // stairs from the well decks
  for(const[x,s,y,h,d]of[[95.6,6,cdeck,2.75,-1],[95.6,-6,cdeck,2.75,-1],[-101.6,6,cdeck,2.75,1],[-101.6,-6,cdeck,2.75,1],[-88.4,7.5,cdeck,2.9,-1],[-88.4,-7.5,cdeck,2.9,-1]])for(let i=0;i<9;i++){const X=x+d*i*.32,Y=y(x)+h*(1-i/9);k.box(X-.16,X+.16,Y-.08,Y-.02,s-.6,s+.6,M.WOOD,'#8a6238')}
  // ---- below the water: rudder, shafts, propellers, bilge keels
  {const rp=[[-118.2,.9],[-122.6,1],[-125.2,2.4],[-126.2,4.8],[-125.4,7.6],[-122.8,10],[-121.4,12.6],[-118.2,12.6]];for(const s of[1,-1])k.face(rp.map(([x,y])=>[x,y,s*.22]),M.HULL,W,rp.map(([x,y])=>[y,cdeck(x)]));for(let i=0;i<rp.length;i++){const a=rp[i],b=rp[(i+1)%rp.length];k.face([[a[0],a[1],.22],[b[0],b[1],.22],[b[0],b[1],-.22],[a[0],a[1],-.22]],M.PLAIN,'#4a1f19')}
    for(const s of[1,-1]){k.tube([[-78,4,s*6.2,.4],[-88,4,s*6.1,1.0],[-104,4,s*6,.95],[-110.6,4,s*6,.75],[-111,4,s*6,.3]],12,M.PLAIN,'#55231c',1,1);k.face([[-110,4.4,s*6],[-104,4.4,s*6],[-100,6.5,s*half(-100,6.5)],[-106.5,6.5,s*half(-106,6.5)]],M.PLAIN,'#55231c');
      const bk=[];for(let x=-48;x<44;x+=4)bk.push(x);for(const x of bk){const f=X=>{const y=1.3,z=half(X,y);return[[X,y,s*z],[X,y-.42,s*(z+.44)]]};const a=f(x),b=f(x+4);k.face([a[0],b[0],b[1],a[1]],M.PLAIN,'#5a251d')}}}
  // ---- inside her
  const I=out,wall='#cfc4a8',stl='#6d6f68';
  const lv=[[1.5,-117,124,M.STEEL,'#55584f'],[8.7,-134,H.BH[4],M.FLOOR,'#7d6f58'],[8.7,H.BH[11],132,M.FLOOR,'#6d675a'],[4.9,-110,H.BH[2],M.STEEL,'#585a52'],[4.9,H.BH[11],126,M.STEEL,'#585a52'],[11.3,-122,132,M.FLOOR,'#8a7a60'],[13.9,-124,133,M.FLOOR,'#a08a68'],[16.6,-129,133,M.FLOOR,'#96735a'],[19.75,SUPER[0],SUPER[1],M.FLOOR,'#8e5f4e'],[19.75,FC,133,M.FLOOR,'#8a7a60'],[19.75,-133,PP,M.FLOOR,'#8a7a60'],[22.5,SUPER[0],SUPER[1],M.FLOOR,'#7a3f3a']];
  for(const[y,a,b,m,c]of lv)I.deck(a,b,y,m,c,.12,4,y>19.6&&a===SUPER[0]?hb:undefined);
  H.BH.forEach((x,i)=>{const t=(i<6||i>12)?16.6:13.9;I.cross(x,1.5,dk(x,t),M.STEEL,stl);I.cross(x+.12,1.5,dk(x,t),M.STEEL,stl)});
  // cabins: outer rooms each side of two long corridors
  const rows=[[11.3,13.9,-104,120],[13.9,16.6,-112,122],[16.6,19.7,-116,124],[19.8,22.5,-86,79],[22.5,25.3,-86,79]];const furn=[];
  rows.forEach(([y0,y1,a,b],q)=>{const mid=(a+b)/2;for(const s of[1,-1]){let x=a;while(x<b){const L=q<3?3+R()*1.6:4+R()*2.4,e=Math.min(b,x+L),w=X=>Math.max(0,(q>2?hb(X):half(X,y1))-.15),zc=X=>Math.max(1.2,w(X)*(.5+.02*q)),Y=X=>dk(X,0);if(w(x)>3.2){const h0=y0+Y(x),h1=y1+Y(x)-.05,wc=q>2?wall:['#b9b59f','#c4bda4','#cfc4a8'][q];
        I.face([[x,h0,s*zc(x)],[x,h0,s*w(x)],[x,h1,s*w(x)],[x,h1,s*zc(x)]],M.CABIN,wc,[[0,0],[5,0],[5,h1-h0],[0,h1-h0]]);
        I.face([[x,h0,s*zc(x)],[e,y0+Y(e),s*zc(e)],[e,y1+Y(e)-.05,s*zc(e)],[x,h1,s*zc(x)]],M.CABIN,wc,[[1,0],[1+e-x,0],[1+e-x,h1-h0],[1,h1-h0]]);
        if(R()<.45)I.face([[x,h0,s*1.4],[x,h0,s*(zc(x)-1.5)],[x,h1,s*(zc(x)-1.5)],[x,h1,s*1.4]],M.CABIN,wc,[[0,0],[4,0],[4,h1-h0],[0,h1-h0]]);
        const z1=w(x)-.5,z0=Math.max(zc(x)+.3,z1-2);if(z1-z0>1){I.box(x+.25,x+1.15,h0,h0+.55,s>0?z0:-z1,s>0?z1:-z0,M.CANVAS,R()<.5?'#d9d4c6':'#7d2f2a','b');if(R()<.6)I.box(e-1,e-.3,h0,h0+.8,s>0?z1-1.2:-z1,s>0?z1:-z1+1.2,M.WOOD,'#6d4326','b')}}x=e}}
    for(const s of[1,-1])for(let x=a;x<b;x+=6){if(half(x,y1)<4||R()<.5)continue;const h0=y0+dk(x,0),e=x+6;I.face([[x,h0,s*1.4],[e,y0+dk(e,0),s*1.4],[e,y1+dk(e,0)-.05,s*1.4],[x,y1+dk(x,0)-.05,s*1.4]],M.CABIN,'#d3cbb4',[[x,0],[e,0],[e,y1-y0],[x,y1-y0]])}});
  // boilers: 24 double ended, 5 single ended, five abreast
  const cyl=(x0,x1,y,z,r,c)=>{I.tube([[x0,y,z,r*.93],[x0+.12,y,z,r],[x1-.12,y,z,r],[x1,y,z,r*.93]],16,M.STEEL,c,1,1);for(const[x,d]of[[x0-.02,-1],[x1+.02,1]])for(const e of[-1,0,1])I.tube([[x,y-.9,z+e*r*.52,r*.2],[x+d*.18,y-.9,z+e*r*.52,r*.17]],8,M.DARK,'#2a1a12',1,1)};
  [[6,1],[7,1],[8,1],[9,1],[10,1],[11,1]].forEach(([c])=>{const a=H.BH[c-1],b=H.BH[c],L=b-a,m=(a+b)/2,hw=half(m,4.5),n=c===11?4:5,g=Math.min(5.1,(hw*2-2.2)/n);if(c===6){for(let i=0;i<5;i++)cyl(m-1.9,m+1.9,4.4,(i-2)*g,2.3,'#3c3a36');return}for(let i=0;i<n;i++)cyl(m-3.05,m+3.05,4.4,(i-(n-1)/2)*g,2.4,'#3c3a36');I.tube([[m,6.8,0,2],[m,11,0,1.8]],10,M.STEEL,'#4a4640',1.6);for(const x of[a+.7,b-2.1])for(const s of[1,-1]){const h=half(x,5)-.6;I.box(x,x+1.4,1.5,6.5+R()*2,s>0?3.5:-h,s>0?h:-3.5,M.DARK,'#15130f','b')}});
  // the two great reciprocating engines, four cylinders each, and the turbine behind them
  for(const s of[1,-1]){const z=s*4.3;for(let i=0;i<4;i++){const x=H.BH[4]+4+i*4.4,r=[1.25,1.05,.75,1.25][i];I.tube([[x,9.2,z,r+.35],[x,11.9,z,r+.35],[x,12.1,z,r]],14,M.STEEL,'#4d5a50',1,1);for(const e of[-1,1])for(const f of[-1,1])I.tube([[x+e*1.7,1.6,z+f*1.7,.3],[x+e*.9,9.2,z+f*.95,.24]],6,M.STEEL,'#5f6660');I.tube([[x,3.1,z,.22],[x+.2*Math.sin(i*2),9.2,z,.2]],8,M.BRASS,'#b8b6ac');I.tube([[x-.3,3.1,z,1.1],[x+.3,3.1,z,1.1]],12,M.STEEL,'#8c8d86',1,1)}I.tube([[H.BH[4]+1.2,3.1,z,.42],[H.BH[5]-1.5,3.1,z,.42]],9,M.BRASS,'#a4a398');I.box(H.BH[4]+1.5,H.BH[5]-1.5,1.5,1.95,z-2.4,z+2.4,M.STEEL,'#4a4e48','b');I.tube([[H.BH[4],3.6,s*6,.35],[-104,4,s*6,.35]],8,M.STEEL,'#8c8d86')}
  I.tube([[H.BH[3]+3,4.6,0,1.6],[H.BH[3]+5,4.6,0,2.3],[H.BH[4]-5,4.6,0,2.9],[H.BH[4]-3,4.6,0,1.8]],16,M.STEEL,'#5b6a5e',1,1);for(const s of[1,-1]){I.box(H.BH[3]+4,H.BH[4]-4,1.6,6.4,s*8-1.8,s*8+1.8,M.STEEL,'#4f5c54','b');I.box(H.BH[2]+3,H.BH[2]+6.5,1.6,4.4,s*4-1.2,s*4+1.2,M.STEEL,'#59655f','b');I.tube([[H.BH[2]+8,3,s*4,1.4],[H.BH[2]+10,3,s*4,1.4]],14,M.BRASS,'#b0763a',1,1)}I.tube([[-104,3.6,0,.35],[H.BH[3]+3,4,0,.35]],8,M.STEEL,'#8c8d86');
  // cargo
  for(const[a,b]of[[H.BH[11]+1,H.BH[12]-1],[H.BH[12]+1,H.BH[13]-1],[H.BH[13]+1,H.BH[14]-1],[H.BH[0]+2,H.BH[1]-1],[H.BH[1]+1,H.BH[2]-1]])for(let i=0;i<34;i++){const w=.7+R()*1.5,x=a+R()*(b-a-w),lo=R()<.5?1.5:4.9,h=.6+R()*1.2,hw=Math.max(0,half(x,lo+.3)-w-.5),z=(R()*2-1)*hw;if(hw<.5)continue;I.box(x,x+w,lo,lo+h,z-w/2,z+w/2,M.WOOD,['#7a5c39','#8c6c45','#5e4a34','#6b6a5e'][R()*4|0],'b')}
  // grand staircase
  for(const[x]of[[44],[-20]])for(const y of[16.6,19.8,22.5,25.3])for(let i=0;i<11;i++){const Y=dk(x,y);for(const s of[1,-1])I.box(x-2.4+i*.3,x-2.1+i*.3,Y+i*.13,Y+i*.13+.13,s*2.4-1.3,s*2.4+1.3,M.WOOD,'#7a4a26','b');I.box(x+.9+i*.24,x+1.15+i*.24,Y+1.5+i*.12,Y+1.62+i*.12,-1.6,1.6,M.WOOD,'#8a5a30','b')}
  return{out:k,inn:I,boats,funs:funs.map(q=>merge(q)),masts:[fm,mm]}}
// a clinker-built lifeboat, 30 ft by 9, under its canvas cover
export function boatGeo(){useSpec({chunk:()=>0});const k=new Kit(),n=14,m=6,L=4.55;const sec=(t,s)=>{const u=Math.abs(t),b=1.35*Math.pow(Math.max(0,1-Math.pow(u,2.6)),.72),sh=.32*u*u,a=s*PI/2;return[t*L,-.9+(1-Math.cos(a))*1.0+sh*(s)+ (u>.85?(u-.85)*.8*(1-s):0),Math.sin(a)*b]};
  for(const d of[1,-1])for(let i=0;i<n;i++)for(let j=0;j<m;j++){const f=(i,j)=>{const p=sec(-1+2*i/n,j/m);return[p[0],p[1],p[2]*d]};k.face([f(i,j),f(i+1,j),f(i+1,j+1),f(i,j+1)],M.WHITE,'#efebe0',[[i,j],[i+1,j],[i+1,j+1],[i,j+1]])}
  for(let i=0;i<n;i++)for(const d of[1,-1]){const f=i=>sec(-1+2*i/n,1),a=f(i),b=f(i+1),r=i=>.34*(1-Math.pow(Math.abs(-1+2*i/n),3));k.face([[a[0],a[1],a[2]*d],[b[0],b[1],b[2]*d],[b[0],b[1]+r(i+1),0],[a[0],a[1]+r(i),0]],M.CANVAS,'#cfc8b4',[[i,0],[i+1,0],[i+1,1],[i,1]])}
  return merge(k)}
export function podGeo(){useSpec({chunk:()=>0});const k=new Kit();k.tube([[-4.4,.1],[-3.9,.8],[-2,1.15],[2.6,1.15],[4,.75],[4.6,.1]].map(([a,r])=>[a,0,0,r]),12,M.PLAIN,'#e0661c');k.box(-3,1,1,1.6,-.5,.5,M.PLAIN,'#d9540f');k.box(-2.9,.9,1.12,1.4,-.52,.52,M.DARK,'#101416');return merge(k)}
export function merge(k){const g=new Geo();for(const q of k.g){const s=g.p.length/3;for(const a of['p','n','u','c'])for(const v of q[a])g[a].push(v);for(const v of q.i)g.i.push(v+s)}return g}
