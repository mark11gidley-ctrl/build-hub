'use strict';
// Ways of looking: lenses worked over the finished picture, places aboard to stand, and a picture of her from ahead.
const LENS=['','Blueprint','Sonar','Night scope','Old newsreel'];
class Lens{
  constructor(R){this.R=R}
  make(){const R=this.R,gl=R.gl;this.p=R.prog(`out vec2 q;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;q=p;gl_Position=vec4(p*2.-1.,0,1);}`,`uniform sampler2D uP,uN;uniform vec2 uS,uV,uC;uniform float uZ,uT,uM,uD;in vec2 q;out vec4 o;
    float L(vec2 a){return dot(texture(uP,clamp(a,vec2(.001),vec2(.999))*uS).rgb,vec3(.30,.55,.15));}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float grid(vec2 w,float s,float px){vec2 g=abs(fract(w/s+.5)-.5)*s;return clamp(1.-min(g.x,g.y)/px,0.,1.);}
    void main(){vec2 px=1./uV,w=uC+(q-.5)*uV/uZ;vec3 c;
      if(uM<1.5){float s=max(1.,uV.y/900.);vec2 a=vec2(px.x*s,0.),b=vec2(0.,px.y*s);float gx=L(q+a)-L(q-a),gy=L(q+b)-L(q-b),l=L(q);float d1=L(q+a*2.+b*2.)-L(q-a*2.-b*2.);float e=smoothstep(.025,.20,length(vec2(gx,gy)))*.85+smoothstep(.05,.35,abs(d1))*.18;
        c=mix(vec3(.030,.110,.275),vec3(.045,.150,.345),l);float P=1.2/uZ*s;float s1=uZ*2.>9.?2.:10.;c+=vec3(.10,.17,.26)*(grid(w,s1,P)*.28+grid(w,s1*5.,P)*.45);c=mix(c,vec3(.88,.94,1.),clamp(e,0.,1.));c*=.96+.06*h(floor(q*uV/2.));c*=1.-.25*pow(length(q-.5)*1.25,3.);}
      else if(uM<2.5){vec2 g=floor(q*uV/2.)*2.*px;float l=L(g),e=length(vec2(L(g+vec2(px.x*2.,0.))-L(g-vec2(px.x*2.,0.)),L(g+vec2(0.,px.y*2.))-L(g-vec2(0.,px.y*2.))));float sw=fract(uT*.11),ds=fract(sw-q.x),fr=exp(-ds*3.2);float row=h(vec2(floor(q.x*uV.x/3.),floor(uT*8.)*0.));
        float n=texture(uN,w*.06).r*.5+h(g*uV+floor(uT*6.))*.5;float v=smoothstep(.02,.22,e)*1.05+pow(l,1.4)*.55;v*=.45+.9*n;v*=.62+.30*row;v*=.35+.75*fr;if(w.y>1.5)v*=.25;v+=smoothstep(.004,.0,ds)*.6+.03*n;
        c=mix(vec3(.055,.022,.004),vec3(1.,.66,.20),clamp(v,0.,1.))+vec3(.25,.22,.16)*smoothstep(.8,1.3,v);c*=.86+.14*sin(q.y*uV.y*1.57);}
      else if(uM<3.5){vec2 a=px*3.;float l=L(q),b=(L(q+a)+L(q-a)+L(q+vec2(a.x,-a.y))+L(q+vec2(-a.x,a.y)))*.25;float g=1.-exp(-(l*2.6+b*1.4)*mix(1.15,.42,uD));g+=(h(q*uV+floor(uT*24.)*7.)-.5)*.17;g*=.94+.06*sin(q.y*uV.y*1.2);vec2 r=(q-.5)*vec2(uV.x/uV.y,1.);float asp=uV.x/uV.y,R=asp>1.?.62*asp:.60,d=length(r*vec2(asp>1.?1.:1./asp*.62,1.));c=mix(vec3(.004,.030,.010),vec3(.42,1.,.46),clamp(g,0.,1.))*smoothstep(asp>1.?.86:.82,asp>1.?.60:.58,d)+vec3(.0,.012,.004);}
      else{float k=floor(uT*16.),j=(h(vec2(k,1.))-.5)*.0032;vec2 s=(q-.5)*.985+.5+vec2(j*.6,j);float l=(L(s)*2.+L(s+vec2(px.x*1.6,0.))+L(s-vec2(px.x*1.6,0.)))*.25;l=smoothstep(.02,.86,l);l=l*(.90+.12*h(vec2(k,3.)))+(h(floor(q*uV*.7)+k)-.5)*.13;
        for(int i=0;i<3;i++){float x=h(vec2(floor(uT*(1.3+float(i)*.7)),float(i)*5.));l+=smoothstep(.0011,.0,abs(q.x-x-sin(q.y*3.+k)*.0006))*(h(vec2(k,float(i)))>.35?.22:0.);}
        vec2 z=q*vec2(uV.x/uV.y,1.);for(int i=0;i<4;i++){vec2 u=vec2(h(vec2(k,10.+float(i)))*uV.x/uV.y,h(vec2(k,20.+float(i))));float r=.002+.007*h(vec2(k,30.+float(i)));l=mix(l,h(vec2(k,40.+float(i)))>.5?.95:.02,smoothstep(r,r*.6,length((z-u)*vec2(1.,.7+h(u))))*step(.55,h(vec2(k,50.+float(i)))));}
        c=vec3(l)*vec3(1.02,.985,.90);vec2 e=abs(q-.5)*2.;c*=1.-.62*pow(length(q-.5)*1.32,3.);float m=max(e.x,e.y);c*=smoothstep(1.,.985,m);}
      o=vec4(c,1.);}`);this.t=gl.createTexture();this.w=this.h=0}
  draw(){const R=this.R,gl=R.gl,m=R.lens|0;if(!m)return;if(!this.p)this.make();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.t);const w=R.cv.width,h=R.cv.height;if(this.w!==w||this.h!==h){this.w=w;this.h=h;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,R.vw,R.vh);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,R.vw,R.vh);gl.useProgram(this.p.p);const u=this.p.u,c=R.cam;gl.uniform1i(u.uP,0);if(u.uN)gl.uniform1i(u.uN,2);gl.uniform2f(u.uS,R.vw/w,R.vh/h);gl.uniform2f(u.uV,R.vw,R.vh);gl.uniform2f(u.uC,c.x,c.y);gl.uniform1f(u.uZ,c.z*R.dpr);gl.uniform1f(u.uT,performance.now()/1000%600);gl.uniform1f(u.uM,m);if(u.uD)gl.uniform1f(u.uD,Math.min(1,R.day*1.4));gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
}
// places to stand: how far along her, how far up (0 keel, 1 weather deck, more is above), how much of her length to show
const SPOTS=[['ship','Whole ship'],['bow','Bow',.95,1,.24],['stern','Stern',.05,1,.24],['bridge','Bridge'],['eng','Engine room'],['prop','Propellers'],['keel','Under the keel',.5,-.9,.62],['water','Waterline',.72,.5,.13],['crew','One of the crew'],['far','From a distance']];
class Looks{
  constructor(g){this.g=g;this.spot=null;this.end=false;this.k=0;this.who=null}
  clear(){this.spot=null;this.who=null}
  go(id){const g=this.g,{S,R,ships,say,crew}=g,s=ships()[0],q=SPOTS.find(q=>q[0]===id);this.spot=null;if(id==='ship'){g.fit();return}if(id==='far'){g.fit();R.cam.z=Math.max(.35,R.cam.z*.36);return}
    const p=s.plan,L=p.L,part=k=>(s.parts||[]).find(o=>o.k===k);let c=-1,z=.2;
    if(id==='crew'){const a=crew().a.filter(a=>!a.dead&&a.m!==3);if(!a.length)return say('Nobody is left aboard');this.who=a[Math.random()*a.length|0];this.spot={who:1,z:Math.min(26,innerWidth/26)};g.follow(true);return}
    if(id==='bridge'||id==='eng'||id==='prop'){const o=part(id==='eng'?'engine':id);if(!o)return say(id==='bridge'?'She has no bridge':'None on this ship');c=o.c;z=id==='bridge'?.16:id==='prop'?.13:.2}
    else{const x=(p.mir?1-q[2]:q[2])*L,y=q[3]*(p.wl+(p.depth||0))*(q[3]>0?1.5:0);let bd=1e9;s.cells.forEach((e,k)=>{const d=((e.i+.5)*p.dx-x)**2+((e.j+.5)*p.dx-y)**2*2;if(d<bd){bd=d;c=s.c0+k}});z=q[4]}
    this.spot={c,dy:id==='keel'?-L*.10:id==='water'?0:id==='bridge'?1:0,z:Math.min(30,innerWidth/Math.max(18,L*z*(innerHeight>innerWidth?.7:1)))};g.follow(true)}
  // where the camera should be, or null to follow her as usual
  at(){const o=this.spot;if(!o)return null;const S=this.g.S;if(o.who){const w=this.who;if(!w||w.dead||w.m===3){this.spot=null;return null}return[w.x,w.y+1,o.z]}if(S.cst[o.c]!==1){this.spot=null;return null}return[S.ccx[o.c],S.ccy[o.c]+o.dy,o.z]}
  // her from ahead: the lean nobody can judge from the side
  endon(cv){if(!this.end||++this.k%5)return;const g=this.g,S=g.S,s=g.ships()[0];if(!s||s.plan.berg){cv.hidden=true;return}cv.hidden=false;const c=cv.getContext('2d'),W=cv.width,H=cv.height,p=s.plan,k=s.slot,r=S.roll[k],b=p.beam,hull=s.hullD||(s.hullD=Math.max(...s.cells.filter(q=>q.z===1||q.z===4).map(q=>q.j+1))*p.dx),top=s.topD||(s.topD=Math.max(...s.cells.filter(q=>q.z!==3).map(q=>q.j+1))*p.dx),m=(H-34)/(Math.max(b*1.15,top)*1.28);S.M.shipinfo(k,1);const cx=S.info[0],off=S.info[1],e=S.M.etaAt(cx),rise=(off-e),split=s.split||Math.abs(off)>top*2.2;
    c.fillStyle='#0b1519';c.fillRect(0,0,W,H);c.save();const wy=(H-34)*.60;c.fillStyle='#17424b';c.fillRect(0,wy,W,H-34-wy);c.beginPath();c.rect(0,0,W,H-34);c.clip();c.translate(W/2,wy-Math.max(-top*1.2,Math.min(top*.3,rise))*m);c.rotate(r);
    const y=v=>-(v-p.wl)*m,w=b/2*m,br=Math.min(w*.45,hull*m*.3);c.beginPath();c.moveTo(-w,y(hull));c.lineTo(-w,y(0)-br);c.quadraticCurveTo(-w,y(0),-w+br,y(0));c.lineTo(w-br,y(0));c.quadraticCurveTo(w,y(0),w,y(0)-br);c.lineTo(w,y(hull));c.closePath();c.fillStyle='#8d938f';c.fill();c.save();c.clip();
    // the water aboard finds its own level
    let f=0,n=0;for(let q=s.c0;q<s.c1;q+=3){if(s.cells[q-s.c0].z!==1)continue;n++;f+=Math.min(1,S.cfill[q])}f=n?f/n:0;c.save();c.rotate(-r);c.fillStyle='#2f8fa0';const lv=(p.wl-hull*f)*m;c.fillRect(-W,lv,W*2,H*2);c.restore();c.strokeStyle='#5c625f';c.lineWidth=1.5;for(let d=hull*.25;d<hull;d+=hull*.25){c.beginPath();c.moveTo(-w,y(d));c.lineTo(w,y(d));c.stroke()}c.restore();c.strokeStyle='#dfe2da';c.lineWidth=2.5;c.stroke();if(top>hull+1){c.fillStyle='#c9ccc4';c.fillRect(-w*.62,y(top),w*1.24,y(hull)-y(top));c.fillStyle='#17242a';for(let d=hull+1;d<top-1;d+=3)c.fillRect(-w*.5,y(d+1.7),w,Math.max(1.5,.9*m))}c.restore();
    c.strokeStyle='#9fdbe0';c.lineWidth=2;c.beginPath();c.moveTo(0,wy);c.lineTo(W,wy);c.stroke();const d=Math.round(Math.abs(r)*57.3),gm=S.gmn[k],lost=Math.abs(r)>1.05;c.fillStyle='#0b1519';c.fillRect(0,H-34,W,34);c.font='600 21px "Barlow Condensed",sans-serif';c.fillStyle='#f3efe4';c.textAlign='left';c.fillText(split?'Broken up':d<1?'Upright':`Leaning ${d}°`,10,H-10);c.textAlign='right';c.fillStyle=lost||gm<0?'#ff7a5c':gm<b*.02?'#f0cf7a':'#9fdbe0';if(!split)c.fillText(lost?'Gone over':gm<0?'Unstable':gm<b*.02?'Tender':'Steady',W-10,H-10)}
}
