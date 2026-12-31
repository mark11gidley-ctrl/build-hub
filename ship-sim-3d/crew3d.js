// People: on her open decks, thrown by blasts, running, jumping, swimming, or gone.
import*as T from'./three.module.min.js';import{v3}from'./shade.js';
const R=Math.random,cl=(v,a,b)=>v<a?a:v>b?b:v,MAX=400;let ID=0;
export class Crew{
  constructor(g){this.g=g;this.p=[];this.lost=0;this.safe=0}
  clear(){this.p=[];this.lost=0;this.safe=0}
  spot(s){let D=s.S.crewDecks;if(D&&s.S.L<60&&D.some(d=>d[2]===null))D=D.filter(d=>d[2]===null);if(!D||!D.length)return null;let w=0;for(const d of D)w+=d[1]-d[0];let u=R()*w;for(const d of D){u-=d[1]-d[0];if(u<=0){const x=d[0]+R()*(d[1]-d[0]),hw=d[2]===null?Math.max(.3,s.S.edgeW(x)-.8):Math.max(.3,Math.min(d[3],s.S.lines&&d[2]>25?d[3]:99)-.3);return{d,x,z:(d[4]||0)+(R()*2-1)*hw*(R()<.6?1:.6),hw}}}return null}
  board(s,n){n=n??Math.min(s.S.sub?3:s.S.people,MAX-this.p.length);for(let i=0;i<n&&this.p.length<MAX;i++){const q=this.spot(s);if(!q)break;this.p.push({s,id:ID++%4000,st:0,x:q.x,z:q.z,d:q.d,hw:q.hw,a:R()*6.28,t:R()*5,w:0,ph:R()*6,p:[0,0,0],v:[0,0,0],k:.8+R()*.5,pn:0,cold:0})}this.n0=this.p.length}
  y(o){return o.d[2]===null?o.s.S.top(o.x)+(o.s.S.wood?.9:0)*0:o.d[2]}
  // close by it kills, a little further off it throws them, and everyone near it runs
  blast(x,y,z,r,fire=0){for(const o of this.p){if(o.st>2)continue;const dx=o.p[0]-x,dy=o.p[1]-y,dz=o.p[2]-z,d=Math.hypot(dx,dy,dz)||1;if(fire){if(d<r*3&&o.st===0){o.pn=1;o.hot=2.5;o.a=Math.atan2(dz,dx)*0+(R()<.7?(dx>0?0:Math.PI):R()*6.28);o.t=1.4;if(d<r*.8&&R()<.10)this.gone(o)}continue}
      const over=o.st===0&&Math.hypot(dx,dz)<r*2.1&&dy>-2&&dy<r*3.2&&R()<.22;if(d<r*1.7||over){const v=17*Math.max(.35,1-d/(r*2.4)),l=Math.hypot(dx,dz)||1,out=over&&d>r*1.7;o.st=1;o.dead=d<r*.8||R()<.18;o.v=[dx/l*v*.7+(R()-.5)*4,4+R()*6+v*.35,(out?Math.sign(o.z||1)*(this.g.ships.includes(o.s)?o.s.B.R[8]:1)*(4+R()*4):dz/l*v*.7)+(R()-.5)*3];o.sp=(R()-.5)*9}else if(d<r*6+12){o.pn=Math.max(o.pn,.6+R()*.4);o.t=Math.min(o.t,.3)}}}
  gone(o){o.st=3;this.lost++}
  step(dt){const g=this.g,sea=g.sea,F=g.v.folk,m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),one=v3(1,1,1);let n=0;const k=sea.t;
    for(let i=0;i<this.p.length;i++){const o=this.p[i];if(o.st>=3)continue;const s=o.s;if(!g.ships.includes(s)){this.p.splice(i--,1);continue}let vest=0;
      if(o.st===0){const b=s.body(o.x),B=s.sim.bodies[b];if(s.S.id==='flip'&&s.sim.go&&s.sim.bodies.length<2&&Math.abs(B.trim)>5){o.pn=0;continue}if((sea.H>4.2||s.S.sub&&(s.sim.under||s.sim.dive))&&!s.S.rig&&Math.abs(B.list)<16&&Math.abs(B.trim)<9&&B.sub<.9&&s.sim.bodies.length<2){o.pn=0;continue}const y=this.y(o),lean=B.R[5],pit=B.R[3],w=B.world(o.x,y,o.z,o.p),h=sea.h(w[0],w[2]),over=w[1]-h;const tilt=Math.hypot(lean,pit);
        // calm people stroll and stop; when she leans or the sea comes close they put on life jackets, run and climb
        if(o.hot>0)o.hot-=dt;const low=Math.min(1.8,(s.S.top(o.x)-s.S.WL)*.45);if(tilt>.15||over<low||o.hot>0)o.pn=Math.min(1,o.pn+dt*(.10+(over<low*.9?.5:0)+(tilt>.3?.3:0)));else o.pn=Math.max(0,o.pn-dt*.025);vest=o.pn>.5?1:0;
        if(tilt>.46){const a=(tilt-.36)*9.8*dt;o.sz=(o.sz||0)-lean/tilt*a;o.sx=(o.sx||0)-pit/tilt*a;o.z+=o.sz*dt;o.x+=o.sx*dt;o.fall=1}else{o.fall=0;o.sz=o.sx=0;const run=o.pn>.35;if((o.t-=dt)<0){o.t=run?.5+R()*1.6:1+R()*5;o.w=run||R()<.55?1:0;if(run&&(tilt>.05||over<5)){const up=Math.atan2(lean*1.6+(R()-.5)*.25,pit*3+(R()-.5)*.25);o.a=o.pn>.8&&over<7&&R()<.45?Math.sign(lean?-lean:R()-.5)*Math.PI/2:up}else o.a=run?(R()<.5?0:Math.PI)+(R()-.5)*.7:R()*6.28}const sp=o.w?(run?2.9:1.1)*o.k*(over<.3?.5:1):0;o.x+=Math.cos(o.a)*sp*dt;o.z+=Math.sin(o.a)*sp*dt;
          const zc=o.d[4]||0,rail=Math.abs(o.z-zc)>o.hw,end=o.x<o.d[0]||o.x>o.d[1];
          if((rail||end&&(over<4||tilt>.25))&&o.pn>.75&&(over<6||tilt>.2||o.hot>0)&&R()<.5){o.st=1;o.dead=0;o.v=B.vel(o.x,y,o.z);const sg=rail?Math.sign(o.z-zc):0,ex=end?Math.sign(o.x):0;o.v[0]+=B.R[2]*sg*3+B.R[0]*ex*3;o.v[1]+=2;o.v[2]+=B.R[8]*sg*3+B.R[6]*ex*3;o.sp=(R()-.5)*2;continue}
          if(end){o.x=cl(o.x,o.d[0],o.d[1]);o.a=Math.PI-o.a}if(rail){o.z=zc+Math.sign(o.z-zc)*o.hw;o.a=-o.a}}
        const zc=o.d[4]||0;if(Math.abs(o.z-zc)>o.hw+.3&&o.fall||o.x<o.d[0]-1||o.x>o.d[1]+1||s.sv.voxel(o.x,y-.4,o.z)>.52){o.st=1;o.dead=0;o.v=B.vel(o.x,y,o.z);o.v[2]+=(o.sz||0)*B.R[8];o.sp=(R()-.5)*4;continue}
        if(over<-.5){o.st=2;o.cold=0;continue}m.copy(s.M(b)).multiply(m1.makeTranslation(o.x,y,o.z)).multiply(m2.makeRotationFromEuler(o.fall?e.set(Math.PI/2*.9*Math.sign(lean||1),o.a,0):e.set(0,-o.a+Math.PI/2,0)));const st=o.w&&!o.fall?Math.abs(Math.sin(k*(o.pn>.35?11:7)+o.ph))*(o.pn>.35?.11:.05):0;m.elements[13]+=st}
      else if(o.st===1){vest=o.pn>.5?1:0;o.v[1]-=9.81*dt;for(let j=0;j<3;j++)o.p[j]+=o.v[j]*dt;o.a+=(o.sp||0)*dt;const h=sea.h(o.p[0],o.p[2]);if(o.p[1]<h){const vy=-o.v[1];o.st=2;o.v=[0,0,0];o.cold=0;g.v.fx.splash(o.p[0],o.p[2],.6,cl(vy*.5,3,9));if(R()<.25)g.s('splash',.18,1.7,o.p);if(o.dead||vy>21&&R()<.3){this.gone(o);continue}}m.compose(v3(...o.p),q.setFromEuler(e.set(o.a*2,o.a,o.a)),one)}
      else{vest=1;const h=sea.h(o.p[0],o.p[2]);o.p[1]+=(h-1.22+Math.sin(k*2+o.ph)*.09-o.p[1])*Math.min(1,dt*3);o.cold+=dt;
        // a big hull going under drags down whoever is close
        for(const b of s.sim.bodies)if(b.v[1]<-1.6&&b.p[1]>-s.S.L*.5&&Math.abs(o.p[2]-b.p[2])<s.S.B*.9&&Math.abs(o.p[0]-b.p[0])<s.S.HL*.6&&R()<dt*.12)o.st=3;if(o.st===3){this.lost++;continue}
        let best=1e9,bx=null;for(const V of g.ships)for(const b of V.boats)if(!b.on&&!b.lost){const d=Math.hypot(b.p[0]-o.p[0],b.p[2]-o.p[2]);if(d<best){best=d;bx=b}}if(bx&&best<120){o.ya=Math.atan2(bx.p[0]-o.p[0],bx.p[2]-o.p[2]);o.p[0]+=(bx.p[0]-o.p[0])/best*.9*dt;o.p[2]+=(bx.p[2]-o.p[2])/best*.9*dt;if(best<2.4){o.st=4;this.safe++;continue}}else{const c=s.B.p,d=Math.hypot(o.p[0]-c[0],o.p[2]-c[2])||1;if(d<s.S.L*.7){o.ya=Math.atan2(o.p[0]-c[0],o.p[2]-c[2]);o.p[0]+=(o.p[0]-c[0])/d*.8*dt;o.p[2]+=(o.p[2]-c[2])/d*.8*dt}}if(o.cold>(g.temp>12?900:140+o.ph*30)){this.gone(o);continue}m.compose(v3(...o.p),q.setFromEuler(e.set(.45+.12*Math.sin(k*4+o.ph),o.ya||o.ph,0,'YXZ')),one);e.order='XYZ'}
      m.elements[3]=vest;m.elements[7]=1+o.id;if(n<MAX)F.setMatrixAt(n++,m)}F.count=n;F.instanceMatrix.needsUpdate=true}
  count(){let a=0,w=0;for(const o of this.p)o.st===0?a++:o.st<3?w++:0;return{a,w,l:this.lost,s:this.safe}}
}
const m1=new T.Matrix4(),m2=new T.Matrix4();
