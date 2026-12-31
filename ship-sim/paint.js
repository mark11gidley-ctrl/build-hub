'use strict';
// Paints each ship twice: the cutaway you see inside, and her outside plating. Alpha below 1 marks things that glow.
function painter(sh){
  const p=sh.plan,W=p.W,H=p.H,dx=p.dx,big=p.deco&&(navigator.deviceMemory||8)>=4,s=Math.max(8,Math.min(44,Math.floor((big?6144:4096)/W),Math.floor(Math.sqrt((big?7.6e6:3.4e6)/(W*H))))),pt=p.paint,wood=p.style==='wood';
  let seed=7;for(const c of p.name||p.id||'x')seed=(seed*31+c.charCodeAt(0))|0;const R=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
  const mk=()=>{const c=document.createElement('canvas');c.width=W*s;c.height=H*s;const g=c.getContext('2d');g.setTransform(s/dx,0,0,-s/dx,s,H*s);g.lineCap='butt';return[c,g]};
  const[ci,g]=mk(),[co,o]=mk();
  // a third, coarser sheet holds the shape of things: how far each detail stands out from the plating, in shades of grey
  const hs_=s/2,ch=document.createElement('canvas');ch.width=Math.ceil(W*hs_);ch.height=Math.ceil(H*hs_);const hq=ch.getContext('2d',{willReadFrequently:true});hq.setTransform(hs_/dx,0,0,-hs_/dx,hs_,H*hs_);hq.fillStyle='rgb(128,128,128)';hq.fillRect(-dx,0,W*dx,H*dx);
  const ht=(x,y,w,h,d)=>{const v=Math.round(Math.max(0,Math.min(255,128+d*160)));hq.fillStyle=`rgb(${v},${v},${v})`;hq.fillRect(x,y,w,h)};
  const box=(q,x,y,w,h,c)=>{q.fillStyle=c;q.fillRect(x,y,w,h)};
  const glow=(q,x,y,w,h,c)=>{q.clearRect(x,y,w,h);q.globalAlpha=.55;q.fillStyle=c;q.fillRect(x,y,w,h);q.globalAlpha=1};
  const disc=(q,x,y,r,c)=>{q.fillStyle=c;q.beginPath();q.arc(x,y,r,0,7);q.fill()};
  const ring=(q,x,y,r,w,c)=>{q.strokeStyle=c;q.lineWidth=w;q.beginPath();q.arc(x,y,r,0,7);q.stroke()};
  const line=(q,x,y,a,b,w,c)=>{q.strokeStyle=c;q.lineWidth=w;q.beginPath();q.moveTo(x,y);q.lineTo(a,b);q.stroke()};
  const blob=(q,pts,c)=>{q.fillStyle=c;q.beginPath();pts.forEach(([a,b],i)=>i?q.lineTo(a,b):q.moveTo(a,b));q.closePath();q.fill()};
  if(pt.ice){for(const q of[g,o]){const l=q.createLinearGradient(0,0,0,H*dx);l.addColorStop(0,'#4f93a8');l.addColorStop(.6,'#9fd0da');l.addColorStop(.8,'#e8f4f6');l.addColorStop(1,'#ffffff');q.fillStyle=l;q.fillRect(-dx,0,W*dx,H*dx);for(let i=0;i<70;i++){const x=R()*W*dx,y=R()*H*dx,a=R()*3;q.globalAlpha=.12+R()*.2;blob(q,[[x,y],[x+Math.cos(a)*9*R(),y+6*R()],[x+8*R(),y-7*R()]],R()<.5?'#ffffff':'#2f6f88')}q.globalAlpha=1}return{inside:ci,outside:co}}
  // ---- rooms: cells joined by anything that is not a plate
  const N=sh.cells.length,par=Int32Array.from({length:N},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  for(const e of sh.edges)if(e.cA>=0&&e.cB>=0&&e.m.k===K.FRAME)par[find(e.cA)]=find(e.cB);
  const rooms=new Map();sh.cells.forEach((c,i)=>{const r=find(i);let q=rooms.get(r);if(!q)rooms.set(r,q={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9,n:0,ty:{},z:c.z});q.x0=Math.min(q.x0,(c.i-1)*dx);q.x1=Math.max(q.x1,c.i*dx);q.y0=Math.min(q.y0,c.j*dx);q.y1=Math.max(q.y1,(c.j+1)*dx);q.n++;q.ty[c.ty]=(q.ty[c.ty]||0)+1});
  const main=q=>{for(const t of[C.BOILER,C.ENGINE,C.CARGO,C.COAL,C.BALLAST,C.FUNNEL,C.FOAM,C.SOLID])if(q.ty[t]>q.n*.16)return t;return C.ROOM};
  const pal={cabin:['#8b8470','#7f8783','#8a7c69','#938a74','#767f7c','#857b72'],fine:['#6b4a3a','#6d5f45','#4c5a53','#74603f','#5e4c4a']};
  box(g,-dx,0,W*dx,H*dx,'#2b2a28');
  if(p.inside)p.inside({g,R,box,glow,disc,ring,line,blob,p,dx,grad:(q,x,y,w,h,st,hor)=>{const l=hor?q.createLinearGradient(x,0,x+w,0):q.createLinearGradient(0,y,0,y+h);for(const[k,c]of st)l.addColorStop(k,c);q.fillStyle=l;q.fillRect(x,y,w,h)}});else for(const q of rooms.values()){const w=q.x1-q.x0,h=q.y1-q.y0,x=q.x0,y=q.y0,t=main(q);const lowdeck=q.z===1&&y<p.wl;
    const wall=(c,d)=>{box(g,x,y,w,h,c);const l=g.createLinearGradient(0,y,0,y+h);l.addColorStop(0,'rgba(0,0,0,.42)');l.addColorStop(.45,'rgba(0,0,0,.08)');l.addColorStop(1,'rgba(255,236,190,.16)');g.fillStyle=l;g.fillRect(x,y,w,h);{const q=Math.min(w*.3,1.6);for(const[a,b]of[[x,x+q],[x+w,x+w-q]]){const l=g.createLinearGradient(a,0,b,0);l.addColorStop(0,'rgba(0,0,0,.5)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(Math.min(a,b),y,q,h)}for(let k=x+.4;k<x+w;k+=.8)box(g,k,y+h-.24,.09,.24,'rgba(0,0,0,.45)');line(g,x,y+h-.34,x+w,y+h-.34,.09,'rgba(150,140,120,.35)')}if(d)for(let k=x+1;k<x+w;k+=d)line(g,k,y,k,y+h,.05,'rgba(0,0,0,.16)')};
    if(h<=dx*1.01&&y<dx*.9&&!wood&&q.z===1){wall('#3b3a37',0);for(let k=x+dx;k<x+w;k+=dx)box(g,k-.12,y,.24,h,'#23221f');continue}
    if(t===C.BALLAST){wall('#31403f',2);for(let k=x;k<x+w;k+=3)line(g,k,y,k,y+h,.14,'#223030');continue}
    if(t===C.FUNNEL){box(g,x,y,w,h,'#2a221d');for(let k=1;k<4;k++)box(g,x+w*k/4-.1,y,.2,h,'#15110f');continue}
    if(t===C.COAL){wall('#2a2826',0);for(let i=0;i<w*h*5;i++)disc(g,x+R()*w,y+R()*h*(.75),.2+R()*.35,['#0e0d0d','#1c1a1a','#262322'][R()*3|0]);continue}
    if(t===C.BOILER){wall('#43352b',3);line(g,x,y+h-1,x+w,y+h-1,.4,'#6d5a44');line(g,x,y+h-1.7,x+w,y+h-1.7,.2,'#8a4a34');
      const bs=sh.cells.filter(c=>c.ty===C.BOILER&&(c.i-1)*dx>=x&&c.i*dx<=x+w+.01&&c.j*dx>=y&&c.j*dx<y+h);let a=1e9,b=-1e9,tp=0;for(const c of bs){a=Math.min(a,(c.i-1)*dx);b=Math.max(b,c.i*dx);tp=Math.max(tp,(c.j+1)*dx)}
      const D=tp-y,n=Math.max(1,Math.round((b-a)/(D*1.05)));for(let k=0;k<n;k++){const cx=a+(b-a)*(k+.5)/n,r=Math.min(D*.48,(b-a)/n*.48),cy=y+r+.25;disc(g,cx,cy,r,'#1f1c1b');disc(g,cx,cy,r*.93,'#4a4541');ring(g,cx,cy,r*.8,.12,'#2a2725');for(const[u,v]of[[-.42,-.2],[0,-.38],[.42,-.2]]){disc(g,cx+u*r,cy+v*r,r*.21,'#191615');g.save();g.beginPath();g.arc(cx+u*r,cy+v*r,r*.14,0,7);g.clip();glow(g,cx+u*r-r*.2,cy+v*r-r*.2,r*.4,r*.4,'#ff8a2b');g.restore()}line(g,cx,cy+r,cx,y+h,.5,'#5b4c40');disc(g,cx,cy+r*.45,r*.16,'#d8cba2')}
      continue}
    if(t===C.ENGINE){wall('#4a4a41',3);const n=Math.max(1,Math.round(w/8));for(let k=0;k<n;k++){const a=x+w*(k+.12)/n,b=w/n*.76,hh=Math.min(h*.86,7);for(let i=0;i<4;i++){const u=a+b*(i+.5)/4,cw=b/4*(.55+.13*i);blob(g,[[u-b/9,y],[u-b/26,y+hh*.62],[u+b/26,y+hh*.62],[u+b/9,y]],'#6f7268');box(g,u-cw/2,y+hh*.6,cw,hh*.36,i%2?'#3b5550':'#46635c');box(g,u-cw/2,y+hh*.93,cw,hh*.05,'#a8894c');disc(g,u,y+hh*.2,hh*.13,'#2b2b28');line(g,u,y+hh*.2,u+hh*.08*(i%2?1:-1),y+hh*.6,.16,'#b9b7ab')}line(g,a,y+hh*.52,a+b,y+hh*.52,.12,'#c7a75d')}line(g,x,y+.7,x+w,y+.7,.42,'#8f8d82');line(g,x,y+h-.6,x+w,y+h-.6,.35,'#7a6a4b');continue}
    if(t===C.CARGO&&p.oil){wall('#2a2620',0);box(g,x,y,w,h*.93,'#0f0d0b');const l=g.createLinearGradient(0,y+h*.93,0,y+h*.7);l.addColorStop(0,'rgba(150,120,70,.5)');l.addColorStop(1,'rgba(150,120,70,0)');g.fillStyle=l;g.fillRect(x,y+h*.7,w,h*.23);continue}
    if(t===C.CARGO&&pt.boxes&&q.z===2){const c=['#a63d2f','#2f6d8a','#c98b2e','#4f7f52','#8c8f92','#6a3f6b','#d0c8b6'][R()*7|0];box(g,x,y,w,h,c);for(let k=x+.3;k<x+w;k+=.55)line(g,k,y+.2,k,y+h-.2,.12,'rgba(0,0,0,.28)');box(g,x,y,w,.2,'rgba(0,0,0,.45)');box(g,x,y+h-.2,w,.2,'rgba(255,255,255,.18)');box(g,x+w-.25,y,.25,h,'rgba(0,0,0,.35)');continue}
    if(t===C.CARGO&&(p.id==='ferry'||p.id==='carrier')&&h>5){wall(p.id==='ferry'?'#5d625f':'#59645f',6);const yb=y+.1;if(p.id!=='ferry')for(let a=x+3;a<x+w-11;a+=12.5){const c='#3f5a70';blob(g,[[a,yb+2.1],[a+1.4,yb+2.6],[a+7,yb+2.7],[a+9.2,yb+2.3],[a+9.2,yb+1.5],[a+6,yb+1.2],[a+1,yb+1.7]],c);blob(g,[[a,yb+2],[a-.2,yb+3.9],[a+1.2,yb+3.8],[a+2,yb+2.4]],c);box(g,a+4.4,yb+2.6,2,.8,'#a9c7cc');blob(g,[[a+4,yb+1.7],[a+4.3,yb+6],[a+6,yb+6],[a+6.8,yb+1.7]],'#4b6880');disc(g,a+5,yb+4.4,.5,'#d9d4c4');line(g,a+9.3,yb+.6,a+9.3,yb+3.2,.14,'#22282b');disc(g,a+6.4,yb+.5,.5,'#141414')}
      continue}
    if(t===C.CARGO){wall(wood?'#5a4028':'#4a463c',4);const sub=pt.sub||pt.grey;if(sub){for(let k=0;k<h/1.1-1;k++){box(g,x+.4,y+.35+k*1.1,w-.8,.55,'#5c6b57');disc(g,x+w-.5,y+.62+k*1.1,.28,'#8a3b2c')}continue}
      if(w>25){const hh=h*.52;blob(g,[[x,y],[x,y+hh*.55],...Array.from({length:22},(_,k)=>[x+w*(k+.5)/22,y+hh*(.62+.38*Math.abs(Math.sin(k*.72))+R()*.05)]),[x+w,y+hh*.5],[x+w,y]],'#6d3a26');for(let i=0;i<w*7;i++)disc(g,x+R()*w,y+R()*hh*.62,.16+R()*.28,['#7f4730','#55291b','#8d5236'][R()*3|0])}
      else for(let a=x+.3;a<x+w-1;){const bw=1.1+R()*1.5;let b=y;while(b<y+h*.72){const bh=.9+R()*.8;if(b+bh>y+h-.3)break;if(wood&&R()<.6){box(g,a,b,bw*.9,bh*.95,'#6a4a2c');box(g,a,b+bh*.2,bw*.9,.12,'#2d2621');box(g,a,b+bh*.7,bw*.9,.12,'#2d2621')}else{box(g,a,b,bw*.94,bh*.95,['#8a6b3f','#775a35','#96784b','#5f6a55'][R()*4|0]);g.strokeStyle='rgba(30,20,10,.55)';g.lineWidth=.1;g.strokeRect(a+.05,b+.05,bw*.84,bh*.85)}b+=bh}a+=bw}continue}
    // living spaces
    if(wood){wall('#6b4e31',.9);for(let k=y+.5;k<y+h;k+=.5)line(g,x,k,x+w,k,.04,'rgba(20,10,0,.4)')}
    else if(pt.grey){wall(pt.sub?['#7c8577','#6f7f7c','#8b8a72'][R()*3|0]:'#7f8a86',2);line(g,x,y+h-.35,x+w,y+h-.35,.16,'#5b625f');line(g,x,y+h-.6,x+w,y+h-.6,.08,'#a14a35')}
    else if(q.z===2)wall(pal.fine[R()*5|0],1.4);else wall(pal.cabin[R()*6|0],lowdeck?0:2.6);
    if(h<1.2)continue;const fl=y+.08;
    for(let k=y;k<y+h-1;k+=3){const f=k+.08;const top=Math.min(y+h,k+3);
      for(let a=x+.5;a<x+w-1.2;){const u=R();
        if(pt.grey&&u<.55){box(g,a,f,1.2,1.5,'#54605e');for(let i=0;i<4;i++)disc(g,a+.3+i%2*.6,f+.5+(i>>1)*.55,.17,'#cfd3c0');if(R()<.6){glow(g,a+.2,f+1.15,.4,.22,'#7ef0b0')}a+=1.6}
        else if(wood){if(u<.4){g.strokeStyle='#c9b88f';g.lineWidth=.12;g.beginPath();g.moveTo(a,top-.4);g.quadraticCurveTo(a+.9,top-1.6,a+1.8,top-.4);g.stroke();a+=2.3}else if(u<.7){box(g,a,f,.8,.9,'#5b3d22');box(g,a,f+.25,.8,.08,'#2a211b');a+=1.1}else a+=1}
        else if(q.z===2&&w>9){if(u<.45){box(g,a+.2,f,.12,.75,'#2b1d14');box(g,a-.1,f+.72,.75,.1,'#e8e0cc');box(g,a-.5,f,.35,.5,'#7a2f28');box(g,a+.75,f,.35,.5,'#7a2f28');a+=1.9}else if(u<.6){box(g,a,f,1.6,.45,'#8a3a30');box(g,a,f+.4,.22,.5,'#8a3a30');a+=2.1}else if(u<.7){disc(g,a+.4,f+1.1,.5,'#3f6b3c');box(g,a+.25,f,.3,.6,'#a5703a');a+=1.3}else a+=1}
        else if(u<.4){box(g,a,f+.25,1.9,.22,'#d9d2bd');box(g,a,f,.12,1.7,'#4c3a27');box(g,a+1.8,f,.12,1.7,'#4c3a27');box(g,a,f+1.25,1.9,.2,'#cfc6ac');box(g,a+.1,f+.45,.4,.16,'#fff8e6');a+=2.4}
        else if(u<.6){box(g,a,f,.85,1.95,'#4e3520');disc(g,a+.68,f+.95,.07,'#d9b45c');a+=1.4}
        else if(u<.72){box(g,a,f,.7,.8,'#e6e2d6');disc(g,a+.35,f+1.35,.28,'#b8c6c6');a+=1.2}
        else if(u<.82){for(let i=0;i<5;i++)box(g,a+i*.28,f+i*(top-k)/5.4,.4,.09,'#c2a877');a+=1.9}else a+=1.1}
      for(let a=x+1.6;a<x+w-.6;a+=3.2){line(g,a,top-.05,a,top-.3,.05,'#222');g.save();g.beginPath();g.arc(a,top-.38,.17,0,7);g.clip();glow(g,a-.3,top-.7,.6,.6,'#ffe9b0');g.restore();const r=g.createRadialGradient(a,top-.4,.1,a,top-.4,2.3);r.addColorStop(0,'rgba(255,225,150,.38)');r.addColorStop(1,'rgba(255,225,150,0)');g.fillStyle=r;g.fillRect(Math.max(x,a-1.6),Math.max(y,top-2.4),Math.min(3.2,x+w-a+1.6),2.4)}}
  }
  // ---- outside: the plating as you would see it from a passing boat
  const hull=p.polys.filter(q=>q.z===1),house=p.polys.filter(q=>q.z===2||q.z===6),fun=p.polys.filter(q=>q.z===3);
  const clip=(q,ps)=>{q.save();q.beginPath();for(const a of ps){a.p.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath()}q.clip()};
  const ext=a=>{const xs=a.p.map(v=>v[0]),ys=a.p.map(v=>v[1]);return[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]};
  const grad=(q,x,y,w,h,st,hor)=>{const l=hor?q.createLinearGradient(x,0,x+w,0):q.createLinearGradient(0,y+h,0,y);for(const[k,c]of st)l.addColorStop(k,c);q.fillStyle=l;q.fillRect(x,y,w,h)};
  const LAMP=()=>{const u=R();return u<.62?'#ffcf86':u<.8?'#ffe0ae':'#4a3a28'};
  // a window: frame, then a lamp behind glass (alpha below 1 tells the shader it is glass)
  const win=(x,y,w,h,fr='rgba(0,0,0,.45)')=>{ht(x,y,w,h,-.16);box(o,x-.07,y-.07,w+.14,h+.14,fr);glow(o,x,y,w,h,LAMP())};
  const port=(x,y,r,rim)=>{ht(x-r*1.3,y-r*1.3,r*2.6,r*2.6,.05);ht(x-r,y-r,r*2,r*2,-.10);disc(o,x,y,r*1.42,rim);o.save();o.beginPath();o.arc(x,y,r,0,7);o.clip();glow(o,x-r,y-r,r*2,r*2,LAMP());o.restore()};
  const door=(x,y,h=1.9)=>{ht(x,y,.8,h,-.08);box(o,x-.06,y-.02,.92,h+.1,'rgba(0,0,0,.42)');box(o,x,y,.8,h,pt.grey?'#6d787c':'#7a5a3a');box(o,x+.6,y+h*.45,.1,.1,'#caa75c')};
  const cloth=p.L>60&&!pt.grey&&!pt.boxes&&!wood&&p.id!=='ore'&&p.id!=='tanker'&&p.id!=='trawler';
  box(o,-dx,0,W*dx,H*dx,pt.house||pt.hull);
  const kit={o,g,R,box,glow,disc,ring,line,blob,grad,win,port,door,clip,ext,ht,hq,p,pt,LAMP,dx,W,H};if(p.deco)p.deco(kit);
  const topH=house.length?Math.max(...house.filter(a=>a.z===2).map(a=>ext(a)[3]),0):0;
  if(!p.deco)for(const a of house){const[x0,x1,y0,y1]=ext(a),w=x1-x0,h=y1-y0;o.save();clip(o,[a]);box(o,x0-1,y0-1,w+2,h+2,pt.house);
    if(a.z===6){grad(o,x0,y0,w,h,[[0,'rgba(255,255,255,.22)'],[.28,'rgba(255,255,255,.05)'],[.3,'rgba(0,0,0,.10)'],[1,'rgba(0,0,0,.45)']]);line(o,x0,y0+h*.70,x1,y0+h*.70,.06,'rgba(0,0,0,.5)');for(let x=x0+1;x<x1;x+=2.4)line(o,x,y0,x,y0+h*.7,.05,'rgba(0,0,0,.28)');line(o,x0+w*.3,y0+h*.2,x0+w*.3,y0+h*.65,.08,'rgba(0,0,0,.4)');box(o,x0+w*.55,y0+h*.76,1.1,.18,'rgba(0,0,0,.55)');o.restore();continue}
    if(pt.sub){grad(o,x0,y0,w,h,[[0,'rgba(255,255,255,.10)'],[1,'rgba(0,0,0,.35)']]);o.restore();continue}
    if(p.oil===undefined&&pt.boxes&&w<13&&h>8&&y0>18&&a.t===C.CARGO)0;
    const th=Math.min(3,Math.max(2.1,h/Math.max(1,Math.round(h/3)))),n=Math.max(1,Math.round(h/th));
    for(let k=0;k<n;k++){const y=y0+k*h/n,d=h/n,last=y1>=topH-.2&&k===n-1;box(o,x0-1,y,w+2,d,`rgba(0,0,0,${(.02+.05*(k%2)).toFixed(2)})`);
      if(pt.grey){ // warships: plain plate, a few scuttles, doors, lockers and pipes
        if(last&&w>5){for(let x=x0+.5;x<x1-1;x+=1.15)win(x,y+d*.45,.82,.62,'rgba(0,0,0,.6)')}else for(let x=x0+1.1;x<x1-1;){const u=R();if(u<.34){port(x,y+d*.58,.17,'#59646a');x+=1.7}else if(u<.46){door(x,y+.12,Math.min(1.8,d*.75));x+=1.6}else if(u<.60){box(o,x,y+.1,1.2,.8,'rgba(0,0,0,.30)');box(o,x+.05,y+.16,1.1,.7,pt.house);line(o,x+.6,y+.2,x+.6,y+.8,.04,'rgba(0,0,0,.4)');x+=1.7}else if(u<.70){for(let i=0;i<5;i++)box(o,x,y+d*.45+i*.13,.9,.05,'rgba(0,0,0,.5)');x+=1.6}else if(u<.76){for(let i=0;i<d/.3;i++)line(o,x,y+i*.3,x+.42,y+i*.3,.04,'rgba(0,0,0,.45)');line(o,x,y,x,y+d,.04,'rgba(0,0,0,.4)');line(o,x+.42,y,x+.42,y+d,.04,'rgba(0,0,0,.4)');x+=1.1}else x+=1.5+R()*2}
        line(o,x0,y+d*.88,x1,y+d*.88,.07,'rgba(0,0,0,.28)')}
      else if(last&&w<40){for(let x=x0+.4;x<x1-.7;x+=1.25)win(x,y+d*.40,.96,.86)}
      else if(cloth&&w>45&&k===0&&(y0<p.wl+16||p.id==='ferry')){ // a promenade: shade behind a row of posts
        if(p.id==='ferry'){for(let x=x0+2;x<x1-3;x+=2.35){if(R()<.06)continue;win(x,y+.98,1.72,.98,'rgba(20,30,40,.5)')}}
        else{box(o,x0+2,y+1.02,w-4,d-1.42,'#4b443a');grad(o,x0+2,y+1.02,w-4,d-1.42,[[0,'rgba(0,0,0,.65)'],[1,'rgba(0,0,0,.12)']]);for(let x=x0+2.7;x<x1-3;x+=1.9)if(R()<.82)win(x,y+1.2,.62,.92,'rgba(0,0,0,.35)');for(let x=x0+2;x<x1-1.9;x+=2.55){box(o,x-.08,y+1,.17,d-1.38,pt.house);box(o,x-.3,y+d-.52,.6,.14,pt.house)}box(o,x0+2,y+.98,w-4,.09,'#6b4a2c')}}
      else for(let x=x0+1;x<x1-1.3;){const u=R();if(u<.10){door(x,y+.1);x+=1.8}else if(u<.2)x+=1.2+R()*1.5;else{const m=1+(R()*4|0);for(let i=0;i<m&&x<x1-1.2;i++){win(x,y+1.08,.56,.84);x+=1.22}x+=.7}}
      grad(o,x0-1,y+d-.75,w+2,.75,[[0,'rgba(0,0,0,.46)'],[.25,'rgba(0,0,0,.26)'],[1,'rgba(0,0,0,0)']]);box(o,x0-1,y+d-.16,w+2,.16,pt.grey?'#939ea2':'#f3efe4');box(o,x0-1,y+d-.2,w+2,.05,'rgba(0,0,0,.5)');
      if(!pt.grey)for(let i=0;i<w*.25;i++){const x=x0+R()*w,q=.5+R()*1.4;grad(o,x,y+d-.2-q,.07+R()*.12,q,[[0,'rgba(120,72,36,.42)'],[1,'rgba(120,72,36,0)']])}}
    grad(o,x0,y0,Math.min(1.2,w*.2),h,[[0,'rgba(0,0,0,.28)'],[1,'rgba(0,0,0,0)']],1);o.save();o.translate(x1,0);o.scale(-1,1);grad(o,0,y0,Math.min(1,w*.2),h,[[0,'rgba(0,0,0,.20)'],[1,'rgba(0,0,0,0)']],1);o.restore();o.restore()}
  // containers stand in the house zone too: corrugated boxes, faded by salt and sun
  if(pt.boxes)for(const q of rooms.values()){if(q.z!==2||main(q)!==C.CARGO)continue;const x=q.x0,y=q.y0,w=q.x1-x,h=q.y1-y;for(let b=y;b<y+h-.5;b+=2.25)for(let a=x;a<x+w-.5;a+=Math.max(4.5,w/2)){const W2=Math.min(Math.max(4.5,w/2),x+w-a),c=['#8a3a2c','#2d5f78','#a5762f','#4b6f4c','#7c8084','#5b4660','#b9b2a2','#7d4a2a','#34505e'][R()*9|0];box(o,a,b,W2,2.25,c);for(let k=a+.25;k<a+W2-.1;k+=.42){box(o,k,b+.18,.13,1.9,'rgba(0,0,0,.26)');box(o,k+.13,b+.18,.07,1.9,'rgba(255,255,255,.10)')}box(o,a,b,W2,.13,'rgba(0,0,0,.6)');box(o,a,b+2.1,W2,.12,'rgba(255,255,255,.14)');box(o,a,b,.13,2.25,'rgba(0,0,0,.55)');for(let i=0;i<3;i++){const X=a+R()*W2,q=.6+R()*1.2;grad(o,X,b+2.1-q,.2,q,[[0,'rgba(110,55,25,.5)'],[1,'rgba(110,55,25,0)']])}}}
  if(!p.deco)for(const a of fun){const[x0,x1,y0,y1]=ext(a),w=x1-x0,h=y1-y0,cap=p.L>100?.22:.26;o.save();clip(o,[a]);box(o,x0,y0,w,h,pt.fun);for(let y=y0+1.6;y<y1;y+=1.9)line(o,x0,y,x1,y,.05,'rgba(0,0,0,.35)');box(o,x0,y1-h*cap,w,h*cap,pt.cap);if(!pt.grey){box(o,x0,y1-h*cap-.16,w,.16,'rgba(0,0,0,.35)')}
    grad(o,x0,y1-h*cap-h*.22,w,h*.22,[[0,'rgba(10,8,6,.55)'],[1,'rgba(10,8,6,0)']]);for(let i=0;i<w*2;i++){const X=x0+R()*w,q=h*(.08+R()*.22);grad(o,X,y1-h*cap-q,.1+R()*.2,q,[[0,'rgba(20,12,8,.42)'],[1,'rgba(20,12,8,0)']])}
    grad(o,x0,y0,w,h,[[0,'rgba(0,0,0,.72)'],[.12,'rgba(0,0,0,.42)'],[.38,'rgba(255,255,255,.10)'],[.60,'rgba(255,255,255,.26)'],[.76,'rgba(0,0,0,.02)'],[1,'rgba(0,0,0,.66)']],1);
    for(const u of[.80,.86]){line(o,x0+w*u,y0,x0+w*u,y1-.3,.12,'rgba(0,0,0,.45)');line(o,x0+w*u-.05,y0,x0+w*u-.05,y1-.3,.05,'rgba(255,255,255,.30)')}for(let y=y0;y<y1-h*cap;y+=.35)line(o,x0+w*.45,y,x0+w*.45+.36,y,.035,'rgba(0,0,0,.30)');box(o,x0,y1-.22,w,.22,'rgba(130,120,110,.55)');grad(o,x0,y0,w,1.2,[[0,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.5)']]);o.restore()}
  if(!p.deco){clip(o,hull);{const[X0,X1,,top]=[Math.min(...hull.map(a=>ext(a)[0])),Math.max(...hull.map(a=>ext(a)[1])),0,Math.max(...hull.map(a=>ext(a)[3]))],L=p.L;box(o,-dx,0,W*dx,top+1,pt.hull);
    if(wood){for(let i=0;i<L*4;i++)box(o,R()*L,R()*top,.6+R()*2.8,.10,R()<.5?'rgba(255,220,170,.10)':'rgba(0,0,0,.20)');box(o,-1,4.85,L+2,1.02,pt.band);box(o,-1,4.80,L+2,.07,'rgba(0,0,0,.6)');box(o,-1,5.87,L+2,.1,'rgba(0,0,0,.5)');box(o,-1,4.5,L+2,.22,'#2e2016');box(o,-1,4.70,L+2,.05,'rgba(255,230,180,.25)');if(pt.ports)for(let x=9;x<38;x+=3){box(o,x-.12,4.93,1.04,.86,'#241810');box(o,x-.1,5.72,1,.62,'#3a2718');win(x+.10,5.03,.6,.58,'#0c0805')}
      for(const x of[13,24,35])for(let i=-2;i<3;i++)line(o,x+i*.55,4.4,x+i*.55,top,.05,'#1b1410')}
    else{const lo=p.wl+.35,fb=top-lo;grad(o,-1,lo,L+2,fb,[[0,'rgba(255,255,255,.13)'],[.35,'rgba(255,255,255,.04)'],[.7,'rgba(0,0,0,.05)'],[1,'rgba(0,0,0,.26)']]);
      // blotches of old and new paint, then rust where water runs off the deck and out of the scuppers
      const rusty=p.id==='ore'||p.id==='trawler'||p.id==='tanker'||p.id==='breaker';for(let i=0;i<L*.5;i++){const w=1.5+R()*6;box(o,R()*L,lo+R()*fb,w,.6+R()*1.6,R()<.5?'rgba(255,255,255,.016)':'rgba(0,0,0,.035)')}
      if(rusty)for(let i=0;i<L*1.4;i++){const x=R()*L,y=lo+R()*fb,r=.2+R()*R()*1.6,l=o.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,'rgba(112,52,22,.55)');l.addColorStop(.6,'rgba(120,60,28,.28)');l.addColorStop(1,'rgba(120,60,28,0)');o.fillStyle=l;o.fillRect(x-r,y-r,r*2,r*2)}
      if(!pt.sub)for(let x=3+R()*4;x<L-3;x+=5+R()*9){const y=top-1.2-R()*fb*.2,q=fb*(.25+R()*.6);box(o,x-.13,y-.06,.3,.14,'rgba(0,0,0,.75)');grad(o,x-.08,y-q,.14+R()*.22,q,[[0,`rgba(${pt.grey?'92,62,44':'126,64,28'},${rusty?.75:.5})`],[1,'rgba(120,60,28,0)']]);if(R()<.3)grad(o,x+.4,lo,.35,Math.min(fb*.5,2.5),[[0,'rgba(220,215,200,.20)'],[1,'rgba(220,215,200,.04)']])}
      if(p.id==='rig'){for(let y=0;y<top;y+=2.6)line(o,-1,y,L+2,y,.07,'rgba(60,36,0,.35)');for(let x=0;x<L;x+=3.2)line(o,x,0,x,top,.05,'rgba(60,36,0,.28)');for(let i=0;i<90;i++){const x=R()*L,y=R()*top,q=1+R()*5;grad(o,x,y-q,.12+R()*.4,q,[[0,'rgba(110,48,18,.55)'],[1,'rgba(110,48,18,0)']])}for(const x of[9,36,63])for(let y=p.wl+1;y<p.wl+12;y+=.5)line(o,x+1,y,x+1.8,y,.07,'rgba(40,40,40,.6)')}else if(!pt.grey&&!pt.boxes&&p.id!=='tanker'&&!pt.sub){const rim=pt.hull==='#f0ede4'?'#b9b5a8':'#3a3d40';for(let y=lo+1.25;y<top-1.9;y+=3)for(let x=X0+L*.06;x<X1-L*.055;x+=1.95){if(p.id==='ore'&&x>38&&x<174)continue;if(R()<.12)continue;port(x+(R()<.2?.35:0),y+.4,.19,rim)}
        for(let x=X0+L*.14;x<X1-L*.12;x+=L*.17){const y=lo+1+3*(fb>9?1:0);line(o,x,y-.1,x+1.7,y-.1,.05,'rgba(255,255,255,.16)');o.strokeStyle='rgba(0,0,0,.65)';o.lineWidth=.07;o.strokeRect(x,y,1.6,2)}}
      else if(pt.grey&&!pt.sub)for(let y=lo+1.1;y<top-1;y+=2.6)for(let x=X0+6;x<X1-6;x+=2.6)if(R()<.72)port(x,y,.15,'#4d585c');
      if(!pt.grey&&pt.band!==pt.hull){box(o,-1,top-1.05-2,L+2,.16,pt.band)}box(o,-1,top-.95,L+2,.10,'rgba(0,0,0,.35)');box(o,-1,top-.85,L+2,.06,'rgba(255,255,255,.14)');
      if(!pt.cross&&!pt.sub&&p.id!=='rig'){ // anchor in its hawse pipe, draft marks, load line
        const xb=X1-L*.045-1,yb=lo+fb*.60,q=Math.min(1.5,fb*.14);disc(o,xb,yb+q*.7,q*.42,'#0a0b0c');line(o,xb,yb+q*.7,xb+q*.25,yb-q*.7,q*.17,'#17191b');line(o,xb-q*.55,yb-q*.25,xb+q*.25,yb-q*.8,q*.2,'#17191b');line(o,xb+q*.95,yb-q*.1,xb+q*.25,yb-q*.8,q*.2,'#17191b');grad(o,xb-.2,yb-q*3,.6,q*2.2,[[0,'rgba(120,58,25,.55)'],[1,'rgba(120,58,25,0)']]);
        for(const x of[X0+L*.055+1.5,X1-L*.055-1.5])for(let y=.6;y<lo+2.4;y+=1)for(const[u,v]of[[0,.38],[.18,.38],[0,.05]])box(o,x+u,y+v-.3,.12,.26,'rgba(235,232,220,.8)');
        const xm=L*.5,rr=.42;ring(o,xm,lo-.9,rr,.08,'rgba(240,238,228,.85)');line(o,xm-.7,lo-.9,xm+.7,lo-.9,.09,'rgba(240,238,228,.85)');line(o,xm+1.1,lo-1.7,xm+1.1,lo-.2,.08,'rgba(240,238,228,.85)');for(let i=0;i<4;i++)line(o,xm+1.1,lo-.3-i*.4,xm+1.6,lo-.3-i*.4,.07,'rgba(240,238,228,.85)')}}
    // bottom paint, patchy, with the dark line of the bilge keel
    const b0=p.wl+.35;o.save();o.beginPath();o.rect(-1,-1,L+2,b0+1);o.clip();box(o,-1,-1,L+2,b0+1,pt.boot);for(let i=0;i<L*.8;i++)box(o,R()*L,R()*b0,1+R()*5,.3+R()*1.2,R()<.5?'rgba(0,0,0,.035)':'rgba(255,190,160,.03)');if(!wood&&!pt.sub&&p.L>25&&!pt.cross){line(o,L*.28,b0*.16,L*.72,b0*.16,.16,'rgba(0,0,0,.5)');line(o,L*.28,b0*.16+.12,L*.72,b0*.16+.12,.06,'rgba(255,220,200,.16)')}grad(o,-1,-1,L+2,b0*.45+1,[[0,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.42)']]);o.restore();if(!wood&&pt.band!==pt.hull)box(o,-1,b0,L+2,.22,pt.band);
    if(p.name&&!pt.cross){o.save();const sz=wood?.8:Math.min(2.0,p.L*.012+.5);o.translate(L*.93-(wood?3:0),wood?6.3:Math.min(top-2.6,p.wl+(top-p.wl)*.70));o.scale(1,-1);o.font=`600 ${sz}px "Barlow Condensed",sans-serif`;o.textAlign='right';o.fillStyle=pt.grey?'#d5dada':pt.hull==='#f0ede4'?'#26323c':'#e6dfcb';o.fillText(p.pennant||p.name,0,0);o.restore()}}
  o.restore()}
  if(p.post)p.post(kit);
  // an imported ship wears her own picture
  if(p.skin&&p.skin.img){const k=p.skin;o.save();clip(o,p.polys);o.scale(1,-1);o.imageSmoothingEnabled=k.img.width>W*4;o.drawImage(k.img,k.x,-(k.y+k.h),k.w,k.h);o.restore()}
  return{inside:ci,outside:co,relief:relief(sh,hq,ch)};
}
// the outline of the ship as drawn, and which way every bit of her side faces: hull form first, then the detail on it.
// red: inside the outline, green and blue: the slope of the surface fore and aft and up and down, alpha: how much it shines
function relief(sh,hq,ch){const p=sh.plan,W=p.W,H=p.H,dx=p.dx,w=ch.width,h=ch.height,k=w/(W*dx);if(p.paint.ice||p.noSnap||p.cells||!p.polys.length)return null;
  const m=document.createElement('canvas');m.width=w;m.height=h;const q=m.getContext('2d',{willReadFrequently:true});q.setTransform(k,0,0,-k,dx*k,h);q.fillStyle='#fff';for(const a of p.polys){q.beginPath();a.p.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath();q.fill()}
  const M=q.getImageData(0,0,w,h).data,G=hq.getImageData(0,0,w,h).data,o=new Uint8Array(w*h*4);
  // half breadth of the hull: full amidships, drawn in to nothing at stem and stern, rounded at the bilge and flared above the water forward
  const hull=p.polys.filter(a=>a.z===1),B=p.beam/2,wood=p.style==='wood',top=Math.max(...hull.flatMap(a=>a.p.map(v=>v[1])),1),ends=[];
  for(let j=0;j<h;j++){const y=(h-j-.5)/k;let a=1e9,b=-1e9;for(const f of hull)for(let i=0,n=f.p.length,z=n-1;i<n;z=i++){const[x0,y0]=f.p[z],[x1,y1]=f.p[i];if(y0>y!==y1>y){const x=x0+(y-y0)*(x1-x0)/(y1-y0);a=Math.min(a,x);b=Math.max(b,x)}}ends.push([a,b,y])}
  const L=p.L,flat=p.paint.cross||p.id==='rig',half=(x,j)=>{const[a,b,y]=ends[Math.max(0,Math.min(h-1,j))];if(b<a)return 0;const v=y/top,ea=L*(.17+.15*Math.max(0,1-y/(p.wl*1.05))),eb=L*(.21+.13*Math.max(0,1-v*1.6)-.06*Math.max(0,v-.6)),fa=Math.min(1,Math.max(0,(x-a)/ea)),fb=Math.min(1,Math.max(0,(b-x)/eb));
    const f=(1-Math.pow(1-fa,2.3))*(1-Math.pow(1-fb,2.1)),r=p.wl*(wood?.95:.42)+(1-f)*p.wl*1.1,g=y<r?Math.sqrt(Math.max(0,1-(1-y/r)**2)):1;return B*f*g*(1-.05*Math.max(0,v-.55))};
  const hz=p.polys.filter(a=>a.z===1);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const c=(j*w+i)*4;let nx=0,ny=0;if(M[c]){const x=(i+.5)/k-dx,y=ends[j][2];
      if(!flat&&hz.length&&y<top+.5&&x>ends[j][0]-1&&x<ends[j][1]+1&&(i%2===0||1)){const e=1/k*2;nx=-(half(x+e,j)-half(x-e,j))/(2*e);ny=-(half(x,j-2)-half(x,j+2))/(4/k);nx=Math.max(-1.6,Math.min(1.6,nx*1.15));ny=Math.max(-2.2,Math.min(1.2,ny))}
      const l=G[c-(i?4:0)],r=G[c+(i<w-1?4:0)],u=G[Math.max(0,c-w*4)],d=G[Math.min((h*w-1)*4,c+w*4)];nx+=-(r-l)/160*k*.5*.5;ny+=-(u-d)/160*k*.5*.5}
    const n=1/Math.hypot(nx,ny,1);o[c]=M[c];o[c+1]=128+nx*n*127;o[c+2]=128+ny*n*127;o[c+3]=128}
  return{w,h,data:o}}
