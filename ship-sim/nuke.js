'use strict';
// One kiloton. The cloud is a real volume, marched through pixel by pixel: a rolling ring of hot gas that climbs and cools, the stem it
// drags up behind it, and the skirt of spray that runs out over the sea. Sizes follow the published figures for a burst this small
// (fireball about 60 m across the radius it reaches in a tenth of a second, cloud near 500 m up after ten seconds, a kilometre in a minute).
// Below the surface it is a different thing altogether: no fireball, a hollow column of water and a wall of mist when that falls back.
class Nuke{
  constructor(g){this.g=g;this.on=0}
  clear(){this.on=0}
  start(x,y,deep,k=1){this.k=k;this.on=1;this.x=x;this.y=y;this.t=0;this.t0=this.g.S.P[9];this.uw=deep?1:0;this.seed=Math.random()*50;this.cam=0;const{snd}=this.g;snd.noise(1,9,900,60,'lowpass',.6);snd.noise(.7,17,240,34,'lowpass',.7)}
  // where everything has got to
  at(){const q=this.at1(this.t/Math.sqrt(this.k||1));for(const i in q)q[i]*=this.k||1;return q}
  at1(t){const e=(a,b)=>a*(1-Math.exp(-t/b)),u=this.uw;return u?{H:e(430,3.4)-Math.max(0,t-9)*13,R:46+e(128,4),r:34+e(66,4),s:58+e(46,3),B:70+e(620,11),b:26+e(64,7)-Math.max(0,t-26)*1.2}
    :{H:14+e(1010,17),R:20+e(190,13),r:52+e(74,10),s:18+e(44,11),B:50+e(470,8),b:12+e(38,6)}}
  step(dt){if(!this.on)return;const g=this.g;this.t=g.S.P[9]-this.t0;if(this.t>125||this.t<0){this.on=0;return}const t=this.t;g.R.flash=Math.max(g.R.flash,((this.uw?.5:3.2)*Math.exp(-t*1.1)+(this.uw?0:.34*Math.exp(-t*.42)))*(.12+.88*Math.min(1,g.R.day*1.4)))}
  // how much sky the camera should take in, metres above the sea
  tall(){const q=this.at();return this.on&&this.t<34?Math.min(1500,q.H+q.r*1.5+60):0}
  init(R){const V=`uniform vec2 uC,uR;uniform float uZ;out vec2 w,v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;vec2 s=p*2.-1.;w=uC+s*uR*.5/uZ;gl_Position=vec4(s,0,1);}`;
    this.p=R.prog(V,R.COM+`uniform vec4 uA,uB,uP;uniform float uN_,uK;in vec2 w,v;out vec4 o; // uA: x y t seed, uB: H R r s, uP: surge radius, surge height, underwater, wind
      float n3(vec3 p){float i=floor(p.z),f=p.z-i;f=f*f*(3.-2.*f);vec2 a=p.xy*.0625+i*vec2(.373,.171);return mix(textureLod(uN,a,0.).r,textureLod(uN,a+vec2(.373,.171),0.).r,f);}
      float T,S;
      // density, and in g how hot
      vec2 cloud(vec3 p,float fine){float H=uB.x,R=uB.y,r=uB.z,s=uB.w,q=length(p.xz);float d=0.,hot=0.;
        float up=p.y;
        // the ring: it turns inside out as it climbs, up through the middle and down round the outside
        {vec2 k=vec2(q-R,(p.y-H)*1.12);float l=length(k);if(l<r*1.75||q<R&&abs(k.y)<r*1.4){float an=-(T<40.?T*(2.1/(1.+T*.045)):31.)*(1.-.35*min(1.,l/r));float c=cos(an),z=sin(an);vec2 m=mat2(c,-z,z,c)*k;float th=atan(p.z,p.x);vec3 np=vec3(m,th*R*.9)/r;
          float a=n3(np*2.3+S),b=n3(np*5.6+S*2.)*fine+.45*(1.-fine);float lump=(a-.45)*.95+(b-.45)*.42;
          float core=min(l,max(abs(k.y)*1.25,.0)+step(R,q)*l);float e=1.-core/(r*(1.+lump));d=max(d,clamp(e*4.,0.,1.));hot=clamp(1.25-l/r+(a-.5)*.9,0.,1.);}}
        // the stem, drawn up and in, wider at the foot
        {float h=clamp(p.y/max(H,1.),0.,1.);float w_=s*(1.+1.5*exp(-p.y/26.)+.55*h*h)*mix(1.,1.15,uP.z);if(p.y<H&&q<w_*1.7){float th=atan(p.z,p.x);vec3 np=vec3(th*1.4,(p.y-T*mix(30.,-8.,step(9.,T)*uP.z))/w_*.62,q/w_*.8);float a=n3(np*2.6+S*3.),b=n3(np*vec3(7.,5.,3.)+S)*fine+.45*(1.-fine);float e=1.-q/(w_*(.80+(a-.45)*1.1+(b-.45)*.45));
          float hollow=mix(1.,smoothstep(.0,.35,q/w_),uP.z*.6);float g=clamp(e*3.4,0.,1.)*hollow*(uP.z>.5?1.:smoothstep(0.,.9,T));if(uP.z>.5)g*=1.-smoothstep(9.,19.,T)*smoothstep(0.,60.,p.y-uP.y);if(g>d){d=g;hot*=.0;hot=max(hot,(1.-uP.z)*exp(-T*.32)*.55*(1.-q/w_));}}}
        // the skirt that runs out along the water
        {float B=uP.x,b=uP.y;float k=(q-B)/(b*2.1);if(p.y<b*1.8&&k<1.3){float th=atan(p.z,p.x);vec3 np=vec3(th*B/b*.5,(p.y+q*.35-T*16.)/b,q/b);float a=n3(np*1.7+S),c=n3(np*4.3-S)*fine+.45*(1.-fine);float sh=k>0.?1.-k:exp(k*mix(.95,.42,uP.z));float e=sh*(1.+(a-.45)*1.7+(c-.45)*.6)-p.y/(b*(.55+.9*a));float g=clamp(e*2.,0.,1.)*mix(.55,.95,uP.z)*exp(-max(0.,T-mix(9.,24.,uP.z))*.07);if(g>d){d=g;hot=0.;}}}
        return vec2(d,hot);}
      void main(){T=uA.z;S=uA.w;float e=sea(w.x).x;vec2 q=w-vec2(uA.x,e);vec4 c=vec4(0);
        float fade=1.-smoothstep(62.,122.,T);float lean=uP.w*T*smoothstep(0.,420.,q.y)*.75;q.x-=lean;float ext=max(uB.y+uB.z*1.9,q.y<uP.y*2.?uP.x+uP.y*3.:0.);
        float heat=(1.-uP.z)*(T<.25?1.:exp(-(T-.25)*.23));
        if(q.y>-1.&&q.y<uB.x+uB.z*2.&&abs(q.x)<ext&&fade>0.){
          float zr=sqrt(max(0.,ext*ext-q.x*q.x));if(q.y>uP.y*2.)zr=min(zr,q.y<uB.x-uB.z*1.7?uB.w*4.2:uB.y+uB.z*1.75);
          float st=2.*zr/uN_,j=h1(gl_FragCoord.xy*.013+fract(uT*.7));vec3 L=normalize(vec3(-.52,.72,.46));float A=0.;vec3 C=vec3(0);
          for(float i=0.;i<uN_;i++){vec3 p=vec3(q,zr-(i+j)*st);vec2 d=cloud(p,1.);if(d.x<.01)continue;
            float sh=cloud(p+L*uB.z*.34,0.).x*.9+cloud(p+L*uB.z*.95,0.).x*.8;float lit=exp(-sh*1.9);float a=1.-exp(-d.x*st*mix(.052,.085,uP.z)*fade);
            float wet=max(uP.z,max(smoothstep(uB.x*.55,0.,p.y),smoothstep(8.,40.,T)*.55));vec3 al=mix(vec3(.34,.265,.21),vec3(.72,.725,.73),wet);al=mix(al,vec3(.62,.38,.22),(1.-uP.z)*exp(-T*.13)*.65*smoothstep(uB.x*.3,uB.x,p.y));
            vec3 k=al*(uSky*(.30+.42*lit)+uSun*(lit*1.15+.03));k=mix(k,fogc(),uFog*.6);
            // it glows by its own heat: white, yellow, orange, then a dull red deep in the folds
            float h=d.y*heat*1.55-.10-.35*(1.-heat);vec3 g=vec3(0);if(h>0.){g=mix(vec3(.9,.07,.01),vec3(2.4,.62,.07),smoothstep(.05,.38,h));g=mix(g,vec3(5.,2.9,1.0),smoothstep(.32,.72,h));g=mix(g,vec3(11.,10.,8.5),smoothstep(.68,1.05,h))*smoothstep(0.,.14,h);}
            k+=g/uExp*1.1;C+=(1.-A)*a*k;A+=(1.-A)*a;if(A>.985)break;}
          if(A>0.)c=vec4(show(C/A)*A,A);}
        // before the cloud there is only a ball of light, too bright to have a surface
        if(uP.z<.5){float R0=(20.+44.*(1.-exp(-T*14.)))*uK,y0=max(uA.y-e,uB.x*.8);float l=length(vec2(q.x,q.y-y0)),b=smoothstep(R0,R0*.86,l)*(1.-smoothstep(.35,1.5,T))*step(-.5,q.y);c=mix(c,vec4(1.,.99,.95,1.),b);
          // glare round it, then the damp air behind the shock turning to cloud for a second or two
          float glr=exp(-l/(90.+210.*exp(-T*1.4)))*exp(-T*.85)*1.6+exp(-T*T*22.)*1.25;vec3 G=mix(vec3(1.,.55,.22),vec3(1.,.96,.90),clamp(1.4-T*.55,0.,1.))*glr;c.rgb+=G*(1.-c.a*.4);c.a=clamp(c.a+glr*.55,0.,1.);}
        {float R1=340.*T+60.,k=smoothstep(.16,.55,T)*(1.-smoothstep(1.15,2.5,T))*(uP.z>.5?.55:1.);float l=length(vec2(w.x-uA.x,max(0.,w.y-e)));if(k>0.&&l<R1&&w.y>e){float Rw=R1*.93,h=sqrt(max(0.,Rw*Rw-l*l))-sqrt(max(0.,Rw*Rw*.88-l*l));float n=texture(uN,vec2(atan(w.y-e,w.x-uA.x)*.7,l*.0012)).r;float a=clamp(h/Rw*1.5*(.55+.9*n),0.,.86)*k;vec3 m=show(vec3(.86)*(uSky*.8+uSun*.55)+uFlash*vec3(.5,.42,.3));c=mix(c,vec4(m,1.),a*(1.-c.a*.35));}}
        c.a=clamp(c.a,0.,1.);o=c*smoothstep(-1.2,.6,w.y-e);}`)}
  draw(R){if(!this.on)return;const gl=R.gl,q=this.at();if(!this.p)this.init(R);R.flush(.6);const ph=R.phone;R.half(ph?4:Math.max(2,Math.round(R.dpr*2)),()=>{const u=R.use(this.p),S=this.g.S;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform4f(u.uA,this.x,this.y,this.t/Math.sqrt(this.k||1),this.seed);gl.uniform4f(u.uB,q.H,q.R,q.r,q.s);gl.uniform4f(u.uP,q.B,Math.max(4,q.b),this.uw,S.P[4]*.35);gl.uniform1f(u.uK,this.k||1);gl.uniform1f(u.uN_,ph?22:42);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)})}
}
