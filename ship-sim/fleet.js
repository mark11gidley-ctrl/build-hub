'use strict';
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
  p.ev.set(p.iy(7.5)*p.W+p.ix(135),MAT.hatch);p.fill(28.5,1.5,42,6,C.ENGINE);p.fill(43.5,1.5,55,4.5,C.ENGINE);p.fill(6,7.5,124.5,9,C.CARGO);p.load={[C.CARGO]:.35};p.props=[[4,2],[5,3]];p.mast(104,27,9,.6);p.freight=VEH(8,123,7.5,4711);return p}},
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
  p.mast(15,8.2,29,.6,[[.5,9.6],[31,30,.7],[9,8.6],[21,8.3]]);p.mast(32,8.2,34,.7,[[16,28,.7],[46,30,.8],[25,8.2],[38,8.2]]);p.mast(47,8.5,31,.65,[[65,10.2],[33,28,.7],[41,8.2],[53,8.6]]);p.gm=1.05;return p}},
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
