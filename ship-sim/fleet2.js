'use strict';
// Four more ships, all invented, each one lost in its own way: a gas carrier whose cargo freezes her steel, a car carrier whose
// cargo will not go out, a three-decker with a powder room, and a ship that sinks herself on purpose.
const circ_=(x,y,r,y0,n=22)=>{const h=Math.sqrt(Math.max(0,r*r-(y0-y)**2)),a0=Math.atan2(y0-y,h),o=[];for(let i=0;i<=n;i++){const a=a0+(Math.PI-2*a0)*i/n;o.push([x+Math.cos(a)*r,y+Math.sin(a)*r])}return o};
FLEET.push(
{id:'gasser',name:'MV Lantern Bay',kind:'Gas carrier, 1994',note:'288 m, four round tanks of gas at −162 °C. Let it out and it freezes her own steel until it cracks.',make(){
  const L=288,p=new Plan({name:'LANTERN BAY',L,top:66,dx:2.25,beam:46,wl:11.2,str:1.1,load:{[C.CARGO]:.3},paint:{hull:'#1f4f66',boot:'#8c3a2c',band:'#e9e4d6',house:'#efeade',fun:'#d9702b',cap:'#15181b'}});
  p.poly([[8,4],[13,.8],[20,0],[262,0],[273,1.4],[279,5],[277,10],[281,18],[288,27],[272,24.75],[0,24.75],[1,16],[5,10]],1);
  p.tanks=[84,126.5,169,211.5].map(x=>[x,20,19.4]);
  box_(p,20.25,24.75,45,33.75);box_(p,22.5,33.75,45,42.75);box_(p,27,42.75,47.25,47.25);p.poly([[11.25,24.75],[20.25,24.75],[19.4,52],[12,52]],3,C.FUNNEL);
  for(const[x,y,r]of p.tanks)p.poly(circ_(x,y,r,24.75),2,C.CARGO);
  p.deck(2.25,8,275,T_);p.deck(24.75,0,288,{...D_,s:9e6,m:340});for(let y=29.25;y<47;y+=4.5)p.deck(y,20,47,{...H_,m:110});p.deck(13.5,0,49,D_);
  for(const x of[13.5,49.5,63,105.75,148.5,191.25,234,258.75])p.bulk(x,2.25,24.75,{...B_,r:28});
  for(const[x,y,r]of p.tanks)for(let v=2.25;v<24;v+=2.25){const h=Math.sqrt(Math.max(0,r*r-(y-v-1.1)**2));if(h>3)p.fill(x-h,v,x+h,v+2.25,C.CARGO)}
  p.fill(18,2.25,47.25,11.25,C.ENGINE);p.props=[[7,4.2]];p.mast(37,47.25,11,.8);p.mast(266,25,13,.7);p.post=gasPaint;return p}},
{id:'cars',name:'MV Open Road',kind:'Car carrier, 2005',note:'200 m of parking garage. Tall, light and tender, and when the cars burn they keep on burning.',make(){
  const L=200,p=new Plan({name:'OPEN ROAD',L,top:52,dx:2,beam:32,wl:9,str:.95,load:{[C.CARGO]:.26},paint:{hull:'#e8e4d8',boot:'#2f5b46',band:'#2f5b46',house:'#e8e4d8',fun:'#2f5b46',cap:'#15181b'}});
  p.poly([[5,3.4],[9,.7],[14,0],[178,0],[187,1.4],[192,5],[190,9],[193,14],[198,21],[200,32],[0,32],[0,10],[2,6]],1);
  box_(p,166,32,188,36);p.poly([[14,32],[24,32],[23.4,42],[14.8,42]],3,C.FUNNEL);box_(p,26,32,34,34);
  const car={...D_,m:125,s:2.6e6,l:.05,t:8,r:6};p.deck(2,8,188,T_);p.deck(6,10,190,D_);p.deck(10,0,194,{...T_,s:6e6});for(const y of[14,18,22,26])p.deck(y,0,200,car);p.deck(30,0,200,{...car,l:.02});p.deck(32,0,200,{...D_,s:7e6,m:260});
  for(const x of[12,40,68,96,124,152,180])p.bulk(x,2,10,{...B_,r:24});for(const x of[62,122])p.bulk(x,10,30,{...W_,s:1.6e6,l:.04,m:90});p.bulk(178,10,30,W_);
  p.fill(14,2,38,8,C.ENGINE);for(let y=10;y<30;y+=4)p.fill(6,y,176,y+2,C.CARGO);p.props=[[5,3.6]];p.mast(176,36,9,.7);p.mast(120,32,7,.5);p.gm=1.0;p.garage=1;p.freight=[10,14,18,22,26].flatMap(y=>[0,2.05].flatMap(u=>VEH(5+u,175,y,y*131+u*77+5,0,['#c9493a','#e5dfd0','#3a6f9a','#d8a437','#5a7d57','#2d3236','#8f9494','#f0eee6','#6d2f33']).map(f=>[...f.slice(0,4),0,u])));p.post=carPaint;return p}},
{id:'oak',name:'HMS Sovereign Oak',kind:'Ship of the line, 1795',note:'62 m of oak, 100 guns on three decks, and 30 tonnes of powder under the waterline.',make(){
  const L=62,p=new Plan({name:'',L,top:22,dx:.75,beam:15.5,wl:6.8,style:'wood',ammo:1,str:1.15,load:{[C.CARGO]:1.2},paint:{hull:'#17181a',boot:'#7d5a35',band:'#c79a45',house:'#2a2118',wood:1,sail:[11]}});
  p.poly([[3,1.3],[5.5,.2],[49,0],[53,1.2],[56,4.4],[57.8,9],[59.8,14.2],[52,13.6],[40,12.8],[23,12.8],[22,15],[10,15.9],[1,17.4],[-.2,14],[1.2,8]],1);
  const O_={...MAT.wood,t:100,m:120,s:1.3e6,l:.012,r:9};for(const y of[1.5,4.5])p.deck(y,3,57,MAT.plank);for(const y of[7.5,9.75])p.deck(y,0,60,O_);p.deck(12.75,0,60,{...O_,s:1.1e6});for(const x of[8.25,14.25,44.25,50.25])p.bulk(x,1.5,4.5,MAT.plank);
  p.fill(15,1.5,44,3.75,C.CARGO);p.guns=[];for(const[y,a]of[[8.6,3],[10.9,3],[13.4,2]])for(let i=0;i<a;i++)p.guns.push([12+i*(a===3?17:26),y,'shot']);
  p.mast(10.5,15.5,25,.6,[[.6,17],[24,40,.6],[5,16.5],[17,15.2]]);p.mast(29,12.8,43,.8,[[12,30,.7],[46,38,.8],[21,13.4],[37,12.8]]);p.mast(48,13.4,36,.7,[[59.6,14],[31,34,.7],[41,12.9],[53,13.7]]);p.gm=1.25;p.dry=.10;p.post=oakPaint;return p}},
{id:'heavy',name:'MV Broad Shoulders',kind:'Heavy-lift ship, 2012',note:'210 m. Hold Dive to sink her deck 13 m under, float something over it, then hold Blow and carry it away.',make(){
  const L=210,p=new Plan({name:'BROAD SHOULDERS',L,top:60,dx:2,beam:56,wl:9,str:1.5,paint:{hull:'#b5482b',boot:'#33302c',band:'#efe9da',house:'#efe9da',fun:'#b5482b',cap:'#15181b'}});
  p.poly([[4,3],[8,.8],[13,0],[192,0],[200,1.6],[204,5],[203,10],[206,20],[210,30],[172,30],[172,14],[26,14],[26,32],[2,32],[2,14],[0,13],[1,7]],1);
  box_(p,174,30,202,34);box_(p,178,34,202,38);box_(p,184,38,204,42);p.poly([[173,30],[178,30],[177.6,45],[173.6,45]],3,C.FUNNEL);
  p.deck(2,6,200,T_);p.deck(14,0,206,{...D_,s:1.5e7,m:520,t:24,r:60,l:0});for(const y of[18,22,26,30])p.deck(y,172,210,{...D_,r:40});for(const y of[20,26])p.deck(y,2,26,{...D_,r:40});for(const y of[34,38])p.deck(y,174,204,H_);p.deck(8,168,206,{...D_,r:44});
  for(let x=14;x<172;x+=16)p.bulk(x,0,14,{...B_,r:60,s:6e6});p.bulk(172,0,30,{...B_,r:60,s:6e6});p.bulk(192,2,26,{...B_,r:44});p.bulk(14,14,32,{...B_,r:44});
  p.fill(14,0,172,14,C.BALLAST);p.fill(174,2,190,8,C.ENGINE);p.props=[[5,3.4],[9,4]];p.mast(194,42,10,.8);p.hl=14;p.gm=3;p.dry=.03;p.post=liftPaint;return p}}
);
Object.assign(PUSH,{gasser:4.6,cars:3.4,heavy:3});
const CREW2={gasser:26,cars:24,oak:130,heavy:24};
// ---- what each one looks like, inside and out
function gasPaint(k){const{o,g,p,box,line,disc,ring,grad,R}=k;for(const[x,y,r]of p.tanks){
    // inside: steel shell, a metre of insulation, the cold liquid and the vapor above it
    g.save();g.beginPath();g.arc(x,y,r,0,7);g.clip();box(g,x-r,y-r,2*r,2*r,'#c9ccc6');g.beginPath();g.arc(x,y,r-1.2,0,7);g.clip();box(g,x-r,y-r,2*r,2*r,'#5b7480');const lv=y+r*.72;grad(g,x-r,y-r,2*r,lv-y+r,[[0,'#bfe6ee'],[1,'#4f97ad']]);line(g,x-r,lv,x+r,lv,.3,'#eafcff');for(let i=0;i<60;i++)disc(g,x+(R()-.5)*2*r,y-r+R()*(lv-y+r),.08+R()*.16,'rgba(255,255,255,.55)');box(g,x-1.1,y-r,2.2,2*r,'#8d9794');line(g,x-1.1,y-r,x-1.1,y+r,.14,'#4a5552');line(g,x+1.1,y-r,x+1.1,y+r,.14,'#4a5552');g.restore();ring(g,x,y,r-.6,1.1,'#a9aca4');ring(g,x,y,r-1.2,.18,'#6b706b');
    // outside: a painted dome with plate seams, lit from above, stained where water runs off
    o.save();o.beginPath();o.rect(x-r-1,24.6,2*r+2,r+2);o.clip();const l=o.createRadialGradient(x+r*.25,y+r*.62,r*.05,x,y,r*1.02);l.addColorStop(0,'#fbf6e8');l.addColorStop(.45,'#e9e2cf');l.addColorStop(.8,'#b9b19c');l.addColorStop(1,'#7f796a');o.fillStyle=l;o.beginPath();o.arc(x,y,r+.6,0,7);o.fill();
    for(const u of[-.82,-.5,-.17,.17,.5,.82]){o.strokeStyle='rgba(60,50,35,.28)';o.lineWidth=.09;o.beginPath();o.ellipse(x,y,Math.abs(u)*r,r,0,0,7);o.stroke()}for(const v of[.45,.78])line(o,x-r,y+r*v,x+r,y+r*v,.09,'rgba(60,50,35,.28)');for(let i=0;i<26;i++){const X=x+(R()-.5)*1.8*r,q=1+R()*4;grad(o,X,25+R()*4,.1+R()*.25,q,[[0,'rgba(120,64,28,.4)'],[1,'rgba(120,64,28,0)']])}
    grad(o,x-r,24.7,2*r,2.6,[[0,'rgba(0,0,0,.45)'],[1,'rgba(0,0,0,0)']]);line(o,x-2.4,y+r-.1,x+2.4,y+r-.1,.5,'#7d8688');o.restore()}
  o.save();o.translate(149,14.2);o.scale(1,-1);o.font='700 9px "Barlow Condensed",sans-serif';o.textAlign='center';o.fillStyle='rgba(240,236,224,.92)';o.fillText('G A S',0,3);o.restore();
  for(let x=62;x<250;x+=2.4)line(o,x,24.3,x,24.7,.07,'rgba(0,0,0,.4)')}
function carPaint(k){const{o,g,p,box,line,disc,grad,ring,ht,R}=k,L=p.L,y0=10.2;
  // outside: a slab of plating, ribbed ventilators, the side ramp and the pilot door
  box(o,-2,y0+7.6,L+4,14.6,'#e8e4d8');grad(o,-2,9.4,L+4,22.8,[[0,'rgba(0,0,0,.16)'],[.5,'rgba(0,0,0,.02)'],[1,'rgba(255,255,255,.10)']]);for(let x=4;x<L;x+=6)line(o,x,9.4,x,32,.06,'rgba(0,0,0,.13)');for(const y of[14,18,22,26,30])line(o,-1,y,L+1,y,.07,'rgba(0,0,0,.15)');
  box(o,-2,11.2,L+4,2.6,'#2f5b46');box(o,-2,10.6,L+4,.35,'#d9702b');
  o.save();o.beginPath();o.moveTo(112,9.4);o.lineTo(150,9.4);o.lineTo(170,32);o.lineTo(132,32);o.closePath();o.fillStyle='rgba(47,91,70,.92)';o.fill();o.beginPath();o.moveTo(154,9.4);o.lineTo(160,9.4);o.lineTo(180,32);o.lineTo(174,32);o.closePath();o.fillStyle='#d9702b';o.fill();o.restore();
  o.save();o.translate(66,18.4);o.scale(1,-1);o.font='700 9.5px "Barlow Condensed",sans-serif';o.textAlign='center';o.fillStyle='#2f5b46';o.fillText('OPEN ROAD',0,3.4);o.restore();
  for(let x=8;x<186;x+=9.5)if(Math.abs(x-150)>14){ht(x,27.4,3.4,2.2,-.12);box(o,x-.1,27.3,3.6,2.4,'rgba(0,0,0,.35)');box(o,x,27.4,3.4,2.2,'#5b625e');for(let i=0;i<7;i++)line(o,x,27.6+i*.3,x+3.4,27.6+i*.3,.09,'#23292a')}
  ht(84,9.8,15,10,-.05);o.strokeStyle='rgba(0,0,0,.6)';o.lineWidth=.16;o.strokeRect(84,9.9,15,9.6);for(const x of[86,91.5,97])line(o,x,10,x,19.4,.12,'rgba(0,0,0,.3)');line(o,85,14.6,98,14.6,.3,'rgba(0,0,0,.25)');
  for(let i=0;i<70;i++){const x=R()*L,q=1+R()*4;grad(o,x,27-q*1.2,.1+R()*.25,q,[[0,'rgba(120,64,28,.38)'],[1,'rgba(120,64,28,0)']])}
  // inside: deck above deck of parked cars
  for(const y of[10,12,14,16,18,20,22,24,26,28]){const f=y+.12;if(y%4===0){line(g,2,y,176,y,.12,'#2c3131')}if(y>28)continue;box(g,2,y+.02,176,1.98,'#4f5654');for(let x=2;x<176;x+=6)line(g,x,y,x,y+2,.14,'#3a403f');}}
function oakPaint(k){const{o,g,p,box,line,disc,grad,ring,ht,R}=k,L=p.L;
  // outside: copper below, black sides with yellow bands, and a lid over every port
  o.save();const base=x=>.0009*(x-30)*(x-30);const strip=(a,b,c)=>{o.fillStyle=c;o.beginPath();for(let x=-1;x<=L+1;x+=1)o.lineTo(x,a+base(x));for(let x=L+1;x>=-1;x-=1)o.lineTo(x,b+base(x));o.closePath();o.fill()};
  strip(6.9,19,'#17181a');strip(-1,7.05,'#7a5638');for(let i=0;i<150;i++){const x=R()*L,y=R()*6.8;box(o,x,y,1.2,.36,['rgba(120,170,140,.30)','rgba(60,30,14,.26)','rgba(210,150,95,.18)'][R()*3|0])}for(let y=.4;y<6.9;y+=.36)line(o,-1,y+.3,L+1,y+.3,.03,'rgba(20,10,4,.45)');
  for(const y of[8.05,10.3,12.55]){strip(y,y+1.42,'#b98a38');strip(y+1.42,y+1.56,'#0c0c0d');strip(y-.14,y,'#0c0c0d')}
  for(let y=7.2;y<17;y+=.32){o.strokeStyle='rgba(0,0,0,.30)';o.lineWidth=.035;o.beginPath();for(let x=0;x<=L;x+=2)o.lineTo(x,y+base(x));o.stroke()}
  const port=(x,y,s)=>{y+=base(x);ht(x-s*.5,y,s,s*.92,-.2);box(o,x-s*.62,y-.1,s*1.24,s*1.12,'#0b0b0c');box(o,x-s*.5,y,s,s*.92,'#2b1a12');box(o,x-s*.62,y+s*.98,s*1.24,s*.62,'#5c1f18');box(o,x-s*.62,y+s*1.5,s*1.24,.09,'#c9a35a');line(o,x-s*.3,y+s*1.0,x-s*.3,y+s*1.55,.06,'#111');line(o,x+s*.3,y+s*1.0,x+s*.3,y+s*1.55,.06,'#111');ht(x-.24,y+s*.2,.48,.48,.3);disc(o,x,y+s*.46,.27,'#3c4144');disc(o,x-.05,y+s*.5,.21,'#565d60');disc(o,x,y+s*.46,.13,'#050505')};
  for(let i=0;i<15;i++){port(6.5+i*3.35,8.28,.86);port(5.2+i*3.45,10.53,.82)}for(let i=0;i<14;i++)port(4.6+i*3.5,12.78,.78);
  // quarter galleries at the stern
  for(const y of[9.7,12.1,14.5]){box(o,.4,y,3.2,1.5,'#7a5a26');for(let i=0;i<4;i++)k.win(.65+i*.74,y+.28,.52,.9,'#c9a35a');box(o,.2,y-.2,3.6,.2,'#c9a35a')}box(o,.2,16,3.6,.18,'#c9a35a');
  for(const x of[10.5,29,48])for(let i=-3;i<4;i++){const y=x===10.5?15:12.6;line(o,x+i*.62,y-2.6,x+i*.62,y+3,.06,'#0d0906')}o.restore();
  // inside: a gun on its truck behind every port, powder low down, shot along the beams
  const gun=(x,y)=>{box(g,x-.9,y+.22,1.5,.32,'#7a4a26');for(const u of[-.7,.35])disc(g,x+u,y+.2,.2,'#3b2413');g.fillStyle='#1d2022';g.beginPath();g.moveTo(x-1,y+.5);g.lineTo(x-1,y+.98);g.lineTo(x+1.35,y+.86);g.lineTo(x+1.35,y+.6);g.closePath();g.fill();line(g,x-.95,y+.93,x+1.3,y+.82,.05,'#5d6669')};
  for(const y of[7.6,9.85,12.85]){for(let x=6;x<54;x+=3.4)gun(x,y);for(let x=4;x<56;x+=1.7)disc(g,x,y+.13,.11,'#111')}
  for(const[a,b]of[[8.6,14],[44.6,50]]){box(g,a,1.6,b-a,2.8,'#3a2a1c');for(let x=a+.2;x<b-.6;x+=.82)for(let y=1.65;y<3.9;y+=.78){box(g,x,y,.72,.68,'#8a5f34');box(g,x,y+.14,.72,.07,'#b98a4c');box(g,x,y+.46,.72,.07,'#b98a4c')}}}
function liftPaint(k){const{o,g,p,box,line,disc,grad,R}=k;box(o,-2,13.3,212,.8,'#6d2a18');for(let x=16;x<170;x+=8){line(o,x,9.6,x,13.9,.08,'rgba(0,0,0,.32)');line(o,x+4,9.6,x+4,13.9,.05,'rgba(0,0,0,.18)')}
  for(const[a,b]of[[2,26],[173,206]]){for(let y=16;y<30;y+=2)line(o,a,y,b,y,.06,'rgba(0,0,0,.22)');for(let y=15;y<30;y++)for(const x of[a+1.2,b-2])box(o,x,y,.55,.12,'rgba(240,236,224,.85)')}box(o,2,30.6,24,1.4,'#e7c33a');for(let x=2;x<26;x+=2)o.fillStyle='#1b1b1b',o.beginPath(),o.moveTo(x,30.6),o.lineTo(x+1,30.6),o.lineTo(x+2,32),o.lineTo(x+1,32),o.fill();
  o.save();o.translate(92,9.7);o.scale(1,-1);o.font='700 3.2px "Barlow Condensed",sans-serif';o.textAlign='center';o.fillStyle='rgba(240,236,224,.9)';o.fillText('B R O A D   S H O U L D E R S',0,0);o.restore();
  for(let i=0;i<120;i++){const x=R()*210,q=1+R()*3;grad(o,x,13.6-q,.12+R()*.3,q,[[0,'rgba(60,24,10,.5)'],[1,'rgba(60,24,10,0)']])}}
// ---- what stands on their decks
Object.assign(DRESS,{
domecap:[16,9,.1,(c,k)=>{const{P,L,D,G}=k;cyl(k,-2.2,-.6,4.4,1.9,['#d8d2c0','#a7a08d','#5f5a4c']);for(const x of[-1.3,0,1.3]){cyl(k,x-.28,1.2,.56,1.9,['#b9c0bf','#7d8688','#3a4144']);D(x,3.2,.34,'#b0392b')}for(const s of[-1,1]){L([[s*2.2,1],[s*7.8,.2]],'#c9c3ae',.14);L([[s*2.2,2],[s*7.8,1.2]],'#c9c3ae',.06);for(let i=1;i<6;i++)L([[s*(2.2+i),1-i*.14],[s*(2.2+i),2-i*.14]],'#c9c3ae',.05)}L([[.9,1.2],[.9,7.4]],'#c9c3ae',.16);D(.9,7.6,.2,'#d63b2b')}],
gaspipe:[24,6,.1,(c,k)=>{const{L,P}=k;for(const x of[-11,-5.5,0,5.5,11])L([[x,0],[x,3.4]],'#8f8a7a',.22);L([[-12,3.5],[12,3.5]],'#b7b09c',.18);for(const[y,q,r]of[[4.1,'#dfe5e4',.46],[4.8,'#dfe5e4',.3],[3.1,'#7d8a8c',.24]]){L([[-12,y],[12,y]],q,r);L([[-12,y-r*.35],[12,y-r*.35]],'#0004',r*.25)}},1],
bowsprit:[56,20,.1,(c,k)=>{const{L,P,D}=k;L([[-3,-.8],[17,8.4]],'#6b4726',.86);L([[-3,-.5],[17,8.7]],'#97683a',.16);L([[14,7.4],[26,12.8]],'#6b4726',.42);L([[16.4,8.2],[16.4,3.8]],'#4d3621',.2);L([[16.4,4],[1.4,-2]],'#1b1410',.09);L([[26,12.6],[16.4,4]],'#1b1410',.06);L([[8,4.4],[1.6,-3.2]],'#1b1410',.12);D(1.6,-1.6,.9,'#c9a35a');P([[.6,-3.4],[2,-3.2],[2.9,-.4],[2.2,.7],[1,-.4]],'#c9a35a');D(2.7,.9,.45,'#e8d3a8')}],
lantern:[7,6,.1,(c,k)=>{const{L,P,D}=k;L([[1,0],[-1.4,2.2]],'#3b2a18',.2);P([[-2.2,2],[-.6,2],[-.4,3.8],[-2.4,3.8]],'#e6b54a');for(const x of[-2.3,-1.4,-.5])L([[x,2],[x,3.9]],'#4a3518',.12);P([[-2.6,3.8],[-.2,3.8],[-1.4,4.9]],'#4a3518');L([[2.4,0],[.8,5.6]],'#6b4726',.16)}],
nets:[13,2.2,.1,(c,k)=>{const{L,D}=k;for(let i=0;i<16;i++)D(-6+i*.8,.75,.44,i%3?'#cfc5aa':'#bdb092');L([[-6.4,.2],[6.4,.2]],'#3b2a18',.18);for(let i=0;i<9;i++)L([[-6.2+i*1.55,0],[-6.2+i*1.55,1.4]],'#3b2a18',.1)}],
vents3:[14,4,.1,(c,k)=>{for(const x of[-5,-1.6,1.8,5.2]){cyl(k,x-.9,0,1.8,2.2,['#efe9da','#b9b3a2','#6d685a']);k.P([[x-1.3,2.1],[x+1.3,2.1],[x+1,2.9],[x-1,2.9]],'#8b8574')}},1],
cribs:[30,3,.1,(c,k)=>{for(let i=0;i<9;i++){const x=-13.5+i*3.3;k.P([[x-1.1,0],[x+1.1,0],[x+1.1,1],[x-1.1,1]],'#8a6a3f');for(const y of[.33,.66])k.L([[x-1.1,y],[x+1.1,y]],'#4a351c',.08);k.L([[x-.4,0],[x-.4,1]],'#4a351c',.06)}},1],
// a freighter seen from astern, for the moment she drives her bow into you
rammer:[30,46,8.2,(c,k)=>{const{P,L,D,G}=k,S='#5a2a22';P([[-9.8,8.4],[-9.6,2.4],[-5,-4.6],[-1.4,-7],[1.4,-7],[5,-4.6],[9.6,2.4],[9.8,8.4],[8.6,9.6],[-8.6,9.6]],G(-10,0,10,0,[['#20262a',0],['#3f4a50',.3],['#323c42',.7],['#14181b',1]]));P([[-9.65,2.2],[-5,-4.6],[-1.4,-7],[1.4,-7],[5,-4.6],[9.65,2.2],[9.6,.5],[-9.6,.5]],G(-9,0,9,0,[['#3d1b15',0],['#7c3327',.4],['#6a2b21',.7],['#2c130f',1]]));
   P([[-.6,-7],[.6,-7],[.5,-.6],[-.5,-.6]],'#22282b');for(let i=0;i<4;i++){const a=i*1.57+.5;P([[0,-4.4],[Math.cos(a)*2.7-Math.sin(a)*.6,-4.4+Math.sin(a)*2.7+Math.cos(a)*.6],[Math.cos(a)*2.9,-4.4+Math.sin(a)*2.9]],'#a27c37')}D(0,-4.4,.6,'#c79a4c');
   P([[-8.6,9.6],[8.6,9.6],[8.4,10.4],[-8.4,10.4]],'#c9c2ae');P([[-7.4,10.2],[7.4,10.2],[7.4,18.6],[-7.4,18.6]],G(-7.4,0,7.4,0,[['#9a9484',0],['#e8e1cf',.35],['#d6cfbc',.7],['#847e70',1]]));for(const y of[11.4,14,16.6]){L([[-7.8,y-1.1],[7.8,y-1.1]],'#fbf6e8',.16);for(let x=-6.4;x<6.6;x+=1.6)P([[x-.35,y],[x+.35,y],[x+.35,y+.85],[x-.35,y+.85]],'#1d2c33')}
   P([[-9.6,18.4],[9.6,18.4],[9.6,21.2],[-9.6,21.2]],'#ded7c4');for(let x=-9;x<9;x+=1.25)P([[x,19.4],[x+.9,19.4],[x+.9,20.6],[x,20.6]],'#16252c');P([[-2.4,17.6],[2.4,17.6],[2.1,28],[-2.1,28]],G(-2.4,0,2.4,0,[['#6e3a1c',0],['#c96f35',.45],['#5a2d15',1]]));P([[-2.12,25.6],[2.12,25.6],[2.1,28],[-2.1,28]],'#15181a');L([[0,21],[0,33]],'#b7ae98',.28);L([[-2.6,30],[2.6,30]],'#b7ae98',.16);L([[-8,8.8],[8,8.8]],'#0005',.2);c.save();c.scale(1,-1);c.font='600 1.7px "Barlow Condensed",sans-serif';c.textAlign='center';c.fillStyle='#d8d1be';c.fillText('IRON THISTLE',0,-6.6);c.restore()},1]});
Object.assign(WEAR,{
  gasser:[...[84,126.5,169,211.5].map(x=>['domecap',x,39.4,1]),['gaspipe',62,24.75,1,.8],['gaspipe',238,24.75,1,.8],['winch',250,24.75,1],['winch',262,24.75,1],['radars',40,47.25,1],['enclosed',30,42.75,1],['manifold',148,24.75,1,.42]],
  cars:[['enclosed',150,32,1],['enclosed',138,32,1],['radars',180,36,1],...[44,62,80,98,116].map(x=>['vents3',x,32,1]),['winch',192,32,1],['winch',7,32,-1]],
  oak:[['bowsprit',57.8,14,1],['lantern',1.6,17.2,1],['nets',30,12.8,1],['nets',41,12.8,1],['nets',15,15.4,1]],
  heavy:[['cribs',40,14,1],['cribs',76,14,1],['cribs',112,14,1],['cribs',148,14,1],['radars',196,42,1],['enclosed',188,38,1],['winch',205,30,1],['rcrane',12,32,1,.6]]});
// ---- and what can go wrong in them
Object.assign(PK,{cryo:['Gas tank','The gas inside is at −162 °C. Steel it touches turns brittle and cracks. The vapor burns.'],garage:['Parked cars','Batteries and fuel. Put the fire out and it lights itself again until they are burned through or under water.'],powder:['Powder magazine','Thirty tonnes of black powder. If fire gets here there is no ship.'],ballast:['Ballast pumps','She can no longer sink or raise her deck.']});
LAY.gasser=(sh,add)=>sh.plan.tanks.forEach(([x,y,r],i)=>add('cryo',`Gas tank ${sh.plan.tanks.length-i}`,x-r*.72,y-r*.8,x+r*.72,y+r*.8,{m_:1,no:i}));
LAY.cars=(sh,add)=>{for(let i=sh.n0;i<sh.n1;i++)KB_S.s.nfuel[i]=0;for(const[y,n]of[[10,'Lower car decks'],[20,'Upper car decks']])for(const[a,b,w]of[[8,60,'aft'],[64,120,'amidships'],[124,174,'forward']])add('garage',`${n}, ${w}`,a,y,b,y+9,{fu:1})};
LAY.oak=(sh,add)=>{add('pump','Chain pumps',27,1.5,30,4.5);add('stove','Galley stove',42,12.8,45,14.4);add('powder','Grand magazine',44.6,1.5,50,4.4);add('powder','After magazine',8.6,1.5,14,4.4)};
LAY.heavy=(sh,add)=>{add('ballast','Ballast pumps',174,8,186,13)};
// the cars burn by their own rules (Odd2), so her steel carries no fuel of its own
const KB_S={s:null};
const Odd2={
  start(q,sh,P,why){const g=P.g,S=g.S,t=S.P[9]||.01;if(q.k==='cryo'){if(q.lk)return;q.lk=t;P.tell(sh,`${q.n} is open. Liquid gas at −162 °C is running out.`,1);g.snd.shot('steam',1,1.9)}
    else if(q.k==='garage'){if(why==='lost'||S.cfill[q.c]>.5)return;if(!q.li){q.li=t;P.tell(sh,`The cars are burning: ${q.n[0].toLowerCase()+q.n.slice(1)}`,1)}}
    else if(q.k==='powder'){if(why==='lost'||S.cfill[q.c]>.4)return P.tell(sh,`${q.n} is flooded`);if(why==='shot'&&Math.random()<.9){q.hp=.7;return P.tell(sh,'Shot has gone clean through the powder room')}if(!q.fz){q.fz=t+(why==='fire'?3+Math.random()*3:.2);P.tell(sh,'Fire in the powder room',1)}}
    else P.tell(sh,'The ballast pumps are gone',1)},
  live(q,sh,P,dt){const g=P.g,S=g.S,M=S.M,t=S.P[9],n=P.n,snd=g.snd;
    if(q.k==='cryo'){if(!q.lk||q.m_<=0||S.cst[q.c]!==1&&!q.x_){if(q.lk&&S.cst[q.c]!==1&&q.m_>0&&!q.x_)q.x_=1;else return}const X=S.ccx[q.c],Y=S.ccy[q.c],e=M.etaAt(X),wet=Y-6<e&&S.cfill[q.c]>.25||S.cst[q.c]!==1&&Y<e+4,w=S.P[4];q.m_-=dt/(wet?70:150);const k=Math.min(1,q.m_*4)*Math.min(1,(t-q.lk)/2);
      // the liquid finds the tank tops and the deck round it, and takes the heat out of them
      if(n%3===0&&Y>e-24){M.warm(X,Y-14,17,-162,.030*k);M.warm(X,Y+3,21,-150,.014*k)}
      if(Y>e-6)for(let i=0;i<3;i++)if(Math.random()<k){const s=Math.random()<.5?-1:1,x=X+s*(4+Math.random()*17);M.jemit(x,Math.max(M.etaAt(x)+.6,Y+4+Math.random()*3),w*.6+s*2,-2.2-Math.random()*2,3.4,1.8+Math.random()*2.6,8)}
      // on the sea it boils so fast that it goes off like a charge, with no flame at all
      if(wet&&Y>e-40&&(q.rp=(q.rp||0)-dt)<0){q.rp=.5+Math.random()*1.4;const x=X+(Math.random()-.5)*44,E_=M.etaAt(x);M.osplash(x,7,1.6);M.shock(x,E_-2,0,16,16);for(let i=0;i<16;i++)M.jemit(x+(Math.random()-.5)*7,E_+.5,(Math.random()-.5)*14,9+Math.random()*17,1.9,1.1+Math.random()*1.6,i%3?8:1);snd.shot('boom',.55,1.4);snd.shot('splash',.6,.6);g.R.shake=Math.max(g.R.shake,.6);if(!q.rt){q.rt=1;P.tell(sh,'Liquid gas on warm water: it flashes to vapor and hits like a bomb',1)}}
      // any flame near the cloud lights it
      if(!q.fi&&n%12===0&&t-q.lk>2.5&&Y>e-14){let hot=0;for(let i=sh.n0;i<sh.n1&&!hot;i+=2)if(S.nT[i]>330&&Math.abs(S.nx[i]-X)<34&&S.ny[i]>e)hot=1;if(hot||q.hot){q.fi=t;P.tell(sh,'The gas cloud has caught',1);g.R.flash=Math.max(g.R.flash,.7);g.R.shake=Math.max(g.R.shake,1);snd.shot('deep',1,.6);snd.shot('boom',.6,.5);for(let i=0;i<50;i++)M.jemit(X+(Math.random()-.5)*60+w,Math.max(e+1,Y+6+Math.random()*16),(Math.random()-.5)*16+w,3+Math.random()*13,1.1,3+Math.random()*3,3)}}
      if(q.fi&&Y>e-14){const o=Math.max(e+1,Y+5);for(let i=0;i<4;i++)if(Math.random()<k*1.2)M.jemit(X+(Math.random()-.5)*26,o+Math.random()*8,(Math.random()-.5)*5+w*.4,11+Math.random()*13,1.5+Math.random(),2+Math.random()*2.4,3);if(n%4===0)M.warm(X,o+6,26,640,.012*k);if(n%50===0)snd.shot('steam',.5,.45)}
      if(q.m_<=0)P.tell(sh,`${q.n} has run dry`)}
    else if(q.k==='garage'){if(S.cst[q.c]!==1)return;const X=S.ccx[q.c],Y=S.ccy[q.c],e=M.etaAt(X);if(!q.li){if(n%15===0&&q.fu>0){const D=sh.plan.dx,Z=q.z_||(q.z_=sh.cells.map((o,i)=>[o,sh.c0+i]).filter(([o])=>Math.abs(((sh.plan.mir?sh.plan.W-1-o.i:o.i)-.5)*D-q.x)<q.w/2&&Math.abs((o.j+.5)*D-q.y)<q.h/2).map(v=>v[1]));for(const c of Z)if(S.cst[c]===1&&S.nT[S.cn[c*4]]>230&&S.cfill[c]<.4){Odd2.start(q,sh,P,'fire');q.hp=Math.min(q.hp,.5);break}}return}
      if(S.cfill[q.c]>.6||q.fu<=0){if(!q.ou){q.ou=1;q.li=0;q.hp=0;P.tell(sh,q.fu<=0?`${q.n}: burned out`:`${q.n}: drowned at last`)}return}
      // each car that goes heats the next one; water only holds it back while it is running
      q.fu-=dt/320;const k=Math.min(1,(t-q.li)/25);if(n%4===0){const x=X+(Math.random()-.5)*q.w*Math.max(.15,k),y=Y+(Math.random()-.5)*q.h;if(M.inhull(x,y)){M.warm(x,y,5.5,560,.09);if(Math.random()<.10){for(let i=0;i<10;i++)M.jemit(x,y,(Math.random()-.5)*26,(Math.random()-.3)*20,.5,.16,4);snd.shot('snap',.18,1.4)}}}
      const Tp=q.tp||(q.tp=(()=>{const D=sh.plan.dx,m=new Map();sh.cells.forEach((o,i)=>{const x=((sh.plan.mir?sh.plan.W-1-o.i:o.i)-.5)*D;if(Math.abs(x-q.x)<q.w/2&&o.z===1&&(!m.has(o.i)||sh.cells[m.get(o.i)-sh.c0].j<o.j))m.set(o.i,sh.c0+i)});return[...m.values()]})());
      // smoke comes out of the ventilators along the top, with flame in it once the deck is well alight
      if(n%2===0&&Tp.length){const c=Tp[Math.min(Tp.length-1,(.5+(Math.random()-.5)*Math.max(.2,k))*Tp.length|0)],x=S.ccx[c],y=S.ccy[c]+sh.plan.dx*.7;if(S.cst[c]===1&&y>M.etaAt(x)){M.jemit(x+(Math.random()-.5)*3,y,S.P[4]*.25,3+3*k,3.6,1.7+1.9*k,2);if(k>.7&&Math.random()<.28)M.jemit(x,y,S.P[4]*.2,4+Math.random()*4,.8,1.1+Math.random(),3)}}
      S.P[16]=Math.max(S.P[16],24);if(n%60===0&&t-q.li>50&&Math.random()<.05){let b=null,bd=1e9;for(const o of sh.parts)if(o.k==='garage'&&!o.li&&!o.ou&&o.fu>0){const d=Math.abs(o.x-q.x)+Math.abs(o.y-q.y)*2;if(d<bd){bd=d;b=o}}if(b&&S.cfill[b.c]<.5){b.hp=Math.min(b.hp,.5);Odd2.start(b,sh,P,'fire')}}}
    else if(q.k==='powder'){if(!q.fz&&n%20===0&&S.nT[S.cn[q.c*4]]>190&&S.cfill[q.c]<.3)Odd2.start(q,sh,P,'fire');if(q.fz&&t>q.fz){q.fz=0;q.hp=0;if(S.cst[q.c]===1&&S.cfill[q.c]<.5){const x=S.ccx[q.c],y=S.ccy[q.c];sh.blown=1;P.tell(sh,'The powder has gone up',1);g.burst(x,y+1,13);g.burst(x+3,y+7,9);g.R.flash=Math.max(g.R.flash,1);g.R.shake=Math.max(g.R.shake,2.6);for(let i=0;i<90;i++){const a=(Math.random()-.5)*1.9,v=24+Math.random()*52;M.jemit(x,y+8,Math.sin(a)*v,Math.cos(a)*v,2+Math.random()*1.6,.25+Math.random()*.6,i%2?6:4)}for(const o of sh.parts)if(o.k==='powder'&&o!==q&&o.hp>0&&S.cfill[o.c]<.5)o.fz=t+.6}}}
    // the heavy-lift ship: her pumps hold her level while she sinks her deck, and stop when it is deep enough
    else if(q.k==='ballast'&&sh.slot===0&&!sh.split){const T=sh.bt_||(sh.bt_=sh.cells.map((c,i)=>[sh.c0+i,(c.i*sh.plan.dx/sh.plan.L-.5)*2*(sh.plan.mir?-1:1),c]).filter(c=>c[2].ty===5)),dk=sh.dk||(sh.dk=T.filter(([,,c],i)=>(c.j+1)*sh.plan.dx>=sh.plan.hl-.1&&i%5===0).map(c=>c[0])),A=S.i32('refA',8)[0],B=S.i32('refB',8)[0],a=Math.atan2(S.ny[B]-S.ny[A],S.nx[B]-S.nx[A]);
      if(q.hp<=0){if(S.P[7]&&n%60===0)g.note('The ballast pumps do not answer');if(S.P[7])S.P[7]=0;return}let b=S.P[7]>0?1:S.P[7]<0?-1:0;if(S.P[7])S.P[7]=b*1e-6;let y=0,k=0;for(const c of dk)if(S.cst[c]===1){y+=M.etaAt(S.ccx[c])-S.ccy[c]-1;k++}y=k?y/k:0;sh.dd=y;
      // whatever has settled on the deck is shored up on its blocks, and leans no more
      if(n%6===0&&k>4){let dx0=1e9,dx1=-1e9,dy=0;for(const c of dk)if(S.cst[c]===1){dx0=Math.min(dx0,S.ccx[c]);dx1=Math.max(dx1,S.ccx[c]);dy+=S.ccy[c]}dy/=k;for(const o of g.ships())if(o!==sh&&!o.split&&S.gmt[o.slot]>0){let lo=1e9,mx=0,m=0;for(let i=o.n0;i<o.n1;i+=3){if(S.ngone[i])continue;lo=Math.min(lo,S.ny[i]);mx+=S.nx[i];m++}mx/=m||1;if(mx>dx0&&mx<dx1&&lo<dy+sh.plan.dx+1.2&&lo>dy-2){S.roll[o.slot]*=.95;S.rollv[o.slot]*=.4;if(!o.crb){o.crb=1;g.note(`${o.plan.name} is down on the blocks`)}}}}
      if(b>0&&y>12.6){b=0;if(n%40===0)g.note('Deep enough. Float it over her, then hold Blow')}else if(b&&n%40===0)g.note(y>.4?`Her deck is ${y.toFixed(0)} m under`:y>-.4?'Her deck is awash':`Her deck is ${(-y).toFixed(0)} m clear of the water`);
      // m_: how full the tanks are, fu: how much more of it lies forward. They fill from the bottom up
      q.m_=Math.max(0,Math.min(1,(q.m_||0)+b*dt*(b>0&&y>-1.5?.011:.036)));if(q.m_<=0&&!b)return;const da=(a-(sh.pa??a))/dt;sh.pa=a;sh.pd=(sh.pd||0)*.95+da*.05;q.fu=Math.max(-.4,Math.min(.4,(q.fu||0)+Math.max(-.05,Math.min(.05,a))*dt*1.2));const of_=Math.max(-.5,Math.min(.5,q.fu+a*5+sh.pd*9));const N=sh.plan.hl/sh.plan.dx;for(const[c,u,o]of T)if(S.cst[c]===1){const w=S.hs[c]>.2?S.ccy[c]<M.etaAt(S.ccx[c])?.97:0:Math.max(0,Math.min(.97,(q.m_+of_*u)*N-o.j));S.cfill[c]+=Math.max(-dt,Math.min(dt,w-S.cfill[c]));S.cfill[c]=Math.abs(w-S.cfill[c])<.2?w:S.cfill[c];S.cair[c]=101325*sh.plan.dx**2*Math.max(.02,1-S.cfill[c])}}}};
