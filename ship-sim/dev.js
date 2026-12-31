'use strict';
// Dev menu: live physics sliders, debug overlays, cheats and a spawner. Off until switched on in Settings.
class Dev{
  constructor(e){this.e=e;this.on=e.store.get('dev',0)===1;this.used=false;this.show={flow:0,mesh:0,fps:0};this.ft=new Float32Array(120);this.fi=0;this.reset(true)}
  // name, label, from, to, step, default, how it reads, how it is applied
  rows(){const{S,sea,apply}=this.e,P=S.P,pc=v=>Math.round(v*100)+'%';return[
    ['S','Steel strength',.1,5,.05,1,pc,v=>{sea.S=v;apply()},()=>sea.S],['G','Gravity',0.05,3,.05,1,pc,v=>{sea.G=v;apply()},()=>sea.G],
    ['rho','Water density',.5,2,.05,1,pc,v=>P[34]=v,()=>P[34]],['W','Wave height',0,24,.5,.6,v=>v+' m',v=>{sea.W=v;apply()},()=>sea.W],
    ['fl','Flooding speed',.1,6,.1,1,pc,v=>P[32]=v,()=>P[32]],['ft','Metal wear',0,25,.5,1,pc,v=>P[22]=v,()=>P[22]],['sm','Game speed',.05,3,.05,1,pc,v=>this.speed=v,()=>this.speed]]}
  reset(q){const P=this.e.S.P;P[32]=P[34]=P[22]=1;P[33]=0;this.speed=1;this.show={flow:0,mesh:0,fps:0};if(!q){Object.assign(this.e.sea,{S:1,G:1,W:.6});this.e.apply();this.e.view(1);this.e.say('Everything back to normal')}}
  // anything that would make a challenge too easy
  dirty(){const P=this.e.S.P,s=this.e.sea;return P[32]!==1||P[34]!==1||P[22]!==1||P[33]>0||s.S!==1||s.G!==1||this.speed!==1}
  set(v){this.on=v;this.e.store.set('dev',v?1:0);if(!v)this.reset(true);this.e.refresh()}
  cheat(f){this.used=true;f()}
  build(el){const E=this.e,S=E.S,M=S.M,mk=(t,p,x)=>{const q=document.createElement(t);if(x!=null)q.textContent=x;p.append(q);return q},chips=()=>{const d=mk('div',el);d.className='chips';return d};el.textContent='';
    const n=mk('p',el,'Challenges do not count while the physics is changed or a cheat was used.');n.className='note';n.style.marginTop=0;
    mk('h3',el,'Physics');for(const[k,l,a,b,st,,f,set,get]of this.rows()){const r=mk('div',el);r.className='row';const L=mk('label',r,l);const i=mk('input',r);i.type='range';i.min=a;i.max=b;i.step=st;i.value=get();i.id='dv'+k;L.htmlFor=i.id;const o=mk('output',r,f(+i.value));i.oninput=()=>{set(+i.value);o.textContent=f(+i.value)}}
    const tog=(p,l,get,set)=>{const b=mk('button',p,l),up=()=>{b.classList.toggle('on',!!get());b.setAttribute('aria-pressed',!!get())};b.onclick=()=>{set(!get());up()};up();return b};
    mk('h3',el,'Overlays');{const c=chips();E.views.slice(2).forEach(([,l],i)=>{const b=mk('button',c,l);b.className=E.R.view===i+2?'on':'';b.onclick=()=>{E.view(E.R.view===i+2?1:i+2);this.build(el)}});tog(c,'Water flow',()=>this.show.flow,v=>this.show.flow=v);tog(c,'Every member',()=>this.show.mesh,v=>this.show.mesh=v);tog(c,'Frame rate',()=>this.show.fps,v=>this.show.fps=v)}
    mk('h3',el,'Cheats');{const c=chips(),b=(l,f)=>{mk('button',c,l).onclick=()=>this.cheat(f)};tog(c,'No damage',()=>S.P[33]>0,v=>{S.P[33]=v?1:0;if(v)this.used=true});
      const all=d=>{for(let i=0;i<M.cnt(3);i++)if(S.cst[i]===1&&S.ctype[i]!==6&&S.ctype[i]!==8)S.cfill[i]=d};
      b('Flood her now',()=>{all(.96);E.say('Flooded')});b('Pump her dry',()=>{all(0);E.say('Dry')});b('Repair everything',()=>{M.repair(E.R.cam.x,0,1e5);E.say('Welded up')});b('Put fires out',()=>M.douse(E.R.cam.x,0,1e5));b('Break her in two',()=>{const s=E.ships()[0];M.shipinfo(0,1);const x=S.info[0],y=S.info[1];M.cut(x,y+300,x+2,y-300)});b('One frame',()=>{E.step();E.say('Stepped one frame')})}
    mk('h3',el,'Spawn');{const r=mk('div',el);r.className='own';const s=mk('select',r);s.setAttribute('aria-label','Ship to spawn');for(const f of E.fleet)mk('option',s,f.name).value=f.id;const g=mk('button',r,'Add her');g.onclick=()=>this.cheat(()=>{E.close();E.add(E.fleet.find(f=>f.id===s.value))});
      const c=chips();for(const[l,f]of E.spawns)mk('button',c,l).onclick=()=>this.cheat(()=>{E.close();f()})}
    const c=chips();c.style.marginTop='16px';const b=mk('button',c,'Reset to defaults');b.className='go';b.onclick=()=>{this.reset();this.build(el)}}
  frame(ms){this.ft[this.fi++%120]=ms;if(!this.show.fps||this.fi%10)return;const c=document.getElementById('dvF');const a=[...this.ft].filter(v=>v>0),m=a.reduce((x,y)=>x+y,0)/(a.length||1),w=Math.max(...a),{S,R}=this.e,M=S.M;document.getElementById('dvT').textContent=`${Math.round(1000/m)} fps, worst ${w.toFixed(0)} ms\nsim ${this.e.ms().toFixed(1)} ms, ${M.cnt(0)} joints, ${M.cnt(1)} members\n${M.cnt(3)} rooms, ${M.cnt(4)} particles, ${R.cv.width}×${R.cv.height}`;
    const g=c.getContext('2d');g.clearRect(0,0,120,34);for(let i=0;i<120;i++){const v=this.ft[(this.fi+i)%120];g.fillStyle=v>34?'#ff6a55':v>18?'#f0cf7a':'#8fd0b4';const h=Math.min(34,v);g.fillRect(i,34-h,1,h)}g.fillStyle='#ffffff66';g.fillRect(0,34-16.7,120,.6)}
  draw(R,cx){const S=this.e.S,M=S.M;document.getElementById('dvP').hidden=!(this.on&&this.show.fps);if(!this.on)return;
    if(this.show.mesh){const n=M.cnt(1),a=S.i32('sa',n),b=S.i32('sb',n),st=this.str||(this.str=S.f32('sstr',46000));for(let i=0;i<n;i++){if(!S.salive[i])continue;const u=Math.max(-1,Math.min(1,S.sfrc[i]/(st[i]*S.P[2]||1)*1.6)),h=Math.abs(u);R.line(S.nx[a[i]]-cx,S.ny[a[i]],S.nx[b[i]]-cx,S.ny[b[i]],.05,u>0?.35+h*.65:.35*(1-h),.42*(1-h*.6),u<0?.45+h*.55:.42*(1-h),1)}}
    if(this.show.flow){const n=M.cnt(2);for(let e=0;e<n;e++){const q=S.eq[e];if(Math.abs(q)<.15||S.eop[e]<=0)continue;const a=S.ea[e],b=S.eb[e],x=(S.nx[a]+S.nx[b])/2,y=(S.ny[a]+S.ny[b])/2,c=S.ecA[e]>=0&&S.cst[S.ecA[e]]===1?S.ecA[e]:-1,d=S.ecB[e]>=0&&S.cst[S.ecB[e]]===1?S.ecB[e]:-1;let u,v;if(c>=0){u=x-S.ccx[c];v=y-S.ccy[c]}else if(d>=0){u=S.ccx[d]-x;v=S.ccy[d]-y}else continue;const l=Math.hypot(u,v)||1,k=Math.sign(q)*Math.min(4,.5+Math.sqrt(Math.abs(q))*.9);u=u/l*k;v=v/l*k;const X=x-cx-u/2,Y=y-v/2,f=Math.min(1,Math.abs(q)/8);R.line(X,Y,X+u,Y+v,.07,.4+f*.6,.95,1-f*.4,1);R.line(X+u,Y+v,X+u*.72-v*.18,Y+v*.72+u*.18,.07,.4+f*.6,.95,1-f*.4,1);R.line(X+u,Y+v,X+u*.72+v*.18,Y+v*.72-u*.18,.07,.4+f*.6,.95,1-f*.4,1)}}}
}
