'use strict';
// The night of April 14, 1912, played from the record: flat calm, no moon, water below freezing. The ice opens her in six
// compartments, about 12 square feet in all: the total Edward Wilding of Harland and Wolff gave the 1912 inquiry, shared out as in Hackett and
// Bedford's 1996 study. The sea does the rest. Water and clock run
// fast together through the slow hours, then drop to real time for the end. Her flooding is a slab the full width of the ship, so how fast
// it runs is trimmed so that
// she trims and founders close to the times in the record.
class Night{
  constructor(g){this.g=g;this.on=0}
  clear(){if(this.on&&this.g.S)this.g.S.P[32]=1;this.on=0;if(this.g.R)this.g.R.clear=0;this.rk=[];const e=document.getElementById('clock');if(e)e.hidden=true}
  // the pieces of ground the ice covered: plan x in metres from the stern, height above the keel, square metres opened
  static HITS=[[261,5.4,.056],[248,4.4,.139],[234,3.9,.288],[218,3.6,.307],[202,3.4,.26],[191.6,3.4,.115]];
  static RATE=34;
  static pace=m=>m<35?1.1:.82;
  begin(){const{S,ships,setThr,L}=this.g,s=ships()[0];this.clear();this.on=1;this.g.R.clear=1;this.past=0;this.t=0;this.k=0;this.h=0;this.b=0;this.rk=[];this.rn=0;this.said={};this.end=0;this.hit=-1;this.m=0;this.rate=1;S.M.push(s.n0,s.n1,11.6,0);setThr(1);S.M.shipinfo(0,1);this.x=S.info[0]+L()*.5+118;this.say_('11:39 PM. Twenty two knots, flat calm, no moon');
    }
  say_(t){this.g.say(t)}
  // where a place on her plan is now
  at(px,py){const{S,ships}=this.g,s=ships()[0],p=s.plan,i=Math.max(0,Math.min(p.W-1,Math.floor(px/p.dx)+1));let j=Math.floor(py/p.dx),c=-1;for(let k=0;k<6&&c<0;k++)c=s.cid[(j+k)*p.W+i];return c<0?null:s.c0+c}
  clock(){const m=1420+(this.hit<0?-1:this.m),h=Math.floor(m/60)%24,q=Math.floor(m%60);return`${(h+11)%12+1}:${String(q).padStart(2,'0')} ${h>=12?'PM':'AM'}`}
  mins(){return this.hit<0?-1:this.m}
  once(k,min,f){if(!this.said[k]&&this.mins()>=min){this.said[k]=1;f()}}
  step(dt){if(!this.on)return;const{S,ships,setThr,snd,resc,crew,note,R}=this.g,M=S.M,s=ships()[0];if(!s||s.plan.id!=='titanic'){this.clear();return}this.t+=dt;
    if(this.hit>=0&&!this.end){this.m+=dt*this.rate/60;if(this.k%15===0){M.shipinfo(0,1);const q=Math.abs(Math.atan2(S.info[2],S.info[6]))*57.3,w=!this.past||s.split||q>19||S.info[1]<-14?1:q>11.5?5:Night.RATE;this.rate+=(w-this.rate)*.25;S.P[32]=Math.max(1,this.rate*Night.pace(this.m))}}
    if(!this.past&&this.hit>=0){M.shipinfo(0,1);this.past=this.x<S.info[0]-this.g.L()*.5-62||this.t-this.hit>75?1:0}
    if(this.past&&!s.split){const c=s.c0+(s.c1-s.c0>>1),v=S.nvx[S.cn[c*4]],k=v*Math.min(1,dt*.09*Math.max(1,this.rate/34));if(Math.abs(v)>.05)for(let i=s.n0;i<s.n1;i++)S.nvx[i]-=k}
    const el=document.getElementById('clock');if(el&&++this.k%10===0){el.hidden=false;el.textContent=this.clock()}
    if(this.hit<0||this.b<Night.HITS.length){if(this.t>1.2&&!this.said.ahead){this.said.ahead=1;this.say_('Three bells. Iceberg, right ahead');for(let i=0;i<3;i++)setTimeout(()=>snd.shot('clang',.5,1.9),i*420);setThr(0)}
      // the ice is on her near side, which with her bow to the right is starboard, as it was
      while(this.b<Night.HITS.length){const[px,py,a]=Night.HITS[this.b],c=this.at(px,py);if(c===null){this.b++;continue}if(S.ccx[c]<this.x-6)break;const x=S.ccx[c],y=S.ccy[c];if(this.hit<0){this.hit=this.t;S.P[32]=1;this.say_('11:40 PM. She has touched ice')}
        S.hs[c]=Math.min(1,S.hs[c]+a/(s.plan.dx**2));R.scars.add(s,5,px+s.plan.dx*.0,py,4.6,.16,(Math.random()-.5)*.12);R.scars.add(s,3,px,py+.4,3.4,.5);M.touch(S.P[9]);snd.shot('scrape',.9,.55);snd.shot('groan',.4,.7);R.shake=Math.max(R.shake,.7);for(let i=0;i<26;i++)M.jemit(x+(Math.random()-.5)*16,M.etaAt(x)+Math.random()*12,(Math.random()-.5)*5-2,Math.random()*4,1.2+Math.random(),.25+Math.random()*.5,1);this.b++}}
    const say=t=>this.say_(t);
    this.once('six',4,()=>say('11:44. Water in the first five compartments, and a leak in the sixth'));this.once('and',25,()=>say('12:05. The designer gives her an hour and a half, two at most. Uncover the boats'));this.once('cqd',35,()=>{say('12:15. First distress call: CQD, position given');for(let i=0;i<8;i++)setTimeout(()=>snd.tone&&snd.tone(.05,[.18,.06,.18,.06,.18,.18,.06,.18][i],620,620,'square',1),i*230)});
    this.once('boat',65,()=>{say('12:45. Boat 7 away, with 28 in 65 seats');this.lb=0;this.low=1});
    if(this.low&&this.mins()<146&&(this.lb-=dt)<=0){this.lb=16;resc.call=true;resc.t=0;resc.lower(dt);resc.call=false}
    if(this.mins()>67&&this.mins()<130&&this.rn<8&&this.mins()>67+this.rn*7.5){this.rn++;const c=this.at(200,29);if(c!==null)this.rk.push({x:S.ccx[c],y:S.ccy[c]+3,vy:74,t:0,d:(Math.random()-.5)*7,s:0});snd.rocket()}
    this.once('col',45,()=>say('12:25. The Carpathia turns for her, 58 miles away'));this.once('last',145,()=>say('2:05. The last boat is gone. Over 1,500 people are still aboard'));this.once('cap',155,()=>say('2:15. Every man for himself'));
    for(const r of this.rk){r.t+=dt;if(!r.s){r.x+=r.d*dt;r.y+=r.vy*dt;r.vy-=18*dt;if(r.vy<8){r.s=1;r.t=0;R.flash=Math.max(R.flash,.14);snd.shot('boom',.35,1.9,0,.6);r.p=Array.from({length:22},()=>{const a=Math.random()*6.283,v=9+Math.random()*17;return[Math.cos(a)*v,Math.sin(a)*v,.6+Math.random()*.4]})}}}this.rk=this.rk.filter(r=>!r.s||r.t<4.5);
    if(!this.end&&this.hit>=0){M.shipinfo(0,1);if(S.info[1]<-70||this.mins()>30&&crew()&&s.sunkAll){this.end=1;const c=this.clock();S.P[32]=1;say(`Gone at ${c}. The real one went at 2:20 AM`)}}}
  draw(R,cx){if(!this.on)return;const S=this.g.S;
    for(const r of this.rk){const x=r.x-cx;if(!r.s){R.line(x-r.d*.05,r.y-7,x,r.y,.16,1,.72,.42,1);continue}const f=Math.max(0,1-r.t/4.5);for(const[a,b,k]of r.p){const q=(1-Math.exp(-r.t*1.5))/1.5,X=x+a*q,Y=r.y+b*q-2.6*r.t*r.t*.8,e=Math.exp(-r.t*1.5);if(f*k>.12)R.line(X-a*e*.10,Y-b*e*.10,X,Y,.10+.22*f*k,1,.95*f+.05,.80*f*f,1)}}
    // the berg: painted in front of her, since it goes by on this side
    const gl=R.gl,x=this.x-cx;if(Math.abs(x)*R.cam.z>innerWidth*.5+90*R.cam.z)return;R.flush(.6);if(!this.p)this.p=R.prog(`uniform vec2 uC,uR;uniform float uZ;uniform vec4 uB;out vec2 v,w;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);v=p*2.-1.;vec2 q=uB.xy+v*uB.zw;w=vec2(q.x+uC.x,q.y);gl_Position=vec4((q-vec2(0.,uC.y))*uZ*2./uR,0,1);}`,R.COM+`uniform vec4 uB;in vec2 v,w;out vec4 o;
      float pk(float x,float s){float a=1.-abs(x);return clamp(a,0.,1.)*s;}
      void main(){float e=sea(w.x).x,y=w.y-e,x=v.x;float n1=texture(uN,vec2(x*.23+.13,.31)).r-.5,n2=texture(uN,vec2(x*.9+.4,.77)).b-.5,n3=texture(uN,vec2(x*3.1,.11)).b-.5;
        float top=max(max(pk((x+.28)/.52,24.),pk((x-.12)/.40,19.)),pk((x-.52)/.42,12.))+n1*9.+n2*4.5+n3*1.6;top*=smoothstep(1.,.86,abs(x));top=max(top,2.2*smoothstep(1.,.9,abs(x)));float bot=-52.*pow(max(0.,1.-pow(abs(x),2.6)),.6)*(1.+n1*.35+n2*.2);
        float px=1./uZ,a=smoothstep(-px,px,top-y)*smoothstep(-px,px,y-bot)*smoothstep(1.,.985,abs(x));if(a<.01)discard;
        vec2 q=w*vec2(1.,1.5);float A=texture(uN,q*.0071+.2).a*.62+texture(uN,q*.019+vec2(.3,.6)).a*.28+texture(uN,q*.053).r*.10,A2=texture(uN,(q+vec2(-3.2,2.6))*.0071+.2).a*.62+texture(uN,(q+vec2(-1.4,1.1))*.019+vec2(.3,.6)).a*.28+texture(uN,(q+vec2(-.5,.4))*.053).r*.10;
        float lt=clamp(.52+(A-A2)*1.9+(x-n1*.3)*-.16,0.,1.)*.8+.1,vein=smoothstep(.035,.0,abs(texture(uN,vec2(w.x*.006-w.y*.011,.4+w.y*.004)).r-.5))*.35;
        vec3 I=day(),ice=mix(vec3(.60,.68,.72),vec3(.86,.89,.90),A)*(1.-.25*vein),c;
        if(y>0.){float rim=smoothstep(2.6,0.,top-y);c=ice*(uSky*(.45+.75*lt)+uSun*lt*.9+uFlash*vec3(.7,.75,.9))*(1.+rim*.35);c=mix(c,c*vec3(.50,.66,.72),smoothstep(2.0,0.,y));c=mix(c,fogc(),uFog*.75);}else{float d=-y;c=ice*vec3(.42,.74,.80)*I*under(d)*(.6+.35*lt)*.42*exp(-d*.045);vec3 T=exp(-KD*5.);c=c*T+deep(d)*(1.-T)*1.05;}
        o=vec4(show(c)*a,a);}`);
    const u=R.use(this.p);gl.uniform4f(u.uB,x,-14,46,46);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
}
