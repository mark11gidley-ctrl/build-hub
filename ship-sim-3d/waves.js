// The sea surface: a few dozen sine waves shared, number for number, by the ship's physics and the picture.
export class Sea{
  constructor(){this.rog=new Float32Array(4);this.ra=new Float32Array(2);this.vor=new Float32Array(4);this.top=0;this.n=16;this.k=new Float32Array(64);this.m=new Float32Array(64);this.t=0;this.H=0;this.set(.8)}
  // Hs: significant wave height in metres
  set(Hs,dir=.5){this.H=Hs;const n=this.n;let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;const Lp=Math.max(26,24+Hs*21);let e=0;const A=[];
    for(let i=0;i<n;i++){const u=(i+.5)/n,l=Lp*Math.pow(2,1.15-u*4.3)*(.92+R()*.16),kk=Math.PI*2/l,r=l/Lp;const a=l*Math.pow(r,.35)*Math.exp(-.62*Math.pow(r,1.6));const th=dir+(R()-.5)*(1.1+u*1.8);A.push([kk*Math.cos(th),kk*Math.sin(th),a,Math.sqrt(9.81*kk),R()*6.283,kk]);e+=a*a/2}
    const g=Hs/4/Math.sqrt(e);A.forEach((w,i)=>{this.k.set([w[0],w[1],Math.min(w[2]*g,.085/w[5]*1.6),w[3]],i*4);this.m.set([w[4],Math.min(.75,1/(n*w[5]*Math.max(1e-4,w[2]*g)))*Math.min(1,.4+Hs*.2),0,0],i*4)})}
  h(x,z,t=this.t){let y=0;if(this.ra[0]){const s=(x*this.rog[0]+z*this.rog[1]-this.rog[2])/this.rog[3];if(s>-6&&s<6)y+=this.ra[0]*Math.exp(-s*s)*(1+this.ra[1]*s)}if(this.vor[3]){const d=((x-this.vor[0])**2+(z-this.vor[1])**2)/this.vor[2]**2;if(d<9)y-=this.vor[3]*Math.exp(-d*1.6)}const k=this.k,m=this.m;for(let i=0;i<64;i+=4)y+=k[i+2]*Math.sin(k[i]*x+k[i+1]*z-k[i+3]*t+m[i]);return y}
  // a single great wave coming from direction a (radians), high m tall and wide m from crest to flank, starting far m out from x,z
  ridge(x,z,a,high,wide,far,steep=0){const c=Math.cos(a),s=Math.sin(a);this.rog.set([c,s,x*c+z*s-far,wide]);this.ra[0]=high;this.ra[1]=steep;this.rv=Math.min(38,Math.sqrt(9.81*(wide*1.6+high)));this.rl=far*2+900}
  step(dt){this.t+=dt;if(this.ra[0]){this.rog[2]+=this.rv*dt;this.rl-=this.rv*dt;if(this.rl<0)this.ra[0]=0}if(this.vw!==undefined){this.vor[3]+=(this.vw-this.vor[3])*Math.min(1,dt*.8);if(!this.vw&&this.vor[3]<.1)this.vor[3]=0}this.top=Math.max(this.ra[0],0)}
}
