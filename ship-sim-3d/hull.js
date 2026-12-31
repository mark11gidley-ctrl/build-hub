// RMS Titanic, 1912, as numbers. Lengths, bulkheads and deck heights from the British inquiry's report;
// the lines between them are faired by hand to give her published draught, displacement and block coefficient.
// Ship axes: x forward (bow +134.5), y up from the keel, z to starboard. Metres.
export const L=269,HL=134.5,B=28.2,WL=10.5;
export const DECK={tank:1.5,G:8.7,F:11.3,E:13.9,D:16.6,C:19.8,B:22.5,A:25.3,boat:28.2,roof:31.2};
// watertight bulkheads from the stern forward: P O N M L K J H G F E D C B A
export const BH=[21,37.5,54,73.5,91.5,112.5,123,141,159,177,193.5,210,225,241.5,255].map(v=>v-HL);
export const BHNAME='PONMLKJHGFEDCBA';
export const COMP=['After peak','Shaft tunnels aft','Shaft tunnels','Dynamo room','Turbine room','Engine room','Boiler room 1','Boiler room 2','Boiler room 3','Boiler room 4','Boiler room 5','Boiler room 6','Hold 3','Hold 2','Hold 1','Fore peak'];
export const FUN=[87,122,157,192].map(v=>v-HL);
const lerp=(a,b,t)=>a+(b-a)*t,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t);return t*t*(3-2*t)};
// monotone curve through points [y,x]
const curve=P=>{const n=P.length,m=[];for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];m.push((b[1]-a[1])/((b[0]-a[0])||1))}
  return y=>{if(y<=P[0][0])return P[0][1];if(y>=P[n-1][0])return P[n-1][1]+(y-P[n-1][0])*m[n-1]*.6;let i=0;while(y>P[i+1][0])i++;const h=P[i+1][0]-P[i][0],t=(y-P[i][0])/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*P[i][1]+(t3-2*t2+t)*h*m[i]+(3*t2-2*t3)*P[i+1][1]+(t3-t2)*h*m[i+1]}};
export const stem=curve([[0,119],[.6,123.6],[1.6,126.6],[3.4,128.9],[6,130.4],[11,131.9],[18,133.3],[24,134.3]]);
export const stern=curve([[0,-116.5],[6,-117],[9.5,-118],[12,-120.4],[14.2,-124.2],[17.2,-129.4],[20,-132.9],[22.5,-134.3],[24.5,-134.5]]);
const Lf=curve([[0,104],[5,90],[10.5,82],[16,73],[20,65],[24,56]]),La=curve([[0,118],[4,102],[8,92],[10.5,84],[14,66],[18,50],[24,42]]);
const qf=curve([[0,1.5],[5,1.2],[10.5,1.04],[16,.94],[24,.80]]),qa=curve([[0,2.2],[4,1.65],[8,1.28],[10.5,1.02],[14,.78],[18,.62],[24,.52]]);
const R=3.2,w0=1-R/(B/2);
export const bilge=y=>y>=R?1:w0+(1-w0)*Math.sqrt(Math.max(0,1-(1-y/R)**2));
// half the beam at x, height y
export function half(x,y){const yy=cl(y,0,24.6),xs=stem(yy),xa=stern(yy);if(x>=xs||x<=xa)return 0;const f=Math.pow(Math.sin(Math.PI/2*cl((xs-x)/Lf(yy))),qf(yy)),a=Math.pow(Math.sin(Math.PI/2*cl((x-xa)/La(yy))),qa(yy));return B/2*bilge(yy)*f*a}
// the line of C deck along her side, and the raised forecastle and poop
export const cdeck=x=>19.7+(x>-.5?4.1*(cl((x+.5)/135))**2.3:1.7*cl((-.5-x)/134)**2.2);
export const FC=96.5,PP=-102.5; // forecastle starts, poop ends
export const RAISE=2.75;
export const sheer=x=>cdeck(x)+(x>=FC||x<=PP?RAISE:0);
export const SUPER=[-87.5,80],PROM=[-77.5,75.5];
export const HOUSES=[[58.5,75],[79.5,94.5],[99,117],[126,151.5],[162,183],[186,208.5]].map(([a,b])=>[a-HL,b-HL]);
export const CAS=[[117,126],[151.5,162]].map(([a,b])=>[a-HL,b-HL]);
export const HW=6.4; // half width of the deckhouses on the boat deck
// is a point inside her steel skin (deckhouses counted)
export function inside(x,y,z){z=Math.abs(z);if(y<0||x<-HL||x>HL)return false;if(y<sheer(x))return z<half(x,y);
  if(x>SUPER[0]&&x<SUPER[1]&&y<DECK.A)return z<half(x,19.7);
  if(x>PROM[0]&&x<PROM[1]&&y<DECK.boat)return z<half(x,19.7)-3.2;
  if(y<DECK.roof&&z<HW)return HOUSES.some(([a,b])=>x>a&&x<b)||CAS.some(([a,b])=>x>=a&&x<=b);return false}
