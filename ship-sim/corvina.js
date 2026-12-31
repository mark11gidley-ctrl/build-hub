'use strict';
// SS Corvina, 1909. An invented ship, proportioned from what was published about the big liners of her day:
// length to beam 8.9 and length to draught 21.8 (Mauretania 790 ft by 88 by 36 ft 3), boiler rooms about 17 m apart,
// funnel tops a sixth of her length above the water, double-ended boilers 4.8 m across and 6.1 m long, 9 m lifeboats.
const curve=(pts,n=10)=>{const o=[];for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;for(let k=0;k<n;k++){const t=k/n,u=t*t,v=u*t;o.push([0,1].map(d=>.5*(2*p1[d]+(p2[d]-p0[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*u+(3*p1[d]-p0[d]-3*p2[d]+p3[d])*v)))}}o.push(pts[pts.length-1]);return o};
const CORVINA={L:228,sheer:x=>19.5+(x>118?2.9*((x-118)/110)**2.3:1.35*((118-x)/118)**2.4),
  fun:[[94,1],[127,1],[160,1]],boats:[60,71.5,83,103,114.5,137,148.5,171],
  houses:[[55.5,87],[90,120],[123,153],[156,183]]};
function corvina(){const L=228,q=CORVINA,p=new Plan({name:'CORVINA',L,top:51,dx:1.5,beam:25.6,wl:10.2,str:.82,rivet:1,paint:{hull:'#1b1e22',boot:'#7c2b22',band:'#d9d2bf',house:'#eeeade',fun:'#a4865a',cap:'#15171a'}});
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
  p.mach=[47,55];p.near=1;p.rust=.12;p.deco=corvinaPaint;p.inside=corvinaInside;return p}
function corvinaPaint(k){const{o,R,box,line,disc,blob,grad,win,port,door,clip,ht,p,pt,LAMP,glow}=k,W='#ece8dc',q=CORVINA;const lid=(x0,x1,y,t=.16)=>{box(o,x0,y-t,x1-x0,t,'#f4f1e7');box(o,x0,y-t-.05,x1-x0,.06,'rgba(0,0,0,.5)');grad(o,x0,y-t-.7,x1-x0,.65,[[0,'rgba(20,24,30,.40)'],[1,'rgba(20,24,30,0)']]);ht(x0,y-t,x1-x0,t,.35)};
  const H=p.polys.filter(a=>a.z===2),F=p.polys.filter(a=>a.z===3),hull=p.polys.filter(a=>a.z===1);
  const stain=(x0,x1,y,n,a=.22)=>{for(let i=0;i<n;i++){const x=x0+R()*(x1-x0),l=.4+R()*1.3;grad(o,x,y-l,.06+R()*.1,l,[[0,`rgba(126,84,50,${a})`],[1,'rgba(126,84,50,0)']])}};
  const pane=(x,y,w,h)=>{win(x,y,w,h,'rgba(60,58,50,.75)');box(o,x+w/2-.03,y,.06,h,'rgba(230,226,212,.85)')};
  // plates of the house: butts and laps you only notice close to
  const plate=(x0,x1,y0,y1)=>{box(o,x0,y0,x1-x0,y1-y0,W);for(let x=x0+3+R()*2;x<x1;x+=5.2+R()*1.5)line(o,x,y0,x,y1,.035,'rgba(60,60,60,.28)');for(let i=0;i<(x1-x0)*.35;i++)box(o,x0+R()*(x1-x0),y0+R()*(y1-y0),.8+R()*3,.3+R()*.8,R()<.5?'rgba(120,110,90,.05)':'rgba(255,255,255,.10)')};
  // bridge deck: cabins and saloons behind square windows, in groups the way rooms fall
  {const a=H[0];o.save();clip(o,[a]);plate(26,205,19.2,22.7);for(let x=29;x<201;){const n=2+(R()*4|0);for(let i=0;i<n&&x<201;i++){pane(x,20.75,.78,1.05);x+=1.42}x+=.8+R()*1.5;if(R()<.10){door(x-.6,19.7,1.95);x+=1}}stain(28,203,20.7,150,.16);lid(26,205,22.62);box(o,26,19.5,180,.10,'rgba(0,0,0,.35)');o.restore()}
  // promenade: glazed screens forward, open rail and posts aft, with the lit house front standing back in the shade
  {const a=H[1];o.save();clip(o,[a]);box(o,40,22.4,151,3.3,'#3c3a35');ht(40,23.6,151,1.5,-.9);grad(o,40,22.4,151,3.2,[[0,'rgba(0,0,0,.10)'],[1,'rgba(0,0,0,.62)']]);for(let x=42;x<189;x+=2.05)if(R()<.86)win(x,23.45,.80,1.15,'rgba(0,0,0,.4)');for(let x=46;x<188;x+=17+R()*8)box(o,x,22.6,1.0,2.15,'#5e4630');
    const sp=118;for(let x=41;x<190;x+=2.7){box(o,x,22.5,.17,2.9,W);box(o,x-.35,25.02,.87,.10,W);ht(x,22.5,.17,2.9,.3)}
    box(o,40,22.5,sp-40,1.02,'#e6e2d5');for(let x=40;x<sp;x+=1.35)box(o,x,22.62,.05,.8,'rgba(0,0,0,.16)');box(o,40,23.52,sp-40,.10,'#7a5630');ht(40,22.5,sp-40,1.05,.28);
    box(o,sp,22.5,73,1.18,W);box(o,sp,24.86,73,.5,W);for(let x=sp;x<190;x+=1.62){box(o,x,23.6,.16,1.3,W);if(R()<.95)win(x+.16,23.68,1.46,1.18,'rgba(236,232,220,.9)');box(o,x+.86,23.68,.05,1.18,'rgba(236,232,220,.9)')}ht(sp,22.5,73,2.9,.12);stain(41,189,23.5,110,.18);lid(40,191,25.62);o.restore()}
  // boat deck: officers' rooms, lounges with tall windows, funnel casings. All of it stands four metres in from the side, so it lies in shade
  q.houses.forEach(([a,b],i)=>{const h=H[2+i];o.save();clip(o,[h]);plate(a,b,25.4,28.4);if(i===1||i===2)for(let x=a+1.2;x<b-1.4;x+=2.35)pane(x,26.45,1.15,1.35);else for(let x=a+1;x<b-1.2;){if(R()<.2){door(x,25.62,1.95);x+=1.7}else{pane(x,26.6,.72,.92);x+=1.55+R()*.5}}
    grad(o,a,25.4,b-a,3,[[0,'rgba(24,30,40,.40)'],[.5,'rgba(24,30,40,.20)'],[1,'rgba(24,30,40,.12)']]);lid(a,b,28.32);o.restore()});
  {const a=H[H.length-1];o.save();clip(o,[a]);plate(169,183,28.1,31.4);for(let x=170;x<182.2;x+=1.12)win(x,29.35,.94,1.02,'rgba(40,36,30,.8)');box(o,169,28.3,14,.9,'#8a6238');for(let x=169.3;x<182.6;x+=.42)line(o,x,28.3,x,29.2,.03,'rgba(0,0,0,.35)');box(o,169,29.18,14,.12,'#5e4122');lid(168,184,31.32,.2);o.restore()}
  // funnels: rings of plate, a steam pipe up the front, soot below the black top
  for(const f of F){const[[x0,y0],[x1],[x2,y1]]=f.p,w=x1-x0,s=(x2-x1)/(y1-y0),h=y1-y0,at=y=>x0+(y-y0)*s;o.save();clip(o,[f]);for(let y=y0;y<y1;y+=.25){const X=at(y);grad(o,X,y,w,.27,[[0,'#2e2618'],[.10,'#5c4a30'],[.34,'#97794e'],[.58,'#b3936a'],[.74,'#9c7f56'],[.92,'#5d4b32'],[1,'#2c2417']],1)}
    const cap=y1-h*.235;for(let y=cap;y<y1;y+=.25)grad(o,at(y),y,w,.27,[[0,'#050505'],[.35,'#17181a'],[.6,'#2b2c2e'],[.8,'#1a1b1c'],[1,'#050505']],1);grad(o,at(cap)-3,cap-3,w+4,3,[[0,'rgba(12,10,8,0)'],[1,'rgba(12,10,8,.55)']]);
    for(let y=y0+2.1;y<y1;y+=2.15){line(o,at(y),y,at(y)+w,y,.05,'rgba(0,0,0,.42)');line(o,at(y),y-.06,at(y)+w,y-.06,.03,'rgba(255,255,255,.16)');ht(at(y),y,w,.12,.12)}
    for(const[u,t]of[[.80,.17],[.87,.11],[.2,.10]]){line(o,at(y0)+w*u,y0,at(y1-.5)+w*u,y1-.5,t,'rgba(30,22,12,.85)');line(o,at(y0)+w*u-t*.2,y0,at(y1-.5)+w*u-t*.2,y1-.5,t*.3,'rgba(255,230,190,.45)')}for(let y=y0;y<y1-1;y+=.36)line(o,at(y)+w*.46,y,at(y)+w*.46+.36,y,.03,'rgba(0,0,0,.35)');
    for(let i=0;i<26;i++){const y=cap-R()*4,l=1+R()*5;const X=at(y)+R()*w;grad(o,X-.1,y-l,.1+R()*.2,l,[[0,'rgba(16,10,6,.35)'],[1,'rgba(16,10,6,0)']])}box(o,at(y1)-1,y1-.32,w+2,.32,'#2f2e2d');grad(o,at(y0),y0,w,1.4,[[0,'rgba(0,0,0,.55)'],[1,'rgba(0,0,0,0)']]);o.restore()}
  // the hull: lapped strakes of plate, rows of scuttles deck by deck, shell doors, name, anchor, and red lead below the water
  o.save();clip(o,hull);const L=228,lo=p.wl+.35;box(o,-2,-1,L+4,27,pt.hull);
  const st=1.62;for(let j=0,y=.4;y<24;y+=st,j++){if(j&1)ht(-1,y,L+2,st,.05);line(o,-1,y,L+1,y,.045,'rgba(0,0,0,.55)');line(o,-1,y+.05,L+1,y+.05,.03,'rgba(255,255,255,.07)');for(let x=(j%3)*2.9;x<L;x+=8.6){line(o,x,y,x,y+st,.035,'rgba(0,0,0,.45)');line(o,x+.04,y,x+.04,y+st,.02,'rgba(255,255,255,.05)')}}
  for(let i=0;i<260;i++)box(o,R()*L,lo+R()*11,1+R()*6,.4+R()*1.3,R()<.5?'rgba(255,255,255,.018)':'rgba(0,0,0,.05)');
  for(const[y,s,r]of[[11.85,2.1,.17],[14.75,1.75,.19],[17.7,1.6,.19]])for(let x=9;x<217;x+=s){if(y<12&&(x<24||x>205))continue;const g=Math.sin(x*1.7+y)*.5+.5;if(g<.16)continue;port(x+(R()<.15?.25:0),y+(x>150?(q.sheer(x)-19.5)*.5:0),r,'#3d3f3f')}
  for(const x of[47,66,99,141,178]){ht(x,13.9,1.7,2.1,.04);o.strokeStyle='rgba(0,0,0,.45)';o.lineWidth=.05;o.strokeRect(x,13.9,1.7,2.1);line(o,x,16.05,x+1.7,16.05,.04,'rgba(255,255,255,.2)')}
  for(let i=0;i<34;i++){const x=10+R()*205,y=12+R()*6.6,l=.8+R()*2.8;box(o,x-.12,y,.26,.12,'rgba(0,0,0,.9)');grad(o,x-.06,y-l,.1+R()*.1,l,[[0,'rgba(120,64,32,.38)'],[1,'rgba(120,64,32,0)']]);if(R()<.4)grad(o,x+.3,lo,.35,1.6,[[0,'rgba(205,205,195,.16)'],[1,'rgba(205,205,195,0)']])}
  // white sheer strake and gold line, following the sheer
  o.save();for(const[d,t,c]of[[0,1.5,'#eceadf'],[1.62,.13,'#c9a24a']]){o.fillStyle=c;o.beginPath();for(let x=-1;x<=229;x+=2)o.lineTo(x,q.sheer(Math.max(0,x))-d+(d?0:1));for(let x=229;x>=-1;x-=2)o.lineTo(x,q.sheer(Math.max(0,x))-d-t);o.closePath();if(d||1)o.fill()}for(let x=6;x<222;x+=2.6)port(x,q.sheer(x)-.9,.16,'#a9a698');o.restore();
  // boot topping
  o.save();o.beginPath();o.rect(-2,-1,L+4,lo+1);o.clip();const g=o.createLinearGradient(0,0,0,lo);g.addColorStop(0,'#4d1c17');g.addColorStop(.55,'#72281f');g.addColorStop(1,'#83342a');o.fillStyle=g;o.fillRect(-2,-1,L+4,lo+1);for(let j=0,y=.4;y<lo;y+=st,j++){line(o,-1,y,L+1,y,.045,'rgba(0,0,0,.4)');line(o,-1,y+.05,L+1,y+.05,.03,'rgba(255,200,180,.10)');for(let x=(j%3)*2.9;x<L;x+=8.6)line(o,x,y,x,y+st,.035,'rgba(0,0,0,.32)')}
  for(let i=0;i<420;i++){const x=R()*L,y=R()*lo,r=.3+R()*1.6;const c=o.createRadialGradient(x,y,0,x,y,r),v=R()<.6?'30,34,20':'190,110,90';c.addColorStop(0,`rgba(${v},.16)`);c.addColorStop(1,`rgba(${v},0)`);o.fillStyle=c;o.fillRect(x-r,y-r,r*2,r*2)}grad(o,-2,lo-1.3,L+4,1.3,[[0,'rgba(24,34,16,0)'],[1,'rgba(24,34,16,.34)']]);
  line(o,66,1.9,162,1.9,.22,'rgba(0,0,0,.55)');line(o,66,2.05,162,2.05,.07,'rgba(255,210,190,.25)');ht(66,1.75,96,.3,.4);
  for(const x of[92,108,124,140])for(const u of[0,.75]){disc(o,x+u,3.1,.24,'#120806')}line(o,11.7,.2,11.7,11,.12,'rgba(0,0,0,.7)');for(let y=1.4;y<9.4;y+=2)box(o,10.9,y,1.5,.3,'rgba(0,0,0,.4)');
  blob(o,[[13,3.1],[36,3.3],[40,4.3],[36,5.0],[31,4.7],[13,4.1]],'rgba(0,0,0,.20)');ht(13,3.2,24,1.4,.25);o.restore();
  box(o,-2,lo,L+4,.24,'#dcd6c6');
  for(const x of[16.5,214.5])for(let y=.6;y<lo+2.4;y+=1)for(const[u,v]of[[0,.38],[.18,.38],[0,.05]])box(o,x+u,y+v-.3,.12,.26,'rgba(235,232,220,.75)');
  // anchor in its hawse pipe
  {const xb=217.4,yb=17.6;ht(xb-.9,yb-.9,1.9,2.4,.5);disc(o,xb,yb+.7,.62,'#050606');line(o,xb,yb+.7,xb+.3,yb-1.2,.26,'#24282a');line(o,xb-.9,yb-.4,xb+.3,yb-1.3,.3,'#24282a');line(o,xb+1.4,yb-.2,xb+.3,yb-1.3,.3,'#24282a');line(o,xb-.04,yb+.6,xb+.24,yb-1.1,.07,'rgba(255,255,255,.25)');grad(o,xb-.2,yb-4.4,.7,3.2,[[0,'rgba(120,64,32,.5)'],[1,'rgba(120,64,32,0)']])}
  const nm=(t,x,y,z,a)=>{o.save();o.translate(x,y);o.scale(1,-1);o.font=`600 ${z}px "Barlow Condensed",sans-serif`;o.letterSpacing='.28px';o.textAlign=a;o.fillStyle='#d9b45a';o.fillText(t,0,0);o.restore()};nm('CORVINA',212.5,18.55,1.15,'right');nm('CORVINA',3.2,18.1,.85,'left');o.restore()}
{const i=FLEET.findIndex(f=>f.id==='liner');FLEET[i]={...FLEET[i],note:'228 m, three funnels, four shafts. Bulkheads stop three decks above the waterline.',make:corvina}}
if(typeof module!=='undefined')module.exports={corvina};
// what you see with the side taken off: every space in its place, the machinery where such ships had it
function corvinaInside(k){const{g,R,box,line,disc,ring,blob,grad,glow}=k,{rnd,pick,lamp,cyl,shade,bones,pipe,panel,bed,table,doorI,rooms,mach,turb,boiler,uptakes,edges}=innards(k);
  box(g,-2,-1,234,53,'#15171a');
  // double bottom, tunnels and tanks
  bones(8,0,214,1.5,'#3a3b38',1.5);for(let x=14;x<220;x+=1.5)disc(g,x+.75,.75,.28,'#141514');shade(8,0,214,1.5);
  rooms(0,26,7.5,3,'store');rooms(0,16,10.5,3,'store');rooms(0,17,13.5,3,'steer');box(g,0,1.5,22.5,6,'#24302f');bones(12,1.5,10.5,6,'#2f3a38');shade(12,1.5,10.5,6);
  // after hold and shaft tunnel
  bones(22.5,1.5,16.5,6,'#4d4738');for(let x=24;x<37;){const W=rnd(1,2);let b=4.2;while(b<6.6){const H=rnd(.7,1.1);box(g,x,b,W*.94,H*.94,pick(['#7f6238','#6b5130','#5b6250','#8a6f45']));b+=H}x+=W}shade(22.5,1.5,16.5,6,1.2);
  // ---- engine spaces
  mach(39,54,'#454a45');mach(54,70.5,'#454a45');mach(70.5,87,'#454a45');
  // dynamos and pumps
  for(let i=0;i<4;i++){const x=40.3+i*3.4;box(g,x,1.6,3,.4,'#2b2f2e');disc(g,x+.95,2.85,.95,'#59655f');ring(g,x+.95,2.85,.72,.12,'#b0763a');disc(g,x+.95,2.85,.35,'#c08a4a');box(g,x+1.9,2,1,1.7,'#3f574e');box(g,x+1.95,3.7,.9,.25,'#9a7d47')}for(let i=0;i<5;i++){const x=40.6+i*2.7;box(g,x,5.7,.9,1.5,'#4d6a5e');box(g,x+.1,7.2,.7,.35,'#a58c55');box(g,x+.3,7.5,.3,.7,'#b9bab0')}
  // turbines: the big low pressure drum, then the high pressure one, on the shaft line
  turb(56.3,12,4.1,2.25,5);turb(73,11.5,3.9,1.65,6);
  {const r=.24;box(g,13,3.6-r,43.5,r*2,'#8d9190');box(g,13,3.6+.04,43.5,.09,'#e2e4e0');box(g,13,3.6-r,43.5,.12,'#3b3e3d');for(let x=17;x<55;x+=4.5){box(g,x,1.6,.9,2.6,'#35433d');box(g,x-.1,3.95,1.1,.3,'#9a7d47')}box(g,68,3.7,6,.4,'#8d9190')}
  box(g,64,6.9,3.6,1.5,'#3c5249');ring(g,65.8,7.65,.6,.1,'#b0b2a8');for(let x=57;x<86;x+=5.3)lamp(x,7.6,2.8);for(let x=41;x<54;x+=4.4)lamp(x,8.2,2.4);for(const a of[[39,15],[54,16.5],[70.5,16.5]])shade(a[0],1.5,a[1],9,.9);
  // ---- boiler rooms: coal against the bulkheads, a double-ended boiler between two stokeholds, uptakes to the funnel
  for(let i=0;i<6;i++)boiler(87+i*16.5,16.5);
  // forward holds, mail room, chain locker
  bones(186,1.5,24,3,'#4d4738');bones(186,4.5,38,3,'#544d3c');rooms(186,210,1.5,3,'store');rooms(186,198,4.5,3,'store');rooms(198,212,4.5,3,'store');rooms(174,198,7.5,3,'store');rooms(198,224,7.5,3,'crew');box(g,210,1.5,14,3,'#26302e');for(let i=0;i<60;i++)ring(g,rnd(212,218),rnd(4.7,6.4),.24,.09,pick(['#5b5148','#6d6054','#413a34']));shade(210,1.5,16,6,1.2);
  // passenger decks, bottom to top
  rooms(16,54,10.5,3,'third');rooms(54,87,10.5,3,'crew');rooms(87,120,10.5,3,'third');rooms(120,136.5,10.5,3,'store');rooms(136.5,198,10.5,3,'third');rooms(198,227,10.5,3,'crew');rooms(26,39,7.5,3,'store');
  rooms(17,45,13.5,3,'third');rooms(45,72,13.5,3,'galley');rooms(72,120,13.5,3,'saloon');rooms(120,186,13.5,3,'first');rooms(186,228,13.5,3,'third');
  rooms(0,30,16.5,3,'crew');rooms(30,108,16.5,3,'first');rooms(108,130,16.5,3,'saloon');rooms(130,196,16.5,3,'first');rooms(196,228,16.5,6,'crew');
  rooms(26,60,19.5,3,'first');rooms(60,96,19.5,3,'lounge');rooms(96,205,19.5,3,'first');rooms(40,84,22.5,3,'lounge');rooms(84,118,22.5,3,'saloon');rooms(118,191,22.5,3,'first');
  rooms(55,87,25.5,3,'lounge');rooms(90,120,25.5,3,'lounge');rooms(123,153,25.5,3,'saloon');rooms(156,183,25.5,3,'first');
  // the bridge: wheel, telegraphs, chart table
  {box(g,169,28.4,14,3,'#8b7a5c');box(g,169,28.4,14,.12,'#4d3318');box(g,176.5,29.5,6,1.1,'#a9c2c6');for(const x of[178.2,180.4]){box(g,x-.09,28.5,.18,1.05,'#c79a4a');disc(g,x,29.65,.26,'#e6e0cc');ring(g,x,29.65,.26,.06,'#c79a4a')}ring(g,175.4,29.35,.55,.09,'#5a3416');for(let i=0;i<6;i++){const a=i*1.047;line(g,175.4,29.35,175.4+Math.cos(a)*.78,29.35+Math.sin(a)*.78,.06,'#5a3416')}box(g,170,28.5,2.2,.95,'#5a3a20');box(g,170.1,29.45,2,.05,'#efe7cf');lamp(174,30.9,2.6);shade(169,28.4,14,3,.6)}
  // the great staircase, two flights to a deck, under a glass dome
  for(let d=0;d<4;d++){const y=16.5+d*3,x=121;box(g,x,y,6.6,3,'#6d4a2b');for(let i=0;i<9;i++){const u=d%2?i:8-i;box(g,x+.4+u*.62,y+.08+i*.32,.8,.12,'#c9a878');box(g,x+.4+u*.62,y+.2+i*.32,.06,.75,'#e0c98c')}box(g,x,y,.2,3,'#e9dcc0');box(g,x+6.4,y,.2,3,'#e9dcc0');lamp(x+3.3,y+2.4,3)}
  // uptakes and casings behind the funnels, open to the sky
  uptakes(19.6);
  // the plating itself, cut through: a clean edge of steel all round
  edges();
}
