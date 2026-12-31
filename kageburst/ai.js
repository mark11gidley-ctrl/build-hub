// Bots: they read the same buttons a player has. Level 0..4 changes reaction time, defence odds and how long their combos get.
const{hypot,abs,atan2,sin,cos,min,max,PI}=Math,R=Math.random,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a};
export const LV=[{n:'Rookie',re:.5,def:.12,par:.0,ag:.35,cx:.25,gap:.5},{n:'Fighter',re:.32,def:.35,par:.06,ag:.6,cx:.5,gap:.28},{n:'Veteran',re:.22,def:.55,par:.16,ag:.8,cx:.75,gap:.12},{n:'Master',re:.15,def:.74,par:.3,ag:.95,cx:.92,gap:.04},{n:'Nightmare',re:.09,def:.88,par:.46,ag:1.1,cx:1,gap:0}];
const STR=[['light','light','light'],['light','light','light','light','light'],['light','heavy','jump','light','light','light','heavy'],['light','light','heavy'],['light','light','light','heavy','chase','light','light','heavy'],['heavy'],['light','heavy','light','light','light','light','heavy','chase'],['light','light','light','light','heavy'],['light','heavy','jump','light','light','chase','light','heavy']];
export function think(f,G,dt){const I=f.in,L=LV[f.lv],b=f.ai??={t:0,plan:[],w:0,mode:'app',seen:null,str:R()<.5?1:-1,strT:0};b.t-=dt;b.strT-=dt;I.hold=true;
 // choose who to fight
 if(!f.target||f.target.dead||(b.rt=(b.rt||0)-dt)<0){b.rt=2.5+R()*2;let s=1e9,p=null;for(const o of G.fighters){if(o.team===f.team||o.dead)continue;const d=hypot(o.p.x-f.p.x,o.p.z-f.p.z)+(G.fighters.filter(q=>q!==f&&q.target===o&&q.team===f.team).length)*5+(o===f.target?-2:0);if(d<s){s=d;p=o}}f.target=p}
 const T=f.target;if(!T){I.mx=I.mz=0;I.guard=false;I.sprint=false;return}
 const dx=T.p.x-f.p.x,dz=T.p.z-f.p.z,d=hypot(dx,dz)||.01,ux=dx/d,uz=dz/d,dy=T.p.y-f.p.y;const pr=k=>{I[k]=G.time};const s=f.s;I.charge=false;
 // helpless: recover or break out
 if(s==='hurt'||s==='fly'||s==='splat'){b.plan.length=0;I.guard=false;if(b.hs!==f.by){b.hs=f.by;b.esc=R()<L.def*.5&&f.taken>4}if(b.esc&&f.en>=35&&f.taken>3+R()*6&&f.hp<f.maxhp*.75){pr('dash');b.esc=false}else if(s==='fly'&&f.t>.4&&R()<L.def*dt*5)pr('jump');return}if(b.hs!==null&&b.hs!==undefined&&s==='idle'&&d<4&&R()<L.def*.75){b.gt=.3+R()*.35;b.plan.length=0}b.hs=null;
 if(s==='down'){if(f.t>.2+L.re&&R()<dt*8*L.ag){I.mx=-ux;I.mz=-uz;pr('jump')}return}
 // carry on a combo while it is landing
 if(b.plan.length){const ok=s==='attack'?(f.connected||b.plan.free)&&f.t*f.sp>f.mv.cancel-.12||f.mv?.launcher&&f.connected&&f.t*f.sp>f.mv.hits[0].t+.09:s==='idle'||s==='air'||s==='land';if(s==='attack'&&!f.connected&&f.t*f.sp>f.mv.hits[f.mv.hits.length-1].t+.1&&!b.plan.free){b.plan.length=0;b.t=L.gap+R()*.2;return}
  if(ok&&(b.w-=dt)<=0){const k=b.plan.shift();if(k==='chase'&&(d<2||f.st<1)){}else pr(k);b.w=.03+L.re*.12*R();if(!b.plan.length)b.t=L.gap+R()*.35}else if(s==='idle'&&(b.idle=(b.idle||0)+dt)>.35){b.plan.length=0;b.idle=0}if(s!=='idle')b.idle=0;I.mx=ux;I.mz=uz;I.guard=false;I.sprint=false;return}
 // see an attack coming
 const danger=(T.s==='attack'&&T.mv&&T.t*T.sp<T.mv.hits[T.mv.hits.length-1].t&&d<4.6||T.s==='special'&&d<7&&T.t<.6)&&abs(wrap(atan2(-dx,-dz)-T.yaw))<1.1;
 if(danger){const key=T.mv||T.sm;if(b.seen!==key||T.t<b.seenT){b.seen=key;b.re=L.re*(.6+R()*.8);const r=R();b.do=r<L.par?'parry':r<L.def*.62+L.par*.4?'guard':r<L.def+L.par*.3?'dodge':'eat'}b.seenT=T.t;b.re-=dt;if(b.re<=0&&f.gr){if(b.do==='guard'){I.guard=true;b.gt=.35+R()*.3;I.mx=I.mz=0;return}if(b.do==='parry'){const q=T.mv?T.mv.hits[min(T.hi,T.mv.hits.length-1)].t-T.t*T.sp:.2;if(q<.13){I.guard=true;b.gt=.2;return}}if(b.do==='dodge'){b.do='eat';const q=R()<.5?1:-1;I.mx=uz*q-ux*.3;I.mz=-ux*q-uz*.3;pr('dash');b.t=.15;return}}}else b.seen=null;
 if(!(b.gt>0)&&f.gr&&d<4.2&&(T.s==='dash'||T.s==='chase')&&R()<L.def*dt*7)b.gt=.28+R()*.3;
 if(b.gt>0){b.gt-=dt;I.guard=true;I.mx=I.mz=0;if(b.gt<=0){I.guard=false;if(d<3&&R()<L.ag){b.plan=[...STR[R()*3|0]];b.w=0}}return}I.guard=false;
 if(f.od>=100&&f.odT<=0&&R()<dt*2){pr('over');return}
 if(f.en>=100&&d<16&&(T.s==='hurt'||T.s==='fly'||T.s==='down'||R()<dt*.8*L.ag)&&!G.frozen){pr('ult');return}
 // movement
 const far=d>9;if(b.strT<=0){b.strT=.5+R()*1.1;b.str=R()<.5?1:-1;b.wish=R()}
 const turn=G.tokens&&T.pid===0?G.tokens(f):true;
 if(!turn){const w=5.5+((f.def.seed*7)%3);const k=d<w-1?-.7:d>w+1.5?.9:0;I.mx=ux*k+uz*b.str*.75;I.mz=uz*k-ux*b.str*.75;I.sprint=false;if(R()<dt*.25&&f.def.sp.s1.cost<=f.en&&f.cd.s1<=0)pr('s1');return}
 I.sprint=far;if(far){I.mx=ux+uz*b.str*.22;I.mz=uz-ux*b.str*.22;if(R()<dt*.9*L.ag){const r=R();if(r<.34&&f.st>=1)pr('chase');else if(r<.6&&f.en>30)pr(R()<.6?'s1':'s2');else if(r<.8)pr('jump');else if(f.en<60&&d>13)b.ch=1+R()}if(b.ch>0){b.ch-=dt;I.mx=I.mz=0;I.charge=true}}
 else if(d>2.9){b.ch=0;const k=b.wish<.75?1:.15;I.mx=ux*k+uz*b.str*(b.wish<.75?.35:.9);I.mz=uz*k-ux*b.str*(b.wish<.75?.35:.9);if(b.t<=0&&R()<dt*3.2*L.ag){const r=R();if(r<.3&&f.st>=1){I.mx=ux;I.mz=uz;pr('dash');b.plan=[R()<.6?'light':'heavy'];b.plan.free=1;b.w=.13}else if(r<.5&&f.en>28){const o=['s1','s2','s3'].filter(k=>f.cd[k]<=0&&f.en>=f.def.sp[k].cost);if(o.length)pr(o[R()*o.length|0])}else if(r<.62)pr('jump');else if(r<.75&&f.st>=1)pr('chase')}
  if(!f.gr&&dy<-2&&R()<dt*3)pr('heavy')}
 else{I.mx=ux*.4+uz*b.str*.6;I.mz=uz*.4-ux*b.str*.6;if(b.t<=0){if(T.s==='guard'&&R()<L.cx*.6){pr('chase');b.t=.5}else if(T.gr||!f.gr||dy<1.2){const n=1+Math.floor(L.cx*(STR.length-1)*R()+R());b.plan=[...STR[min(STR.length-1,R()<.3?STR.length-1-(R()*3|0):n)]];if(R()>L.cx)b.plan.length=min(b.plan.length,2+(R()*2|0));if(!f.gr)b.plan=['light','light','light','heavy'];b.w=0;if(f.en>45&&R()<.4)b.plan.push(['s1','s2','s3'][R()*3|0])}else{pr('jump');b.t=.2}}
  else if(R()<dt*1.4){I.mx=-ux+uz*b.str;I.mz=-uz-ux*b.str;pr('dash')}}
}
