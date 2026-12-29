// Tattoo engine: reads a Strava export and draws skin-safe line art in millimetres. Same code runs in the browser and in Node.
(function(G){
const LINE=.35, D=2.0;            // line width; smallest distance between line centres -> 1.65 mm of bare skin
// ---------- reading the export (ZIP is read by parts, so size does not matter) ----------
const inflate=async(blob,fmt)=>new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream(fmt))).arrayBuffer());
async function zipList(f){
  const n=f.size, tail=new DataView(await f.slice(Math.max(0,n-66000)).arrayBuffer()), o=Math.max(0,n-66000); let e=tail.byteLength-22;
  while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--; if(e<0)throw Error('Tohle není ZIP soubor.');
  let size=tail.getUint32(e+12,true), off=tail.getUint32(e+16,true), cnt=tail.getUint16(e+10,true);
  if(off===0xffffffff||cnt===0xffff||size===0xffffffff){const p=Number(tail.getBigUint64(e-12,true)), z=new DataView(await f.slice(p,p+56).arrayBuffer()); size=Number(z.getBigUint64(40,true)); off=Number(z.getBigUint64(48,true))}
  const v=new DataView(await f.slice(off,off+size).arrayBuffer()), T=new TextDecoder(), out=[]; let p=0;
  while(p+46<=v.byteLength&&v.getUint32(p,true)===0x02014b50){
    const nl=v.getUint16(p+28,true), xl=v.getUint16(p+30,true), cl=v.getUint16(p+32,true); let cs=v.getUint32(p+20,true), us=v.getUint32(p+24,true), lo=v.getUint32(p+42,true);
    for(let x=p+46+nl,end=x+xl;x+4<=end;){const id=v.getUint16(x,true),l=v.getUint16(x+2,true);let q=x+4;if(id===1){if(us===0xffffffff)q+=8;if(cs===0xffffffff){cs=Number(v.getBigUint64(q,true));q+=8}if(lo===0xffffffff)lo=Number(v.getBigUint64(q,true))}x+=4+l}
    out.push({name:T.decode(new Uint8Array(v.buffer,p+46,nl)),m:v.getUint16(p+10,true),cs,lo}); p+=46+nl+xl+cl}
  return out}
async function zipRead(f,e){const h=new DataView(await f.slice(e.lo,e.lo+30).arrayBuffer()), s=e.lo+30+h.getUint16(26,true)+h.getUint16(28,true), b=f.slice(s,s+e.cs); return e.m===8?inflate(b,'deflate-raw'):new Uint8Array(await b.arrayBuffer())}
function fit(u){
  const v=new DataView(u.buffer,u.byteOffset,u.byteLength), pts=[], tm=[], ds=[]; let t0=null, base=0, sport=null, last=0; const K=180/2**31;
  while(base+14<=u.length&&u[base+8]===46&&u[base+9]===70){
    let p=base+u[base]; const end=Math.min(u.length,p+v.getUint32(base+4,true)), defs={};
    while(p<end){const h=u[p++];
      if((h&0xC0)===0x40){const le=!u[p+1], num=v.getUint16(p+2,le), n=u[p+4]; p+=5; const F=[]; for(let i=0;i<n;i++,p+=3)F.push([u[p],u[p+1]]); let dev=0; if(h&32){const m=u[p++]; for(let i=0;i<m;i++,p+=3)dev+=u[p+1]} defs[h&15]={le,num,F,dev}; continue}
      const d=defs[h&128?(h>>5)&3:h&15]; if(!d)return{pts,tm,ds,t0,sport}; let a=null,b=null,t=null,m=null;
      if(h&128){const o=h&31; last+=(o-(last&31)+32)&31; t=last}
      for(const[f,z]of d.F){if(p+z<=u.length){
          if(f===253&&z===4){t=last=v.getUint32(p,d.le)}
          else if(d.num===20&&z===4){if(f===0)a=v.getInt32(p,d.le);else if(f===1)b=v.getInt32(p,d.le);else if(f===5)m=v.getUint32(p,d.le)}
          else if(((d.num===18&&f===5)||(d.num===12&&f===0))&&z===1&&u[p]!==255)sport=u[p]} p+=z}
      p+=d.dev; if(d.num===20){if(t0===null&&t)t0=(t+631065600)*1000; if(a!==null&&b!==null&&a!==0x7fffffff&&b!==0x7fffffff){pts.push([a*K,b*K]);tm.push(t);ds.push(m===null||m===0xffffffff?null:m/1e5)}}}
    base=end+2}
  return{pts,tm,ds,t0,sport:sport===1?'run':sport===2?'ride':sport===null?null:'other'}}
function xml(s){const pts=[],tm=[]; let m, r=/<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g; const T=x=>{const q=/<(?:time|Time)>([^<]+)</.exec(x);return q?Date.parse(q[1])/1000:null};
  while(m=r.exec(s)){const a=/\blat="([^"]+)"/.exec(m[1]),b=/\blon="([^"]+)"/.exec(m[1]); if(a&&b){pts.push([+a[1],+b[1]]);tm.push(T(m[2]))}}
  r=/<Trackpoint>([\s\S]*?)<\/Trackpoint>/g; while(m=r.exec(s)){const q=/<LatitudeDegrees>([^<]+)<\/LatitudeDegrees>\s*<LongitudeDegrees>([^<]+)</.exec(m[1]); if(q){pts.push([+q[1],+q[2]]);tm.push(T(m[1]))}}
  const k=((/<trk>[\s\S]*?<type>([^<]+)</.exec(s)||/<Activity\s+Sport="([^"]+)"/.exec(s)||[])[1]||'').toLowerCase(), t=tm.find(x=>x);
  return{pts,tm,ds:null,t0:t?t*1000:T(s)*1000||null,sport:/run|^9$/.test(k)?'run':/rid|bik|cycl|^1$/.test(k)?'ride':k?'other':null}}
const hav=(a,b)=>{const r=Math.PI/180,x=(b[1]-a[1])*r*Math.cos((a[0]+b[0])/2*r),y=(b[0]-a[0])*r;return 6371*Math.hypot(x,y)};
const TARGETS={run:[5,10,21.0975,42.195],ride:[20,50,100]},TOP={run:[25,24,23,22],ride:[62,58,55]};
// Fastest stretch of each classic distance inside one activity, like Strava's best efforts. Uses the watch's own distance when it has one.
function efforts(pts,tm,ds,sport){const G=TARGETS[sport];if(!G||!tm)return{};const D=[],Z=[];let q=0,dev=ds&&ds.filter(x=>x!==null).length>ds.length*.95;for(let i=0;i<pts.length;i++){if(i&&!dev)q+=hav(pts[i-1],pts[i]);const x=dev?ds[i]:q;if(tm[i]===null||x===null||(D.length&&(x<D[D.length-1]||tm[i]<=Z[Z.length-1])))continue;D.push(x);Z.push(tm[i])}
  const out={};G.forEach((g,n)=>{let j=0,best=1/0;for(let i=0;i<D.length;i++){while(j+1<i&&D[i]-D[j+1]>=g)j++;const d=D[i]-D[j];if(d>=g){const t=(Z[i]-Z[j])*g/d;if(t<best&&g/t*3600<TOP[sport][n])best=t}}if(best<1/0)out[g]=Math.round(best)});return out}
function activity(pts,t0,x={}){let km=0; for(let i=1;i<pts.length;i++)km+=hav(pts[i-1],pts[i]); const ds=x.ds&&x.ds.filter(q=>q!==null);if(ds&&ds.length>pts.length*.95)km=ds[ds.length-1]; const d=new Date(t0), y=d.getUTCFullYear(), T=x.tm&&x.tm.filter(q=>q);
  const sec=T&&T.length>1?T[T.length-1]-T[0]:null, v=sec?km/sec*3600:0, sport=x.sport||(v>5.5&&v<16?'run':'other'); return{date:d.toISOString().slice(0,10),t0,y,f:(t0-Date.UTC(y,0,1))/(Date.UTC(y+1,0,1)-Date.UTC(y,0,1)),km,sport,eff:efforts(pts,x.tm,x.ds,sport),pts}}
// The same workout saved by two devices counts once.
function dedupe(A){const o=[];for(const a of A){const i=o.findIndex(b=>Math.abs(a.t0-b.t0)<3e5&&a.sport===b.sport);if(i<0)o.push(a);else if(a.fit&&!o[i].fit)o[i]=a}return o}
function csv(t){const R=[];let r=[''],q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){r[r.length-1]+=c;i++}else q=false}else r[r.length-1]+=c}else if(c==='"')q=true;else if(c===',')r.push('');else if(c==='\n'){R.push(r);r=['']}else if(c!=='\r')r[r.length-1]+=c}if(r.length>1)R.push(r);return R}
async function readExport(file,say=()=>{}){
  const E=await zipList(file),names=new Map(),cf=E.filter(e=>/(^|\/)activities\.csv$/i.test(e.name)).sort((a,b)=>a.name.length-b.name.length)[0];if(cf)try{for(const x of csv(new TextDecoder().decode(await zipRead(file,cf))))if(x[12])names.set(x[12].split('/').pop(),x[2])}catch{}
  const L=E.filter(e=>/activities\/[^/]+\.(fit|gpx|tcx)(\.gz)?$/i.test(e.name)), A=[]; let bad=0; if(!L.length)throw Error('V ZIPu nejsou žádné trasy ze Stravy.');
  for(let i=0;i<L.length;i++){try{let b=await zipRead(file,L[i]); if(/\.gz$/i.test(L[i].name))b=await inflate(new Blob([b]),'gzip'); const r=/\.fit(\.gz)?$/i.test(L[i].name)?fit(b):xml(new TextDecoder().decode(b)); if(r.t0&&r.pts.length>10){const a=activity(r.pts,r.t0,r);a.fit=/\.fit/i.test(L[i].name);a.name=names.get(L[i].name.split('/').pop())||'';A.push(a)}}catch{bad++} if(i%10===0){say(i+1,L.length);await new Promise(r=>setTimeout(r))}}
  A.sort((a,b)=>a.date<b.date?-1:1); return{acts:dedupe(A),files:L.length,bad}}
// ---------- geometry ----------
const len=P=>{let s=0;for(let i=1;i<P.length;i++)s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return s};
function even(P,step){const n=Math.max(2,Math.round(len(P)/step)), L=len(P)/n, o=[P[0]]; let j=1,acc=0,a=P[0]; for(let k=1;k<n;k++){let need=L; while(j<P.length){const d=Math.hypot(P[j][0]-a[0],P[j][1]-a[1]); if(d>=need){a=[a[0]+(P[j][0]-a[0])*need/d,a[1]+(P[j][1]-a[1])*need/d];break} need-=d;a=P[j++]} o.push(a)} o.push(P[P.length-1]); return o}
// like even(), but every new point remembers its place (0..1) in the list it came from
function along(P,step){const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const M=P.length-1,T=L[M]||1,n=Math.max(2,Math.round(T/step)),Q=[],U=[];let j=0;for(let k=0;k<=n;k++){const t=T*k/n;while(j<M-1&&L[j+1]<t)j++;const f=Math.min(1,(t-L[j])/((L[j+1]-L[j])||1));Q.push([P[j][0]+(P[j+1][0]-P[j][0])*f,P[j][1]+(P[j+1][1]-P[j][1])*f]);U.push((j+f)/M)}return{P:Q,U}}
function smooth(P,s){const w=Math.ceil(s*2.5), g=[...Array(w+1)].map((_,i)=>Math.exp(-i*i/2/s/s)); return P.map((_,i)=>{const h=Math.min(w,i,P.length-1-i);let x=0,y=0,t=0;for(let k=-h;k<=h;k++){const q=g[Math.abs(k)];x+=P[i+k][0]*q;y+=P[i+k][1]*q;t+=q}return[x/t,y/t]})}
function plane(pts){const k=Math.cos(pts[0][0]*Math.PI/180); return pts.map(p=>[p[1]*k*111.32,-p[0]*111.32])}
function box(P){let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const[x,y]of P){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return[a,b,c,d]}
function centred(a){if(a._c)return a._c;let P=even(plane(a.pts),Math.max(.01,a.km/1500));const b=box(P),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;return a._c={P:P.map(p=>[p[0]-cx,p[1]-cy]),w:b[2]-b[0],h:b[3]-b[1],e:Math.max(b[2]-b[0],b[3]-b[1],1e-4)}}
const scaleTo=(P,s)=>{let Q=even(P.map(p=>[p[0]*s,p[1]*s]),.25);return smooth(Q,3)};
// Lays lines down one after another. A line stops before it would touch an older one, so nothing crosses: an over-under knot.
class Skin{constructor(){this.g=new Map();this.out=[];this.id=0}
  k(x,y){return Math.floor(x/D)+','+Math.floor(y/D)}
  hit(x,y,id,s){const i=Math.floor(x/D),j=Math.floor(y/D);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const c=this.g.get((i+a)+','+(j+b));if(c)for(const p of c)if((p[2]!==id||Math.abs(p[3]-s)>D*2.6)&&Math.hypot(p[0]-x,p[1]-y)<D)return true}return false}
  lay(P,tag,min=5,keep=()=>true){P=even(P,.25);const id=++this.id;let f=[],n=0;const flush=()=>{if(f.length*.25>=min){this.out.push({...tag,P:f.map(p=>[p[0],p[1]])});n+=f.length*.25}else for(const p of f){const c=this.g.get(this.k(p[0],p[1]));c.splice(c.indexOf(p),1)}f=[]};
    P.forEach(([x,y],i)=>{if(!keep(x,y)||this.hit(x,y,id,i*.25)){flush();return}const p=[x,y,id,i*.25],k=this.k(x,y);(this.g.get(k)||this.g.set(k,[]).get(k)).push(p);f.push(p)});flush();return n}}
// Lines may cross at a clear angle, but where two would run side by side they merge into one, like streets meeting.
class Net extends Skin{
  near(x,y,ux,uy,id,s){const i=Math.floor(x/D),j=Math.floor(y/D);let b=null,m=1/0,par=false,solid=false;const ids=new Set();for(let a=-1;a<2;a++)for(let q=-1;q<2;q++){const c=this.g.get((i+a)+','+(j+q));if(c)for(const p of c){if(p[2]===id&&Math.abs(p[3]-s)<=(p[6]===this.fr?D*2.6:D*1.3))continue;const d=Math.hypot(p[0]-x,p[1]-y);if(d>=D)continue;if(p[7]){solid=true;continue}ids.add(p[2]+(p[2]===id?'s'+Math.round(p[3]/9):''));if(Math.abs(p[4]*ux+p[5]*uy)>.74)par=true;if(d<m){m=d;b=p}}}return{b,m,stop:solid||par||ids.size>1}}
  solid(P){for(const[x,y]of even(P,.4)){const k=this.k(x,y);(this.g.get(k)||this.g.set(k,[]).get(k)).push([x,y,-9,0,0,0,0,1])}}
  ink(P){P=even(P,.25);const id=++this.id;this.fr=(this.fr||0)+1;P.forEach(([x,y],i)=>{const a=P[Math.max(0,i-2)],b=P[Math.min(P.length-1,i+2)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,k=this.k(x,y);(this.g.get(k)||this.g.set(k,[]).get(k)).push([x,y,id,i*.25,(b[0]-a[0])/l,(b[1]-a[1])/l,this.fr])})}
  blocked(a,b){for(let t=0;t<=1;t+=.1){const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,i=Math.floor(x/D),j=Math.floor(y/D);for(let p=-1;p<2;p++)for(let q=-1;q<2;q++)for(const e of this.g.get((i+p)+','+(j+q))||[])if(e[7]&&Math.hypot(e[0]-x,e[1]-y)<D*.97)return true}return false}
  join(a,b,id){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=.25;t<l;t+=.25){const x=a[0]+(b[0]-a[0])*t/l,y=a[1]+(b[1]-a[1])*t/l,k=this.k(x,y);(this.g.get(k)||this.g.set(k,[]).get(k)).push([x,y,id,(a[2]===id?a[3]:b[3]),(b[0]-a[0])/l,(b[1]-a[1])/l,this.fr])}}
  lay(P,tag,min=6){const pos=along(P,.25);P=pos.P;const id=++this.id,N=P.length;this.fr=(this.fr||0)+1;let f=[],from=null,n=0;const add=[];
    const flush=to=>{if(f.length*.25>=min){if(from&&this.blocked(from,f[0]))from=null;if(to&&this.blocked(f[f.length-1],to))to=null;const Q=f.map(p=>[p[0],p[1]]);if(from)Q.unshift([from[0],from[1]]);if(to)Q.push([to[0],to[1]]);if(from)this.join(from,f[0],id);if(to)this.join(f[f.length-1],to,id);const m=tag.map||(x=>x),U=f.map(p=>m(pos.U[Math.round(p[3]*4)]));if(from)U.unshift(U[0]);if(to)U.push(U[U.length-1]);this.out.push({y:tag.y,a:tag.a,P:Q,U});n+=f.length*.25}else for(const p of f){const c=this.g.get(this.k(p[0],p[1]));c.splice(c.indexOf(p),1)}f=[];this.fr++};
    for(let i=0;i<N;i++){const[x,y]=P[i],a=P[Math.max(0,i-2)],b=P[Math.min(N-1,i+2)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l,h=this.near(x,y,ux,uy,id,i*.25);
      if(h.stop){if(f.length)flush(h.b);from=h.b;continue}const p=[x,y,id,i*.25,ux,uy,this.fr],k=this.k(x,y);(this.g.get(k)||this.g.set(k,[]).get(k)).push(p);f.push(p)}flush(null);return n}}
const years=A=>{const m=new Map();for(const a of A)(m.get(a.y)||m.set(a.y,[]).get(a.y)).push(a);return[...m].sort((a,b)=>a[0]-b[0])};
// ---------- designs: every year depends only on earlier years, so old lines never move ----------
// ---------- which routes matter ----------
const CELL=.0011; // about 120 m
function cells(a){if(a._k)return a._k;const S=new Set(),k=Math.cos(a.pts[0][0]*Math.PI/180);let l=a.pts[0];for(const p of a.pts){const n=Math.min(200,Math.ceil(Math.max(Math.abs(p[0]-l[0]),Math.abs(p[1]-l[1])*k)/CELL*2)||1);for(let i=1;i<=n;i++)S.add(Math.floor((l[0]+(p[0]-l[0])*i/n)/CELL)*1e6+Math.floor((l[1]+(p[1]-l[1])*i/n)*k/CELL));l=p}return a._k=S}
const near=(S,c)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(S.has(c+i*1e6+j))return true;return false};
const cover=(a,b)=>{let n=0;for(const c of a)if(near(b,c))n++;return n/a.size};
function same(a,b){if(Math.max(a.km,b.km)>1.35*Math.min(a.km,b.km))return 0;const A=cells(a),B=cells(b),q=a._q||(a._q=(L=>[...Array(8)].map((_,i)=>L[Math.floor((i+.5)/8*L.length)]))([...A]));let n=0;for(const c of q)if(near(B,c))n++;if(n<4)return 0;const x=cover(A,B);return x<.5?0:Math.min(x,cover(B,A))}
const equal=(a,which)=>{let m=1/0,at=null;for(const g in a.eff){if(which&&which!=='auto'&&Math.abs(g-which)>.01)continue;const e=a.eff[g]*Math.pow(10/g,1.06);if(e<m){m=e;at=+g}}return at?{score:m,g:at,sec:a.eff[at]}:null};
// Scores 0..1 for one year. rules: longest, fastest, repeated, unique
function rate(L,o={}){const C=L.filter(a=>a.km>=1.5&&(!o.sport||o.sport==='all'||a.sport===o.sport)),R=new Map();if(!C.length)return R;const mx=Math.max(...C.map(a=>a.km));
  const sim=C.map(()=>[]);for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const q=same(C[i],C[j]);if(q>=.7){sim[i].push(q);sim[j].push(q)}}
  const E=C.map(a=>equal(a,o.dist)),bt=Math.min(...E.map(e=>e?e.score:1/0)),mr=Math.max(...sim.map(x=>x.length)),seen=new Map();for(const a of C){const W=new Set();for(const c of cells(a))for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)W.add(c+i*1e6+j);for(const c of W)seen.set(c,(seen.get(c)||0)+1)}const far=C.map(a=>{let u=0;for(const c of cells(a))if(seen.get(c)===1)u++;return u/cells(a).size});
  C.forEach((a,i)=>R.set(a,{longest:a.km/mx,fastest:E[i]?Math.max(0,1-(E[i].score/bt-1)*4):0,repeated:mr?(sim[i].length+sim[i].reduce((p,q)=>p+q,0)/(sim[i].length||1)*.9)/(mr+.9)*(sim[i].length?1:0):0,unique:far[i]*(.35+.65*loop(a)/.75)*Math.min(1,a.km/8),e:E[i],times:sim[i].length+1,far:far[i]}));return R}
// mode 'each': one route per rule, 'one': the single route with the best total over all chosen rules
// A 'run' far faster than anything else this person has done is almost surely a bike ride saved as a run.
function doubtful(A){const E=A.filter(a=>a.sport==='run'&&!a.sim).map(a=>[a,equal(a)]).filter(x=>x[1]).sort((p,q)=>p[1].score-q[1].score),o=[];while(E.length>4&&E[0][1].score<.78*E[1][1].score)o.push(E.shift()[0]);return o}
function choose(A,o={}){const odd=new Set(o.odd||doubtful(A));A=A.filter(a=>!odd.has(a)&&!(a.sim&&a.src&&odd.has(a.src)));const rules=o.rules&&o.rules.length?o.rules:['longest'],out=new Map();for(const[y,L]of years(A)){let R=rate(L,o);if(!R.size)R=rate(L,{...o,sport:'all'});const P=[],top=f=>{let b=null,m=0;for(const[a,s]of R){const v=f(s);if(v>m+1e-9){m=v;b=a}}return b};
    const add=(a,why)=>{if(!a)return;const h=P.find(p=>p.a===a);if(h)h.why.push(why);else P.push({a,why:[why],s:R.get(a)})};
    if(o.mode==='one'){const a=top(s=>rules.reduce((p,k)=>p+s[k],0));if(a)P.push({a,why:[...rules],s:R.get(a)})}else for(const k of rules)add(top(s=>s[k]),k);
    if(!P.length){const a=[...L].sort((p,q)=>q.km-p.km)[0];P.push({a,why:['longest'],s:{times:1}})}out.set(y,P)}return out}
// How much a route encloses: 0 = there and back, about .6 = a real loop.
const loop=a=>{const c=centred(a);if(c.lp!=null)return c.lp;const P=c.P;let s=0;for(let i=0;i<P.length;i++){const q=P[(i+1)%P.length];s+=P[i][0]*q[1]-q[0]*P[i][1]}return c.lp=Math.abs(s)/2/(c.w*c.h||1)*Math.min(1,2.2*Math.min(c.w,c.h)/c.e)};
const rot=(P,t)=>{const c=Math.cos(t),s=Math.sin(t);return P.map(p=>[p[0]*c-p[1]*s,p[0]*s+p[1]*c])};
// ---------- handwriting: digits on one flowing line, joined at the foot ----------
// y: 0 = top, 1 = foot. L = strokes, i/o = where the joining line comes in / goes out
const cr=(P,n=14)=>{const o=[];for(let i=0;i<P.length-1;i++){const a=P[i-1]||P[i],b=P[i],c=P[i+1],d=P[i+2]||c;for(let k=0;k<n;k++){const t=k/n,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push([f(0),f(1)])}}o.push(P[P.length-1]);return o};
const ring=(x,y,a,b,s=90)=>[...Array(41)].map((_,i)=>{const t=(s+i*9)*Math.PI/180;return[x+a*Math.cos(t),y+b*Math.sin(t)]});
const HAND={0:{L:[ring(.29,.5,.29,.5)],i:[.29,1],o:[.29,1]},
1:{L:[cr([[0,.34],[.17,.2],[.3,0]]).concat(cr([[.3,0],[.3,.5],[.3,1]]))],i:[.3,1],o:[.3,1]},
2:{L:[cr([[.03,.27],[.12,.06],[.33,0],[.53,.12],[.52,.36],[.3,.68],[0,1]]).concat(cr([[0,1],[.2,.93],[.4,.98],[.6,1]]))],i:[0,1],o:[.6,1]},
3:{L:[cr([[.02,.93],[.14,.99],[.32,1],[.53,.88],[.55,.66],[.42,.5],[.2,.47]]).concat(cr([[.2,.47],[.42,.37],[.5,.18],[.36,.02],[.16,.02],[.03,.15]]))],i:[.02,.93],o:[.32,1]},
4:{L:[cr([[.34,0],[.2,.34],[0,.66]]).concat([[.64,.66]]),cr([[.48,.36],[.46,.7],[.44,1]])],i:[.44,1],o:[.44,1]},
5:{L:[cr([[.02,.93],[.14,.99],[.32,1],[.53,.86],[.55,.62],[.4,.43],[.2,.41],[.05,.48]]).concat(cr([[.05,.48],[.1,.22],[.13,0]]),[[.55,0]])],i:[.02,.93],o:[.32,1]},
6:{L:[cr([[.5,.02],[.28,.14],[.08,.42],[.02,.72],[.12,.95],[.29,1],[.48,.93],[.56,.72],[.46,.52],[.28,.47],[.1,.56],[.03,.68]])],i:[.29,1],o:[.29,1]},
7:{L:[cr([[0,.1],[.16,.02],[.34,.05],[.56,0]]).concat(cr([[.56,0],[.36,.42],[.24,1]]))],i:[.24,1],o:[.24,1]},
8:{L:[cr([[.29,.46],[.1,.36],[.06,.16],[.29,0],[.52,.16],[.48,.36],[.29,.46],[.06,.6],[.02,.82],[.29,1],[.56,.82],[.52,.6],[.29,.46]])],i:[.29,1],o:[.29,1]},
9:{L:[cr([[.53,.2],[.42,.03],[.22,.01],[.04,.16],[.05,.4],[.22,.53],[.42,.46],[.53,.2]]).concat(cr([[.53,.2],[.52,.6],[.36,1]]))],i:[.36,1],o:[.36,1]},
'.':{L:[],dots:[[.14,1.3]],i:[-.06,.97],o:[.34,.97],bar:1},
',':{L:[cr([[.16,1.3],[.15,1.46],[.0,1.66]])],dots:[[.14,1.3]],i:[-.06,.97],o:[.34,.97],bar:1},':':{L:[],dots:[[.1,.32],[.1,.68]],i:[.1,1.03],o:[.1,1.03]}};
const bez=(a,b,c,d,n=24)=>[...Array(n+1)].map((_,i)=>{const t=i/n,u=1-t;return[0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k])});
// foot of the text = y 0, writing to the right; s/e = open ends of the line, H = height in mm
function script(t,H=7){const L=[],dots=[],near=[];let x0=0,out=null,s=null;const put=([x,y],dx)=>[(x-.2*(y-1))*H+dx,(y-1)*H];
  for(const ch of t){const g=HAND[ch],P=g.L.map(l=>l.map(p=>put(p,0))),q=(g.dots||[]).map(p=>put(p,0)),ink=[...P.flat(),...q];let dx=0;
    if(out){dx=x0-3;const last=near.slice(-2).flat();for(;;dx+=.15){const a=out,b=put(g.i,dx);if(b[0]-a[0]>2.2&&ink.every(p=>last.every(r=>Math.hypot(p[0]+dx-r[0],p[1]-r[1])>=2.15)))break}}
    const i=put(g.i,dx),o=put(g.o,dx);if(out){const w=(i[0]-out[0]),k=Math.min(1.1,w*.16);L.push(bez(out,[out[0]+w*.35,out[1]+k*1.35],[i[0]-w*.35,i[1]+k*1.35],i))}else s=i;
    for(const l of P)L.push(l.map(p=>[p[0]+dx,p[1]]));if(g.bar)L.push([i,o]);for(const p of q)dots.push([p[0]+dx,p[1],g.bar?.75:.5]);near.push(ink.map(p=>[p[0]+dx,p[1]]));out=o;x0=Math.max(x0,...ink.map(p=>p[0]+dx))}
  const b=[Math.min(...near.flat().map(p=>p[0])),Math.max(...near.flat().map(p=>p[0]))];return{L:L.map(l=>even(l,.25)),dots,s,e:out,x0:b[0],x1:b[1],w:b[1]-b[0],H}}
function settle(S,Q,lim,max){let b=[0,0],m=2;const q=Q.filter((_,i)=>i%6===0);for(let i=0;;i++){const d=1.3*Math.sqrt(i);if(d>max)break;const t=i*2.39996,x=d*Math.cos(t),z=d*Math.sin(t);let n=0;for(const p of q)if(S.hit(p[0]+x,p[1]+z,-1,0))n++;let o=0;if(lim.R)for(const p of q)if(Math.hypot(p[0]+x,p[1]+z)>lim.R)o++;const f=n/q.length+o/q.length*1.6+d*.006;if(f<m-1e-9){m=f;b=[x,z]}if(d*.006>=m)break}return Q.map(p=>[p[0]+b[0],p[1]+b[1]])}
// What to write for each year. num: '2' = 26, '4' = 2026, 'km' = longest route, 'pace' = fastest min/km (rides: km/h). a = the activity it comes from.
function numbers(A,o={}){const out=new Map();if(!o.num)return out;const odd=new Set(o.odd||doubtful(A)),mi=o.unit==='mi'?1.609344:1,cz=x=>(x/mi).toFixed(1).replace('.',o.point||',');for(const[y,L]of years(A)){if(o.num==='2'||o.num==='4'){out.set(y,{t:o.num==='4'?String(y):String(y).slice(2)});continue}
  const ok=L.filter(a=>!odd.has(a)&&!(a.src&&odd.has(a.src))),mine=ok.filter(a=>!o.sport||o.sport==='all'||a.sport===o.sport),C=mine.length?mine:ok;
  if(o.num==='km'){const a=C.reduce((p,q)=>!p||q.km>p.km?q:p,null);if(a)out.set(y,{t:cz(a.km),a,km:a.km});continue}
  const kind=o.sport==='ride'?'ride':'run';let b=null;for(const a of C)if(a.sport===kind)for(const g in a.eff){if(o.dist&&o.dist!=='auto'&&Math.abs(g-o.dist)>.01)continue;const v=a.eff[g]/g;if(!b||v<b.v)b={v,a,g:+g,sec:a.eff[g]}}
  if(b){const q=Math.round(b.v*mi);out.set(y,{...b,t:kind==='ride'?cz(3600/b.v):Math.floor(q/60)+':'+String(q%60).padStart(2,'0')})}}return out}
const turn=(p,t)=>[p[0]*Math.cos(t)-p[1]*Math.sin(t),p[0]*Math.sin(t)+p[1]*Math.cos(t)];
const moved=(N,t,dx,dy)=>{const f=p=>{const q=turn(p,t);return[q[0]+dx,q[1]+dy]};return{L:N.L.map(l=>l.map(f)),dots:N.dots.map(p=>[...f(p),p[2]]),s:f(N.s),e:f(N.e)}};
const tail=e=>even(bez(e,[e[0]+1.3,e[1]+.9],[e[0]+2.7,e[1]+1.1],[e[0]+4,e[1]+.2]),.25);
// Let a line run on into the number: try anchors x angles x places, keep the shortest clean way.
function write(S,anchors,N,R){let best=null,bc=1/0;
  // quick maps in 0.25 mm cells: surely taken / possibly taken / possibly next to a digit; the exact check runs only where they leave doubt
  const G=480,mk=(R,pick)=>{const M=new Uint8Array(G*G*4),n=Math.ceil(R*4),st=[];for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)if(a*a+b*b<=R*R*16)st.push(a*2*G+b);for(const c of S.g.values())for(const p of c){if(pick&&!p[7])continue;const a=Math.round(p[0]*4)+G,b=Math.round(p[1]*4)+G;if(a>n&&b>n&&a<2*G-n&&b<2*G-n)for(const o of st)M[a*2*G+b+o]=1}return(x,y,out)=>{const a=Math.round(x*4)+G,b=Math.round(y*4)+G;return a<12||b<12||a>=2*G-12||b>=2*G-12?out:M[a*2*G+b]===1}},sure=mk(D-.36),maybe=mk(D+.36),digit=mk(D+.36,1),
    taken=(x,y)=>sure(x,y,false),hit=(x,y)=>maybe(x,y,true)&&S.hit(x,y,-1,0);
  const rad=Math.PI/180,X=[...N.L.flat(),...N.dots],ways=[0,-14,14,-28,28,-45,45].map(g=>{const t=g*rad;return{t,g,w:turn([1,0],t),ink:X.map(p=>turn(p,t)),b:box(X.map(p=>turn(p,t))),s:turn(N.s,t),e:turn(N.e,t)}});
  for(const ds of[[5,7,10,14,19],[26,34,44]]){const C=[];for(const A of anchors)for(const d of ds)for(let f=0;f<360;f+=24){const v=turn([1,0],f*rad);if(A.dir&&v[0]*A.dir[0]+v[1]*A.dir[1]<-.2)continue;if(A.t&&Math.abs(v[0]*A.t[0]+v[1]*A.t[1])>.85)continue;for(const k of ways)for(const end of[0,1])C.push([A.c+d*.11+Math.abs(k.g)*.022+end*.25,A,d,v,k,end])}
    C.sort((a,b)=>a[0]-b[0]);
    for(const[base,A,d,v,W,end]of C){if(base>=bc)break;const k=[A.p[0]+v[0]*d,A.p[1]+v[1]*d],so=end?W.e:W.s,ox=k[0]-so[0],oy=k[1]-so[1],I=W.ink,n=I.length;let bad=false;for(let z=0;z<n&&!bad;z+=3)bad=taken(I[z][0]+ox,I[z][1]+oy);for(let z=0;z<n&&!bad;z++)bad=hit(I[z][0]+ox,I[z][1]+oy);if(bad)continue;
      const g=d*.42,h=A.dir||v,m=end?1:-1,L=even(bez(A.p,[A.p[0]+h[0]*g,A.p[1]+h[1]*g],[k[0]+m*W.w[0]*g,k[1]+m*W.w[1]*g],k),.25);let runs=0,on=0;
      for(const q of L){if(Math.hypot(q[0]-A.p[0],q[1]-A.p[1])>2.3&&hit(q[0],q[1])){if(!on)runs++;if(++on>22){bad=true;break}}else on=0;const bx=q[0]-ox,by=q[1]-oy,B=W.b;if((digit(q[0],q[1],true)&&S.blocked(q,q))||(bx>B[0]-2.1&&bx<B[2]+2.1&&by>B[1]-2.1&&by<B[3]+2.1&&Math.hypot(q[0]-k[0],q[1]-k[1])>3&&I.some(z=>Math.hypot(z[0]+ox-q[0],z[1]+oy-q[1])<D+.05))){bad=true;break}}if(bad)continue;
      const far=Math.max(...I.map(q=>Math.hypot(q[0]+ox,q[1]+oy)))-R,c=base+runs*1.6+Math.max(0,far)*.16;if(c>=bc)continue;let T=null;if(!end){T=tail(N.e).map(p=>{const q=turn(p,W.t);return[q[0]+ox,q[1]+oy]});if(T.some(q=>S.hit(q[0],q[1],-1,0)))T=null}bc=c;best={...moved(N,W.t,ox,oy),C:L,T}}
    if(best)break}return best}
const designs={
  // Tangle: the chosen routes laid over each other; every year gets the same area of skin, so the growth slows down
  klubko(A,K,o={}){const S=new Net(),dots=[],placed=new Map();[...K].forEach(([y,P],n)=>{const R=(o.r||17)*Math.sqrt(n+1),T=P.map(p=>p.a).sort((a,b)=>centred(b).e-centred(a).e),big=centred(T[0]).e;
      for(const a of T){const c=centred(a),d=Math.max(...c.P.map(p=>Math.hypot(p[0],p[1])));const Q=settle(S,scaleTo(c.P,R*Math.min(1,Math.pow(c.e/big,.2))/d),{R:R*1.04},R*.6);placed.set(a,Q);S.lay(Q,{y,a},5)}
      const V=o.N&&o.N.get(y);if(V){const N=script(V.t),mine=S.out.filter(l=>l.y===y&&l.a&&l.U),own=mine.some(l=>l.a===V.a)?V.a:null,An=[];
        for(const l of mine){const c=own&&l.a!==own?1.4:0,E=l.P.length-1,free=p=>S.out.every(q=>q===l||q.P.every(z=>Math.hypot(z[0]-p[0],z[1]-p[1])>1.9));for(const[i,j,start]of[[E,E-8,0],[0,8,1]]){const p=l.P[i],q=l.P[Math.max(0,Math.min(E,j))],m=Math.hypot(p[0]-q[0],p[1]-q[1])||1;if(free(p))An.push({p,dir:[(p[0]-q[0])/m,(p[1]-q[1])/m],c:c+(start?.3:0)})}
          for(let i=10;i<E-9;i+=20){const a=l.P[i-4],b=l.P[i+4],m=Math.hypot(b[0]-a[0],b[1]-a[1])||1;An.push({p:l.P[i],t:[(b[0]-a[0])/m,(b[1]-a[1])/m],c:c+1.3})}}
        An.sort((a,b)=>a.c-b.c);const B=write(S,An,N,R);if(B){S.ink(B.C);S.out.push({y,num:1,link:1,P:B.C});if(B.T){S.ink(B.T);S.out.push({y,num:1,link:1,P:B.T})}for(const l of B.L){S.solid(l);S.out.push({y,num:1,P:l})}for(const q of B.dots){S.solid([q,[q[0]+.2,q[1]]]);dots.push({y,x:q[0],y0:q[1],r:q[2],num:1})}}}});return{L:S.out,dots,placed}},
  // Dandelion: chosen routes are whole petals in their true shape, all other activities are thin rays in date order
  pampeliska(A,K,o={}){const placed=new Map(),dots=[],S=new Net(),pos=[[0,0]],Rm=18.5,st=o.N&&o.N.size?1:0,TX=[-9,-3,3,9];
    years(A).forEach(([y,L],n)=>{const key=new Set((K.get(y)||[]).map(p=>p.a));
      if(n){let b=null;for(let i=1;i<20000&&!b;i++){const q=1.1*Math.sqrt(i),t=i*2.39996,p=[q*Math.cos(t),q*Math.sin(t)];if(pos.every(c=>Math.hypot(c[0]-p[0],c[1]-p[1])>2*Rm+1.5&&(!st||TX.every(u=>Math.hypot(c[0]+u-p[0],c[1]+25-p[1])>Rm+6&&Math.hypot(c[0]-u-p[0],c[1]-25-p[1])>Rm+6&&TX.every(w=>Math.hypot(c[0]+u-p[0]-w,c[1]-p[1])>12)))))b=p}pos.push(b)}
      const[cx,cy]=pos[n],s0=[...L].sort((a,b)=>a.f-b.f),slot=new Map(s0.map((a,i)=>[a,(i+.5)/s0.length]));
      const far=c=>{const s=c.P[0];let f=1,m=0;c.P.forEach((p,i)=>{const d=Math.hypot(p[0]-s[0],p[1]-s[1]);if(d>m){m=d;f=i}});return{s,f,m}};
      const V=st&&o.N.get(y);if(V){const N=script(V.t),B=moved(N,0,cx-(N.x0+N.x1)/2+1.5,cy+28.5),ink=[...B.L.flat(),...B.dots];let Q=null;for(let u=3;u<16;u+=.5){Q=even(bez([cx,cy+2.6],[cx+.5,cy+15],[B.s[0]-u,B.s[1]-u*.35],B.s,60),.25);if(Q.every(q=>Math.hypot(q[0]-B.s[0],q[1]-B.s[1])<3||ink.every(z=>Math.hypot(z[0]-q[0],z[1]-q[1])>D+.05)))break}
        for(const P of[Q,tail(B.e)]){S.solid(P);S.out.push({y,num:1,link:1,P})}for(const P of B.L){S.solid(P);S.out.push({y,num:1,P})}for(const q of B.dots){S.solid([q,[q[0]+.2,q[1]]]);dots.push({y,x:q[0],y0:q[1],r:q[2],num:1})}}
      const ang=a=>{let g=slot.get(a)*2*Math.PI;if(st){const c=Math.PI,m=.3;g=g<c?g*(c-m)/c:c+m+(g-c)*(c-m)/c}return g-Math.PI/2};
      for(const a of[...key].sort((p,q)=>loop(q)-loop(p))){const c=centred(a),{s,f,m}=far(c),k=17.5/m,M=c.P.length-1,sc=scaleTo(c.P.map(p=>[p[0]-s[0],p[1]-s[1]]),k);let t=0,bt=2;for(const v of[0,.15,-.15,.3,-.3,.45,-.45,.6,-.6]){const w=ang(a)-Math.atan2(c.P[f][1]-s[1],c.P[f][0]-s[0])+v,q=rot(sc,w).filter((_,i)=>i%4===0),n=q.filter(p=>S.hit(p[0]+cx,p[1]+cy,-1,0)).length/q.length+Math.abs(v)*.12;if(n<bt){bt=n;t=w}}
        // start in the middle; the first 2.4 mm stay empty around the centre dot
        const P=rot(sc,t);placed.set(a,P.map(p=>[p[0]+cx,p[1]+cy]));let i0=0,i1=P.length-1;while(i0<i1&&Math.hypot(...P[i0])<2.5)i0++;while(i1>i0&&Math.hypot(...P[i1])<2.5)i1--;const Q=P.slice(i0,i1+1).map(p=>[p[0]+cx,p[1]+cy]),n1=P.length-1;if(Q.length<8)continue;S.lay(Q,{y,a,map:u=>(i0+u*(i1-i0))/n1},4);
        let e=P[0],em=0;for(const p of P){const v=Math.hypot(p[0],p[1]);if(v>em){em=v;e=p}}if(!S.hit(e[0]+cx,e[1]+cy,-8,0)||S.out.some(l=>l.a===a&&l.P.some(p=>Math.hypot(p[0]-e[0]-cx,p[1]-e[1]-cy)<.5)))dots.push({y,x:e[0]+cx,y0:e[1]+cy,r:1.05,a})}
      const Z=[];for(const a of[...L].sort((p,q)=>q.km-p.km)){if(key.has(a))continue;const c=centred(a),{s,f,m}=far(c),l=7.5+6.5*Math.sqrt(Math.min(1,a.km/30));let P=c.P.slice(0,f+1).map(p=>[p[0]-s[0],p[1]-s[1]]);P=rot(P,-Math.atan2(P[f][1],P[f][0])).map(p=>[p[0]*l/m,p[1]*l/m]);const w=Math.max(...P.map(p=>Math.abs(p[1]))),q=Math.min(1,1.5/w);P=rot(smooth(even(P.map(p=>[p[0],p[1]*q]),.25),3),ang(a));
        const e=P[P.length-1];if(Z.some(z=>Math.hypot(z.e[0]-e[0],z.e[1]-e[1])<D+1.2)||S.hit(e[0]+cx,e[1]+cy,-1,0))continue;Z.push({a,P,e,u:f/(c.P.length-1)})}
      const ends=Z.map(z=>z.e);for(const z of Z){const R=[...z.P].reverse(),n1=R.length-1,c=[];for(const p of R){if(S.hit(p[0]+cx,p[1]+cy,-1,0)||Math.hypot(p[0],p[1])<2.4||ends.some(q=>q!==z.e&&Math.hypot(q[0]-p[0],q[1]-p[1])<D+.2))break;c.push([p[0]+cx,p[1]+cy])}
        if(c.length*.25<3||c.length<R.length*.3){ends.splice(ends.indexOf(z.e),1);continue}const k0=S.out.length;S.lay(c,{y,a:z.a,map:v=>z.u*(1-v*(c.length-1)/n1)},2.5);if(S.out.length>k0)dots.push({y,x:c[0][0],y0:c[0][1],r:.5})}
      dots.push({y,x:cx,y0:cy,r:.9})});return{L:S.out,dots,placed}},
  // One line: runs through one bead per year; a bead is that year's chosen routes laid over each other. It stays open at the end.
  snura(A,K,o={}){const out=[],dots=[],placed=new Map();let end=[0,0];[...K].forEach(([y,Z],n)=>{const T=Z.map(p=>p.a).sort((a,b)=>centred(b).e-centred(a).e),c=centred(T[0]),k=Math.min(24/c.w,24/c.h),P=scaleTo(c.P,k),S=new Net();
      const V=o.N&&o.N.get(y);if(V){const N=script(V.t),q=turn(N.s,-Math.PI/2),B=moved(N,-Math.PI/2,end[0]-q[0],end[1]-6-q[1]);out.push({y,link:1,num:1,P:even(bez(end,[end[0],end[1]-2.4],[B.s[0],B.s[1]+2.4],B.s),.25)});for(const P of B.L)out.push({y,num:1,P});for(const p of B.dots)dots.push({y,x:p[0],y0:p[1],r:p[2],num:1});end=B.e}
      for(const a of T){const q=centred(a);const Q=a===T[0]?P:settle(S,scaleTo(q.P,Math.min(k*c.e/q.e*Math.pow(q.e/c.e,.25),24/q.w,24/q.h)),{},6);placed.set(a,Q);S.lay(Q,{y,a},4)}
      const ink=S.out.flatMap(l=>l.P),low=ink.reduce((m,p)=>p[1]>m[1]?p:m),top=ink.reduce((m,p)=>p[1]<m[1]?p:m),dx=(end[0]-low[0])*.35,dy=end[1]-(V?7:n?6:9)-low[1];
      for(const a of T)placed.set(a,placed.get(a).map(p=>[p[0]+dx,p[1]+dy]));for(const l of S.out)out.push({...l,P:l.P.map(p=>[p[0]+dx,p[1]+dy])});const B=[low[0]+dx,low[1]+dy],C=[],h=(end[1]-B[1])*.6;
      for(let t=0;t<=1.0001;t+=.03){const u=1-t;C.push([u*u*u*end[0]+3*u*u*t*end[0]+3*u*t*t*B[0]+t*t*t*B[0],u*u*u*end[1]+3*u*u*t*(end[1]-h)+3*u*t*t*(B[1]+h)+t*t*t*B[1]])}
      if(!n&&!V)C.forEach(p=>p[0]=B[0]);out.push({y,P:C,link:1});end=[top[0]+dx,top[1]+dy]});return{L:out,dots,placed}}
};
// Original route in true shape (north up), and which parts of it are in the drawing
const original=a=>centred(a).P;
// 300 steps along the original route: is this place visible in the drawing as the route's own line? (there-and-back counts for both ways)
function trace(d,a,n=300){const I=d.L.filter(l=>l.a===a&&l.U),v=new Array(n+1).fill(false);for(const l of I){const p=Math.min(...l.U),q=Math.max(...l.U);for(let i=Math.ceil(p*n);i<=q*n;i++)v[i]=true}
  const Q=d.placed&&d.placed.get(a);if(Q){const ink=I.flatMap(l=>l.P);for(let i=0;i<=n;i++)if(!v[i]){const p=Q[Math.round(i/n*(Q.length-1))];for(const q of ink)if(Math.hypot(p[0]-q[0],p[1]-q[1])<D*1.05){v[i]=true;break}}}return v}
const share=(d,a)=>{const v=trace(d,a);return v.filter(Boolean).length/v.length};
// ---------- checks and output ----------
function gap(d,lim=1.3){const g=new Map(),c=3;let m=1/0,at=null,run=0,tight=0,held=1/0;d.L.forEach((l,id)=>{if(l.link||l.num)return;let win=[];const P=even(l.P,.2),N=P.length;P.forEach(([x,y],i)=>{if(i<11||i>N-12){run=0;win=[];return}let near=1/0;const A=P[Math.max(0,i-2)],B=P[Math.min(N-1,i+2)],q=Math.hypot(B[0]-A[0],B[1]-A[1])||1,ux=(B[0]-A[0])/q,uy=(B[1]-A[1])/q,a=Math.floor(x/c),b=Math.floor(y/c);
  for(let p=-1;p<2;p++)for(let q=-1;q<2;q++)for(const e of g.get((a+p)+','+(b+q))||[])if((e[2]!==id||Math.abs(e[3]-i)*.2>D*2.6+.5)&&Math.abs(e[4]*ux+e[5]*uy)>.8){const s=Math.hypot(e[0]-x,e[1]-y);if(s<near)near=s;if(s<m){m=s;at=[x,y]}}win.push(near);if(win.length>8)win.shift();if(win.length===8)held=Math.min(held,Math.max(...win));if(near-LINE<lim){run+=.2;if(run>tight)tight=run}else run=0;
  const k=a+','+b;(g.get(k)||g.set(k,[]).get(k)).push([x,y,id,i,ux,uy])})});return{mm:m-LINE,at,tight,held:held-LINE}}
function numberGap(d){let m=1/0;const O=[...d.L.flatMap(l=>even(l.P,.3).map(p=>[p[0],p[1],l.num||l.link?l.y:0])),...d.dots.filter(q=>!q.num).map(q=>[q.x,q.y0,0,q.r-LINE/2])];for(const l of d.L)if(l.num&&!l.link)for(const p of even(l.P,.4))for(const q of O)if(q[2]!==l.y){const e=Math.hypot(p[0]-q[0],p[1]-q[1])-(q[3]||0);if(e<m)m=e}return m-LINE}
function bounds(d){const b=box(d.L.flatMap(l=>l.P));return[b[0]-1,b[1]-1,b[2]+1,b[3]+1]}
const hue=u=>{const C=[[37,99,235],[8,145,178],[21,128,61],[202,138,4],[220,38,38],[162,28,175]],x=Math.max(0,Math.min(.9999,u))*5,i=Math.floor(x),f=x-i;return'rgb('+C[i].map((c,k)=>Math.round(c+(C[i+1][k]-c)*f)).join(',')+')'};
const line=P=>'M'+P.map(p=>p[0].toFixed(2)+' '+p[1].toFixed(2)).join('L');
function tinted(P,U,w){let o='',i=0;while(i<P.length-1){const b=Math.floor(U[i]*60);let j=i+1;while(j<P.length-1&&Math.floor(U[j]*60)===b)j++;o=`<path d="${line(P.slice(i,j+1))}" stroke="${hue((b+.5)/60)}" stroke-width="${w}"/>`+o;i=j}return o}
// left: the whole route as it was run; coloured where the drawing uses it, grey where it does not
function sourceSvg(d,a){const P=thin(original(a)),n=P.length-1,U=P.map((_,i)=>i/n),v=trace(d,a),b=box(P),w=Math.max(b[2]-b[0],b[3]-b[1]),m=w*.07,k=w/100;const base=`<path d="${line(P)}" stroke="#8b9a90" stroke-width="${k*1.1}"/>`;let o='',i=0;while(i<=n){const on=v[Math.round(U[i]*300)];let j=i;while(j<n&&v[Math.round(U[j+1]*300)]===on)j++;if(on&&j>i)o=tinted(P.slice(i,j+1),U.slice(i,j+1),k*2.2)+o;i=j+1}
  const c=(p,f)=>`<circle cx="${p[0].toFixed(2)}" cy="${p[1].toFixed(2)}" r="${k*2.6}" fill="${f}" stroke="#fff" stroke-width="${k*.8}"/>`;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b[0]-m} ${b[1]-m} ${b[2]-b[0]+2*m} ${b[3]-b[1]+2*m}" fill="none" stroke-linecap="round" stroke-linejoin="round">${base}${o}${c(P[n],hue(1))}${c(P[0],hue(0))}<circle class="here" r="${k*3.4}" fill="#07120a" stroke="#fff" stroke-width="${k*1.2}" visibility="hidden"/></svg>`}
// right: the drawing; this route in the same colours, everything else pale
function inkSvg(d,a,near){const own0=d.L.find(l=>l.a===a),y0=own0&&own0.y,b=near&&own0?bounds({L:d.L.filter(l=>l.y===y0)}):bounds(d),k=Math.max(b[2]-b[0],b[3]-b[1])/100,own=l=>l.a===a&&l.U;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b[0]} ${b[1]} ${b[2]-b[0]} ${b[3]-b[1]}" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1b2930" stroke-opacity=".3" stroke-width="${LINE}">${d.L.filter(l=>!own(l)).map(l=>`<path d="${pathD(l.P)}"/>`).join('')}${d.dots.map(q=>`<circle cx="${q.x.toFixed(2)}" cy="${q.y0.toFixed(2)}" r="${q.r}" fill="#1b2930" fill-opacity=".3" stroke="none"/>`).join('')}</g>${d.L.filter(own).map(l=>tinted(l.P,l.U,Math.max(.7,k*1.1))).join('')}<circle class="here" r="${Math.max(1.1,k*1.9)}" fill="#07120a" stroke="#fff" stroke-width="${k*.6}" visibility="hidden"/></svg>`}
// where is this moment of the route (0..1) in the drawing? null = that part is not drawn as its own line
function spot(d,a,u){let b=null,m=.012;for(const l of d.L)if(l.a===a&&l.U)l.U.forEach((v,i)=>{const e=Math.abs(v-u);if(e<m){m=e;b=l.P[i]}});if(b)return b;const Q=d.placed&&d.placed.get(a);if(!Q)return null;const p=Q[Math.round(u*(Q.length-1))];m=D*1.05;for(const l of d.L)if(l.a===a&&l.U)for(const q of l.P){const e=Math.hypot(p[0]-q[0],p[1]-q[1]);if(e<m){m=e;b=q}}return b}
const thin=P=>P.filter((_,i)=>i%2===0||i===P.length-1);
const pathD=P=>'M'+thin(P).map(p=>p[0].toFixed(2)+' '+p[1].toFixed(2)).join('L');
function svg(d,o={}){const b=o.b||bounds(d),w=b[2]-b[0],h=b[3]-b[1],col=o.col||(()=>'#000');return`<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(2)}mm" height="${h.toFixed(2)}mm" viewBox="${b[0].toFixed(2)} ${b[1].toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" fill="none" stroke-width="${LINE}" stroke-linecap="round" stroke-linejoin="round">`+[...new Set(d.L.map(l=>l.y))].map(y=>`<g id="year-${y}" stroke="${col(y)}">`+d.L.filter(l=>l.y===y).map(l=>`<path d="${pathD(l.P)}"/>`).join('')+d.dots.filter(q=>q.y===y).map(q=>`<circle cx="${q.x.toFixed(2)}" cy="${q.y0.toFixed(2)}" r="${q.r}" fill="${col(y)}" stroke="none"/>`).join('')+'</g>').join('')+'</svg>'}
// Imagined future: the person's own years, turned and mirrored, only to show how the design would grow.
function future(A,upTo){const Y=years(A),out=[];if(!Y.length)return out;for(let y=Y[Y.length-1][0]+1;y<=upTo;y++)for(const a of Y[y%Y.length][1]){const o=a.pts[0],k=Math.cos(o[0]*Math.PI/180),t=y*2.399,C=Math.cos(t),S=Math.sin(t),m=y%2?1:-1,f=(a.f+y*.137)%1;out.push({y,f,km:a.km,sport:a.sport,eff:a.eff,src:a,sim:1,date:new Date(Date.UTC(y,0,1)+f*365*864e5).toISOString().slice(0,10),pts:a.pts.map(q=>{const X=(q[1]-o[1])*k*m,Z=q[0]-o[0];return[X*S+Z*C,X*C-Z*S]})})}return out}
// Vector PDF at true size: page 1 the whole design, page 2 only the newest year with older ones in grey for lining up.
function pdf(d,title){const mm=72/25.4,b=bounds(d),w=b[2]-b[0],h=b[3]-b[1],[pw,ph]=w<=190&&h<=245?[210,297]:[Math.max(297,w+20),Math.max(420,h+52)],ox=(pw-w)/2-b[0],oy=Math.max(12,(ph-36-h)/2)-b[1],last=Math.max(...d.L.map(l=>l.y)),n=v=>(v*mm).toFixed(3),X=x=>n(x+ox),Y=y=>n(ph-(y+oy));
  const ink=ys=>d.L.filter(l=>ys(l.y)).map(l=>thin(l.P).map((p,i)=>X(p[0])+' '+Y(p[1])+(i?' l':' m')).join('\n')+'\nS').join('\n')+'\n'+d.dots.filter(q=>ys(q.y)).map(q=>{const K=.5523*q.r,c=(a,b)=>X(q.x+a)+' '+Y(q.y0+b);return`${c(q.r,0)} m ${c(q.r,K)} ${c(K,q.r)} ${c(0,q.r)} c ${c(-K,q.r)} ${c(-q.r,K)} ${c(-q.r,0)} c ${c(-q.r,-K)} ${c(-K,-q.r)} ${c(0,-q.r)} c ${c(K,-q.r)} ${c(q.r,-K)} ${c(q.r,0)} c f`}).join('\n');
  const foot=t=>`0 G 0 g ${n(.35)} w ${n(12)} ${n(12)} m ${n(62)} ${n(12)} l S ${n(12)} ${n(10.5)} m ${n(12)} ${n(13.5)} l S ${n(62)} ${n(10.5)} m ${n(62)} ${n(13.5)} l S BT /F 9 Tf ${n(12)} ${n(15.5)} Td (50 mm - measure this line after printing. Print at 100 %, not "fit to page".) Tj ET BT /F 9 Tf ${n(12)} ${n(21)} Td (${t}) Tj ET`;
  const base=`${n(LINE)} w 1 J 1 j `,size=`${(w-2).toFixed(0)} x ${(h-2).toFixed(0)} mm, line ${LINE} mm, not mirrored`;
  const pages=[base+'0 G 0 g '+ink(()=>true)+'\n'+foot(`${title}: whole design, ${size}`)];if(new Set(d.L.map(l=>l.y)).size>1)pages.push(base+'.78 G .78 g '+ink(y=>y<last)+' 0 G 0 g '+ink(y=>y===last)+'\n'+foot(`${title}: only ${last} is new \\(black\\). Grey is already on the skin, use it to line up.`));
  const O=['<</Type/Catalog/Pages 2 0 R>>',`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i)=>4+2*i+' 0 R').join(' ')}]>>`,'<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];pages.forEach((c,i)=>{O.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(pw)} ${n(ph)}]/Resources<</Font<</F 3 0 R>>>>/Contents ${5+2*i} 0 R>>`,`<</Length ${c.length}>>\nstream\n${c}\nendstream`)});
  let t='%PDF-1.4\n';const at=[];O.forEach((o,i)=>{at.push(t.length);t+=`${i+1} 0 obj\n${o}\nendobj\n`});const x=t.length;return t+`xref\n0 ${O.length+1}\n0000000000 65535 f \n${at.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size ${O.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`}
G.Tattoo={sourceSvg,inkSvg,spot,hue,numberGap,original,trace,share,numbers,script,readExport,future,pdf,activity,designs,years,doubtful,choose,rate,efforts,xml,fit,dedupe,gap,bounds,svg,thin,len,LINE,D};
})(globalThis);
