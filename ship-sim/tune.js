'use strict';
// Weapon settings. Every weapon keeps its real figures; what the player changes is laid over them when it fires.
const Tune={
  all:{},
  secs:v=>v<1?`${Math.round(1/v)} a second`:`${v<10?+v.toFixed(1):Math.round(v)} s`,
  kg:v=>v>=1000?`${+(v/1000).toFixed(v<1e4?2:0)} t`:`${v<10?+v.toFixed(2):Math.round(v)} kg`,
  // key, name, lowest, highest, step, how to show it, for which kinds. Sliders with "log" move by ratio, so small and large both have room
  F:[['hz','Fire rate',.07,40,'log',v=>Tune.secs(v),a=>a.k==='shell'||a.k==='rail'],
    ['c','Shots at once',1,12,1,v=>v+'',a=>!(a.k==='shell'&&a.cal<=75)&&a.k!=='mine'&&a.k!=='spec'&&!(a.w>3e4)],
    ['gp','Between shots',.05,3,.05,v=>v.toFixed(2)+' s',a=>!(a.k==='shell'&&a.cal<=75)&&a.k!=='mine'&&a.k!=='spec'&&!(a.w>3e4)],
    ['sp','Spread',0,30,1,v=>v?v+' m':'None',a=>a.k!=='mine'&&!(a.w>3e4)],
    ['w','Charge',.05,2000,'log',v=>Tune.kg(v),a=>a.k!=='rail'&&a.w>0&&!(a.w>3e4)],
    ['kt','Yield',.1,20,'log',v=>`${v<1?v.toFixed(1):v<10?+v.toFixed(1):Math.round(v)} kt`,a=>a.w>3e4],
    ['v','Speed',a=>a.k==='torp'?8:a.k==='missile'?120:200,a=>a.k==='torp'?35:a.k==='missile'?900:3500,1,(v,a)=>a.k==='torp'?Math.round(v*1.944)+' kn':Math.round(v)+' m/s',a=>['shell','rail','torp','missile'].includes(a.k)],
    ['ap','Armor nose',0,1,.05,v=>Math.round(v*100)+'%',a=>(a.k==='shell'||a.k==='bomb'||a.k==='missile')&&!(a.w>3e4)],
    ['fuse','Fuse delay',0,.08,.002,v=>v?Math.round(v*1000)+' ms':'On impact',a=>(a.k==='shell'||a.k==='bomb'||a.k==='missile')&&!(a.w>3e4)],
    ['dp','Runs at',1,20,.5,v=>v+' m deep',a=>a.k==='torp'],
    ['mag','Fuse',0,1,1,v=>v?'Under keel':'Contact',a=>a.k==='torp'],
    ['trip','Goes off within',2,25,1,v=>v+' m',a=>a.k==='mine']],
  // what a weapon does as built
  std(a){return{hz:a.k==='shell'||a.k==='rail'?Tune.cycle(a):0,c:a.c||1,gp:a.gap?a.gap/60:a.k==='bomb'?.35:.8,sp:0,w:a.w,kt:a.w/1e6,v:a.v,ap:a.ap||0,fuse:a.fuse||0,dp:5,mag:0,trip:Math.round(blastR(a.w)*.95)}},
  get(a){const o=this.all[a.id],q={...a};if(!o)return q;Object.assign(q,o);if(o.kt)q.w=o.kt*1e6;if(o.gp)q.gap=Math.max(1,Math.round(o.gp*60));q.tn=1;return q},
  set(a,k,v){const s=this.std(a),o=this.all[a.id]||(this.all[a.id]={});if(Math.abs(v-s[k])<1e-6||s[k]&&Math.abs(v/s[k]-1)<.012)delete o[k];else o[k]=v;if(!Object.keys(o).length)delete this.all[a.id]},
  load(o){this.all={};if(o&&typeof o==='object')for(const id in o){const q={};for(const[k]of this.F){const v=o[id]&&o[id][k];if(typeof v==='number'&&isFinite(v))q[k]=v}if(Object.keys(q).length)this.all[id]=q}},
  sheet(el,a,save){el.textContent='';const s=this.std(a),o=this.all[a.id]||{};for(const[k,n,l0,h0,st,show,ok]of this.F){if(!ok(a))continue;const lo=typeof l0==='function'?l0(a):l0,hi=typeof h0==='function'?h0(a):h0,log=st==='log',d=document.createElement('div');d.className='row';const id='t_'+k;d.innerHTML=`<label for="${id}">${n}</label><input type="range" id="${id}" min="${log?0:lo}" max="${log?200:hi}" step="${log?1:st}"><output></output>`;const i=d.children[1],t=d.children[2],v0=o[k]!==undefined?o[k]:s[k],to=v=>log?200*Math.log(Math.max(lo,Math.min(hi,v))/lo)/Math.log(hi/lo):v,fr=u=>log?lo*Math.pow(hi/lo,u/200):u,draw=v=>{t.textContent=show(v,a);t.style.color=this.all[a.id]&&this.all[a.id][k]!==undefined?'#ffd58a':''};i.value=to(v0);draw(v0);i.oninput=()=>{let v=fr(+i.value);if(Math.abs(to(s[k])-i.value)<(log?1.5:st*.6))v=s[k];this.set(a,k,v);draw(v);save()};el.append(d)}}
};
