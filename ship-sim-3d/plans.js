// The 2D game's own ship plans, unchanged: side profile, decks, bulkheads, machinery, paint. The 3D ships are built from these.
import{PACK,unpack}from'./plans2.js';import{PACK3,unpack3}from'./plans3.js';
export const K={FRAME:0,HULL:1,DECK:2,BULK:3,SUPER:4,WOOD:5,ROPE:6,ICE:7,DIAG:8,PRESS:9,MAST:10};
export const PUSH={liner:3.2,titanic:3.35,ore:1.76,destroyer:5.1,battle:3.1,tanker:4,tug:.39,ferry:1.4,boxes:4.5,carrier:5.7,paddle:.3,uboat:1.45,sub:3.6,trawler:.29,breaker:2.3};
export const C={ROOM:0,BOILER:1,ENGINE:2,CARGO:3,COAL:4,BALLAST:5,SOLID:6,FUNNEL:7,FOAM:8};
// m kg/m, s newtons it carries per metre of beam, d stretch before it tears, k stiffness (0 = rigid), l leak, r head of water it holds (m), rho
export const MAT={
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
export class Plan{
  constructor(o){Object.assign(this,{dx:1.5,beam:20,wl:6,style:'steel',str:1},o);this.W=Math.ceil(o.L/this.dx)+2;this.H=Math.ceil(o.top/this.dx)+1;this.t=new Int8Array(this.W*this.H).fill(-1);this.z=new Uint8Array(this.W*this.H);this.eh=new Map();this.ev=new Map();this.polys=[];this.masts=[];this.props=[];this.stays=[];this.paint=o.paint||{};}
  ix(x){return Math.round(x/this.dx)+1} iy(y){return Math.round(y/this.dx)}
  // zone 1 hull, 2 house, 3 funnel, 4 pressure hull, 5 ice
  poly(p,z,type=C.ROOM){this.polys.push({p,z});for(let j=0;j<this.H;j++)for(let i=0;i<this.W;i++){if(inPoly(p,(i-.5)*this.dx,(j+.5)*this.dx)){const k=j*this.W+i;if(this.t[k]<0||z===4){this.t[k]=type;this.z[k]=z}}}return this}
  fill(x0,y0,x1,y1,type){for(let j=this.iy(y0);j<this.iy(y1);j++)for(let i=this.ix(x0);i<this.ix(x1);i++){const k=j*this.W+i;if(i>=0&&i<this.W&&j>=0&&j<this.H&&this.t[k]>=0)this.t[k]=type}return this}
  deck(y,x0,x1,m){const j=this.iy(y);for(let i=this.ix(x0);i<this.ix(x1);i++)this.eh.set(j*this.W+i,m);return this}
  bulk(x,y0,y1,m){const i=this.ix(x);for(let j=this.iy(y0);j<this.iy(y1);j++)this.ev.set(j*this.W+i,m);return this}
  mast(x,y,h,w=.9,stay=[]){this.masts.push({x,y,h,w,stay});return this}
}
export function inPoly(p,x,y){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c}
const curve=(pts,n=10)=>{const o=[];for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;for(let k=0;k<n;k++){const t=k/n,u=t*t,v=u*t;o.push([0,1].map(d=>.5*(2*p1[d]+(p2[d]-p0[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*u+(3*p1[d]-p0[d]-3*p2[d]+p3[d])*v)))}}o.push(pts[pts.length-1]);return o};
const CORVINA={L:228,sheer:x=>19.5+(x>118?2.9*((x-118)/110)**2.3:1.35*((118-x)/118)**2.4),
  fun:[[94,1],[127,1],[160,1]],boats:[60,71.5,83,103,114.5,137,148.5,171],
  houses:[[55.5,87],[90,120],[123,153],[156,183]]};
function corvina(){const L=228,q=CORVINA,p=new Plan({name:'CORVINA',L,top:51,dx:1.5,beam:25.6,wl:10.2,str:.82,rivet:1,paint:{hull:'#1b1e22',boot:'#7c2b22',band:'#c9a24a',house:'#f0eada',fun:'#a87a3c',cap:'#15171a'}});
  // hull: long run aft under a counter stern, rudder below it, straight stem with a rounded forefoot
  const deck=[];for(let x=227.6;x>=0;x-=3.2)deck.push([x,q.sheer(x)]);deck.push([0,q.sheer(0)]);
  p.poly([[11.6,.2],[14,0],[214,0],...curve([[214,0],[219.5,.7],[223,3],[224.6,6.5],[225.6,11.5],[227.6,q.sheer(227.6)]],8),...deck,...curve([[0,q.sheer(0)],[-.2,18.4],[1.2,16.4],[5,13.6],[9.2,11.4],[11.6,9.6]],8)],1);
  p.poly(curve([[11.8,.7],[8.4,.5],[6.2,1.6],[5.4,4.4],[6.3,7.6],[8.6,9.4],[9.6,11.6],[11.8,11.8]],6).reverse(),1); // rudder
  p.poly([[27,19.2],[204,19.2],[204,21.6],[203.2,22.6],[28,22.6],[27,21.6]],2);p.poly([[40.5,22.4],[190.5,22.4],[190.5,24.8],[189.8,25.6],[41,25.6],[40.5,24.9]],2);
  for(const[a,b]of q.houses)p.poly([[a,25.4],[b,25.4],[b,28.3],[a,28.3]],2);
  p.poly([[169.5,28.1],[182,28.1],[182.6,31.3],[169.5,31.3]],2);
  for(const[x]of q.fun)p.poly([[x-3.45,28.1],[x+3.45,28.1],[x+1.75,48.6],[x-5.15,48.6]],3,C.FUNNEL);
  p.deck(1.5,14,219,MAT.tight);for(const y of[10.5,13.5,16.5])p.deck(y,0,228,MAT.deck);p.deck(7.5,6,54,MAT.deck);p.deck(7.5,174,226,MAT.deck);p.deck(4.5,186,224,MAT.deck);p.deck(19.5,0,228,{...MAT.deck,s:8.5e6,m:300});p.deck(22.5,27,204,{...MAT.house,m:120,s:2.2e6});p.deck(25.5,40,191,{...MAT.house,m:120,s:1.8e6});
  for(const x of[70.5,135])for(const y of[22.5,25.5,28.5])p.deck(y,x,x+1.5,MAT.joint);
  for(const x of[22.5,39,54,70.5,87,103.5,120,136.5,153,174,186,198,210])p.bulk(x,1.5,13.5,MAT.bulk);
  for(let x=33;x<220;x+=10.5)p.bulk(x,13.5,19.5,MAT.wall);for(let x=36;x<198;x+=12)p.bulk(x,19.5,22.5,MAT.wall);for(let x=48;x<184;x+=13.5)p.bulk(x,22.5,25.5,MAT.wall);
  p.fill(39,1.5,87,7.5,C.ENGINE);for(let x=87;x<174;x+=16.5){p.fill(x+3,1.5,x+13.5,6,C.BOILER);p.fill(x,1.5,x+1.5,9,C.COAL)}p.fill(186,1.5,210,7.5,C.CARGO);p.fill(24,1.5,37.5,7.5,C.CARGO);
  p.props=[[13.5,3.6],[31,4.2]];p.mast(205,21.4,33,.9,[[227,22.6],[184,25],[163,47]]);p.mast(33,22,31,.9,[[1,21],[52,25.6],[90,47]]);p.boats=q.boats.map(x=>[x,25.5]);p.vents=[[63,28.3,1.6],[79,28.3,2.2],[101.5,28.3,3],[106.5,28.3,2.4],[116,28.3,1.8],[121.6,28.3,2.8],[133.6,28.3,3.2],[139,28.3,2.2],[150,28.3,2.6],[153,28.3,3],[166.4,28.3,2.8]];p.guys=q.fun.map(([x])=>x);
  p.mach=[47,55];p.near=1;p.rust=.12;return p}
export const FLEET=[
{id:'liner',name:'SS Corvina',kind:'Ocean liner, 1909',note:'228 m, three funnels, four shafts. Bulkheads stop three decks above the waterline.',make:()=>corvina()},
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
  const L=192,p=new Plan({name:'IRONMASTER',L,top:44,dx:1.5,beam:29,wl:9.4,rivet:1,str:.8,paint:{hull:'#6f7a7c',boot:'#5a2622',band:'#6f7a7c',house:'#828d8e',fun:'#737e80',cap:'#1d2022',grey:1}});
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
// More ships, all invented. Plans are in metres, stern at x = 0.
const B_=MAT.bulk,D_=MAT.deck,T_=MAT.tight,H_=MAT.house,W_=MAT.wall;
const box_=(p,x0,y0,x1,y1,z=2,t=C.ROOM)=>p.poly([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z,t);
FLEET.push(
{id:'tanker',name:'MT Halcyon Drift',kind:'Oil tanker, 1973',note:'258 m, loaded deep behind a single skin. Hole a tank and she bleeds oil.',make(){
  const L=258,p=new Plan({name:'HALCYON DRIFT',L,top:46,dx:2,beam:42,wl:14.6,str:1.15,oil:1,load:{[C.CARGO]:1.28},paint:{hull:'#22282c',boot:'#8a3426',band:'#c9c3b2',house:'#ece7da',fun:'#23546b',cap:'#121416'}});
  p.poly([[8,4],[12,.6],[18,0],[244,0],[251,1.4],[254,6],[252,10],[256,20],[258,23.4],[246,22.2],[236,20],[24,20],[0,20.6],[1,14],[5,9]],1);
  box_(p,6,20,34,24);box_(p,8,24,32,28);box_(p,10,28,31,32);box_(p,14,32,31,36);p.poly([[8,28],[15,28],[14,41],[9,41]],3,C.FUNNEL);
  p.deck(2,8,40,T_);p.deck(2,232,252,T_);p.deck(20,0,240,{...D_,s:9e6,m:360});for(const y of[8,14])p.deck(y,0,40,D_);
  for(const x of[40,72,104,136,168,200,232])p.bulk(x,0,20,{...B_,r:26});for(const x of[14,244])p.bulk(x,2,20,B_);
  p.fill(18,2,38,8,C.ENGINE);for(let x=42;x<232;x+=32)p.fill(x-2,0,x+30,18,C.CARGO);p.props=[[7,4]];p.mast(238,22,12,.8);p.mast(26,36,8,.6);return p}},
{id:'ferry',name:'MV Saltmarsh',kind:'Car ferry, 1986',note:'138 m. One long open car deck. Water on it runs end to end.',make(){
  const L=138,p=new Plan({name:'SALTMARSH',L,top:38,dx:1.5,beam:23,wl:6,str:.85,paint:{hull:'#f0ede4',boot:'#1c4f7a',band:'#d1452f',house:'#f4f1e8',fun:'#d1452f',cap:'#16181a'}});
  p.poly([[4,2],[8,0],[122,0],[127,1.2],[130,4],[128,6],[134,12],[138,15.4],[130,15],[0,15],[0,8],[2,4.5]],1);
  box_(p,1.5,15,129,18);box_(p,4.5,18,126,21);box_(p,9,21,120,24);box_(p,96,24,114,27);p.poly([[24,24],[33,24],[32,33],[25,33]],3,C.FUNNEL);
  p.deck(1.5,6,128,T_);p.deck(7.5,0,132,{...D_,l:.004,m:280});p.deck(15,0,138,{...D_,s:7e6});p.deck(4.5,40,124,D_);for(const y of[18,21])p.deck(y,1,130,{...H_,m:120});
  for(const x of[12,27,42,57,72,87,102,117,126])p.bulk(x,1.5,7.5,B_);for(let x=15;x<126;x+=9)for(const y of[15,18,21])if(x<120||y<21)p.bulk(x,y,y+3,W_);
  p.ev.set(p.iy(7.5)*p.W+p.ix(135),MAT.hatch);p.fill(28.5,1.5,42,6,C.ENGINE);p.fill(43.5,1.5,55,4.5,C.ENGINE);p.fill(6,7.5,124.5,9,C.CARGO);p.load={[C.CARGO]:.35};p.props=[[4,2],[5,3]];p.mast(104,27,9,.6);return p}},
{id:'ferrycut',name:'Saltmarsh, cut across',kind:'Car ferry cross-section',note:'Let half a metre of water onto the car deck and see how fast she goes over.',make(){
  const L=24,p=new Plan({name:'',L,top:28,dx:.75,beam:20,wl:6,bal:.9,paint:{hull:'#f0ede4',boot:'#1c4f7a',band:'#d1452f',house:'#f4f1e8',fun:'#d1452f',cap:'#16181a',cross:1}});
  p.poly([[3,.6],[6,0],[18,0],[21,.6],[23.4,2.6],[24,5],[24,15],[0,15],[0,5],[.6,2.6]],1);box_(p,.75,15,23.25,18);box_(p,1.5,18,22.5,21);box_(p,3,21,21,24);p.deck(1.5,0,24,T_);p.deck(7.5,0,24,{...D_,l:0,m:280});p.deck(15,0,24,{...D_,s:7e6});p.deck(18,0,24,H_);p.deck(21,0,24,H_);p.deck(4.5,0,24,D_);
  p.bulk(4.5,1.5,7.5,B_);p.bulk(19.5,1.5,7.5,B_);for(const x of[7.5,16.5])for(const y of[15,18,21])p.bulk(x,y,y+3,W_);p.fill(6,1.5,18,4.5,C.ENGINE);return p}},
{id:'boxes',name:'MV Long Errand',kind:'Container ship, 2009',note:'276 m with the boxes stacked high. Bad weather takes them off her.',make(){
  const L=276,p=new Plan({name:'LONG ERRAND',L,top:52,dx:2.25,beam:36,wl:12.4,str:1.1,paint:{hull:'#1e4a63',boot:'#86302a',band:'#1e4a63',house:'#eeeae0',fun:'#e0a23a',cap:'#15181b',boxes:1}});
  p.poly([[8,4],[13,.8],[20,0],[250,0],[262,1.2],[268,4],[266,8],[270,16],[276,24.7],[262,24.7],[258,20.2],[0,20.2],[1,14],[5,9]],1);
  box_(p,54,20.2,67.5,42.75);box_(p,56.25,42.75,69.75,45);p.poly([[42.75,20.2],[49.5,20.2],[49.5,42.75],[42.75,42.75]],3,C.FUNNEL);
  p.deck(2.25,8,266,T_);p.deck(20.25,0,262,{...D_,s:9e6,m:340});for(let y=24.75;y<42;y+=4.5)p.deck(y,54,68,{...H_,m:110});p.deck(11.25,0,72,D_);
  for(const x of[13.5,40.5,72,108,144,180,216,252])p.bulk(x,2.25,20.25,{...B_,r:26});p.fill(45,2.25,67.5,9,C.ENGINE);
  // stacks: light boxes on weak twist-locks
  const S_={t:3,k:K.SUPER,m:70,s:1.1e6,d:.05,l:.05,r:3,rho:7850},J_={...MAT.joint,k:K.SUPER,s:.42e6,d:.08,m:40};
  for(const[a,b,h]of[[4.5,36,3],[78.75,240.75,4]])for(let x=a;x<b-1;x+=13.5){const n=h-(x>225?1:0);box_(p,x,20.25,x+11.25,20.25+n*4.5,2,C.CARGO);for(let k=0;k<=n;k++)p.deck(20.25+k*4.5,x,x+11.25,k&&k<n?S_:k?S_:J_);p.bulk(x+4.5,20.25,20.25+n*4.5,S_)}
  for(let x=74.25;x<250;x+=36)p.fill(x+2,2.25,x+31.5,15.75,C.CARGO);p.load={[C.CARGO]:.5};p.props=[[7,4]];p.mast(261,24.7,10,.7);return p}},
{id:'carrier',name:'HMS Broadwing',kind:'Aircraft carrier, 1944',note:'228 m. Thin flight deck over a tall hangar full of fuel and planes.',make(){
  const L=228,p=new Plan({name:'BROADWING',pennant:'R61',L,top:46,dx:1.5,beam:28,wl:8.4,rivet:1,ammo:1,str:1,guns:[[8,19,'g127'],[218,19,'g127']],paint:{hull:'#77858b',boot:'#5a2622',band:'#77858b',house:'#83929a',fun:'#77858b',cap:'#24282a',grey:1}});
  p.poly([[8,2.6],[12,.8],[18,0],[204,0],[212,1.4],[216,5],[222,12],[228,19.5],[0,19.5],[1,13],[4,7]],1);
  box_(p,126,19.5,148.5,24);box_(p,129,24,145.5,27);box_(p,136.5,27,144,30);p.poly([[127.5,27],[134,27],[133,36],[128.5,36]],3,C.FUNNEL);
  p.deck(1.5,10,214,T_);p.deck(4.5,6,216,D_);p.deck(7.5,3,220,{...D_,t:38});p.deck(10.5,2,222,D_);p.deck(19.5,0,228,{...D_,s:8e6,m:300,t:25});
  for(const x of[21,39,57,75,93,111,129,147,165,183,201])p.bulk(x,1.5,10.5,B_);for(const x of[24,72,120,168,204])p.bulk(x,10.5,19.5,{...W_,s:2.4e6,l:.02});
  for(const x of[40,94])p.fill(x,1.5,x+16,6,C.ENGINE);for(const x of[60,76,112,130])p.fill(x,1.5,x+13,6,C.BOILER);p.fill(24,1.5,37.5,6,C.CARGO);p.fill(168,1.5,181.5,6,C.CARGO);p.fill(28,10.5,196,12,C.CARGO);p.props=[[8,3],[9,4]];p.mast(140,30,13,.8);return p}},
{id:'clipper',name:'Swift Petrel',kind:'Clipper, 1869',note:'66 m of iron frames and timber under three tall masts.',make(){
  const L=66,p=new Plan({name:'SWIFT PETREL',L,top:14,dx:.75,beam:11,wl:5.6,style:'wood',str:.75,paint:{hull:'#1f2422',boot:'#8c6a3c',band:'#d8b25a',house:'#8a6a44',wood:1}});
  p.poly([[3.5,1.4],[6,.2],[54,0],[58,1.4],[61,5],[66,10.4],[56,8.8],[40,8.2],[14,8.3],[0,9.8],[1.6,5]],1);p.poly([[14,8.2],[21,8.2],[21,10.2],[14,10.2]],2);p.poly([[40,8.1],[46,8.1],[46,10],[40,10]],2);
  p.deck(.75,4,58,MAT.plank);p.deck(5.25,1,62,MAT.plank);p.deck(8.25,0,60,MAT.plank);for(const x of[9,30,55.5])p.bulk(x,.75,5.25,MAT.plank);p.fill(11,.75,52,3.75,C.CARGO);p.load={[C.CARGO]:1.1};
  p.mast(15,8.2,29,.6,[[.5,9.6],[31,30,.7],[9,8.6],[21,8.3]]);p.mast(32,8.2,34,.7,[[16,28,.7],[46,30,.8],[25,8.2],[38,8.2]]);p.mast(47,8.5,31,.65,[[65,10.2],[33,28,.7],[41,8.2],[53,8.6]]);return p}},
{id:'paddle',name:'Magnolia Rose',kind:'River steamer, 1878',note:'57 m of dry pine around a hot boiler. Burns like a match.',make(){
  const L=57,p=new Plan({name:'MAGNOLIA ROSE',L,top:22,dx:.75,beam:12,wl:1.9,style:'wood',str:.7,paint:{hull:'#efe9da',boot:'#7b2b22',band:'#b43a2c',house:'#f3eee2',fun:'#1b1b1c',cap:'#0f1011',wood:1}});
  p.poly([[1,.8],[3,0],[50,0],[54,.8],[57,3.8],[0,3.8]],1);box_(p,3,3.75,51,6.75);box_(p,4.5,6.75,48,9.75);box_(p,8,9.75,44.25,12);box_(p,33,12,38.25,14.25);p.poly([[39.75,12],[42,12],[42,20.5],[39.75,20.5]],3,C.FUNNEL);
  p.deck(1.5,0,56,MAT.plank);for(const y of[3.75,6.75,9.75])p.deck(y,0,57,MAT.plank);for(const x of[12,24,36])p.bulk(x,0,3.75,MAT.plank);for(let x=9;x<48;x+=4.5)for(const y of[3.75,6.75])if(x<45||y<6)p.bulk(x,y,y+3,MAT.plank);
  p.fill(36,3.75,43.5,6,C.BOILER);p.fill(6,3.75,12,5.25,C.ENGINE);p.props=[[1.5,1]];p.mast(52,3.8,8,.4);return p}},
{id:'uboat',name:'Grey Heron',kind:'Patrol submarine, 1941',note:'67 m. Small, riveted and old. Do not take her too deep.',make(){
  const L=67,p=new Plan({name:'GREY HERON',pennant:'P 74',L,top:15,dx:.75,beam:6,wl:5,rivet:1,str:.62,guns:[[45,7.4,'g127']],paint:{hull:'#4b565a',boot:'#33251f',band:'#4b565a',house:'#525e62',grey:1,sub:1}});
  p.poly([[0,3.2],[6,1.4],[14,.4],[22,0],[52,0],[59,1],[64,3],[67,6.2],[60,6.4],[8,6],[2,4.6]],1,C.BALLAST);p.poly([[10,1.1],[57,1.1],[57,5.6],[10,5.6]],4);p.poly([[34,6],[41,6],[40.5,10.5],[35,10.5]],2,C.BALLAST);
  p.deck(3,10,57,D_);for(const x of[18,27,36,45])p.bulk(x,1.1,5.6,{...B_,s:6e6,r:90});p.fill(18.5,1.1,26.5,3,C.ENGINE);p.fill(51,1.1,57,5.6,C.CARGO);p.props=[[1,3]];p.mast(38,10.5,3.5,.35);return p}},
{id:'breaker',name:'Polar Anvil',kind:'Icebreaker, 1981',note:'117 m with a bow like a fist. Ram something.',make(){
  const L=117,p=new Plan({name:'POLAR ANVIL',L,top:42,dx:1.5,beam:24,wl:8.6,str:1.9,paint:{hull:'#b3372a',boot:'#2a2320',band:'#f0ece0',house:'#f0ece0',fun:'#b3372a',cap:'#141617'}});
  p.poly([[5,3],[9,0],[88,0],[96,1.5],[107,8],[114,12],[117,16.2],[104,15],[0,15],[0,10],[2,6]],1);box_(p,24,15,84,18);box_(p,33,18,81,21);box_(p,54,21,79.5,24);box_(p,63,24,78,27);box_(p,66,27,76.5,30);p.poly([[37.5,21],[46.5,21],[45.5,31],[38.5,31]],3,C.FUNNEL);
  p.deck(1.5,4,98,{...T_,t:28,s:9e6});for(const y of[6,10.5])p.deck(y,0,112,D_);p.deck(15,0,117,{...D_,s:9e6});for(const y of[18,21,24])p.deck(y,24,84,H_);
  for(const x of[12,24,39,54,69,84,96])p.bulk(x,1.5,15,{...B_,r:40,s:6e6});for(let x=33;x<81;x+=9)for(const y of[15,18])p.bulk(x,y,y+3,W_);p.fill(25.5,1.5,39,6,C.ENGINE);p.fill(40.5,1.5,54,6,C.ENGINE);p.fill(55.5,1.5,69,6,C.ENGINE);p.props=[[5,2.5],[6,4]];p.mast(71,30,9,.8);p.mast(100,15,11,.7);return p}},
{id:'trawler',name:'Kittiwake',kind:'Fishing boat, 1968',note:'24 m and tough as boots, until a big sea comes aboard.',make(){
  const L=24,p=new Plan({name:'KITTIWAKE',L,top:13,dx:.5,beam:6.5,wl:2.6,str:.6,paint:{hull:'#2c5a7c',boot:'#8a2f22',band:'#f0ece0',house:'#f4f1e8',fun:'#e0a23a',cap:'#141617'}});
  p.poly([[1.4,1],[2.6,0],[19.5,0],[21.4,1],[24,5.6],[19.5,4.4],[14,3.6],[2,3.6],[0,4.2],[.4,2]],1);box_(p,3.5,3.5,10,6);box_(p,5,6,9,8);p.poly([[3.5,6],[4.5,6],[4.5,8.5],[3.5,8.5]],3,C.FUNNEL);
  p.deck(.5,1.4,21,T_);p.deck(3.5,0,22,D_);p.bulk(10,.5,3.5,B_);p.bulk(16.5,.5,3.5,B_);p.fill(4,.5,9,2.5,C.ENGINE);p.fill(10.5,.5,16,2,C.CARGO);p.props=[[1.2,1.2]];p.mast(15,3.7,8,.35,[[23.5,5.4],[9,8]]);p.mast(2.5,3.6,6,.3);p.dry=.12;return p}},
{id:'rig',name:'Gannet Deep',kind:'Drilling platform',note:'A deck on legs on two great floats. Take out a leg.',make(){
  const L=78,p=new Plan({name:'GANNET DEEP',L,top:72,dx:1.5,beam:60,wl:22.5,str:1.7,bal:.95,paint:{hull:'#d9a02c',boot:'#7a2a22',band:'#d9a02c',house:'#e8e2d2',fun:'#c0392b',cap:'#15181b'}});
  const h=[];for(const q of[[0,0,78,9],[7.5,9,18,34.5],[33,9,45,34.5],[60,9,70.5,34.5],[1.5,34.5,76.5,42]]){box_(p,...q,1);h.push(q)}box_(p,4.5,42,24,48);box_(p,60,42,73.5,46.5);
  for(const x of[9,18,33,45,60,69])p.bulk(x,0,9,{...B_,r:46});p.deck(4.5,0,78,{...D_,r:46});p.deck(9,0,78,{...D_,s:9e6,r:46,l:0});p.deck(34.5,0,78,{...D_,s:8e6});p.deck(42,0,78,{...D_,s:8e6});for(const y of[15,21,27])p.deck(y,0,78,{...D_,r:34});for(const x of[18,33,45,60])p.bulk(x,34.5,42,B_);p.deck(45,4,24,H_);p.fill(46.5,34.5,58.5,39,C.ENGINE);
  p.mast(39,42,30,2.4,[[14,48],[66,46]]);p.mast(68,46.5,14,.8,[[76,42]]);return p}}
);

for(const id in PACK){const[name,kind,note]=PACK[id].info,o={id,name,kind,note,make:()=>unpack(PACK[id],MAT)},i=FLEET.findIndex(f=>f.id===id);i<0?FLEET.push(o):FLEET[i]=o}
for(const id in PACK3){const[name,kind,note]=PACK3[id].info;FLEET.push({id,name,kind,note,make:()=>unpack3(PACK3[id],MAT)})}
