'use strict';
// RMS Titanic, 1912, drawn from the figures in the British inquiry's report: 882 ft 9 in over all, 92 ft 6 in beam, 34 ft 7 in draught,
// 52,310 tons; the length and contents of each of her sixteen compartments; how high each of the fifteen bulkheads ran; deck heights;
// 24 double ended boilers 20 ft long and five single ended ones. Metres here, measured from the stern and up from the keel.
const TITANIC={L:269,wl:10.5,
  // bulkheads from the stern forward: P O N M L K J H G F E D C B A
  bh:[21,37.5,54,73.5,91.5,112.5,123,141,159,177,193.5,210,225,241.5,255],
  c:x=>19.7+(x>134?4.1*((x-134)/135)**2.3:1.7*((134-x)/134)**2.2),
  sheer(x){return this.c(x)+(x>=231||x<=32?2.75:0)},
  fun:[[87,1],[122,1],[157,1],[192,1]],boats:[61.5,71.5,81,97.5,171,180.5,190,200],
  houses:[[58.5,75],[79.5,94.5],[99,117],[126,151.5],[162,183],[186,208.5]],cas:[[117,126],[151.5,162]]};
function titanic(){const q=TITANIC,L=q.L,p=new Plan({name:'TITANIC',L,top:55.5,dx:1.5,beam:28.2,wl:q.wl,str:.85,rivet:1,paint:{hull:'#15171a',boot:'#6e2620',band:'#15171a',house:'#f0ede2',fun:'#b98d52',cap:'#101113'}});
  const deck=[],S=x=>q.sheer(x);for(let x=268.8;x>231;x-=3.4)deck.push([x,S(x)]);deck.push([231.2,S(231.2)],[230.8,q.c(230.8)]);for(let x=228;x>33;x-=3.4)deck.push([x,q.c(x)]);deck.push([32.2,q.c(32.2)],[31.8,S(31.8)]);for(let x=29;x>=0;x-=3.4)deck.push([x,S(x)]);deck.push([0,S(0)]);
  p.poly([[14.4,.2],[17,0],[253,0],...curve([[253,0],[259.5,.6],[263.6,2.6],[265.6,6],[266.6,11],[268.8,S(268.8)]],8),...deck,...curve([[0,S(0)],[-.25,22.6],[.9,20.4],[4.6,17.2],[9.4,14.2],[13,12],[14.4,10]],8)],1);
  p.poly(curve([[14.6,.7],[10.4,.6],[8,1.6],[7.2,4.6],[8,8],[10.6,10],[12,12.4],[14.6,12.4]],6).reverse(),1); // rudder, a fifth of the size later ships would carry
  p.poly([[47,19.2],[214.5,19.2],[214.5,22.7],[47,22.7]],2);p.poly([[47,22.4],[214.5,22.4],[214.5,25.6],[47,25.6]],2);p.poly([[57,25.4],[210,25.4],[210,28.6],[57,28.6]],2);
  for(const[a,b]of q.houses)p.poly([[a,28.4],[b,28.4],[b,31.2],[a,31.2]],2);
  for(const[a,b]of q.cas)p.poly([[a,28.4],[b,28.4],[b,31.2],[a,31.2]],2);
  for(const[x]of q.fun)p.poly([[x-3.6,31.1],[x+3.8,31.1],[x+.2,52.9],[x-7.2,52.9]].map(([a,b])=>[a+1.6,b]),3,C.FUNNEL);
  const M_=MAT;p.deck(1.5,15,257,M_.tight);for(const y of[10.5,13.5,16.5])p.deck(y,0,L,M_.deck);for(const y of[4.5,7.5]){p.deck(y,18,73.5,M_.deck);p.deck(y,210,264,M_.deck)}
  p.deck(19.5,0,L,{...M_.deck,s:8.5e6,m:300});p.deck(22.5,0,32,{...M_.deck,m:220});p.deck(22.5,231,L,{...M_.deck,m:220});p.deck(22.5,47,214.5,{...M_.house,m:150,s:3e6});p.deck(25.5,47,214.5,{...M_.house,m:120,s:1.8e6});p.deck(28.5,57,210,{...M_.house,m:120,s:1.6e6});
  // the two expansion joints that cut her upper works into three
  for(const x of[96,184.5])for(const y of[25.5,28.5,31.5])p.deck(y,x,x+1.5,M_.joint);
  q.bh.forEach((x,i)=>p.bulk(x,1.5,i<6||i>12?16.5:13.5,M_.bulk));
  for(let x=28.5;x<262;x+=10.5)p.bulk(x,q.bh.some(b=>Math.abs(b-x)<6)?16.5:13.5,19.5,M_.wall);for(let x=57;x<206;x+=12)p.bulk(x,19.5,25.5,M_.wall);for(let x=66;x<204;x+=13.5)p.bulk(x,25.5,28.5,M_.wall);
  p.fill(55.5,1.5,72,6,C.ENGINE);p.fill(75,1.5,90,7.5,C.ENGINE);p.fill(93,1.5,111,10.5,C.ENGINE);
  const br=[[112.5,123],[123,141],[141,159],[159,177],[177,193.5],[193.5,210]];for(const[a,b]of br){p.fill(a+(b-a>12?4.5:3),1.5,b-(b-a>12?4.5:3),6,C.BOILER);if(b-a>12){p.fill(a,1.5,a+1.5,9,C.COAL);p.fill(b-1.5,1.5,b,9,C.COAL)}else p.fill(a,1.5,a+1.5,9,C.COAL)}
  p.fill(211.5,1.5,223.5,6,C.CARGO);p.fill(226.5,1.5,240,6,C.CARGO);p.fill(243,1.5,253.5,6,C.CARGO);p.fill(22.5,1.5,36,6,C.CARGO);p.fill(39,1.5,52.5,6,C.CARGO);
  p.props=[[15.6,4.1],[24.6,4.3]];p.mast(229,21.4,46,1,[[268.5,25.6],[205,28.6],[191,52.6]]);p.mast(47,21.4,46,1,[[1,23.6],[70,28.5],[85,52.6]]);p.boats=q.boats.map(x=>[x,28.5]);
  p.vents=[[77.5,28.5,2.2],[96.5,28.5,2],[112,31.2,1.8],[119.4,28.5,2.6],[124.5,28.5,2.6],[134,31.2,1.6],[146,31.2,1.8],[153.4,28.5,2.8],[160.4,28.5,2.6],[168,31.2,1.6],[178,31.2,2],[188.6,31.2,2.4],[196,31.2,2]];p.guys=[];p.guy4=q.fun.map(([x])=>x);
  p.mach=[72,74];p.eng=['Low pressure turbine','Reciprocating engines',91.5];p.near=1;p.rust=.05;p.gm=.95;p.tran=.5;p.deco=titanicPaint;p.inside=titanicInside;return p}
function titanicPaint(k){const{o,R,box,line,disc,blob,grad,win,port,door,clip,ht,p,pt}=k,W='#f1eee4',q=TITANIC,H=p.polys.filter(a=>a.z===2),F=p.polys.filter(a=>a.z===3),hull=p.polys.filter(a=>a.z===1);
  const lid=(x0,x1,y,t=.16)=>{box(o,x0,y-t,x1-x0,t,'#faf8f0');box(o,x0,y-t-.05,x1-x0,.06,'rgba(0,0,0,.5)');grad(o,x0,y-t-.7,x1-x0,.65,[[0,'rgba(20,24,30,.38)'],[1,'rgba(20,24,30,0)']]);ht(x0,y-t,x1-x0,t,.35)};
  const pane=(x,y,w,h,c='rgba(60,58,50,.75)')=>{win(x,y,w,h,c);box(o,x+w/2-.03,y,.06,h,'rgba(230,226,212,.85)');box(o,x,y+h*.70,w,.05,'rgba(230,226,212,.8)')};
  const plate=(x0,x1,y0,y1)=>{box(o,x0,y0,x1-x0,y1-y0,W);for(let x=x0+2+R()*2;x<x1;x+=5+R()*1.5)line(o,x,y0,x,y1,.035,'rgba(60,60,60,.25)');for(let i=0;i<(x1-x0)*.35;i++)box(o,x0+R()*(x1-x0),y0+R()*(y1-y0),.8+R()*3,.3+R()*.8,R()<.5?'rgba(120,110,90,.045)':'rgba(255,255,255,.10)')};
  // C deck: pairs of ports, a shade larger than those in the black
  {const a=H[0];o.save();clip(o,[a]);plate(46,215.5,19,22.9);for(let x=49;x<213;x+=2.9){const g=Math.sin(x*.9)*.5+.5;if(g<.12)continue;port(x,21.05,.23,'#8d8a80');if(R()<.8)port(x+.85,21.05,.23,'#8d8a80')}lid(46,215.5,22.66,.14);o.restore()}
  // B deck: windows of the suites, never evenly spaced
  {const a=H[1];o.save();clip(o,[a]);plate(46,215.5,22.4,25.8);for(let x=49;x<212.5;){const n=1+(R()*4|0),w=R()<.5?.78:1.02;for(let i=0;i<n&&x<212.5;i++){pane(x,23.55,w,1.22);x+=w+.42}x+=.4+R()*1.3;if(R()<.05){door(x-.3,22.6,1.95);x+=1}}lid(46,215.5,25.6);o.restore()}
  // A deck promenade: screens with tall windows forward, open rail and posts aft, the lit house front back in the shade
  {const a=H[2],sp=133;o.save();clip(o,[a]);box(o,56,25.4,155,3.4,'#37352f');ht(56,26.6,155,1.5,-.9);grad(o,56,25.4,155,3.3,[[0,'rgba(0,0,0,.08)'],[1,'rgba(0,0,0,.62)']]);for(let x=59;x<sp;x+=2.2)if(R()<.88)win(x,26.4,.95,1.25,'rgba(0,0,0,.4)');for(let x=64;x<sp;x+=15+R()*8)box(o,x,25.6,1,2.15,'#5e4630');
    for(let x=57.3;x<sp;x+=2.75){box(o,x,25.5,.17,3,W);box(o,x-.35,28.1,.87,.10,W);ht(x,25.5,.17,3,.3)}box(o,56,25.5,sp-56,1.02,'#eae6d9');for(let x=57;x<sp;x+=1.35)box(o,x,25.62,.05,.8,'rgba(0,0,0,.16)');box(o,56,26.52,sp-56,.10,'#7a5630');
    box(o,sp,25.4,78,1.15,W);box(o,sp,27.86,78,.9,W);for(let x=sp;x<209.5;x+=1.55){box(o,x,26.5,.15,1.4,W);if(R()<.96)win(x+.15,26.55,1.4,1.32,'rgba(240,236,226,.9)');box(o,x+.83,26.55,.05,1.32,'rgba(240,236,226,.9)')}lid(56,211,28.62);o.restore()}
  // boat deck: officers' quarters and wheelhouse forward, then the tank room, lounge roof, smoking room casing and second class entrance
  q.houses.forEach(([a,b],i)=>{const h=H[3+i];o.save();clip(o,[h]);plate(a-.5,b+.5,28.3,31.4);if(i===5){for(let x=a+1;x<197;x+=1.7)pane(x,29.7,.74,.92);door(198,28.6,1.95);for(let x=200.2;x<208;x+=1.1)win(x,29.75,.92,1.0,'rgba(40,36,30,.8)');box(o,200,28.6,9,1,'#8a6238');for(let x=200.3;x<208.6;x+=.42)line(o,x,28.6,x,29.55,.03,'rgba(0,0,0,.35)');box(o,200,29.52,9,.12,'#5e4122')}
      else for(let x=a+1;x<b-1.3;){if(R()<.16){door(x,28.6,1.95);x+=1.7}else if(i===3&&R()<.7){pane(x,29.35,1.2,1.4);x+=2.1}else{pane(x,29.7,.72,.92);x+=1.5+R()*.8}}
      grad(o,a,28.4,b-a,3,[[0,'rgba(24,30,40,.36)'],[.5,'rgba(24,30,40,.16)'],[1,'rgba(24,30,40,.10)']]);lid(a-.4,b+.4,31.14);o.restore()});
  q.cas.forEach(([a,b],i)=>{o.save();clip(o,[H[3+q.houses.length+i]]);box(o,a-.5,28.3,b-a+1,3,'#d9d5c8');for(let x=a+1.1;x<b-1;x+=2.1){box(o,x,29.1,1.5,1.3,'#4a4a45');for(let y=29.2;y<30.4;y+=.22)box(o,x,y,1.5,.09,'#8d8a80')}lid(a-.4,b+.4,31.14);o.restore()});
  // funnels: buff below, black for the top quarter, raked back one foot in six
  for(const f of F){const[[x0,y0],[x1],[x2,y1]]=f.p,w=x1-x0,s=(x2-x1)/(y1-y0),h=y1-y0,at=y=>x0+(y-y0)*s;o.save();clip(o,[f]);for(let y=y0;y<y1;y+=.25)grad(o,at(y),y,w,.27,[[0,'#2f2516'],[.10,'#655031'],[.34,'#a08156'],[.58,'#bf9e70'],[.74,'#a6865a'],[.92,'#615033'],[1,'#2c2315']],1);
    const cap=y1-h*.25;for(let y=cap;y<y1;y+=.25)grad(o,at(y),y,w,.27,[[0,'#050505'],[.35,'#17181a'],[.6,'#2b2c2e'],[.8,'#1a1b1c'],[1,'#050505']],1);
    for(let y=y0+1.9;y<y1;y+=1.95){line(o,at(y),y,at(y)+w,y,.05,'rgba(0,0,0,.36)');line(o,at(y),y-.06,at(y)+w,y-.06,.03,'rgba(255,255,255,.16)');ht(at(y),y,w,.12,.12)}
    line(o,at(y0)+w*.86,y0,at(y1-.4)+w*.86,y1-.4,.16,'rgba(30,22,12,.85)');line(o,at(y0)+w*.93,y0,at(y1-2)+w*.93,y1-2,.11,'rgba(30,22,12,.8)');for(let y=y0;y<y1-1;y+=.36)line(o,at(y)+w*.46,y,at(y)+w*.46+.36,y,.03,'rgba(0,0,0,.35)');
    for(let i=0;i<14;i++){const y=cap-R()*3,l=1+R()*4,X=at(y)+R()*w;grad(o,X-.1,y-l,.1+R()*.2,l,[[0,'rgba(16,10,6,.26)'],[1,'rgba(16,10,6,0)']])}box(o,at(y1)-1,y1-.32,w+2,.32,'#2f2e2d');grad(o,at(y0),y0,w,1.4,[[0,'rgba(0,0,0,.5)'],[1,'rgba(0,0,0,0)']]);
    // whistles, three to a funnel
    const yb=y0+h*.62;for(const u of[.90,.97])box(o,at(yb)+w*u-.1,yb,.22,1.1,'#d2ab55');o.restore()}
  // the hull: lapped strakes, rows of ports deck by deck, doors, and red lead below the water
  o.save();clip(o,hull);const L=269,lo=p.wl+.2;box(o,-2,-1,L+4,30,pt.hull);
  const st=1.62;for(let j=0,y=.4;y<28;y+=st,j++){if(j&1)ht(-1,y,L+2,st,.05);line(o,-1,y,L+1,y,.045,'rgba(0,0,0,.55)');line(o,-1,y+.05,L+1,y+.05,.03,'rgba(255,255,255,.07)');for(let x=(j%3)*2.9;x<L;x+=8.6){line(o,x,y,x,y+st,.035,'rgba(0,0,0,.45)');line(o,x+.04,y,x+.04,y+st,.02,'rgba(255,255,255,.05)')}}
  for(let i=0;i<280;i++)box(o,R()*L,lo+R()*12,1+R()*6,.4+R()*1.3,R()<.5?'rgba(255,255,255,.018)':'rgba(0,0,0,.05)');
  const lift=x=>q.c(x)-19.7;for(const[y,s,r]of[[11.75,2.5,.17],[14.6,1.9,.19],[17.7,1.75,.20]])for(let x=6;x<262;x+=s){if(y<12&&(x<30||x>246))continue;const g=Math.sin(x*1.3+y*3)*.5+.5;if(g<.15)continue;port(x+(R()<.15?.25:0),y+lift(x)*(y>17?.95:y>14?.8:.5),r,'#3d3f3f')}
  for(const x of[52,69,103,148,186,216]){ht(x,14,1.7,2.1,.04);o.strokeStyle='rgba(0,0,0,.45)';o.lineWidth=.05;o.strokeRect(x,14,1.7,2.1);line(o,x,16.15,x+1.7,16.15,.04,'rgba(255,255,255,.2)')}
  for(let i=0;i<20;i++){const x=10+R()*245,y=12+R()*6.6,l=.8+R()*2.4;box(o,x-.12,y,.26,.12,'rgba(0,0,0,.9)');grad(o,x-.06,y-l,.1+R()*.1,l,[[0,'rgba(120,64,32,.26)'],[1,'rgba(120,64,32,0)']])}
  // white forecastle, white poop, and the thin gold line that runs her whole length under them
  const band=(d,t,c,a=-1,b=L+1)=>{o.fillStyle=c;o.beginPath();for(let x=a;x<=b;x+=2)o.lineTo(x,q.c(Math.max(0,x))+d);for(let x=b;x>=a;x-=2)o.lineTo(x,q.c(Math.max(0,x))+d-t);o.closePath();o.fill()};
  band(4,4.5,W,231,L+2);band(4,4.5,W,-2,32);band(-.02,.5,W);band(-.62,.16,'#cfa24a');for(let x=236;x<262;x+=2.6)port(x,q.c(x)+1.35,.2,'#a9a698');for(let x=4;x<30;x+=2.4)port(x,q.c(x)+1.35,.2,'#a9a698');line(o,231.3,q.c(231)+.1,231.3,q.c(231)+2.8,.08,'rgba(0,0,0,.4)');
  // red lead
  o.save();o.beginPath();o.rect(-2,-1,L+4,lo+1);o.clip();const g=o.createLinearGradient(0,0,0,lo);g.addColorStop(0,'#421713');g.addColorStop(.55,'#64231c');g.addColorStop(1,'#7a2d24');o.fillStyle=g;o.fillRect(-2,-1,L+4,lo+1);for(let j=0,y=.4;y<lo;y+=st,j++){line(o,-1,y,L+1,y,.045,'rgba(0,0,0,.4)');line(o,-1,y+.05,L+1,y+.05,.03,'rgba(255,200,180,.10)');for(let x=(j%3)*2.9;x<L;x+=8.6)line(o,x,y,x,y+st,.035,'rgba(0,0,0,.32)')}
  for(let i=0;i<420;i++){const x=R()*L,y=R()*lo,r=.3+R()*1.6,c=o.createRadialGradient(x,y,0,x,y,r),v=R()<.5?'30,34,20':'190,110,90';c.addColorStop(0,`rgba(${v},.12)`);c.addColorStop(1,`rgba(${v},0)`);o.fillStyle=c;o.fillRect(x-r,y-r,r*2,r*2)}
  line(o,87,2.2,178,2.2,.22,'rgba(0,0,0,.55)');line(o,87,2.35,178,2.35,.07,'rgba(255,210,190,.25)');ht(87,2.05,91,.3,.4);
  line(o,14.5,.2,14.5,12,.12,'rgba(0,0,0,.7)');for(let y=1.4;y<11;y+=1.6)box(o,13.6,y,1.7,.3,'rgba(0,0,0,.4)');for(let y=2.2;y<10;y+=1.3)line(o,8,y,14.4,y,.04,'rgba(0,0,0,.3)');
  blob(o,[[17.4,3.2],[34,3.6],[40,4.5],[34,5.4],[26,5.2],[17.4,4.8]],'rgba(0,0,0,.20)');ht(17.4,3.3,20,1.6,.25);for(const x of[126,138,150])for(const u of[0,.75])disc(o,x+u,3.4,.24,'#120806');o.restore();
  for(const x of[19,257.5])for(let y=.6;y<lo+2.4;y+=1)for(const[u,v]of[[0,.38],[.18,.38],[0,.05]])box(o,x+u,y+v-.3,.12,.26,'rgba(235,232,220,.7)');
  {const xb=256.5,yb=20.4;ht(xb-.9,yb-.9,1.9,2.4,.5);disc(o,xb,yb+.7,.66,'#050606');line(o,xb,yb+.7,xb+.3,yb-1.2,.26,'#24282a');line(o,xb-.9,yb-.4,xb+.3,yb-1.3,.3,'#24282a');line(o,xb+1.4,yb-.2,xb+.3,yb-1.3,.3,'#24282a');line(o,xb-.04,yb+.6,xb+.24,yb-1.1,.07,'rgba(255,255,255,.25)');grad(o,xb-.2,yb-4.4,.7,3.2,[[0,'rgba(120,64,32,.4)'],[1,'rgba(120,64,32,0)']])}
  const nm=(t,x,y,z,a)=>{o.save();o.translate(x,y);o.scale(1,-1);o.font=`600 ${z}px "Barlow Condensed",sans-serif`;o.letterSpacing='.32px';o.textAlign=a;o.fillStyle='#d9b45a';o.fillText(t,0,0);o.restore()};nm('TITANIC',262.5,q.c(259)-2.1,1.05,'right');nm('TITANIC',2.6,q.c(4)-2,.85,'left');o.restore()}
function titanicInside(k){const{g,R,box,line,disc,ring,blob,grad,glow}=k,{rnd,pick,lamp,cyl,shade,bones,pipe,rooms,mach,turb,boiler,uptakes,edges}=innards(k),q=TITANIC;box(g,-2,-1,274,58,'#15171a');
  bones(10,0,249,1.5,'#3a3b38',1.5);for(let x=17;x<257;x+=1.5)disc(g,x+.75,.75,.28,'#141514');shade(10,0,249,1.5);
  rooms(0,21,13.5,3,'steer');rooms(0,21,10.5,3,'store');box(g,8,1.5,13,9,'#24302f');bones(14,1.5,7,9,'#2f3a38');shade(14,1.5,7,9);
  // after holds round the shaft tunnel, cold rooms, dynamos
  for(const[a,b]of[[21,37.5],[37.5,54]]){rooms(a,b,1.5,3,'store');rooms(a,b,4.5,3,'store');rooms(a,b,7.5,3,'third')}
  mach(54,73.5,'#454a45');for(let i=0;i<4;i++){const x=56+i*4.2;box(g,x,1.6,3.6,.4,'#2b2f2e');disc(g,x+1.1,3,1.1,'#59655f');ring(g,x+1.1,3,.85,.13,'#b0763a');disc(g,x+1.1,3,.4,'#c08a4a');box(g,x+2.3,2,1.1,1.9,'#3f574e');box(g,x+2.35,3.9,1,.25,'#9a7d47')}rooms(54,73.5,7.5,3,'store');shade(54,1.5,19.5,6);
  // low pressure turbine on the center shaft, condensers either side of it
  mach(73.5,91.5,'#454a45');turb(76,13,4.6,2.6,6);box(g,77,7.6,11,2.1,'#3c5249');for(let x=78;x<88;x+=2.4)ring(g,x,8.6,.6,.1,'#b0b2a8');lamp(82,9.6,3);shade(73.5,1.5,18,9,.9);
  {const r=.26;box(g,16,4.2-r,61,r*2,'#8d9190');box(g,16,4.24,61,.09,'#e2e4e0');box(g,16,4.2-r,61,.12,'#3b3e3d');for(let x=20;x<74;x+=4.8){box(g,x,1.6,.9,3,'#35433d');box(g,x-.1,4.6,1.1,.3,'#9a7d47')}}
  // reciprocating engines: four cylinders in a row, standing through three decks
  box(g,91.5,1.5,21,15,'#41453f');bones(91.5,1.5,21,12,'#41453f',1.5);box(g,92.6,1.6,18.6,1.5,'#2a2e2d');{const D=[2.46,2.46,2.13,1.37],X=[94.9,99.6,104.3,108.6];X.forEach((x,i)=>{const r=D[i]*.88;for(const s of[-1,1]){blob(g,[[x+s*r*.95,3],[x+s*r*1.25,3],[x+s*r*.8,8.8],[x+s*r*.5,8.8]],'#54625a');line(g,x+s*r*1.05,3.1,x+s*r*.66,8.7,.07,'rgba(255,255,255,.18)')}const a=[.6,2.2,3.7,5.3][i],cx=x+Math.cos(a)*.75,cy=3.7+Math.sin(a)*.75;disc(g,x,3.7,1.15,'#2f3331');ring(g,x,3.7,1.1,.16,'#8b9089');line(g,cx,cy,x,7.6+Math.sin(a)*.8,.3,'#b9bcb4');disc(g,cx,cy,.36,'#a58349');line(g,x,7.6+Math.sin(a)*.8,x,9,.22,'#d5d7cf');cyl(x-r,8.9,r*2,3.4,'#23302b','#7f9a8d','#476057');box(g,x-r-.12,8.8,r*2+.24,.26,'#33463e');box(g,x-r-.12,12.2,r*2+.24,.3,'#33463e');for(let b=x-r;b<x+r;b+=.4){disc(g,b+.1,12.35,.07,'#b7b9ae');disc(g,b+.1,8.93,.06,'#b7b9ae')}});box(g,92.4,3.56,19,.3,'#9da19c');for(const y of[6.4,8.6]){box(g,92,y,20,.07,'#8e8f86');for(let x=92.4;x<112;x+=1.1)line(g,x,y,x,y+1,.035,'#9a9b92');line(g,92,y+1,112,y+1,.05,'#a8a99f')}pipe(92,112,13.1,.36,'#8b8577','rgba(255,255,255,.25)');for(const x of[97,102,107])lamp(x,7.8,3)}shade(91.5,1.5,21,13,.8);
  // six boiler rooms
  for(const[a,b]of[[123,141],[141,159],[159,177],[177,193.5],[193.5,210]])boiler(a,b-a);
  {const x=112.5;bones(x,1.5,10.5,9,'#3b332d',1.5);pipe(x,x+10.5,9.7,.32,'#94907f','rgba(255,255,255,.28)');box(g,x,1.5,1.5,7.4,'#1b1918');for(let i=0;i<80;i++)disc(g,rnd(x,x+1.5),rnd(1.6,7.6),rnd(.12,.26),pick(['#0c0b0b','#211e1d','#2c2826']));cyl(x+3.4,1.95,3.6,4.8,'#161413','#77706a','#3f3a36');for(const u of[0,1.7,3.4])box(g,x+3.4+u,1.9,.16,4.9,'#2a2624');for(const v of[1,2,2.9]){g.save();g.beginPath();g.rect(x+7.05,1.95+v-.36,.37,.72);g.clip();glow(g,x+6.6,1.95+v-.5,1.2,1,'#ff9a3c');g.restore();lamp(x+7.7,1.95+v,1.6,'255,130,40')}blob(g,[[x+3.6,6.7],[x+6.8,6.7],[x+7.6,8.6],[x+5,8.6]],'#4a3f36');shade(x,1.5,10.5,9)}
  // forward holds, mail room, the firemen's passage, the peak
  rooms(210,225,1.5,3,'store');rooms(225,241.5,1.5,3,'store');rooms(241.5,255,1.5,3,'store');rooms(210,225,4.5,3,'store');rooms(225,255,4.5,3,'store');rooms(210,225,7.5,3,'store');rooms(225,241.5,7.5,3,'third');rooms(241.5,257,7.5,3,'crew');box(g,255,1.5,12,9,'#26302e');bones(255,1.5,10,9,'#2c3735');shade(255,1.5,11,9,1.2);
  {const x=212;box(g,x,4.6,5.5,2.7,'#8a7a58');for(let i=0;i<14;i++)blob(g,[[x+rnd(.2,4.6),4.7],[x+rnd(.2,4.6)+.7,4.7],[x+rnd(1,4),5.6]],pick(['#b8a57a','#a08c60','#c7b68c']));lamp(x+3,6.9,2)}
  // F, E, D, C decks
  rooms(21,54,10.5,3,'third');rooms(54,73.5,10.5,3,'first');rooms(112.5,141,10.5,3,'galley');rooms(141,171,10.5,3,'saloon');rooms(171,193.5,10.5,3,'crew');rooms(193.5,255,10.5,3,'third');rooms(255,268,10.5,3,'store');
  {const x=177.5;box(g,x,10.6,11,2.8,'#9fb7b4');for(let a=x;a<x+11;a+=.5)line(g,a,10.6,a,13.4,.02,'rgba(0,0,0,.14)');box(g,x+1,10.6,9,1.5,'#3f8b93');box(g,x+1,12,9,.12,'#cfeeee');lamp(x+5.5,13,3)} // the swimming bath
  rooms(21,73.5,13.5,3,'third');rooms(73.5,91.5,10.5,6,'crew');rooms(112.5,160,13.5,3,'crew');rooms(160,210,13.5,3,'first');rooms(210,255,13.5,3,'third');rooms(255,269,13.5,3,'store');
  rooms(0,54,16.5,3,'third');rooms(54,92,16.5,3,'saloon');rooms(92,134,16.5,3,'galley');rooms(134,172,16.5,3,'saloon');rooms(172,212,16.5,3,'first');rooms(212,269,16.5,3,'third');
  rooms(0,32,19.5,6,'crew');rooms(32,48,19.5,3,'third');rooms(47,75,19.5,3,'lounge');rooms(75,213.5,19.5,3,'first');rooms(214,232,19.5,3,'store');rooms(231,269,19.5,7,'crew');
  rooms(47,72,22.5,3,'lounge');rooms(72,114,22.5,3,'saloon');rooms(114,214.5,22.5,3,'first');rooms(57,96,25.5,3,'lounge');rooms(96,120,25.5,3,'saloon');rooms(120,150,25.5,3,'lounge');rooms(150,210,25.5,3,'first');
  rooms(58.5,75,28.5,2.8,'crew');rooms(79.5,94.5,28.5,2.8,'store');rooms(99,117,28.5,2.8,'lounge');rooms(126,151.5,28.5,2.8,'lounge');rooms(162,184.5,28.5,2.8,'crew');rooms(186,199,28.5,2.8,'first');
  // wheelhouse
  {box(g,199,28.5,9.5,2.8,'#8b7a5c');box(g,199,28.5,9.5,.12,'#4d3318');box(g,204,29.6,4.5,1,'#a9c2c6');for(const x of[204.6,206.6]){box(g,x-.09,28.6,.18,1.05,'#c79a4a');disc(g,x,29.75,.26,'#e6e0cc');ring(g,x,29.75,.26,.06,'#c79a4a')}ring(g,202.4,29.45,.55,.09,'#5a3416');for(let i=0;i<6;i++){const a=i*1.047;line(g,202.4,29.45,202.4+Math.cos(a)*.78,29.45+Math.sin(a)*.78,.06,'#5a3416')}lamp(203,30.9,2.6)}
  // the grand staircase: oak, seven decks, a glass dome over it; and the plainer one aft
  for(const[x0,n]of[[174,6],[106,4]])for(let d=0;d<n;d++){const y=(n===6?13.5:19.5)+d*3;box(g,x0,y,6.8,3,'#6d4a2b');for(let i=0;i<9;i++){const u=d%2?i:8-i;box(g,x0+.5+u*.62,y+.08+i*.32,.8,.12,'#c9a878');box(g,x0+.5+u*.62,y+.2+i*.32,.06,.75,'#e0c98c')}box(g,x0,y,.2,3,'#e9dcc0');box(g,x0+6.6,y,.2,3,'#e9dcc0');lamp(x0+3.4,y+2.4,3)}
  uptakes(13.6);edges()}
FLEET.unshift({id:'titanic',name:'RMS Titanic',kind:'Ocean liner, 1912',note:'269 m, four funnels, 16 watertight compartments. She floats with four of them flooded, not five.',make:titanic});
if(typeof module!=='undefined')module.exports={titanic};
