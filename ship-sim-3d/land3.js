// The bottom of the sea and the shore: one grid of heights the physics, the picture and the cut face all read.
import{Geo,M}from'./ship3d.js';
const N=201,Z=3000,ramp=(p,x)=>{for(let i=1;i<p.length;i++)if(x<p[i][0]){const[a,b]=p[i-1],[c,d]=p[i],u=Math.max(0,(x-a)/(c-a)),s=u*u*(3-2*u);return b+(d-b)*s}return p[p.length-1][1]};
const rough=(x,z,a)=>(Math.sin(x*.031+z*.012)+Math.sin(z*.027-x*.017+2)*.8+Math.sin(x*.083+z*.071+1)*.5+Math.sin(z*.11-x*.09)*.4+Math.sin(x*.21+z*.19+2)*.22)*a*.6;
// name, note, height and ground at a point (0 sand, 1 mud, 2 rock, 3 stone, 4 ice), where the ship starts
export const PLACES=[
 ['Open sea','Nothing but water.',null],
 ['Harbor','Quays on both sides and a dredged channel.',(x,z)=>z<-62&&z>-300&&x>-520&&x<620?[4.5,3]:z<=-300?[ramp([[300,5],[520,26],[900,60]],-z)+rough(x,z,3),2]:x>330&&x<372&&z>-20?[3.5+rough(x*3,z*3,.7),2]:[ramp([[-1500,-70],[-700,-32],[-420,-19],[1500,-17]],x)+rough(x,z,.4),1]],
 ['Reef','Rock teeth just under the surface.',(x,z)=>{const d=Math.hypot(x-250,(z-10)*.8),e=Math.hypot(x+420,z+160);return d<95?[-3-Math.abs(Math.sin(x*.093)*Math.cos(z*.08))*8-Math.max(0,d-60)*.7,2]:e<120?[-1.5-Math.abs(Math.sin(x*.07+z*.05))*7-Math.max(0,e-70)*.6,2]:[-46+rough(x,z,2.4),0]}],
 ['Fjord','Deep water between cliffs.',(x,z)=>{const a=Math.abs(z+30+Math.sin(x*.004)*50);return[ramp([[110,-190],[190,-60],[235,30],[420,150],[900,340]],a)+rough(x,z,a>200?16:4),a<170?1:2]}],
 ['Mud flats','Soft and shallow. Ships stick.',(x,z)=>[ramp([[-1500,-60],[-600,-26],[-220,-15.5],[200,-12.5],[480,-6],[800,-1],[1100,3],[1500,7]],x)+rough(x,z,.5),1]],
 ['Island','A beach that climbs out of deep water.',(x,z)=>{const d=Math.hypot(x-620,z+260);return[ramp([[0,74],[160,46],[260,12],[330,2],[380,-4],[560,-28],[1000,-150],[1500,-300]],d)+rough(x,z,d<300?6:1),d<270?2:0]}],
 ['The drop','A shelf, then the abyss.',(x,z)=>{const u=x+z*.35+Math.sin(z*.01)*30;return[u<120?-58+rough(x,z,1.6):ramp([[120,-58],[220,-240],[330,-420],[470,-600],[1500,-640]],u)+rough(x,z,u<470?9:3),u>=120&&u<480?2:u>=480?1:0]}],
 ['Ice shelf','A frozen cliff in deep water.',(x,z)=>z<-130-Math.abs(Math.sin(x*.013))*26-Math.sin(x*.05)*6?[30+rough(x,z,1.6),4]:[-210+rough(x,z,5),1]]];
export class Land{
  constructor(){this.h=new Float32Array(N*N);this.m=new Uint8Array(N*N);this.n=N;this.z=Z;this.on=0;this.base=-400;this.rev=0;this.at=this.at.bind(this);this.rock=this.rock.bind(this)}
  flat(d){this.base=-d;if(!this.on){this.rev++}}
  place(i){const f=PLACES[i][2];this.name=PLACES[i][0];this.on=f?1:0;if(f)for(let k=0;k<N;k++)for(let j=0;j<N;j++){const[h,m]=f((j/(N-1)-.5)*Z,(k/(N-1)-.5)*Z);this.h[k*N+j]=h;this.m[k*N+j]=m}this.rev++}
  at(x,z){if(!this.on)return this.base;const u=Math.max(0,Math.min(N-1.001,(x/Z+.5)*(N-1))),v=Math.max(0,Math.min(N-1.001,(z/Z+.5)*(N-1))),i=u|0,j=v|0,a=u-i,b=v-j,h=this.h,q=j*N+i;return(h[q]*(1-a)+h[q+1]*a)*(1-b)+(h[q+N]*(1-a)+h[q+N+1]*a)*b}
  rock(x,z){if(!this.on)return false;const i=Math.round((x/Z+.5)*(N-1)),j=Math.round((z/Z+.5)*(N-1));if(i<0||j<0||i>=N||j>=N)return false;return this.m[j*N+i]>1}
  bake(){if(this.on)return;this.h.fill(this.base);this.m.fill(0);this.on=1;this.name='My seabed'}
  // raise, lower, smooth or change the ground around a point
  brush(k,x,z,r,amt){this.bake();const c=(N-1)/Z,i0=Math.max(1,Math.floor((x-r+Z/2)*c)),i1=Math.min(N-2,Math.ceil((x+r+Z/2)*c)),j0=Math.max(1,Math.floor((z-r+Z/2)*c)),j1=Math.min(N-2,Math.ceil((z+r+Z/2)*c));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot(i/c-Z/2-x,j/c-Z/2-z)/r;if(d>1)continue;const q=j*N+i,w=(1-d*d)**2;if(k==='lift')this.h[q]=Math.min(120,this.h[q]+amt*w);else if(k==='dig')this.h[q]=Math.max(-3800,this.h[q]-amt*w);else if(k==='even'){const s=(this.h[q-1]+this.h[q+1]+this.h[q-N]+this.h[q+N])/4;this.h[q]+=(s-this.h[q])*w*.6}else if(k==='reef'){this.m[q]=2;this.h[q]=Math.max(this.h[q],Math.min(-2-Math.abs(Math.sin(i*2.1+j*1.3))*5,this.h[q]+amt*w*2))}else if(k==='quay'){this.h[q]=4.5;this.m[q]=3}else this.m[q]=k}this.rev++}
  mesh(){const g=new Geo();const put=(x,y,z,n,m)=>{g.p.push(x,y,z);g.n.push(n[0]*127,n[1]*127,n[2]*127,0);g.u.push(m,0);g.c.push(180,170,150,M.BED)};
    if(!this.on){const K=40;for(let j=0;j<=K;j++)for(let i=0;i<=K;i++){const x=i/K*2-1,z=j/K*2-1;put(x*Math.abs(x)*9000,this.base,z*Math.abs(z)*9000,[0,1,0],0)}for(let j=0;j<K;j++)for(let i=0;i<K;i++){const q=j*(K+1)+i;g.i.push(q,q+K+1,q+1,q+1,q+K+1,q+K+2)}return g}
    const h=this.h,c=Z/(N-1);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=j*N+i,a=(h[j*N+Math.min(N-1,i+1)]-h[j*N+Math.max(0,i-1)])/(2*c),b=(h[Math.min(N-1,j+1)*N+i]-h[Math.max(0,j-1)*N+i])/(2*c),l=1/Math.hypot(a,1,b);let x=(i/(N-1)-.5)*Z,z=(j/(N-1)-.5)*Z;if(i===0||i===N-1)x*=5;if(j===0||j===N-1)z*=5;put(x,h[q],z,[-a*l,l,-b*l],this.m[q])}
    for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const q=j*N+i;g.i.push(q,q+N,q+1,q+1,q+N,q+N+1)}return g}
}
