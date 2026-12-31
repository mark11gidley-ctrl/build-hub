'use strict';
// Captain mode: bring her across. Trouble comes at you, your orders decide what is left at the far end.
class Voyage{
  constructor(g){this.g=g;this.on=false}
  begin(){const{S,crew}=this.g;S.M.shipinfo(0,1);this.on=true;this.x0=S.info[0];const s0=this.g.ships()[0];S.M.push(s0.n0,s0.n1,7,0);this.len=1200;this.t=0;this.next=14;this.k=0;this.n0=Math.max(1,crew().a.length);this.bergs=0;this.last='';this.ended=false}
  stop(){this.on=false}
  dist(){this.g.S.M.shipinfo(0,1);return this.g.S.info[0]-this.x0}
  step(dt){if(!this.on||this.ended)return;const{S,crew,ships,sea,apply,arms,berg,say,boom,L}=this.g,M=S.M;this.t+=dt;const d=this.dist(),st=this.g.stat();
    if(d>=this.len)return this.end(true);if(/Going down|On the bottom/.test(st)||this.t>5&&(crew().n||{}).ab===0)return this.end(false);
    if((this.next-=dt)>0)return;this.next=17+Math.random()*12-Math.min(8,d/500);const x=S.info[0],l=L();
    const E=[['Ice ahead',()=>{if(this.bergs>1)return 0;this.bergs++;berg(x+l*.5+230,1);return 1}],['Mines',()=>{for(let k=0;k<3;k++)arms.fire(ARMS.find(a=>a.id==='mine'),x+l*.5+150+k*60,-2.5-Math.random()*4,0,0);return 1}],['Torpedo on the bow',()=>{const w=ARMS.find(a=>a.id==='torp');arms.fire({...w,w:90},x+l*.5+420,-2.6,x,-2.6);return 1}],['Freak wave',()=>{M.rogue(x+l*.6+300,6+l*.035,44,-24);return 1}],['Fire below',()=>{const s=ships()[0];const c=s.cells.findIndex((q,i)=>(q.ty===2||q.ty===1||q.ty===3)&&Math.random()<.05);if(c<0)return 0;M.heat(S.ccx[s.c0+c],S.ccy[s.c0+c],2+s.plan.dx*1.5,560);return 1}],['Squall',()=>{sea.W=Math.min(9,sea.W+3);sea.V=Math.min(34,sea.V+9);sea.R=.8;apply();setTimeout(()=>{if(this.on){sea.W=1.6;sea.V=9;sea.R=0;apply()}},22000);return 1}],['Air raid',()=>{arms.fire(ARMS.find(a=>a.id==='bomb'),0,0,x+(Math.random()-.5)*l*.7,6);return 1}]].filter(e=>e[0]!==this.last);
    for(let k=0;k<6;k++){const e=E[Math.random()*E.length|0];if(e[1]()){this.last=e[0];say(e[0]);break}}}
  end(ok){this.ended=true;const{S,crew,store}=this.g,n=crew().n,safe=n.ab+(ok?0:0)+n.bt,p=Math.round(safe/this.n0*100),w=S.info[4];const g=ok?(p>97&&w<.03?'Perfect passage':p>80?'Made port':'Limped in'):p>85?'Ship lost, people saved':'Lost at sea';const best=store.get('voy',0),sc=Math.round((ok?600:Math.min(500,this.dist()/this.len*500))+p*3+(ok?Math.max(0,1-w*4)*100:0));if(sc>best)store.set('voy',sc);this.g.goals.voyaged(ok,p);this.g.result(g,[...(this.g.goals.extra||[]),...[`${p}% of the people safe`,ok?`Crossed in ${clock(this.t)}`:`${Math.round(Math.max(0,this.dist()))} of ${this.len} m`,`Score ${sc}, best ${Math.max(sc,best)}`]]);this.g.goals.extra=null}
}
