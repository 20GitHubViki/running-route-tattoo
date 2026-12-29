// Tattoo on a body. Every view has a grid of skin points 4 mm apart, so a millimetre of ink is a millimetre of skin.
const TELO=self.TELO=self.TELO||{};
const Body=(()=>{const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},REF=[226,184,158].map(lin),TONES=[[238,206,187],[224,182,156],[206,160,131],[172,122,90],[126,81,56],[80,49,36]];
const tone=t=>{const i=Math.min(4,Math.floor(t)),f=t-i;return[0,1,2].map(k=>Math.exp(Math.log(lin(TONES[i][k]))*(1-f)+Math.log(lin(TONES[i+1][k]))*f))};
const css=t=>`rgb(${tone(t).map(x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)))})`;
const wait={},load=(id,base)=>TELO[id]?Promise.resolve(TELO[id]):wait[id]||(wait[id]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=base+id.replace('/','-')+'.js';s.onload=()=>TELO[id]?ok(TELO[id]):no(Error(id));s.onerror=()=>{delete wait[id];no(Error(id))};document.head.append(s)}));
const pic=u=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=u});
const VS='attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 q;uniform sampler2D D,G,I;uniform vec3 R,B,C;uniform vec2 px;uniform float planes,masked;
float g(float n){return texture2D(G,vec2(q.x,(q.y+n)/planes)).r;}
vec3 dec(vec3 c,float m){return pow(c,vec3(2.2))*m;}
vec3 shoulder(vec3 x){vec3 a=vec3(.72);return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x));}
void main(){vec3 d=dec(texture2D(D,q).rgb,1.5);float s=pow(g(0.),2.2),a=g(1.),m=masked>.5?g(2.):1.;
float k=texture2D(I,q).a*.4+(texture2D(I,q+vec2(px.x,0.)*.7).a+texture2D(I,q-vec2(px.x,0.)*.7).a+texture2D(I,q+vec2(0.,px.y)*.7).a+texture2D(I,q-vec2(0.,px.y)*.7).a)*.15;
vec3 skin=d*mix(vec3(1.),R,m);
// ink sits under the outer skin layer: it removes the coloured light, the shine stays on top
skin=mix(skin,skin*vec3(.05,.066,.082)+dot(skin,vec3(.333))*vec3(.018,.024,.030),k*m);
vec3 c=shoulder(skin+s)+pow(mix(B,C,q.y),vec3(2.2))*(1.-a);gl_FragColor=vec4(mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);}`;
function create(canvas,over){const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false,alpha:false});if(!gl)return null;
 const sh=(t,x)=>{const s=gl.createShader(t);gl.shaderSource(s,x);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s},P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);gl.useProgram(P);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(P,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);const U=n=>gl.getUniformLocation(P,n);
 const tex=[0,1,2].map(i=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t});['D','G','I'].forEach((n,i)=>gl.uniform1i(U(n),i));
 const put=(i,src)=>{gl.activeTexture(gl.TEXTURE0+i);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
 const ink=document.createElement('canvas'),ic=ink.getContext('2d'),oc=over.getContext('2d');let V=null,st={tone:1.4,k:1,rot:0,off:[0,0],girth:0,rule:true},art=null,home=[0,0],res={hidden:0};
 const f=()=>st.girth&&V.girth?st.girth/V.girth:1;                      // a bigger limb than the model
 const at=(u,v)=>{const x=(u/f()-V.u0)/V.step,y=v/f()/V.step,i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=V.cols-1||j>=V.rows-1)return null;const a=x-i,b=y-j,o=(j*V.cols+i)*3,n=o+V.cols*3,g=V.grid;if(!g[o+2]||!g[o+5]||!g[n+2]||!g[n+5])return null;const w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];return[(g[o]*w[0]+g[o+3]*w[1]+g[n]*w[2]+g[n+3]*w[3])/8,(g[o+1]*w[0]+g[o+4]*w[1]+g[n+1]*w[2]+g[n+4]*w[3])/8]};
 const inv=(X,Y)=>{let b=-1,m=1/0;const g=V.grid;for(let i=0;i<g.length;i+=3)if(g[i+2]){const d=(g[i]/8-X)**2+(g[i+1]/8-Y)**2;if(d<m){m=d;b=i/3}}if(b<0)return null;const i=b%V.cols,j=(b-i)/V.cols,u=(V.u0+i*V.step)*f(),v=j*V.step*f(),e=V.step*f()*.98,o=at(u+.01,v+.01)||[g[b*3]/8,g[b*3+1]/8],p=at(u+e,v+.01)||null,q=at(u+.01,v+e)||null;if(!p||!q)return[u,v];const A=(p[0]-o[0])/e,B=(q[0]-o[0])/e,C=(p[1]-o[1])/e,E=(q[1]-o[1])/e,D=A*E-B*C||1,x=X-o[0],y=Y-o[1],lim=z=>Math.max(-6,Math.min(6,z));return[u+lim((E*x-B*y)/D),v+lim((A*y-C*x)/D)]};
 const place=(x,y)=>{const c=Math.cos(st.rot),s=Math.sin(st.rot),X=(x-art.c[0])*st.k,Y=(y-art.c[1])*st.k;return[home[0]*f()+st.off[0]+X*c-Y*s,home[1]*f()+st.off[1]+X*s+Y*c]};
 function findHome(){const j=V.rows>>1,I=[];for(let i=0;i<V.cols;i++)if(V.grid[(j*V.cols+i)*3+2]>15)I.push(i);const m=I[I.length>>1]||V.cols>>1;home=[V.u0+m*V.step,j*V.step]}
 function drawInk(part=1){ic.clearRect(0,0,ink.width,ink.height);ic.fillStyle='#000';ic.beginPath();const hw=art.line/2;let miss=0,all=0,left=art.len*part;
  const poly=Q=>{const S=Q.map(q=>at(q[0],q[1]));if(S.some(s=>!s))return false;ic.moveTo(S[0][0],S[0][1]);for(let i=1;i<S.length;i++)ic.lineTo(S[i][0],S[i][1]);ic.closePath();return true};
  const disc=(p,r,n=8)=>poly([...Array(n)].map((_,i)=>[p[0]+r*Math.cos(-i*2*Math.PI/n),p[1]+r*Math.sin(-i*2*Math.PI/n)]));
  for(const L of art.L){if(left<=0)break;let a=place(L[0][0],L[0][1]);disc(a,hw);for(let i=1;i<L.length&&left>0;i++){const b=place(L[i][0],L[i][1]),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(!l)continue;const n=Math.ceil(l/1.2),nx=-dy/l*hw,ny=dx/l*hw;for(let z=0;z<n;z++){const p=[a[0]+dx*z/n,a[1]+dy*z/n],q=[a[0]+dx*(z+1)/n,a[1]+dy*(z+1)/n];all++;if(!poly([[p[0]+nx,p[1]+ny],[q[0]+nx,q[1]+ny],[q[0]-nx,q[1]-ny],[p[0]-nx,p[1]-ny]]))miss++}disc(b,hw);left-=l/st.k;a=b}}
  if(part>=1)for(const q of art.dots)disc(place(q[0],q[1]),Math.max(q[2]*st.k,hw*1.4),18);ic.fill('nonzero');res.hidden=all?miss/all:0}
 function rule(){const c=oc,z=over.width/V.w;c.setTransform(z,0,0,z,0,0);c.clearRect(0,0,V.w,V.h);if(!st.rule||!art)return;const[x0,y0,x1,y1]=art.b,g=5/st.k,line=(a,b,mm)=>{const n=Math.max(2,Math.ceil(mm/2)),S=[];for(let i=0;i<=n;i++){const t=i/n,p=place(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),s=at(p[0],p[1]);S.push(s)}
   const two=()=>{for(const[k,w]of[['rgba(31,32,37,.8)',6.5],['#ffd60a',3.2]]){c.strokeStyle=k;c.lineWidth=w;c.lineCap='round';c.stroke()}};c.beginPath();let on=0;for(const s of S){if(!s){on=0;continue}on?c.lineTo(s[0],s[1]):c.moveTo(s[0],s[1]);on=1}
   const nx=a[1]===b[1]?[0,1]:[1,0];for(let m=0;m<=mm+.01;m+=10){const t=m/mm,P=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],h=(m%50===0?3.2:1.8)/st.k,p=at(...place(P[0],P[1])),q=at(...place(P[0]+nx[0]*h,P[1]+nx[1]*h));if(p&&q){c.moveTo(...p);c.lineTo(...q)}}two();
   const V_=S.filter(Boolean);if(!V_.length)return;const e=V_[V_.length>>1],T=Math.round(mm)+' mm';c.font='600 34px -apple-system,BlinkMacSystemFont,Inter,"Segoe UI",sans-serif';const w=c.measureText(T).width+28,m0=at(...place(...art.c))||e,vx=e[0]-m0[0],vy=e[1]-m0[1],vl=Math.hypot(vx,vy)||1,X=Math.max(w/2+8,Math.min(V.w-w/2-8,e[0]+vx/vl*(w/2+26))),Y=Math.max(34,Math.min(V.h-34,e[1]+vy/vl*50));c.fillStyle='#ffd60a';c.beginPath();c.roundRect?c.roundRect(X-w/2,Y-25,w,50,25):c.rect(X-w/2,Y-25,w,50);c.fill();c.fillStyle='#1f2025';c.textAlign='center';c.textBaseline='middle';c.fillText(T,X,Y+2)};
  line([x0,y1+g],[x1,y1+g],(x1-x0)*st.k);line([x1+g,y0],[x1+g,y1],(y1-y0)*st.k)}
 function paint(){put(2,ink);const t=tone(st.tone);gl.uniform3f(U('R'),t[0]/REF[0],t[1]/REF[1],t[2]/REF[2]);for(const[n,i]of[['B',0],['C',1]]){const b=(st.bg||[[255,255,255],[255,238,170]])[i];gl.uniform3f(U(n),b[0]/255,b[1]/255,b[2]/255)}gl.uniform2f(U('px'),1/V.w,1/V.h);gl.viewport(0,0,canvas.width,canvas.height);gl.drawArrays(gl.TRIANGLES,0,3);rule()}
 let ask=0;return{state:st,res,async view(id,base){const n=++ask,v=await load(id,base),[d,g]=await Promise.all([pic(v.d),pic(v.g)]);if(n!==ask)return null;V=v;canvas.width=over.width=ink.width=v.w;canvas.height=over.height=ink.height=v.h;put(0,d);put(1,g);gl.uniform1f(U('planes'),v.planes);gl.uniform1f(U('masked'),v.planes>2?1:0);findHome();return v},
  art(d,line,b){let len=0;const L=d.L.map(l=>l.P.map(p=>[p[0],p[1]]));for(const l of L)for(let i=1;i<l.length;i++)len+=Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]);art={L,dots:d.dots.map(q=>[q.x,q.y0,q.r]),b:[b[0]+1,b[1]+1,b[2]-1,b[3]-1],c:[(b[0]+b[2])/2,(b[1]+b[3])/2],line,len}},
  draw(part=1){if(!V||!art)return;drawInk(part);paint()},inv,at,get v(){return V},toImage(e){const r=canvas.getBoundingClientRect();return[(e.clientX-r.left)*V.w/r.width,(e.clientY-r.top)*V.h/r.height]}}}
return{create,css,TONES}})();
