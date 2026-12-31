// The proving ground: ground heights, grip, roads and everything solid. Shared by the physics and the picture.
(self=>{
const HN=512,HC=2,HO=-512,cl=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const h2=(x,y)=>{let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)},vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return(h2(i,j)*(1-a)+h2(i+1,j)*a)*(1-b)+(h2(i,j+1)*(1-a)+h2(i+1,j+1)*a)*b};
// hill route: a closed loop south of the pads
const pts=[[-330,40],[-380,130],[-340,230],[-230,270],[-140,225],[-60,275],[40,330],[150,300],[190,215],[280,190],[350,240],[400,170],[380,70],[300,40]];
const loop=[];{const n=pts.length,P=i=>pts[(i+n)%n];for(let i=0;i<n;i++)for(let k=0;k<16;k++){const t=k/16,a=P(i-1),b=P(i),c=P(i+1),d=P(i+2),f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);loop.push([f(0),f(1)])}}
const base=(x,z)=>{const hill=ss(70,150,z)*(9*vn(x*.011+3,z*.011+8)+4.5*vn(x*.027,z*.027)-3)*1.0,out=Math.max(ss(430,510,Math.abs(x)),ss(330,470,-z),ss(400,500,z));return hill+out*(16*vn(x*.009,z*.009)+4)};
const RW=5.2;const near=(x,z)=>{let b=1e9,k=0;for(let i=0;i<loop.length;i++){const d=(loop[i][0]-x)**2+(loop[i][1]-z)**2;if(d<b){b=d;k=i}}return[Math.sqrt(b),k]};
let rh=loop.map(p=>base(p[0],p[1]));for(let q=0;q<14;q++)rh=rh.map((v,i)=>(rh[(i+rh.length-1)%rh.length]+v*2+rh[(i+1)%rh.length])/4);
const SKID=[-200,-20,45.72];
const pad=(x,z)=>(Math.abs(z)<9&&Math.abs(x)<440)||(x>-300&&x<330&&z<-9&&z>-300)||Math.hypot(x-SKID[0],z-SKID[1])<56;
function terrain(hf,hm){for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const x=HO+i*HC,z=HO+j*HC;let h=base(x,z),m=1;if(z>-340&&z<420){const[d,k]=near(x,z);const w=1-ss(RW+1.5,RW+16,d);h=h*(1-w)+rh[k]*w;if(d<RW)m=0}if(pad(x,z)){m=0;if(z<30)h=0}if(z<64&&z>-320&&Math.abs(x)<425)h=(m==0&&z>30)?h:h*ss(30,64,z);if(x>-120&&x<-20&&z>-296&&z<-272)m=3;hf[j*HN+i]=h;hm[j*HN+i]=m}}
// solid things: h = half sizes
const B=[],C=[];const box=(n,x,y,z,h,o={})=>{B.push({n,x,y,z,h,...o});return B.length-1},cyl=(n,x,z,r,y1,o={})=>{C.push({n,x,z,r,y1,y0:-1,...o});return C.length-1};
const LANE={wall:-40,offset:-75,pole:-110,car:-145,roll:-180,drop:-215,rough:-250},WX=200;
box('wall',WX+1.2,1.6,LANE.wall,[1.2,1.6,3.2],{cell:1});
box('wall',WX+1.2,.8,LANE.offset,[1.2,.8,2.2],{cell:1});// the car's path is moved sideways for the overlap
cyl('pole',WX,LANE.pole,.127,5);
box('ramp',WX-20,.43,LANE.roll+.95,[6,.2,.36],{pitch:.105,mu:.8});// one-sided corkscrew ramp
box('ramp',WX-14.2+.0,.50,LANE.roll+.95,[.2,.5,.36],{mu:.8,hide:1});
box('ramp',60,.42,LANE.rough-14,[7,.25,2.6],{pitch:.13,mu:.9});
for(let i=0;i<16;i++)box('bump',-60+i*1.6,.02,LANE.rough,[.11,.05,3],{mu:.9});
for(let i=0;i<5;i++)box('kerb',10+i*9,.06,LANE.rough+(i%2?1:-1)*.85,[.6,.06,.7],{mu:.9});
for(let i=0;i<9;i++)cyl('lamp',-290+i*60,13,.09,8);
const MAST=[[-88,-180],[8,-150],[186,-58],[186,-165]];for(const[x,z]of MAST)cyl('mast',x,z,.14,11);
box('hall',WX+26,5,-93,[14,5,66],{});
box('wall',452,1.2,0,[1,1.2,9]);box('wall',-452,1.2,0,[1,1.2,9]);
// the yard: a jump, a wrecking ball, a crusher, and loose things with weight of their own
const YARD={jump:[-150,-200],ball:[-60,11.2,-160,10.48,.4],press:[-15,-160],pile:[-5,-100],line:[-250,-60],lego:[-5,-232]};
{const[x,z]=YARD.jump;box('ramp',x+2.6,.071,z,[2.62,.15,2.1],{pitch:.085,mu:.9});box('ramp',x+5.2+4.42,1.09,z,[4.5,.15,2.1],{pitch:.19,mu:.9});box('ramp',x+13.6,.9,z,[.35,.95,2.0],{mu:.8,hide:1})}
{const[x,,z]=YARD.ball;for(const s of[-1,1])for(const q of[-1,1])cyl('leg',x+s*6.2,z+q*2.2,.16,11.4)}
{const[x,z]=YARD.press;for(const s of[-1,1])for(const q of[-1,1])box('post',x+s*3.35,2.1,z+q*1.75,[.16,2.1,.16],{mu:.3})}
const P=[],loose=(n,x,y,z,o={})=>{P.push({n,x,y,z,...o});return P.length-1};
// sizes and weights: a road cone, a steel drum, a pallet crate, a cast concrete block, a 3 m concrete barrier, a loose tire
const KIND={cone:{h:[.17,.36,.17],m:3.2,shp:1,mu:.7},drum:{h:[.29,.44,.29],m:18,shp:1,kf:1.6,mu:.5},sand:{h:[.29,.44,.29],m:320,shp:1,mu:.55},crate:{h:[.5,.5,.5],m:45,kf:1.4,mu:.45,brk:5.5},lego:{h:[.6,.3,.3],m:515,mu:.6},barrier:{h:[1.5,.42,.20],m:1250,mu:.6},tire:{h:[.32,.105,.32],m:9,shp:1,kf:1.5,mu:.9},plank:{h:[.5,.014,.06],m:1.1,mu:.5},ball:{h:[.40,.40,.40],m:2000,shp:2,mu:.4},press:{h:[2.95,.3,1.35],m:4000,kin:1,mu:.5}};
for(let i=0;i<10;i++)loose('cone',-150+i*16,.361,-85+(i%2?.8:-.8));for(let i=0;i<8;i++)loose('cone',6+i*4,.361,i<4?8.9:-8.9,{alt:1});
{const[x,z]=YARD.pile;for(let l=0;l<3;l++)for(let i=0;i<4;i++)loose('crate',x+(l%2)*.04,.501+l*1.001,z-1.56+i*1.04,{yaw:(l*7+i*3)%5*.012});for(let l=0;l<2;l++)for(let i=0;i<5-l;i++)loose(l==0&&i%3==1?'sand':'drum',x+1.3+(l?.02:0),.441+l*.881,z-1.26+l*.31+i*.63)}
{const[x,z]=YARD.line;for(let i=0;i<9;i++)loose('barrier',x-12.4+i*3.1,.421,z)}
{const[x,z]=YARD.lego;for(let l=0;l<2;l++)for(let i=0;i<4-l;i++)loose('lego',x,.301+l*.601,z-1.83+l*.61+i*1.22,{yaw:Math.PI/2})}
for(let c=0;c<5;c++)for(let l=0;l<4;l++)loose('tire',-105,.106+l*.211,-120-c*.68);
for(let i=0;i<4;i++)loose('drum',YARD.jump[0]+16.5,.441,YARD.jump[1]-1.3+i*.87);
const BALL=loose('ball',YARD.ball[0],YARD.ball[1]-YARD.ball[3],YARD.ball[2],{ax:YARD.ball[0],ay:YARD.ball[1],az:YARD.ball[2],L:YARD.ball[3]}),PRESS=loose('press',YARD.press[0],3.4,YARD.press[1]),PLANK=P.length;for(let i=0;i<32;i++)loose('plank',0,-50,0,{on:false});
// everything else goes by what is in SITE; places.js adds more grounds and SITE.use(name) swaps one for another
const proving={id:'proving',name:'Proving ground',P,KIND,YARD,BALL,PRESS,PLANK,MAST,HN,HC,HO,terrain,loop,rh,RW,B,C,LANE,WX,SKID,vn,base,pad,near,home:{x:-20,z:0,yaw:0},go:null};
self.SITES={proving};self.SITE={...proving,use(id){const s=SITES[id]||proving;for(const k of Object.keys(this))if(k!='use')delete this[k];return Object.assign(this,s)}};
self.SITE_={vn,h2,cl,ss,KIND,HN,HC,HO};
})(typeof self=='undefined'?globalThis:self);
