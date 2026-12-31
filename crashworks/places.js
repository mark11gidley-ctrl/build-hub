// More ground to drive on: a town, a mountain pass, a race circuit and a quarry. Each one is worked out here from a handful of numbers, the same way for the physics and the picture.
(self=>{
const{vn,h2,cl,ss,KIND,HN,HC,HO}=SITE_,L=(a,b,t)=>a+(b-a)*t,PI=Math.PI;
const G=HN*HN,gx=i=>HO+i*HC;
// a road: points joined by a smooth curve and cut into even steps
function road(pts,o={}){const n=pts.length,cl_=!!o.closed,P=i=>cl_?pts[(i+n)%n]:pts[cl(i,0,n-1)],raw=[];for(let i=0;i<(cl_?n:n-1);i++)for(let k=0;k<24;k++){const t=k/24,a=P(i-1),b=P(i),c=P(i+1),d=P(i+2),f=j=>{const m0=(c[j]-a[j])*.5,m1=(d[j]-b[j])*.5;return(2*t*t*t-3*t*t+1)*b[j]+(t*t*t-2*t*t+t)*m0+(3*t*t-2*t*t*t)*c[j]+(t*t*t-t*t)*m1};raw.push([f(0),f(1)])}raw.push(cl_?raw[0].slice():pts[n-1].slice());
 let T=0;const cum=[0];for(let i=1;i<raw.length;i++)cum.push(T+=Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));const N=Math.round(T/(o.step||5)),p=[];let j=0;for(let i=0;i<N+(cl_?0:1);i++){const s=T*i/N;while(j<cum.length-2&&cum[j+1]<s)j++;const t=(s-cum[j])/Math.max(1e-6,cum[j+1]-cum[j]);p.push([L(raw[j][0],raw[j+1][0],t),L(raw[j][1],raw[j+1][1],t)])}
 const at=i=>cl_?p[(i+p.length)%p.length]:p[cl(i,0,p.length-1)],d=p.map((_,i)=>{const a=at(i-1),b=at(i+1),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]});let k=p.map((_,i)=>{const a=d[cl_?(i-1+p.length)%p.length:Math.max(0,i-1)],b=d[cl_?(i+1)%p.length:Math.min(p.length-1,i+1)];return Math.atan2(a[0]*b[1]-a[1]*b[0],a[0]*b[0]+a[1]*b[1])/(2*T/N)});for(let q=0;q<3;q++)k=k.map((v,i)=>(k[cl_?(i-1+p.length)%p.length:Math.max(0,i-1)]+2*v+k[cl_?(i+1)%p.length:Math.min(p.length-1,i+1)])/4);
 return{p,d,k,len:T,step:T/N,w:5,surf:0,cut:12,sm:30,kind:'road',...o,closed:cl_}}
// even out the climb, then hold any stretch that has to be straight
function grade(r,base){let h=r.p.map(q=>base(q[0],q[1]));const n=h.length;for(let q=0;q<r.sm;q++)h=h.map((v,i)=>(h[r.closed?(i-1+n)%n:Math.max(0,i-1)]+2*v+h[r.closed?(i+1)%n:Math.min(n-1,i+1)])/4);const g=(r.maxG||.13)*r.step;for(let q=0;q<900;q++){let bad=0;for(let i=0;i<(r.closed?n:n-1);i++){const j=(i+1)%n,d=h[j]-h[i];if(Math.abs(d)>g){const e=(Math.abs(d)-g)*.5*Math.sign(d);h[i]+=e;h[j]-=e;bad=1}}if(!bad)break}r.h=h;r.b=r.k.map(k=>cl(-k*(r.bank||0),-(r.maxB||.09),r.maxB||.09));return r}
// paint the roads into the ground: how far each spot is from the nearest one, how high that road is, and which side of it
function stamp(S,roads){const rd=S.rd=new Float32Array(G).fill(1e9),ry=S.ry=new Float32Array(G),ro=S.ro=new Uint8Array(G),rs=S.rs=new Int16Array(G),raw=new Float32Array(G).fill(1e9);roads.forEach((r,ri)=>{const R=r.w+r.cut+3,n=r.p.length;for(let i=0;i<(r.closed?n:n-1);i++){const j=(i+1)%n,a=r.p[i],b=r.p[j],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,i0=Math.max(0,Math.ceil((Math.min(a[0],b[0])-R-HO)/HC)),i1=Math.min(HN-1,Math.floor((Math.max(a[0],b[0])+R-HO)/HC)),j0=Math.max(0,Math.ceil((Math.min(a[1],b[1])-R-HO)/HC)),j1=Math.min(HN-1,Math.floor((Math.max(a[1],b[1])+R-HO)/HC));for(let q=j0;q<=j1;q++)for(let e=i0;e<=i1;e++){const x=gx(e)-a[0],z=gx(q)-a[1],t=cl((x*dx+z*dz)/l2,0,1),X=x-dx*t,Z=z-dz*t,D=Math.hypot(X,Z)-r.w,K=q*HN+e;if(D<raw[K]){raw[K]=D;const s=(dx*z-dz*x)>0?1:-1;rd[K]=Math.max(0,D);ry[K]=L(r.h[i],r.h[j],t)+L(r.b[i],r.b[j],t)*s*Math.min(Math.hypot(X,Z),r.w+3);ro[K]=ri;rs[K]=i*s}}}})}
const Site=(id,o)=>{const S={id,HN,HC,HO,KIND,vn,B:[],C:[],P:[],roads:[],BALL:-1,PRESS:-1,PLANK:0,MAST:[],YARD:{ball:[0,9,0,1],press:[1e6,1e6]},LANE:{},WX:1e6,trees:[],bld:[],pads:[],...o};
 S.box=(n,x,y,z,h,q={})=>{S.B.push({n,x,y,z,h,...q})};S.cyl=(n,x,z,r,h,q={})=>{const g=S.h(x,z);S.C.push({n,x,z,r,g,y0:g-1,y1:g+h,...q})};S.loose=(n,x,z,q={})=>{const K=KIND[n];S.P.push({n,x,y:S.h(x,z)+K.h[1]+.004+(q.up||0),z,...q})};
 S.h=(x,z)=>{const H=S.hf_,u=cl((x-HO)/HC,0,HN-1.01),w=cl((z-HO)/HC,0,HN-1.01),i=u|0,j=w|0,a=u-i,b=w-j,k=j*HN+i;return(H[k]*(1-a)+H[k+1]*a)*(1-b)+(H[k+HN]*(1-a)+H[k+HN+1]*a)*b};
 S.near=(x,z)=>{const K=cl(Math.round((z-HO)/HC),0,HN-1)*HN+cl(Math.round((x-HO)/HC),0,HN-1);return[S.rd[K]+5,0]};S.pad=()=>false;
 S.lay=()=>{S.roads.forEach(r=>grade(r,S.base));
  // a side road meets the road it joins at that road's own height
  for(const r of S.roads){if(r.closed)continue;const n=r.p.length;for(const[e,d]of[[0,1],[n-1,-1]]){let b=14,H=null;for(const q of S.roads)if(q!=r)q.p.forEach((p,i)=>{const l=Math.hypot(p[0]-r.p[e][0],p[1]-r.p[e][1]);if(l<b){b=l;H=q.h[i]}});if(H==null)H=S.base(...r.p[e]);{const D=H-r.h[e],m=Math.min(n-1,14);for(let k=0;k<m;k++)r.h[e+d*k]+=D*(1-ss(0,1,k/m))}}}
  stamp(S,S.roads);const H=S.hf_=new Float32Array(G),M=S.hm_=new Uint8Array(G);for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const x=gx(i),z=gx(j),K=j*HN+i,d=S.rd[K],r=S.roads[S.ro[K]];let h=S.ground?S.ground(x,z):S.base(x,z),m=1;if(r&&d<r.cut+3){const w=(1-ss(1.6,r.cut,d))*(S.gap?S.gap(x,z):1);h=L(h,S.ry[K],w);if(d<.6&&w>.5)m=r.surf}H[K]=h;M[K]=m;const q=S.mat&&S.mat(x,z,m,d,h,K);if(q!=null)M[K]=q}
  if(S.rock)for(let j=1;j<HN-1;j++)for(let i=1;i<HN-1;i++){const K=j*HN+i;if(M[K]==1&&Math.hypot(H[K+1]-H[K-1],H[K+HN]-H[K-HN])>4*S.rock)M[K]=5}};
 S.terrain=(hf,hm)=>{hf.set(S.hf_);hm.set(S.hm_)};
 // crates that break need boards to turn into
 S.boards=()=>{S.PLANK=S.P.length;for(let i=0;i<32;i++)S.P.push({n:'plank',x:0,y:-50,z:0,on:false})};
 // woods: thick in patches, never on a road. The trunks nearest the roads are solid
 S.wood=(n,o={})=>{let s=o.seed||11;const R=()=>{s=(s*16807)%2147483647;return s/2147483647},l=[];for(let t=0;t<n*40&&l.length<n;t++){const x=(R()-.5)*1000,z=(R()-.5)*1000,K=Math.round((z-HO)/HC)*HN+Math.round((x-HO)/HC);if(S.rd[K]<(o.clear||5)||S.hm_[K]!=1||vn(x*.02+9,z*.02+(o.seed||0))<(o.thin??.42)||o.not&&o.not(x,z))continue;l.push([x,z,(o.size||1)*(1+R()*R()*2.0),(o.pine??.5)>vn(x*.012+40,z*.012)?1:0,S.rd[K]])}l.sort((a,b)=>a[4]-b[4]);S.trees.push(...l);l.slice(0,o.solid||160).forEach(q=>S.cyl('trunk',q[0],q[1],.10+.075*q[2],2.6*q[2]))};
 // guard rail wherever the ground falls away beside the road
 S.rails=(r,o={})=>{const off=r.w+(o.off||.9),n=r.p.length,th=o.th||.16,ok=o.want||(()=>1);
  for(const s of[-1,1]){const q=(i,e)=>{const p=r.p[i%n],d=r.d[i%n];return[p[0]-d[1]*s*e,p[1]+d[0]*s*e]};let u=null,run=[];const end=r.closed?n:n-1;
   const put=(u,v)=>{const l=Math.hypot(v[0]-u[0],v[1]-u[1]);if(l<.5)return;/* the box sits behind the face you see */const X=(u[0]+v[0])/2-(v[1]-u[1])/l*s*th,Z=(u[1]+v[1])/2+(v[0]-u[0])/l*s*th;S.box(o.n||'rail',X,(u[2]+v[2])/2+(o.y||.42),Z,[Math.hypot(l,v[2]-u[2])/2+.06,o.hh||.40,th],{yaw:Math.atan2(-(v[1]-u[1]),v[0]-u[0]),pitch:Math.atan2(v[2]-u[2],l),mu:o.mu??.28,s,soft:o.soft?-s:0})};
   const at=i=>{const p=q(i,off);return[p[0],p[1],S.h(p[0],p[1])]},fits=(a,m,b)=>m.every(c=>{const X=b[0]-a[0],Z=b[1]-a[1],l=Math.hypot(X,Z),t=((c[0]-a[0])*X+(c[1]-a[1])*Z)/l;return Math.abs((c[0]-a[0])*Z-(c[1]-a[1])*X)/l<.10&&Math.abs(c[2]-a[2]-(b[2]-a[2])*t/l)<.12});
   for(let i=0;i<=end;i++){const w=i<end&&ok(r,i%n,s,q(i,off+(o.look??11))),p=at(i);if(!u){if(w){u=p;run=[]}continue}/* one long piece where the road runs straight */if(w&&run.length<(o.run??5)&&fits(u,[...run,p],at(i+1))){run.push(p);continue}put(u,p);u=w?p:null;run=[]}}};
 return S};
Object.assign(KIND,{bin:{h:[.27,.48,.27],m:11,shp:1,kf:1.5,mu:.5},skip:{h:[.95,.62,.60],m:260,kf:1.3,mu:.45},bench:{h:[.85,.40,.28],m:46,kf:1.2,mu:.55},news:{h:[.24,.52,.22],m:34,mu:.5},table:{h:[.36,.37,.36],m:15,shp:1,mu:.5},pallet:{h:[.6,.07,.5],m:20,mu:.5},rock:{h:[.42,.34,.38],m:950,mu:.75},stone:{h:[.24,.18,.21],m:120,mu:.75},stack:{h:[.33,.52,.33],m:46,shp:1,kf:1.4,mu:.9},board:{h:[.04,.52,.42],m:7,mu:.5}});
const mk={};
// ---------------------------------------------------------------- town
mk.town=()=>{const AX=[-200,-120,-40,40,120,200],AZ=[-150,-75,0,75,150],HW=6.2,SW=3.2;
 // flat on the west side; from the middle avenue the streets climb in two steep steps
 const step=(x,a,b,h)=>{const t=cl((x-a)/(b-a),0,1),e=.10;return h*(t<e?t*t/(2*e):t>1-e?(1-e)-(1-t)*(1-t)/(2*e):t-e/2)/(1-e)};const hx=x=>step(x,49,111,10.5)+step(x,129,191,10.5);
 const S=Site('town',{name:'Hill town',blurb:'Streets, shops, alleys, and a hill steep enough to jump',home:{x:-150,z:2.9,yaw:0},look:{a:[.10,.135,.045],b:[.19,.195,.08],c:[.24,.21,.15],fog:'#c3c6c6',env:1.45}}),IN=(x,z,m=0)=>x>-212-m&&x<212+m&&z>-162-m&&z<162+m;
 S.base=(x,z)=>{const e=Math.max(-212-x,x-212,-162-z,z-162),t=hx(x)*(1-ss(0,130,x-212)),o=ss(20,150,e);return t*(1-o)+o*(13*vn(x*.010+2,z*.010+5)+4*vn(x*.031,z*.031)+hx(x)*.25)};
 const ring=road([[-330,0],[-335,-150],[-290,-255],[-140,-275],[0,-262],[150,-280],[300,-250],[355,-130],[345,0],[352,140],[300,250],[150,275],[0,262],[-150,275],[-290,250],[-335,150]],{closed:1,w:5,sm:60,cut:22,bank:1.1,maxB:.05,kind:'country'});
 S.roads=[ring];for(const[a,b]of[[[-206,0],[-331,0]],[[206,0],[346,0]],[[-40,-156],[-40,-268]],[[-40,156],[-40,265]]])S.roads.push(road([a,b],{w:5,sm:24,cut:16,kind:'country'}));
 S.mat=(x,z,m)=>IN(x,z,.5)?0:m;S.lay();{const H=S.hf_;for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const x=gx(i),z=gx(j);if(IN(x,z,3))H[j*HN+i]=hx(x)}}
 S.streets={AX,AZ,HW,SW,hx};
 let s=5;const R=()=>{s=(s*16807)%2147483647;return s/2147483647},pick=a=>a[R()*a.length|0];
 const ground=(x0,x1)=>Math.min(hx(x0),hx(x1));
 const bld=(x0,z0,x1,z1,fl,face,o={})=>{const g=ground(x0,x1),top=Math.max(hx(x0),hx(x1)),h=fl*3.3+1.1;S.bld.push({x0,z0,x1,z1,g:g-.3,y:top,h,fl,face,st:o.st??(R()*6|0),sd:R(),...o});S.box('bldg',(x0+x1)/2,(g-.5+top+h)/2,(z0+z1)/2,[(x1-x0)/2,(top+h-g+.5)/2,(z1-z0)/2],{mu:.55,hide:1})};
 S.walk=[];const SPEC={'1,1':'park','0,2':'lot','2,3':'gas','2,0':'plaza'};
 for(let a=0;a<5;a++)for(let b=0;b<4;b++){const X0=AX[a]+HW,X1=AX[a+1]-HW,Z0=AZ[b]+HW,Z1=AZ[b+1]-HW,hill=a>=3,sp=SPEC[a+','+b];
  // the pavement: one slab a block, tilted with the street on the hill
  if(!hill)S.box('walk',(X0+X1)/2,.0,(Z0+Z1)/2,[(X1-X0)/2,.13,(Z1-Z0)/2],{mu:.6});else{const q=[X0,X0+4,X0+9];const cut=[X0];for(let x=X0+2.2;x<X1-1;x+=2.2)cut.push(x);cut.push(X1);/* follow the curve at the top and the foot, straight between */const pts=[X0,49+(a-3)*80+3,49+(a-3)*80+7,111+(a-3)*80-7,111+(a-3)*80-3,X1];for(let i=0;i<pts.length-1;i++){const u=pts[i],v=pts[i+1],h0=hx(u),h1=hx(v),l=Math.hypot(v-u,h1-h0),p=Math.atan2(h1-h0,v-u);S.box('walk',(u+v)/2+Math.sin(p)*.0,(h0+h1)/2,(Z0+Z1)/2,[l/2,.13,(Z1-Z0)/2],{mu:.6,pitch:p})}}
  S.walk.push([X0,Z0,X1,Z1,hill?1:0,sp||'']);const x0=X0+SW,x1=X1-SW,z0=Z0+SW,z1=Z1-SW;
  if(sp){const w=[X0,Z0,X1,Z1];if(sp=='park'){for(let i=0;i<16;i++){const x=L(x0+3,x1-3,R()),z=L(z0+3,z1-3,R());if(Math.hypot(x-(x0+x1)/2,z-(z0+z1)/2)<9)continue;S.trees.push([x,z,1.3+R()*.8,0,0]);S.cyl('trunk',x,z,.16,3.4)}for(let i=0;i<6;i++)S.loose('bench',L(x0+6,x1-6,i/5),z0+1.4+(i%2)*(z1-z0-2.8),{up:.13});for(let i=0;i<4;i++)S.loose('bin',L(x0+11,x1-11,i/3),z0+1.2,{up:.13});S.cyl('stat',(x0+x1)/2,(z0+z1)/2,1.5,1.2)}
   if(sp=='plaza'){for(let i=0;i<12;i++)S.loose('table',L(x0+5,x1-5,(i%6)/5),L(z0+8,z1-14,i/6|0),{up:.13});for(let i=0;i<4;i++)S.loose('news',x0+2+i*.62,z1-1.5,{up:.13});S.cyl('stat',(x0+x1)/2,z1-10,2.2,.8);bld(x0,z0,x0+18,z0+6,2,'z+',{st:2});bld(x1-20,z0,x1,z0+6,3,'z+',{st:1})}
   if(sp=='lot'){for(let i=0;i<10;i++)S.loose('cone',x0+4+i*5.6,(z0+z1)/2,{up:.13});S.cyl('mast',x0+12,(z0+z1)/2+4,.12,8);S.cyl('mast',x1-12,(z0+z1)/2-4,.12,8);bld(x1-9,z1-7,x1,z1,1,'z-',{st:3})}
   if(sp=='gas'){bld(x1-20,z1-11,x1,z1,1,'z-',{st:3,shop:1});const cx=x0+20,cz=z0+17;S.canopy=[cx,cz];for(const u of[-7,7]){S.box('pump',cx+u,.75,cz,[.45,.75,1.2],{mu:.4});for(const q of[-1,1])S.cyl('leg',cx+u,cz+q*4.2,.16,4.6)}S.box('canopy',cx,5.0,cz,[11,.35,6.2],{hide:1});for(let i=0;i<3;i++)S.loose('drum',x1-23,z1-3-i*.7,{up:.13});for(let i=0;i<4;i++)S.loose('tire',x1-23.2,z1-6.2,{y:.13+.107+i*.211})}
   continue}
  // rows of buildings along the streets, with an alley through the middle of some blocks
  const tall=a==2?1:0,al=R()<.75&&!hill?L(x0+16,x1-20,R()):null;for(const side of[0,1]){let x=x0;while(x<x1-6){let w=9+R()*9;if(al&&x<al&&x+w>al-3)w=al-x;if(x1-x-w<8)w=x1-x;if(w>3){const fl=hill?2+(R()*3|0):tall?3+(R()*6|0):2+(R()*3|0),d=13+R()*3.5;side?bld(x,z1-d,x+w,z1,fl,'z+',{shop:R()<.75?1:0}):bld(x,z0,x+w,z0+d,fl,'z-',{shop:R()<.75?1:0})}x+=w;if(al&&Math.abs(x-al)<.01)x+=4.6}}
  if(al){const zc=(z0+z1)/2;(S.alleys||(S.alleys=[])).push([al+2.3,Z0]);S.loose('skip',al+1.2,zc-3,{yaw:PI/2,up:.13});S.loose('skip',al+1.2,zc+2,{yaw:PI/2,up:.13});for(let i=0;i<3;i++)S.loose('crate',al+3.7,zc-1+i*1.05,{up:.13});S.loose('crate',al+3.7,zc-.5,{up:1.14});S.loose('bin',al+.6,zc+5,{up:.13});S.loose('pallet',al+3.4,zc+4.6,{up:.13})}}
 // lamps, signals, hydrants and litter bins along the kerb
 S.sig=[];for(const x of AX)for(const z of AZ){if((x==-120||x==-40||x==40)&&(z==0||z==75||z==-75))for(const q of[-1,1]){S.cyl('signal',x+q*(HW+.7),z-q*(HW+.7),.09,5.6,{q});S.sig.push([x+q*(HW+.7),z-q*(HW+.7),q])}}
 for(const z of AZ)for(let x=-168;x<=170;x+=40)if(!AX.some(q=>Math.abs(q-x)<12))for(const q of[-1,1])if((x/40+z/75+q&1)==0||z==0)S.cyl('lamp',x,z+q*(HW+.6),.08,7.4,{q:-q});
 for(let i=0;i<18;i++){const z=pick(AZ),x=-180+R()*300,q=R()<.5?-1:1;if(AX.some(v=>Math.abs(v-x)<11)||Math.abs(x)>200||x>45)continue;i%3?S.loose(i%3==1?'bin':'news',x,z+q*(HW+1.1),{up:.13}):S.cyl('hydrant',x,z+q*(HW+.8),.14,.75)}
 // roadworks on the cross street
 for(let i=0;i<9;i++)S.loose('cone',-78+i*2.4,72.2-Math.min(i,3)*.0);for(let i=0;i<4;i++)S.loose('barrier',-74+i*3.1,77.6);S.loose('drum',-80.5,73.5);S.loose('sand',-80.5,76.8);S.loose('lego',-59,76.6);S.loose('pallet',-59.5,74.4);
 // trees in the pavement of the park street and round the edge
 for(const x of[-105,-90,-70,-55])for(const q of[-1,1]){S.trees.push([x,q*(HW+1.7),1.15,0,0]);S.cyl('trunk',x,q*(HW+1.7),.12,2.8)}
 S.wood(560,{seed:23,clear:6,thin:.40,pine:.35,solid:110,not:(x,z)=>IN(x,z,14)});S.boards();
 S.go=[['Main street',-190,2.9,0,'shops both sides, 400 m long'],['Foot of the hill',8,2.9,0,'one in six, twice. Hit the top fast'],['Top of the hill',198,-3,PI,'straight back down into town'],['Alleys',S.alleys[2][0],S.alleys[2][1]-9,-PI/2,'dumpsters, crates and a tight squeeze'],['Roadworks',-112,72.5,0,'cones, barriers, one lane shut'],['Ring road',-330,40,PI/2,'open country, 2 km round']];S.go[0][5]={x:-128,z:4.9,yaw:0};
 // standing on the pavement
 S.top=(x,z,h)=>{if(!IN(x,z))return h;for(const w of S.walk)if(x>w[0]&&x<w[2]&&z>w[1]&&z<w[3])return h+.13;return h};return S};
// ---------------------------------------------------------------- mountain pass
mk.pass=()=>{const S=Site('pass',{name:'Ridge pass',blurb:'Hairpins up a mountain, a bridge, and long drops',home:{x:60,z:387,yaw:PI},rock:.52,look:{a:[.085,.12,.045],b:[.17,.175,.075],c:[.23,.20,.15],r:[.23,.215,.195],fog:'#b9c2cc',far:1300}});
 const rav=(x,z)=>Math.exp(-(((x+66-(z+285)*.22)/17)**2))*(1-ss(-150,-60,z));
 S.base=(x,z)=>{const up=1-ss(-250,330,z+30*Math.sin(x*.008)),h=112*up;return h+up*(1-up)*4*(26*(vn(x*.0085+4,z*.0085)-.5)+10*(vn(x*.024,z*.024+7)-.5))+5*vn(x*.03+1,z*.03)+ss(330,500,z)*18*vn(x*.01,z*.01)+ss(-330,-470,z)*46*vn(x*.008+3,3)+ss(395,500,Math.abs(x))*20*vn(3,z*.01)};
 S.ground=(x,z)=>S.base(x,z)-34*rav(x,z);
 const r=road([[60,388],[-60,384],[-200,372],[-310,352],[-368,290],[-345,222],[-255,205],[-150,212],[-72,205],[-38,166],[-74,130],[-170,128],[-270,122],[-342,104],[-368,62],[-335,24],[-240,26],[-140,34],[-66,22],[-40,-18],[-78,-52],[-180,-58],[-282,-92],[-340,-160],[-325,-235],[-250,-280],[-165,-292],[-110,-292],[-66,-288],[-20,-284],[40,-272],[130,-288],[226,-268],[292,-196],[262,-108],[216,-40],[262,34],[338,86],[352,158],[284,196],[204,208],[176,262],[226,314],[262,356],[214,390],[140,392]],{closed:1,w:4.6,step:5,sm:140,cut:13,bank:2.2,maxB:.07});S.roads=[r];
 // the bridge: a straight run whose ends keep the road's own height
 grade(r,S.base);let i0=0,i1=0,b0=1e9,b1=1e9;r.p.forEach((q,i)=>{const d=Math.hypot(q[0]+96,q[1]+291),e=Math.hypot(q[0]+34,q[1]+285);if(d<b0){b0=d;i0=i}if(e<b1){b1=e;i1=i}});const A=r.p[i0],E=r.p[i1];S.gap=(x,z)=>{const dx=E[0]-A[0],dz=E[1]-A[1],l=Math.hypot(dx,dz),u=((x-A[0])*dx+(z-A[1])*dz)/l,v=Math.abs((-(x-A[0])*dz+(z-A[1])*dx)/l);return v>40?1:1-ss(0,3.5,u-1)*ss(0,3.5,l-1-u)};
 const g0=grade;for(let i=i0;i<=i1;i++){const t=(i-i0)/(i1-i0);r.p[i]=[L(A[0],E[0],t),L(A[1],E[1],t)]}
 const base=S.base;let hA,hE;S.lay=(o=>()=>{grade(r,base);hA=r.h[i0];hE=r.h[i1];const l=Math.hypot(E[0]-A[0],E[1]-A[1]),sl=(hE-hA)/l;for(let i=i0;i<=i1;i++){r.h[i]=L(hA,hE,(i-i0)/(i1-i0));r.b[i]=0}for(let q=1;q<7;q++)for(const[k,h,d]of[[i0-q,hA,-1],[i1+q,hE,1]]){const w=1-q/7;r.h[k]=L(r.h[k],h+sl*r.step*q*d,w);r.b[k]*=1-w}const keep=grade_;grade_=()=>{};o();grade_=keep})(S.lay);
 S.lay();const dx=E[0]-A[0],dz=E[1]-A[1],l=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx),pit=Math.atan2(hE-hA,l);S.bridge={A,E,hA,hE,l,yaw,pit,w:5.6};S.box('deck',(A[0]+E[0])/2+Math.sin(pit)*.3*Math.cos(yaw),(hA+hE)/2-.45,(A[1]+E[1])/2,[l/2/Math.cos(pit),.45,5.6],{yaw,pitch:pit,mu:.8});for(const s of[-1,1])S.box('parapet',(A[0]+E[0])/2-dz/l*s*5.35,(hA+hE)/2+.42,(A[1]+E[1])/2+dx/l*s*5.35,[l/2+1,.44,.18],{yaw,pitch:pit,mu:.35});
 S.top=(x,z,h)=>{const X=x-A[0],Z=z-A[1],u=(X*dx+Z*dz)/l,v=Math.abs(X*dz-Z*dx)/l;return u>0&&u<l&&v<5.6?Math.max(h,L(hA,hE,u/l)):h};
 S.rails(r,{want:(r,i,s,p)=>!(i>=i0-1&&i<=i1)&&S.h(p[0],p[1])<r.h[i]-2.2});
 // boulders that have come down on the road and beside it
 let q=3;const R=()=>{q=(q*16807)%2147483647;return q/2147483647};for(let i=0;i<26;i++){const k=R()*r.p.length|0,s=R()<.5?-1:1,o=r.w+(i<5?-1.6:1.0+R()*2.2),x=r.p[k][0]-r.d[k][1]*s*o,z=r.p[k][1]+r.d[k][0]*s*o;if(k>i0-3&&k<i1+3||Math.hypot(x-60,z-388)<60)continue;S.loose(i%3?'stone':'rock',x,z,{yaw:R()*6})}
 for(let i=0;i<5;i++)S.loose('cone',90+i*3,392.6);
 S.wood(1050,{seed:41,clear:4.5,thin:.33,pine:.92,size:1.15,solid:240});S.boards();
 const at=(k,o=0)=>{const n=r.p.length;k=(k+n)%n;return[r.p[k][0]+r.d[k][1]*o,r.p[k][1]-r.d[k][0]*o,Math.atan2(-r.d[k][1],r.d[k][0])]},nr=(x,z)=>{let b=0,m=1e9;r.p.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-z);if(d<m){m=d;b=i}});return b},go=(n,x,z,d)=>[n,...at(nr(x,z),0),d];S.home=(([x,z,yaw])=>({x,z,yaw}))(at(nr(60,388)));
 S.go=[go('Bottom of the climb',-60,384,'110 m of height to gain'),go('First hairpin',-150,212,'comes up fast'),go('The bridge',-180,-290,'62 m long over a ravine'),go('Summit',40,-272,'all downhill from here'),go('Fast descent',262,-108,'long sweepers, no run-off')];return S};
let grade_=grade;{const g=grade;grade=(r,b)=>grade_==g?g(r,b):r}
// ---------------------------------------------------------------- circuit
mk.circuit=()=>{const S=Site('circuit',{name:'Race circuit',blurb:'3.4 km with banked turns, gravel traps and tire walls',home:{x:0,z:250,yaw:0},look:{a:[.09,.15,.04],b:[.16,.19,.065],c:[.22,.20,.13],fog:'#c3c6c6'}});
 S.base=(x,z)=>7*vn(x*.007+6,z*.007+2)+2.2*vn(x*.02,z*.02)-3.0+ss(420,510,Math.max(Math.abs(x),Math.abs(z)))*16*vn(x*.01,z*.01);
 const r=road([[-240,250],[-120,250],[0,250],[120,250],[240,248],[338,222],[384,150],[352,72],[268,52],[196,88],[118,112],[48,66],[62,-14],[148,-58],[268,-68],[358,-126],[372,-226],[296,-306],[176,-318],[92,-258],[22,-192],[-66,-200],[-128,-276],[-230,-322],[-338,-284],[-384,-186],[-338,-92],[-226,-58],[-160,14],[-214,86],[-318,104],[-392,164],[-352,238]],{closed:1,w:6.4,step:5,sm:160,cut:24,bank:5.2,maxB:.13,kind:'track'}),pit=road([[-250,250],[-190,262],[-130,270],[0,270],[110,270],[170,262],[228,250]],{w:4,sm:10,cut:8,kind:'pit'});S.roads=[r];S.pit=pit;
 grade(r,S.base);const n=r.p.length;const trap=new Uint8Array(n*2);for(let i=0;i<n;i++)if(Math.abs(r.k[i])>.0105){const o=r.k[i]>0?1:0;for(let q=-6;q<9;q++)trap[((i+q+n)%n)*2+o]=1}
 S.trap=trap;S.mat=(x,z,m,d,h,K)=>{if(z>243&&z<292&&x>-150&&x<150)return 0;if(m==1&&d>1.6&&d<15){const i=S.rs[K],k=Math.abs(i),s=i<0?1:0;if(trap[k*2+s])return 4}return m};
 // the paddock stands level with the main straight
 S.lay();{const H=S.hf_,h0=S.h(0,250);for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const x=gx(i),z=gx(j),w=(1-ss(150,190,Math.abs(x)))*ss(254,258,z)*(1-ss(296,320,z));if(w>0)H[j*HN+i]=L(H[j*HN+i],S.h(cl(x,-150,150),250),w)}}
 S.rails(r,{off:3.4,n:'armco',look:0,want:(r,i,s,p)=>!trap[i*2+(s>0?0:1)]&&!(s>0&&Math.abs(r.p[i][0])<175&&r.p[i][1]>240)&&!trap[((i+1)%n)*2+(s>0?0:1)]});
 S.rails(r,{off:16.2,n:'tirewall',look:0,run:0,soft:1,y:.62,hh:.66,th:.5,mu:.75,want:(r,i,s,p)=>trap[i*2+(s>0?0:1)]});
 for(let x=-140;x<140;x+=10)S.box('pitwall',x+5,S.h(x+5,262)+.5,262,[5,.5,.18],{mu:.4});
 S.pitb=[0,284,110,7];S.box('bldg',0,S.h(0,284)+4,284,[110,4.2,7],{hide:1});S.stand_=[[-60,232,70],[90,232,60]].map(([x,z,w])=>{S.box('bldg',x,S.h(x,z-6)+3,z-6,[w/2,4,6],{hide:1});return[x,z-6,w]});
 for(const s of[-1,1])S.cyl('gantry',-20,250+s*8.6,.22,7);
 for(let i=0;i<7;i++)for(let l=0;l<2;l++)S.loose('stack',196+i*.9-3,97.5+ (l?.72:0)+i*.12);for(let i=0;i<6;i++)S.loose('stack',62-10.2,-2-i*.75);
 r.k.forEach((k,i)=>{const p=(i+20)%n;if(Math.abs(r.k[p])>.0105&&Math.abs(r.k[(p-1+n)%n])<=.0105&&S.P.length<34)for(const q of[0,1]){const j=(i+q*10)%n,s=r.k[p]>0?-1:1,o=r.w+1.8;S.loose('board',r.p[j][0]-r.d[j][1]*s*o,r.p[j][1]+r.d[j][0]*s*o,{yaw:Math.atan2(-r.d[j][1],r.d[j][0])})}});
 for(let i=0;i<8;i++)S.loose('tire',-40-(i>>2)*.7,276.2,{y:S.h(-40,276)+.107+(i%4)*.211});for(let i=0;i<4;i++)S.loose('drum',-30+i*.66,276.2);
 S.wood(640,{seed:67,clear:26,thin:.46,pine:.4,solid:70,not:(x,z)=>z>225&&z<330&&Math.abs(x)<200});S.boards();
 const at=k=>[r.p[(k+n)%n][0],r.p[(k+n)%n][1],Math.atan2(-r.d[(k+n)%n][1],r.d[(k+n)%n][0])],nr=(x,z)=>{let b=0,m=1e9;r.p.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-z);if(d<m){m=d;b=i}});return b},go=(q,x,z,d)=>[q,...at(nr(x,z)),d];
 S.go=[go('Start line',-30,250,'main straight, 450 m'),go('The esses',268,52,'quick left and right'),go('Back straight',148,-58,'then a long banked right'),go('Tire wall',300,238,'first turn, gravel trap behind it'),go('Last turn',-318,104,'opens onto the straight')];return S};
// ---------------------------------------------------------------- quarry
mk.quarry=()=>{const S=Site('quarry',{name:'Quarry',blurb:'Dirt roads, jumps, rocks, sand and hill climbs',home:{x:-20,z:282,yaw:0},rock:.75,look:{a:[.135,.135,.052],b:[.225,.195,.085],c:[.30,.235,.135],r:[.27,.225,.18],dirt:[.215,.140,.088],fog:'#cdbfa8',far:1200}});
 const ell=(x,z)=>Math.hypot((x-70)/1.25,z+110)+9*(vn(x*.025,z*.025)-.5);
 // four benches down to the floor
 const pit=(x,z)=>{const e=ell(x,z);let h=0;for(const q of[214,184,154,124])h-=10*(1-ss(q-5,q+2,e));return h};
 // heaps with faces of 18, 24, 30 and 36 degrees to climb
 const CL=[[-400,18],[-352,24],[-304,30],[-256,36]];const climb=(x,z)=>{let h=0;for(const[c,a]of CL){const w=1-ss(17,22,Math.abs(x-c)),t=Math.tan(a/57.3),top=20,l=top/t,q=60-z,y=cl(q<5?q<-5?0:t*(q+5)*(q+5)/20:q*t,0,top)*(1-ss(0,46,60-l-34-z));h=Math.max(h,w*y)}return h};
 // dirt jumps in a row: up, flat, down
 const J=[[40,1.3],[95,1.8],[160,2.4],[235,3.1]];const jump=(x,z)=>{const w=1-ss(6,9.5,Math.abs(z-282));if(w<=0)return 0;let h=0;for(const[c,q]of J){const u=x-c;h+=q*Math.min(ss(-5.6*q,0,u),1-ss(4.5*q,4.5*q+7*q,u))}return h*w};
 const whoop=(x,z)=>{const w=(1-ss(5,8,Math.abs(z-330)))*ss(-250,-230,x)*(1-ss(-70,-50,x));return w>0?w*.36*(1-Math.cos((x+240)*2*PI/8.5)):0};
 const dune=(x,z)=>ss(352,392,z)*(9*vn(x*.016,z*.03+3)+3.2*vn(x*.05,z*.06));
 S.base=(x,z)=>{const far=ss(410,505,Math.max(Math.abs(x),-z));return pit(x,z)+climb(x,z)+dune(x,z)+(1-ss(-220,-190,-ell(x,z)))*2.4*vn(x*.018+2,z*.018)*(1-ss(262,272,z)*(1-ss(340,350,z)))+far*24*vn(x*.011,z*.011)};S.ground=(x,z)=>S.base(x,z)+jump(x,z)+whoop(x,z);
 // the haul road: in from the gate, then round and round to the floor
 const sp=[];for(let i=0;i<=30;i++){const t=i/30,a=2.35+t*2*PI*1.55,r=L(222,72,t);sp.push([70+Math.cos(a)*r*1.25,-110+Math.sin(a)*r])}
 const haul=road([[-60,262],[-120,220],[-170,150],...sp],{w:6.5,step:5,sm:60,cut:9,surf:2,kind:'dirt'}),lp=road([[-440,250],[-300,246],[-180,252],[-60,262],[90,250],[250,238],[380,200],[440,110],[436,-40],[420,-200],[380,-330],[240,-400],[40,-410],[-160,-398],[-300,-340],[-250,-220],[-232,-90],[-226,20],[-250,95],[-330,120],[-430,150],[-470,200]],{closed:1,w:4.5,step:5,sm:26,cut:9,surf:2,kind:'dirt'});S.roads=[haul,lp];
 S.mat=(x,z,m,d,h)=>{if(m==2)return 2;if(Math.abs(z-282)<9&&x>-60&&x<330)return 2;if(Math.abs(z-330)<8&&x>-260&&x<-40)return 2;if(z>352+9*vn(x*.03,5))return 4;if(z<62&&z>-80&&CL.some(c=>Math.abs(x-c[0])<19))return 2;if(ell(x,z)<118)return 2;return x<-70+12*vn(z*.05,1)&&z>150+14*vn(x*.03,2)&&z<228+10*vn(x*.04,7)?4:1};
 S.lay();S.CL=CL;
 let q=9;const R=()=>{q=(q*16807)%2147483647;return q/2147483647};
 // the rock garden: boulders half in the ground, set close enough that every wheel has to find its own way
 S.rocks=[];const rk=(x,z,a,sink)=>{const h=[a*(.8+.5*R()),a*(.62+.4*R()),a*(.7+.5*R())],y=S.h(x,z)+h[1]*sink,yaw=R()*6.3,pitch=(R()-.5)*.5;S.box('boulder',x,y,z,h,{yaw,pitch,mu:.8,hide:1});S.rocks.push([x,y,z,h,yaw,pitch,R()])};
 for(let i=0;i<84;i++){const x=-20+(i%14)*2.6+(R()-.5)*1.4,z=-112+((i/14|0)-2.5)*2.5+(R()-.5)*1.2;rk(x,z,.45+R()*.55,-.25+R()*.35)}
 for(let i=0;i<30;i++){const a=R()*6.28,e=[118,148,178,208][i%4]-7;rk(70+Math.cos(a)*e*1.25,-110+Math.sin(a)*e,1+R()*1.5,.5)}
 for(let i=0;i<46;i++){const x=(R()-.5)*940,z=(R()-.5)*940,K=Math.round((z-HO)/HC)*HN+Math.round((x-HO)/HC);if(S.rd[K]<4||S.hm_[K]!=1)continue;rk(x,z,.6+R()*1.4,.35)}
 for(let i=0;i<14;i++)S.loose(i%3?'stone':'rock',110+(i%5)*2.3+R(),-60+(i/5|0)*2.6+R(),{yaw:R()*6});
 // site clutter by the gate
 for(let i=0;i<6;i++)S.loose(i%3==1?'sand':'drum',-96+i*.66,276);for(let i=0;i<4;i++)S.loose('pallet',-90+i*1.5,279);for(let l=0;l<2;l++)for(let i=0;i<3-l;i++)S.loose('crate',-84+i*1.05+l*.5,276.5,{up:l*1.001});for(let i=0;i<4;i++)S.loose('barrier',-112+i*3.1,270);for(let i=0;i<4;i++)S.loose('lego',-120+i*1.25,288);for(let i=0;i<8;i++)S.loose('tire',-100-(i>>2)*.68,279.4,{y:S.h(-100,279.4)+.107+(i%4)*.211});
 S.huts=[[-140,292,6,2.6,0],[-154,292,6,2.6,1],[-147,300,3,2.6,2]];for(const[x,z,w]of S.huts)S.box('bldg',x,S.h(x,z)+1.3,z,[w,1.5,1.25],{hide:1});for(const[x,z]of[[-130,270],[-60,292],[40,-60],[110,-130]])S.cyl('mast',x,z,.13,9);
 S.wood(130,{seed:91,clear:8,thin:.50,pine:.15,size:.62,solid:60,not:(x,z)=>ell(x,z)<235||z>255||x<-225&&z>-90&&z<70});S.boards();
 S.go=[['Dirt jumps',-52,282,0,'four, each bigger than the last'],['Whoops',-262,330,0,'20 bumps in a row'],['Hill climbs',-400,92,PI/2,'18, 24, 30 and 36 degrees'],['Rock garden',-34,-112,0,'pick a line, go slow'],['Haul road',-100,236,2.3,'down to the pit floor'],['Dunes',-20,346,-PI/2,'soft sand, keep your speed']];return S};
const make={};self.PLACES=['proving','town','pass','circuit','quarry'];
// built the first time somebody goes there
const use=SITE.use;SITE.use=function(id){if(!SITES[id]&&mk[id])SITES[id]=mk[id]();const u=this.use;use.call(this,id);this.use=u;return this};
self.PLACE_INFO={proving:['Proving ground','Crash lanes, skid pad, the yard and a hill road'],town:['Hill town','Streets, shops, alleys, and a hill steep enough to jump'],pass:['Ridge pass','Hairpins up a mountain, a bridge, and long drops'],circuit:['Race circuit','3.4 km with banked turns, gravel traps and tire walls'],quarry:['Quarry','Dirt roads, jumps, rocks, sand and hill climbs']};
})(typeof self=='undefined'?globalThis:self);
