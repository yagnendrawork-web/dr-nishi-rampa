/* What she treats: the interactive 3D body.
   Shapes come from body.bin.gz (made by render-3d/mesh.js), words from ../conditions.txt.
   Units: 1 is about 25 cm. x+ is the patient's left, y up, z towards the viewer. */
(()=>{
const root=document.querySelector('.body3d'), tabs=document.querySelector('.tabs'), groups=document.querySelector('.groups'), canvas=root.querySelector('canvas'), poster=root.querySelector('.poster'),
  svg=root.querySelector('svg'), wire=svg.querySelector('.wire'), box=root.querySelector('.dots'), card=root.querySelector('.info'), hint=root.querySelector('.tip'), flag=root.querySelector('.flag'), pin=root.querySelector('.pin'), turner=root.querySelector('.turn'), mini=pin.querySelector('canvas');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches, base=document.currentScript.src.replace(/[^/]*$/,'');
const TAN=.2, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), ease=v=>(v=clamp(v))*v*(3-2*v);

/* parts, in linear colour. 0 is the glass body, 1 to 9 always show, 10 and up appear only for their condition */
const COL=[0,[.20,.036,.026],[.10,.24,.12],[.50,.20,.14],[.52,.25,.16],[.72,.16,.10],[.56,.22,.16],[.46,.17,.13],[.52,.09,.07],[.52,.50,.44],
[.40,.20,.035],[.50,.15,.03],[.36,.085,.075],[.52,.12,.03],[.46,.15,.11],[.30,.07,.05],[.42,.18,.145],[.24,.045,.035],[.24,.012,.045],[.55,.012,.01],[.58,.20,.02],[.40,.22,.145],[.30,.05,.035],[.46,.13,.11],[.60,.34,.075],[.95,.68,.40],[.60,.30,.085],[.29,.145,.092],[.44,.075,.055],[.030,.013,.007],[.40,.075,.052],[.50,.15,.115]], NP=COL.length;
/* what each condition shows. at: the exact spot. t,r: where the camera looks and how much it takes in.
   on: highlighted organs, show: extra parts, see: how visible the neighbours stay (the rest fade to .1)
   First the whole body turns to show the place. face: the side it shows (0 front, BACK from behind), mark: the place on the skin and
   the size of its glow (without mark: the tapped dot), solid: how solid the skin is then (1 hides the organs), cut: the close-up is cut open and seen from the front */
const BACK=Math.PI, TAIL=[0,-.72,-.36,.15], ANUS=[0,-.95,-.23,.15];
const SITE={
  gallbladder:{at:[-.180,.47,.255],t:[-.155,.55,.16],r:.25,yaw:-.42,pitch:-.05,on:{2:.42},show:[10],see:{1:.5,3:.22},face:-.26,mark:[-.19,.47,.36,.17],solid:.22},
  appendicitis:{at:[-.195,-.562,.19],t:[-.265,-.47,.12],r:.25,yaw:-.38,pitch:.02,on:{5:1},see:{4:.5,6:.16},sore:1,face:-.24,mark:[-.21,-.56,.35,.17],solid:.22},
  hernia:{at:[.246,-.676,.355],t:[.10,-.27,.27],r:.60,yaw:-.62,pitch:.10,on:{},show:[14,22],see:{6:.5,4:.22,15:.34},bulge:1,face:-.14},
  piles:{at:[-.026,-.872,-.056],t:[.0,-.905,-.07],r:.175,yaw:-.22,pitch:.10,on:{7:0},show:[16,17,21,18],hot:[18],face:BACK,mark:ANUS,cut:1},
  fissure:{at:[0,-.945,-.088],t:[.0,-.915,-.07],r:.165,yaw:.16,pitch:.12,on:{7:0},show:[16,17,21,19],hot:[19],face:BACK,mark:ANUS,cut:1},
  fistula:{at:[.128,-.955,-.065],t:[.03,-.92,-.07],r:.185,yaw:.22,pitch:.10,on:{7:0},show:[16,17,21,20],hot:[20],face:BACK,mark:ANUS,cut:1},
  breast:{at:[.335,1.135,.350],t:[.27,1.07,.29],r:.31,yaw:.95,pitch:.12,on:{},show:[13,23],hot:[13],glow:[.26,1.06,.36,.27],see:{1:.1},face:.36,mark:[.30,1.10,.36,.20]},
  pilonidal:{at:[.004,-.748,-.35],t:[.095,-.675,-.34],r:.235,yaw:2.60,pitch:.12,on:{7:0},show:[25,26,27,28,29,30,31],hot:[28],see:{4:0,6:0},back:1,face:BACK,mark:TAIL},
  lumps:{at:[.905,1.0,.045],t:[.84,1.0,-.01],r:.25,yaw:.72,pitch:.06,on:{},show:[24],glow:[.87,1.0,.02,.20],lump:1,face:.45},
  foot:{at:[.318,-3.66,.33],t:[.30,-3.30,.05],r:.62,yaw:.55,pitch:.16,on:{},glow:[.31,-3.68,.14,.30],face:.40,mark:[.31,-3.62,.22,.30]},
  cellulitis:{at:[.300,-2.75,.10],t:[.30,-2.85,.02],r:.95,yaw:.40,pitch:.08,on:{},glow:[.29,-2.85,.02,.42],face:.30,mark:[.30,-2.80,.14,.34]},
  circumcision:{text:1},ulcers:{text:1} // text only: the whole body steps aside for the card
};
/* dots. fan: pixels to spread dots that share one spot while the body is small */
const DOTS=[['lumps','Lump'],['breast','Breast'],['gallbladder','Gallbladder'],['hernia','Hernia, navel',[0,.115,.36]],['appendicitis','Appendix'],['hernia','Hernia, groin'],['piles','Piles',0,[-30,20]],['fissure','Fissure',0,[0,34]],['fistula','Fistula',0,[30,20]],['pilonidal','Pilonidal sinus',0,[-52,4]],['cellulitis','Cellulitis'],['foot','Diabetic foot']]
  .map(([c,name,at,fan])=>({c,name,at:at||SITE[c].at,fan}));

/* ---------- state: every animated number lives in one list, so any change of mind stays smooth ---------- */
const I={x:0,y:1,z:2,d:3,yaw:4,pitch:5,sx:6,sy:7,shell:8,bulge:9,sore:10,glow:11,lump:12,back:13,solid:14,mark:15,a:16,h:16+NP}, LEN=16+2*NP;
// x, y, z are kept as (target - pivot) / distance: during a zoom the pivot then glides straight to its place on the screen
const cur=new Float64Array(LEN), vel=new Float64Array(LEN), acc=new Float64Array(LEN), C=[...Array(6)].map(()=>new Float64Array(LEN));
let t0=0,T=0,moving=false,W=1,H=1,open=null,site=null,seq=0,texts=null,gl=null,look={x:0,y:0},aim={x:0,y:0},spot=[0,0,0,1],here=[0,0,0,1],pivot=[0,0,0],finding=false,way=0,raf=0,timers=[];
// turning by hand: spin is added to the camera's own angle, so it works in every view
let spin=0,spinV=0,spinTo=null,spinAt=0,drag=null,dragged=false;
function twirl(now){const dt=Math.min(40,now-spinAt);spinAt=now;let on=false;
  if(spinTo!=null){spin+=(spinTo-spin)*(still?1:1-Math.exp(-dt/130));on=Math.abs(spinTo-spin)>.002;if(!on){spin=spinTo;spinTo=null}}
  else if(!drag&&Math.abs(spinV)>6e-5&&!still){spin+=spinV*dt;spinV*=Math.exp(-dt/330);on=true}
  root.classList.toggle('turned',Math.abs(Math.sin(spin/2))>.14);return on}
function keep(){sample(performance.now());C[0][I.yaw]+=spin;cur[I.yaw]+=spin;spin=spinV=0;spinTo=null;root.classList.remove('turned')} // the next move starts from where the hand left it
function sample(now){ // quintic: starts with the present speed, ends at rest
  const s=T?clamp((now-t0)/T):1;
  for(let i=0;i<LEN;i++){const a=C[0][i],b=C[1][i],c=C[2][i],d=C[3][i],e=C[4][i],f=C[5][i];
    cur[i]=a+s*(b+s*(c+s*(d+s*(e+s*f))));vel[i]=s<1?(b+s*(2*c+s*(3*d+s*(4*e+s*5*f))))/T:0;acc[i]=s<1?(2*c+s*(6*d+s*(12*e+s*20*f)))/T/T:0}
  moving=s<1;
}
function flyTo(to,ms,about=pivot,turn=0){ // about: the new pivot. turn: 1 or -1 keeps the body turning that way, 0 takes the short way
  const now=performance.now();sample(now);T=still?0:ms;t0=now;to=to.slice();
  const w=Math.exp(-cur[I.d]),v=vel[I.d],a=acc[I.d],o=Math.exp(-to[I.d]),full=2*Math.PI;
  for(let i=0;i<3;i++){const m=(pivot[i]-about[i])*w;cur[i]+=m;vel[i]-=m*v;acc[i]+=m*(v*v-a);to[i]=(to[i]-about[i])*o}
  pivot=about;
  let y=to[I.yaw]+full*Math.round((cur[I.yaw]-to[I.yaw])/full);if(turn&&(y-cur[I.yaw])*turn<0)y+=turn*full;to[I.yaw]=y;
  for(let i=0;i<LEN;i++){const p=cur[i],v=vel[i]*T,a=acc[i]*T*T/2,D=to[i]-p-v-a,V=-v-2*a,A=-2*a;
    C[0][i]=p;C[1][i]=v;C[2][i]=a;C[3][i]=10*D-4*V+A/2;C[4][i]=-15*D+7*V-A;C[5][i]=6*D-3*V+A/2;if(!T)C[0][i]=to[i]-0,C[1][i]=C[2][i]=C[3][i]=C[4][i]=C[5][i]=0}
  moving=true;wake();
}
const small=()=>innerWidth<=760;
function goal(k){
  const g=new Float64Array(LEN), set=(o)=>{for(const n in o)g[I[n]]=o[n]};
  for(let i=1;i<NP;i++)g[I.a+i]=i<10?1:0;
  if(!k){set({y:small()?-1.03:-.40,d:Math.log((small()?4.235:3.66)/TAN),yaw:-.158,pitch:.05,shell:1});return g}
  const s=SITE[k];let fw=W,fh=H,cx=W/2,cy=H/2;
  if(small()){fh=H-card.offsetHeight;cy=fh/2+4}else{const m=W-card.offsetLeft-card.offsetWidth;fw=card.offsetLeft-24-m*.6;cx=m*.6+fw/2}
  if(s.text){set({x:0,y:-.36,z:0,d:Math.log(H*3.55/(TAN*fh*.98)),yaw:-.158,pitch:.05,sx:cx/W*2-1,sy:1-cy/H*2,shell:1});return g}
  const room=Math.min(fw,fh)*(small()?.90:.80);
  set({x:s.t[0],y:s.t[1],z:s.t[2],d:Math.log(H*s.r/(TAN*room)),yaw:s.yaw,pitch:s.pitch,sx:cx/W*2-1,sy:1-cy/H*2,shell:.34,bulge:s.bulge||0,sore:s.sore||0,glow:s.glow?1:0,lump:s.lump||0,back:s.back||0});
  for(let i=1;i<NP;i++)g[I.a+i]=s.see&&s.see[i]||(i<10?.10:0);
  for(const i in s.on){g[I.a+ +i]=s.on[i];g[I.h+ +i]=1}
  for(const i of s.show||[]){g[I.a+i]=1;g[I.h+i]=!s.hot||s.hot.includes(i)?1:.0}
  if(k=='breast'){g[I.a+12]=.40;g[I.h+12]=1}
  return g;
}

function locate(k){ // the whole body, turned to show the place
  const s=SITE[k],g=goal(k),h=goal(),solid=s.solid||1;
  for(const n of ['x','y','z','d','pitch','sy','shell'])g[I[n]]=h[I[n]];
  if(small())g[I.sx]=0;g[I.yaw]=s.face;g[I.glow]=0;g[I.back]=s.face==BACK?1:0;g[I.solid]=solid;g[I.mark]=1;
  for(let i=1;i<NP;i++)g[I.a+i]=solid==1?0:i<10?Math.max(.22,g[I.a+i]):g[I.a+i];
  return g;
}

/* ---------- opening, closing, changing ---------- */
const after=(ms,f)=>timers.push(setTimeout(f,still?0:ms));
function fill(k){
  const c=texts[k], el=(t,s,cls)=>{const e=document.createElement(t);if(s)e.textContent=s;if(cls)e.className=cls;return e}, body=card.querySelector('.info-text');
  body.replaceChildren(el('h3',c['Name']),...(c.Where?[el('p',c.Where,'where')]:[]),...(c.Draft?[el('p',c.Draft,'tag')]:[]));
  const part=(t,...e)=>body.append(el('h4',t),...e);
  if(c['What it is'])part('What it is',el('p',c['What it is']));
  if(c.signs.length){const ul=el('ul');c.signs.forEach(s=>ul.append(el('li',s)));part(c['Signs title']||'Common signs',ul)}
  if(c['How it is treated'])part('How it is treated',el('p',c['How it is treated']));
  if(c.Note||c.Link){const n=el('p',c.Note?c.Note+' ':'','note');if(c.Link){const [t,h]=c.Link.split(' > '), a=el('a',t);a.href=h;n.append(a)}body.append(n)}
  if(c['Full article']){const [t,h]=c['Full article'].split(' > '),a=el('a','','more');a.href=h;a.append(el('b','Read the full article'),el('span','More inside: '+t));body.append(a)}
  card.setAttribute('aria-label',c['Name']);card.scrollTop=0;
}
let from=null, group='';
const G={};for(const b of tabs.children)G[b.dataset.c]=b.dataset.g;
function setGroup(g){if(g==group)return;group=g;groups.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g==g));for(const b of tabs.children)b.hidden=b.dataset.g!=g;tabs.scrollLeft=0;DOTS.forEach(d=>d.el.classList.toggle('other',G[d.c]!=g))}
function select(k,dot,key){
  if(!texts){wanted=[k,dot,key];start();return}
  if(open==k&&(!dot||dot==site))return;
  timers.forEach(clearTimeout);timers=[];keep();
  const swap=!!open,s=SITE[k];open=k;site=dot||DOTS.filter(d=>d.c==k).pop();byKey=key;if(key)from=document.activeElement;
  root.classList.remove('ready','spot');root.classList.add('open');setGroup(G[k]);mark();document.documentElement.classList.add('sheet');
  finding=!still&&!!gl&&!s.text;
  if(!finding){after(swap?170:0,zoom);return}
  // turn the whole body to the place, hold it there, then zoom in
  here=s.mark||[...site.at,.15];const w=texts[k].Where||site.name;flag.lastChild.textContent=w.length<36?w:w.split('. ').pop().split(',')[0];
  flag.classList.toggle('l',here[0]*Math.cos(s.face)-here[2]*Math.sin(s.face)<-.1);
  const g=locate(k),a=Math.atan2(Math.sin(g[I.yaw]-cur[I.yaw]),Math.cos(g[I.yaw]-cur[I.yaw])),ms=(swap?620:720)+105*Math.abs(a);
  way=s.cut&&Math.abs(a)>.5?Math.sign(a):0;flyTo(g,ms);
  after(ms*.66,()=>root.classList.add('spot'));after(ms+(s.cut?160:swap?230:360),zoom);since=performance.now();
}
let byKey=false,since=0;
function zoom(){ // into the close-up, while the card appears
  const s=SITE[open],ms=s.cut?940:880,near=finding&&s.cut?360:0;timers.forEach(clearTimeout);timers=[];
  if(finding)after(near+200,()=>root.classList.remove('spot'));finding=false;fill(open);place();
  const about=s.text?pivot:(s.mark||site.at).slice(0,3), to=goal(open), turn=way;way=0;if(s.glow)spot=s.glow;
  if(near){const g=locate(open);about.forEach((v,i)=>g[i]=v);g[I.d]=Math.log(1.25/TAN);g[I.sy]=to[I.sy];flyTo(g,760,about)} // cut-open views: first closer from behind, then carry on round to the front
  after(near,()=>{flyTo(to,ms,about,turn);locator()});
  after(near+ms*.46,()=>{root.classList.add('ready');draw();if(byKey)card.querySelector('.x').focus({preventScroll:true})});
}
function close(){
  if(!open)return;timers.forEach(clearTimeout);timers=[];keep();open=site=null;finding=false;way=0;root.classList.remove('open','ready','spot');document.documentElement.classList.remove('sheet');mark();flyTo(goal(),1000);
  if(from){from.focus({preventScroll:true});from=null}
}
function mark(){tabs.querySelectorAll('button').forEach(b=>{const on=b.dataset.c==open;b.setAttribute('aria-pressed',on);if(on){const d=b.offsetLeft-(tabs.clientWidth-b.offsetWidth)/2;tabs.scrollTo({left:d,behavior:still?'auto':'smooth'})}});DOTS.forEach(d=>{d.el.classList.toggle('sel',d==site);d.el.setAttribute('aria-pressed',d.c==open)})}
function toView(){if(innerHeight<=560&&innerWidth>760){root.scrollIntoView({behavior:still?'auto':'smooth',block:'start'});return}const r=root.getBoundingClientRect(), top=groups.getBoundingClientRect().top;if(top<70||r.bottom>innerHeight+30||top>innerHeight*.4)groups.scrollIntoView({behavior:still?'auto':'smooth',block:'start'})}

/* ---------- projection, dots and the line ---------- */
let M=null, eye=[0,0,0];
const HOME=goal();
function camera(c=gl?cur:HOME,W=root.clientWidth,H=root.clientHeight){ // the still picture never moves, so its dots must not either
  const live=c==cur, yaw=c[I.yaw]+(live?look.x*.16+spin:0), pit=c[I.pitch]-(live?look.y*.06:0), d=Math.exp(c[I.d]), cp=Math.cos(pit), f=[-Math.sin(yaw)*cp,-Math.sin(pit),-Math.cos(yaw)*cp], r=[Math.cos(yaw),0,-Math.sin(yaw)], u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  eye=[0,1,2].map(i=>(live?pivot[i]+c[i]*d:c[i])-f[i]*d);const ex=-(r[0]*eye[0]+r[1]*eye[1]+r[2]*eye[2]), ey=-(u[0]*eye[0]+u[1]*eye[1]+u[2]*eye[2]), ez=-(f[0]*eye[0]+f[1]*eye[1]+f[2]*eye[2]);
  const ax=H/W/TAN, ay=1/TAN, n=Math.max(.05,d-1.6), far=d+2.2, A=(far+n)/(far-n), B=-2*far*n/(far-n), sx=c[I.sx], sy=c[I.sy];
  // rows: clip = [ax*r + sx*f, ay*u + sy*f, A*f, f]
  M=new Float32Array(16);for(let i=0;i<3;i++){M[i*4]=ax*r[i]+sx*f[i];M[i*4+1]=ay*u[i]+sy*f[i];M[i*4+2]=A*f[i];M[i*4+3]=f[i]}
  M[12]=ax*ex+sx*ez;M[13]=ay*ey+sy*ez;M[14]=A*ez+B;M[15]=ez;
}
function project(p,W=root.clientWidth,H=root.clientHeight){const w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];return [(1+(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w)*W/2,(1-(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w)*H/2]}
let cardBox=null,pinBox=null;
function place(){if(!small()&&open){const m=W-card.offsetLeft-card.offsetWidth;root.style.setProperty('--cx',Math.round(m*.6+(card.offsetLeft-24-m*.6)/2)+'px')}const h=card.offsetHeight,t=card.offsetTop-(small()?0:h/2);cardBox={l:card.offsetLeft,t,r:card.offsetLeft+card.offsetWidth,b:t+h};
  pinBox=pin.offsetWidth?{r:pin.offsetLeft+pin.offsetWidth,t:pin.offsetTop,b:pin.offsetTop+pin.offsetHeight}:null} // on wide screens the card is centred on its top
function overlay(){
  const px=H/2/TAN/Math.exp((gl?cur:HOME)[I.d]), spread=clamp(1.25-px/420);
  for(const d of DOTS){const p=project(d.at);d.ax=p[0];d.ay=p[1];d.x=p[0]+(d.fan?d.fan[0]*spread:0);d.y=p[1]+(d.fan?d.fan[1]*spread:0);
    const under=open&&cardBox&&d.x>cardBox.l-16&&d.x<cardBox.r&&d.y>cardBox.t-16&&d.y<cardBox.b;
    const low=open&&!SITE[open].text&&pinBox&&d.x<pinBox.r+14&&d.y>pinBox.t-14&&d.y<pinBox.b+14;
    d.off=under||low||(open&&SITE[open].back&&d!=site)||d.x<14||d.x>W-14||d.y<14||d.y>H-10;
    d.el.style.transform=`translate(${d.x.toFixed(1)}px,${d.y.toFixed(1)}px)`;d.el.classList.toggle('off',d.off);
    if(d.leg){d.leg.setAttribute('d',`M${d.ax} ${d.ay}L${d.x} ${d.y}`);d.leg.style.opacity=d.off?0:spread}}
  if(open&&gl){const p=project(here),l=flag.classList.contains('l');flag.style.transform=`translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;flag.style.setProperty('--room',Math.round((l?p[0]:W-p[0])-70)+'px')}
  if(site&&cardBox){const x=site.ax,y=site.ay;let e;
    if(small())e=`M${x} ${y+9}L${x} ${cardBox.t}`;else{const cy=clamp(y,cardBox.t+40,cardBox.b-40),ex=cardBox.l,mx=x+(ex-x)*.5;e=`M${x+9} ${y}C${mx} ${y} ${mx} ${cy} ${ex} ${cy}`}
    wire.setAttribute('d',e)}else wire.removeAttribute('d');
}
function draw(){overlay()}
function locator(){ // the small "you are here" body: drawn once for each condition in a corner of the same canvas, then copied out
  const s=SITE[open], on=!!gl&&!gl.isContextLost()&&!!s&&!s.text&&!(small()&&H-card.offsetHeight<136);pin.classList.toggle('no',!on);if(!on)return;
  const w=mini.clientWidth, h=mini.clientHeight, q=Math.min(3,Math.max(2,devicePixelRatio||1)), g=locate(open), c=mini.getContext('2d');
  mini.width=w*q;mini.height=h*q;g[I.sx]=0;g[I.y]=-.40;g[I.d]=Math.log(3.45/TAN);g[I.solid]=1;g[I.mark]=g[I.bulge]=g[I.lump]=0;for(let i=1;i<NP;i++)g[I.a+i]=0;
  camera(g,w,h);render(g,mini.width,mini.height);c.drawImage(canvas,0,canvas.height-mini.height,mini.width,mini.height,0,0,mini.width,mini.height);
  const p=project(s.mark||site.at,w,h);c.scale(q,q);for(const [r,f] of [[7.5,'rgba(224,162,59,.38)'],[3.6,'#ffb93f']]){c.fillStyle=f;c.beginPath();c.arc(p[0],p[1],r,0,7);c.fill()}
  pin.lastChild.textContent=s.cut?'Cut open, seen from the front':s.face==BACK?'Seen from behind':'Seen from the front';
  camera();render();
}

/* ---------- WebGL ---------- */
const VS=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 l;
uniform mat4 M;uniform vec3 lo,sc;uniform float bulge,lump;out vec3 P,N;out vec2 L;
void main(){P=lo+p*sc;N=n/127.;L=l/248.;
 if(bulge>.001){vec3 a=(P-vec3(0,.115,.33))/.085,b=(P-vec3(.25,-.68,.33))/.085;float ga=exp(-dot(a,a)),gb=exp(-dot(b,b));vec3 m=normalize(N);N=m+bulge*.9*(ga*a+gb*b);P+=m*bulge*.085*(ga+gb);}
 if(lump>.001){vec3 a=(P-vec3(.905,1.,.040))/.080;float g=exp(-dot(a,a));vec3 m=normalize(N);N=m+lump*.6*g*a;P+=m*lump*.040*g;}
 gl_Position=M*vec4(P,1);}`;
const FS=`#version 300 es
precision highp float;in vec3 P,N;in vec2 L;out vec4 o;
uniform vec3 eye,col;uniform vec4 spot;uniform vec4 here;uniform float back,A,hi,skin,sore,glow,keep,solid,mark,pit;
float ggx(float h,float a){float b=a*a,d=h*h*(b-1.)+1.;return b/(3.1416*d*d);}
vec3 tone(vec3 x){x*=1.05;return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));}
void main(){vec3 n=normalize(N),v=normalize(eye-P),k=normalize(mix(vec3(-3.,5.,4.),vec3(3.,5.,-4.),back)),h=normalize(k+v);float nv=max(dot(n,v),0.),nl=max(dot(n,k),0.),nh=max(dot(n,h),0.);
 if(skin>.5){float fr=pow(1.-nv,2.4),al=clamp(.10+.95*fr,0.,1.);vec3 rl=normalize(vec3(4.,2.,-3.));
  vec3 c=(vec3(.10,.36,.37)*(.25+.9*max(0.,dot(n,k)*.6+.4))+pow(max(dot(n,rl),0.),1.5)*vec3(.35,.75,.78)*.9)*al*.75+min(ggx(nh,.16),6.)*.030*vec3(.8,1.,1.)+fr*vec3(.05,.17,.18);
  float g=glow*exp(-pow(distance(P,spot.xyz)/spot.w,4.));c+=g*(vec3(.08,.24,.22)*(.08+1.1*fr));al*=.75;
  vec3 m=vec3(.075,.27,.265)*(.16+1.15*nl+.30*max(n.y*.5+.5,0.))+pow(max(dot(n,rl),0.),2.)*vec3(.05,.16,.17)+min(ggx(nh,.42),4.)*.022*vec3(.8,1.,1.)+fr*vec3(.05,.20,.21);
  c=mix(c,m,solid);al=mix(al,1.,solid); // the smooth, solid body that shows the place
  float w=mark*exp(-pow(distance(P,here.xyz)/here.w,2.)*1.6);c=mix(c,vec3(.95,.40,.06)*(.45+.6*nl),w*.85);al=mix(al,1.,w*.7);
  float a=mix(A,1.,g*.8)*(1.-pit*step(P.z,0.)*smoothstep(.17,.11,length(max(abs(P.xy-vec2(0,-.705))-vec2(.33,.225),0.)))); // pit: the glass clears over the skin patch of the pilonidal view
  o=vec4(tone(c)*a,al*a);return;}
 vec3 c=col;float s=.12+.88*L.y;
 c=mix(c,vec3(.80,.035,.02),sore*smoothstep(.17,.03,distance(P,vec3(-.195,-.56,.165))));
 c=mix(c,vec3(.55,.05,.035),pit*.7*smoothstep(.095,.0,distance(P,vec3(.0,-.752,-.345))));
 vec3 q=c*(nl*s*2.3+L.x*vec3(.36,.40,.40))+s*nl*.05*min(ggx(nh,.30),4.)+s*nl*.035*min(ggx(nh,.10),20.)+pow(1.-nv,3.)*vec3(.05,.10,.10)*L.x;
 q+=hi*(c*(.16+.16*L.x)+pow(1.-nv,2.6)*vec3(1.,.55,.25)*.16);
 float f=smoothstep(.55,.1,A)*(1.-hi)*(1.-keep);q=mix(q,vec3(dot(q,vec3(.3,.5,.2)))*vec3(.45,1.1,1.1)+pow(1.-nv,2.)*vec3(.05,.2,.2),f);
 float a=A;if(hi>.5&&A<.9)a=mix(A*.8,1.,pow(1.-nv,1.8)*.62); // see-through organ keeps a firm outline
 o=vec4(tone(q)*a,a);}`;
let U={},parts=[],prog,turn=0,loading;
/* Works in short slices, so the page keeps scrolling while the body is prepared. */
async function setup(buf,mine){
  let t0=performance.now();const rest=async()=>{if(performance.now()-t0>7){await new Promise(r=>setTimeout(r));if(mine!=turn)throw 0;t0=performance.now()}};
  const g=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'default'});if(!g)return false;
  const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);return x};
  prog=g.createProgram();g.attachShader(prog,sh(g.VERTEX_SHADER,VS));g.attachShader(prog,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(prog);const side=g.getExtension('KHR_parallel_shader_compile'); // the graphics chip prepares this while the shapes unpack
  const b=new Uint8Array(buf), len=new DataView(buf).getUint32(0,true), head=JSON.parse(new TextDecoder().decode(b.subarray(4,4+len)));let o=4+len;
  const d16=n=>{const r=new Uint16Array(n);let v=0;for(let i=0;i<n;i++){const z=b[o+i]|b[o+n+i]<<8;v+=z>>>1^-(z&1);r[i]=v}o+=2*n;return r}, d8=n=>{const r=new Int8Array(n);let v=0;for(let i=0;i<n;i++){v=v+b[o+i]&255;r[i]=v}o+=n;return r};
  const raw=n=>{const r=new Int32Array(n);for(let i=0;i<n;i++){const z=b[o+i]|b[o+n+i]<<8;r[i]=z>>>1^-(z&1)}o+=2*n;return r};
  for(const m of head){const p=[],l=[],f=[];for(let i=0;i<3;i++){p.push(d16(m.n));await rest()}for(let i=0;i<2;i++)l.push(d8(m.n));for(let i=0;i<4;i++){f.push(raw(m.t/4));await rest()}const ix=new Uint16Array(m.t*1.5), nx=new Float32Array(m.n*3), v=new ArrayBuffer(m.n*12), v16=new Uint16Array(v), v8=new Uint8Array(v);
    // faces to triangles, and smooth normals from the faces
    let pr=0;for(let i=0,o=0;i<m.t/4;i++){if(!(i&1023))await rest();const c=[0,0,0,0];for(let a=0;a<4;a++)pr=c[a]=pr+f[a][i];pr=c[0];ix.set([c[0],c[1],c[2],c[0],c[2],c[3]],o);o+=6;
      const e=a=>[0,1,2].map(j=>(p[j][c[a+2]]-p[j][c[a]])*m.s[j]),x=e(0),y=e(1),w=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];for(const k of c)for(let j=0;j<3;j++)nx[k*3+j]+=w[j]}
    for(let i=0;i<m.n;i++){if(!(i&2047))await rest();const h=127/(Math.hypot(nx[i*3],nx[i*3+1],nx[i*3+2])||1);for(let a=0;a<3;a++){v16[i*6+a]=p[a][i];v8[i*12+6+a]=nx[i*3+a]*h}v8[i*12+9]=l[0][i];v8[i*12+10]=l[1][i]}
    const va=g.createVertexArray();g.bindVertexArray(va);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,v,g.STATIC_DRAW);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,ix,g.STATIC_DRAW);
    g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.UNSIGNED_SHORT,false,12,0);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,3,g.BYTE,false,12,6);g.enableVertexAttribArray(2);g.vertexAttribPointer(2,2,g.UNSIGNED_BYTE,false,12,9);
    parts[m.k]={va,t:m.t*1.5,lo:m.lo,s:m.s,c:m.lo.map((x,i)=>x+m.s[i]*1023)}}
  while(side&&!g.isContextLost()&&!g.getProgramParameter(prog,side.COMPLETION_STATUS_KHR)){await new Promise(r=>setTimeout(r,8));if(mine!=turn)throw 0}
  if(!g.getProgramParameter(prog,g.LINK_STATUS)&&!g.isContextLost())throw g.getProgramInfoLog(prog);g.useProgram(prog);
  for(const n of ['M','lo','sc','bulge','lump','back','eye','col','spot','A','hi','skin','sore','glow','keep','here','solid','mark','pit'])U[n]=g.getUniformLocation(prog,n);
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.enable(g.CULL_FACE);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);gl=g;return true;
}
function render(c=cur,w=canvas.width,h=canvas.height){
  const g=gl;g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.depthMask(true);g.colorMask(true,true,true,true);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.uniformMatrix4fv(U.M,false,M);g.uniform3fv(U.eye,eye);g.uniform4fv(U.spot,spot);g.uniform4fv(U.here,here);g.uniform1f(U.solid,ease(c[I.solid]/.6));g.uniform1f(U.mark,clamp(c[I.mark]));g.uniform1f(U.glow,c[I.glow]);const bk=c[I.back];g.uniform1f(U.back,c==cur?bk+(1-2*bk)*(.5-.5*Math.cos(spin)):bk); // the light comes round with the viewer
  const put=(i,a)=>{const p=parts[i];g.bindVertexArray(p.va);g.uniform3fv(U.lo,p.lo);g.uniform3fv(U.sc,p.s);g.uniform1f(U.skin,i?0:1);g.uniform1f(U.bulge,i?0:c[I.bulge]);g.uniform1f(U.lump,i?0:c[I.lump]);g.uniform1f(U.sore,i==5?c[I.sore]:0);if(i)g.uniform3fv(U.col,COL[i]);g.uniform1f(U.pit,i==27?1:i?0:clamp(c[I.a+27])*bare);g.uniform1f(U.A,a);g.uniform1f(U.keep,i==15?.8:0);g.uniform1f(U.hi,i?clamp(c[I.h+i]):0);g.drawElements(g.TRIANGLES,p.t,g.UNSIGNED_SHORT,0)};
  const far=[];const bare=1-ease((c[I.solid]-.25)/.5);for(let i=1;i<NP;i++){const a=clamp(c[I.a+i])*(i<10?1:bare);if(a>.985)put(i,1);else if(a>.012)far.push([i,a,parts[i].c.reduce((s,v,j)=>s+(v-eye[j])**2,0)])}
  // see-through parts: nearest layer only, back to front, then the glass body
  far.sort((x,y)=>y[2]-x[2]).push([0,c[I.shell]]);
  for(const [i,a] of far){if(i>9&&bare<1){g.depthMask(false);put(i,a);g.depthMask(true);continue} // still under solid skin: it must not cut a hole in it
    g.colorMask(false,false,false,false);put(i,a);g.colorMask(true,true,true,true);put(i,a)}
}
function frame(now){raf=0;sample(now);const tw=twirl(now);
  look.x+=(aim.x-look.x)*.09;look.y+=(aim.y-look.y)*.09;const drift=Math.hypot(aim.x-look.x,aim.y-look.y)>.002;
  camera();overlay();if(gl&&!gl.isContextLost())render();if(moving||drift||tw)wake()}
function wake(){if(!raf)raf=requestAnimationFrame(frame)}
function size(){W=root.clientWidth;H=root.clientHeight;const q=Math.min(devicePixelRatio||1,small()?2:1.75);canvas.width=Math.round(W*q);canvas.height=Math.round(H*q);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);place();flyTo(finding?locate(open):goal(open),0);sample(performance.now());locator();camera();overlay();wake()}

/* ---------- loading ---------- */
let wanted=null,started=false;
function parse(s){const o={};let c;for(const raw of s.split(/\r?\n/)){const l=raw.trim(),h=l.match(/^\[(\w+)\]$/);if(h){c=o[h[1]]={signs:[]};continue}if(!c||!l)continue;if(l.startsWith('- '))c.signs.push(l.slice(2));else{const i=l.indexOf(':');if(i>0)c[l.slice(0,i)]=l.slice(i+1).trim()}}return o}
async function start(){if(started)return;started=true;const shapes=loading||=load();
  try{const r=await fetch(base+'../conditions.txt');if(!r.ok)throw r.status;const t=parse(await r.text());for(const b of tabs.children)if(t[b.dataset.c])b.textContent=t[b.dataset.c].Button;
    if(wanted)await Promise.race([shapes,new Promise(r=>setTimeout(r,1500))]);texts=t} // a direct link waits a moment for the body
 catch{started=false;return}
  if(wanted){const w=wanted;wanted=null;select(...w)}
}
async function load(){
  if(gl)return;try{const r=await fetch(base+'body.bin.gz');if(!r.ok||!window.DecompressionStream)throw 0;
    const z=await r.arrayBuffer(), m=new Uint8Array(z,0,2), buf=m[0]==31&&m[1]==139?await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():z; // some servers unpack it themselves
    const go=async()=>{gl=null;parts=[];if(await setup(buf,++turn)){camera();render();root.classList.add('live');if(open){place();locator()}wake()}};await go();
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>go().catch(()=>{}))}catch{} // without 3D the still picture, dots and cards keep working
}
DOTS.forEach(d=>{const b=d.el=document.createElement('button');b.type='button';b.className='dot';b.setAttribute('aria-label',d.name);b.innerHTML='<i></i>';const s=document.createElement('span');s.textContent=d.name;b.append(s);box.append(b);
  if(d.fan){d.leg=document.createElementNS('http://www.w3.org/2000/svg','path');d.leg.setAttribute('class','leg');svg.prepend(d.leg)}});
/* drag to turn the body all the way round; the arrows do the same a quarter at a time */
root.addEventListener('pointerdown',e=>{dragged=false;if(e.button||!gl||finding||e.target.closest('.info,.turn'))return;drag={id:e.pointerId,x:e.clientX,x0:e.clientX,t:e.timeStamp,on:false};if(spinTo==null&&Math.abs(spinV)>.0004)drag.on=dragged=true;spinV=0});
root.addEventListener('pointermove',e=>{if(!drag||e.pointerId!=drag.id)return;if(!drag.on){if(Math.abs(e.clientX-drag.x0)<6)return;drag.on=dragged=true;drag.x=e.clientX;spinTo=null;root.setPointerCapture(drag.id);root.classList.add('turning')}
  const d=-(e.clientX-drag.x)*2*Math.PI/clamp(W*.9,330,640),dt=Math.max(1,e.timeStamp-drag.t);spin+=d;spinV=spinV*.5+d/dt*.5;drag.x=e.clientX;drag.t=e.timeStamp;wake()});
const drop=e=>{if(!drag||e.pointerId!=drag.id)return;if(e.type=='pointercancel'||e.timeStamp-drag.t>90)spinV=0;spinV=clamp(spinV,-.012,.012);drag=null;root.classList.remove('turning');wake()};
root.addEventListener('pointerup',drop);root.addEventListener('pointercancel',drop);
root.addEventListener('click',e=>{if(dragged&&e.detail){dragged=false;e.stopPropagation();e.preventDefault()}},true);
turner.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();spinV=0;spinTo=(spinTo??spin)+b.dataset.t*Math.PI/(open?4:2);wake()});
root.addEventListener('click',e=>{if(e.target.closest('.info')){if(e.target.closest('.x'))close();return}
  if(!e.detail){const d=DOTS.find(d=>d.el==e.target.closest('.dot'));if(d)select(d.c,d,true);return} // keyboard
  if(open&&!root.classList.contains('ready')){if(finding&&performance.now()-since>350)zoom();return} // a tap on the way skips to the close-up
  const r=root.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,m=30;for(const d of DOTS){const q=Math.hypot(d.x-x,d.y-y);if(!d.off&&q<m){m=q;best=d}} // nearest dot wins where two are close
  if(best){select(best.c,best);toView()}else close()});
groups.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setGroup(b.dataset.g);if(open&&G[open]!=group){from=null;close()}toView()});
tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;select(b.dataset.c,null,!e.detail);toView()});
addEventListener('keydown',e=>{if(e.key=='Escape'&&open)close()});
document.querySelectorAll('.more[href^="#c-"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();toView();select(a.hash.slice(3),null,!e.detail)}));
if(!still&&matchMedia('(hover:hover)').matches){root.addEventListener('pointermove',e=>{if(drag)return;const r=root.getBoundingClientRect();aim={x:(e.clientX-r.left)/W*2-1,y:(e.clientY-r.top)/H*2-1};if(open)aim={x:aim.x*.45,y:aim.y*.45};wake()});root.addEventListener('pointerleave',()=>{aim={x:0,y:0};wake()})}
new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting))start()},{rootMargin:'120% 0px'}).observe(root);
new IntersectionObserver(e=>document.documentElement.classList.toggle('sheet',!!open&&e.at(-1).intersectionRatio>.25),{threshold:[0,.25,.5]}).observe(root);
setGroup('lap');
new ResizeObserver(size).observe(root);size();
if(/^#c-\w+$/.test(location.hash)&&SITE[location.hash.slice(3)]){groups.scrollIntoView();select(location.hash.slice(3))}
})();
