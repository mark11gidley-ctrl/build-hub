'use strict';
// Shell against plate, up close: the steel itself is simulated (src/plate.c), then drawn as a cut-away in slow motion.
class PlateSim{
  constructor(){this.on=false;this.cost=.5}
  async load(){if(this.M)return this;const b=Uint8Array.from(atob(window.KB_PLATE),c=>c.charCodeAt(0));const{instance}=await WebAssembly.instantiate(b,{});this.M=instance.exports;this.P=new Float32Array(this.M.memory.buffer,this.M.P.value,24);this.img=new ImageData(new Uint8ClampedArray(this.M.memory.buffer,this.M.img.value,480*256*4).slice(),480,256);this.cv=document.createElement('canvas');this.cv.width=480;this.cv.height=256;return this}
  // how fast a shell has to be to beat this plate in the raw simulation, by thickness over calibre: used to line it up with the formula
  static raw(r,hard){const T=[.1,.2,.35,.55,.8,1.1,1.6,2.2],V=hard?[100,142,159,226,395,538,800,1095]:[100,125,176,268,403,496,665,884];if(r<=T[0])return V[0]*r/T[0];for(let i=1;i<T.length;i++)if(r<=T[i])return V[i-1]+(V[i]-V[i-1])*(r-T[i-1])/(T[i]-T[i-1]);return V[7]*(r/2.2)**.8}
  // q: a weapon, v striking speed m/s, ang degrees off square, mm of plate, hard face or not, gap mm to a second plate
  fire(q){const M=this.M,P=this.P,a=q.a,D=a.cal/1000,T=q.mm/1000,span=Math.max(D,T*.55),h=span*.078,rail=a.k==='rail',l=rail?Math.min(60*h,D*12):D*3.4;M.begin(h);
    const need=limitV(a,q.mm,1,q.mm>=75?PLATE_C:1900),raw=PlateSim.raw(T/D,q.hard);P[3]=Math.max(.25,Math.min(5,(need/raw)**2*(rail?.8:1)));P[4]=1;
    const xb=60*h,t=q.ang/57.2958,ca=Math.cos(t),sa=Math.sin(t);P[10]=xb;P[11]=xb+T;P[15]=32*h;P[16]=D;M.plate(xb,xb+T,q.hard?.35:0);if(q.gap)M.plate(xb+T+q.gap/1000,xb+T+q.gap/1000+Math.max(h,T*.25),0);
    const he=(a.ap||0)<.35&&a.w>0,back=D*.45+h*2;M.shell(xb-back/Math.max(.3,ca)*ca,32*h+Math.min(18*h,back*Math.tan(Math.min(1.2,t))*.8),D,l,ca,-sa,q.v,rail?3:he?2:(a.ap||0)>.7?0:1,a.w>0?.30+Math.min(.45,a.w/a.m*2.4):0);
    this.q=q;this.T=(l+3.2*D+T)/q.v*1.25+1e-3;this.t=0;this.on=true;this.fz=he?(back/Math.max(.3,ca)+D*.25)/q.v:1e9;this.det=false;this.hold=0;this.want=q.sec||2.6;return this}
  // advance by one drawn frame, never spending more than ms milliseconds on it
  frame(el,ms=7){if(!this.on)return false;const M=this.M,P=this.P;if(P[2]>=this.T){this.hold+=el;return this.hold<(this.q.keep||2.2)}const dt=P[1],n=Math.max(4,Math.min(ms/this.cost,this.T/dt*el/this.want))|0,t0=performance.now();if(!this.det&&P[2]>this.fz){this.det=true;M.det()}M.run(n);const c=(performance.now()-t0)/n;this.cost+=(c-this.cost)*.2;M.paint();this.img.data.set(new Uint8Array(M.memory.buffer,M.img.value,480*256*4));this.cv.getContext('2d').putImageData(this.img,0,0);return true}
  // seen: did it come out of the back in one go?
  get through(){const P=this.P;return P[12]>P[11]&&P[5]>this.q.v*.05}
  draw(cv,label){const g=cv.getContext('2d'),W=cv.width,H=cv.height;const G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,'#17262c');G.addColorStop(1,'#0c1519');g.fillStyle=G;g.fillRect(0,0,W,H);if(this.det){const u=Math.max(0,1-(this.P[2]-this.fz)/(this.T*.35));if(u>0){const r=g.createRadialGradient(W*.46,H*.5,2,W*.46,H*.5,W*.4);r.addColorStop(0,`rgba(255,226,160,${.85*u})`);r.addColorStop(.4,`rgba(255,140,50,${.45*u})`);r.addColorStop(1,'rgba(255,120,30,0)');g.fillStyle=r;g.fillRect(0,0,W,H)}}
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const k=Math.max(W/480,H/256),w=480*k,h=256*k;g.drawImage(this.cv,(W-w)/2,(H-h)/2,w,h);
    // a scale bar, so the size of it reads
    const px=4/this.P[0]*k,m=[.05,.1,.2,.5,1,2].find(q=>q*px>W*.12)||1;g.fillStyle='#f3efe4cc';g.fillRect(W-14-m*px,H-12,m*px,2);g.font=`600 ${Math.round(Math.max(11,H*.055))}px "Barlow Condensed",sans-serif`;g.textAlign='right';g.fillText(m<1?m*100+' cm':m+' m',W-14,H-17);if(label){g.textAlign='left';g.fillText(label,12,H-14)}}
}
