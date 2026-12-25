/* =====================================================================
   TEARRIMO · EL VIAJE DEL 100
   El ómnibus cruza la ciudad y atardece a medida que se baja la página; en cada parada se ve un paso del viaje.
   Es un dibujo en <canvas> hecho acá mismo, sin imágenes ni librerías. Dibuja solo mientras se ve.
   Sin JavaScript quedan las tres tarjetas, una abajo de la otra (css/portada.css).
   ===================================================================== */
(function () {
'use strict';
const seccion = document.getElementById('viaje'), escena = seccion && seccion.querySelector('.viaje__escena');
const lienzo = escena && escena.querySelector('canvas'), c = lienzo && lienzo.getContext('2d');
if (!c || !c.roundRect || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
const cv = lienzo, ps = [...escena.querySelectorAll('.paso')], paradas = escena.querySelector('.viaje__paradas');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, N = ps.length, GAP = 1150;
seccion.classList.add('en-marcha');

const recorrido = () => Math.max(1, seccion.offsetHeight - escena.offsetHeight);
const arriba = () => seccion.getBoundingClientRect().top + scrollY;
['Plaza España', '18 de Julio', 'Tres Cruces'].forEach((nombre, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = nombre;
  b.addEventListener('click', () => scrollTo({ top: arriba() + recorrido() * i / (N - 1), behavior: still ? 'auto' : 'smooth' }));
  paradas.appendChild(b);
});
paradas.hidden = false;

/* color */
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),mixA=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),css=a=>`rgb(${a.map(Math.round)})`;
const K=[['#8CDCC9','#F4FBF8','#05261F',0],['#5CCBB4','#DDF4ED','#05261F',.03],['#0A5A4C','#3FC0A6','#05261F',.42]].map(k=>[hex(k[0]),hex(k[1]),hex(k[2]),k[3]]);
const NIGHT=hex('#04473A');let n=0,memo={};
const q=h=>memo[h]||(memo[h]=css(mixA(hex(h),NIGHT,n)));
let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;

/* world */
const COL=['#F4FBF8','#3FC0A6','#DDF4ED','#8CDCC9','#12987F','#BFEBDF','#5CCBB4','#8CDCC9'];
const near=[],far=[];
for(let x=-900;x<7200;){const w=120+R()*110,h=Math.max(100,(140+R()*200)*(1.12-.72*Math.min(1,Math.max(0,x)/4200)));near.push({x,w,h,c:COL[R()*8|0],s:R()*999|0,shop:R()>.45});x+=w+(R()>.8?46:0)}
for(let x=-600;x<3800;){const w=60+R()*80;far.push({x,w,h:(180+R()*190)*(1-.6*Math.min(1,Math.max(0,x)/2300))});x+=w+R()*14}
const palms=[];for(let x=-700;x<7200;x+=290)palms.push({x:x+R()*70,h:150+R()*60});
const clouds=[...Array(12)].map((_,i)=>({x:i*330-200+R()*120,y:450+R()*90,s:.6+R()*.6}));
const stars=[...Array(70)].map(()=>[R(),.33+R()*.25,R()]);
let W,H,S,V;
const size=()=>{const d=Math.min(devicePixelRatio||1,(navigator.deviceMemory||8)<4?1:2);W=escena.clientWidth;H=escena.clientHeight;cv.width=W*d;cv.height=H*d;S=H/900*d;V=W/(H/900)};
const box=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)},rr=(x,y,w,h,r,f)=>{c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()},ci=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()},poly=(f,...p)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.fill()};
const BASE=712;

function tower(x){/* torre con cupula, estilo centro montevideano */
 const a=q('#3FC0A6'),b=q('#12987F'),l=q('#8CDCC9'),y=BASE;
 box(x,y-300,190,300,a);box(x+140,y-300,50,300,b);
 for(const k of[0,150]){box(x+k,y-340,40,40,k?b:a);c.fillStyle=k?b:l;c.beginPath();c.arc(x+k+20,y-340,20,Math.PI,0);c.fill()}
 box(x+55,y-450,80,150,a);box(x+112,y-450,23,150,b);
 c.fillStyle=l;c.beginPath();c.ellipse(x+95,y-450,40,44,0,Math.PI,0);c.fill();box(x+82,y-520,26,34,a);poly(b,x+82,y-520,x+95,y-566,x+108,y-520);
 for(let r=0;r<7;r++)for(let k=0;k<6;k++)box(x+16+k*28,y-280+r*36,13,20,n>.3&&(r*3+k)%4?'#DDF4ED':q('#08453A'));
 for(let r=0;r<3;r++)for(let k=0;k<2;k++)box(x+68+k*28,y-430+r*38,12,20,n>.3?'#DDF4ED':q('#08453A'))}
function obelisco(x){const y=BASE;box(x-30,y-26,150,26,q('#8CDCC9'));box(x,y-52,90,28,q('#DDF4ED'));box(x+62,y-52,28,28,q('#8CDCC9'));poly(q('#F4FBF8'),x+18,y-52,x+30,y-520,x+45,y-552,x+60,y-520,x+72,y-52);poly(q('#8CDCC9'),x+50,y-52,x+45,y-552,x+60,y-520,x+72,y-52)}
function tree(x,h){const y=BASE+20;box(x-6,y-h*.7,12,h*.7,q('#08453A'));ci(x-26,y-h*.78,34,q('#0C6B5B'));ci(x+26,y-h*.82,36,q('#0C6B5B'));ci(x,y-h,42,q('#12987F'));ci(x-14,y-h-8,20,q('#3FC0A6'))}
function person(x,y,col,s=1){c.save();c.translate(x,y);c.scale(s,s);box(-9,-36,8,36,q('#05261F'));box(2,-36,8,36,q('#08453A'));rr(-13,-78,26,46,9,q(col));ci(0,-91,12,q('#c98c66'));c.fillStyle=q('#3a241f');c.beginPath();c.arc(0,-94,12.5,Math.PI,0);c.fill();c.restore()}
function palm(x,h,t){const y=BASE+20,sw=still?0:Math.sin(t/1400+x)*5;c.lineCap='round';c.strokeStyle=q('#0C6B5B');c.lineWidth=13;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+4,y-h/2,x+sw,y-h);c.stroke();
 for(let i=0;i<9;i++){const a=Math.PI*(1.02+i*.12),L=78,ex=x+sw+Math.cos(a)*L,ey=y-h+Math.sin(a)*L*.55+34;c.strokeStyle=q(i%2?'#0C6B5B':'#12987F');c.lineWidth=10;c.beginPath();c.moveTo(x+sw,y-h);c.quadraticCurveTo(x+sw+Math.cos(a)*L*.6,y-h+Math.sin(a)*L-6,ex,ey);c.stroke()}}
function stop(x,i){const y=BASE+34;{box(x-150,y-130,8,130,q('#08453A'));box(x+2,y-130,8,130,q('#08453A'));rr(x-168,y-142,196,16,5,q('#0C6B5B'));c.globalAlpha=.35;box(x-142,y-122,144,86,q('#F4FBF8'));c.globalAlpha=1;box(x-134,y-34,124,9,q('#08453A'));
  person(x-100,y,'#FFFFFF');if(i%2)person(x-52,y,'#12987F',.94)}
 box(x+52,y-168,7,168,q('#08453A'));rr(x+34,y-206,43,50,8,q('#1E5BB8'));rr(x+42,y-194,27,20,4,'#fff');ci(x+48,y-170,4,'#fff');ci(x+63,y-170,4,'#fff')}

function bus(x,y,cam,t,eff){const b=still?0:Math.sin(t/160)*1.4;
 c.fillStyle='rgba(5,38,31,.3)';c.beginPath();c.ellipse(x+190,y+3,205,11,0,0,7);c.fill();
 if(n>.25){const g=c.createLinearGradient(x+375,0,x+680,0);g.addColorStop(0,'rgba(221,244,237,.6)');g.addColorStop(1,'rgba(221,244,237,0)');poly(g,x+372,y-48,x+680,y-84,x+680,y+14,x+372,y-28)}
 c.save();c.translate(x,y+b);
 rr(0,-158,380,140,[20,30,12,10],'#1E5BB8');box(6,-42,370,24,'#143F88');rr(8,-168,300,14,[8,8,0,0],'#F4FBF8');rr(10,-152,362,9,5,'#4C82DA');
 const g=n>.3?'#DDF4ED':'#CFEFE7';rr(14,-136,298,58,8,'#05261F');
 [18,76,186,244].forEach((k,i)=>{rr(k,-132,54,50,5,g);if(i!==1){ci(k+27,-102,10,['#8b5a3f','','#d29a74','#5f3a2b'][i]);rr(k+13,-93,28,11,[8,8,0,0],['#1E5BB8','','#0C6B5B','#0C6B5B'][i])}});
 rr(134,-134,48,112,5,'#05261F');rr(137,-130,20,104,3,g);rr(159,-130,20,104,3,g);
 rr(318,-136,58,72,[4,24,4,4],g);ci(338,-98,10,'#c98c66');rr(326,-89,26,25,[8,8,0,0],'#08453A');
 rr(312,-164,62,22,5,'#05261F');c.fillStyle='#FFFFFF';c.font='800 16px Jakarta,sans-serif';c.textAlign='center';c.fillText('100',343,-147);
 box(0,-47,380,5,'#F4FBF8');c.fillStyle='#fff';c.font='800 24px Jakarta,sans-serif';c.fillText('100',250,-54);
 rr(368,-50,10,16,3,'#FFFFFF');rr(0,-52,6,18,3,'#8CDCC9');c.restore();
 for(const k of[78,300]){ci(x+k,y-18,29,'#143F88');ci(x+k,y-18,25,'#151b33');ci(x+k,y-18,12,'#cfd6e2');c.save();c.translate(x+k,y-18);c.rotate(cam/25);for(let i=0;i<5;i++){c.rotate(1.2566);ci(0,-7,2.2,'#4b5877')}c.restore()}
 const cx=x+190,cy=y-196;
 if(eff[1]>0){for(let i=0;i<3;i++){const u=still?.3+i*.3:(t/1800+i/3)%1;c.globalAlpha=eff[1]*(1-u);c.strokeStyle='#fff';c.lineWidth=5;c.beginPath();c.ellipse(cx,cy+6,30+u*150,(30+u*150)*.32,0,0,7);c.stroke()}c.globalAlpha=eff[1];ci(cx,cy-34,25,'#1E5BB8');poly('#1E5BB8',cx-22,cy-22,cx,cy+8,cx+22,cy-22);ci(cx,cy-34,10,'#fff');c.globalAlpha=1}
 if(eff[2]>0){c.save();c.globalAlpha=eff[2];c.translate(cx,cy-52);const a=still?0:Math.sin(t/70)*(.12+ringing*.35);c.rotate(a);ci(0,42,8,'#08453A');c.fillStyle='#1E5BB8';c.beginPath();c.moveTo(-32,36);c.quadraticCurveTo(-22,24,-22,4);c.arc(0,4,22,Math.PI,0);c.quadraticCurveTo(22,24,32,36);c.fill();c.rotate(-a);c.strokeStyle='#fff';c.lineWidth=6;c.lineCap='round';for(const s of[0,Math.PI])for(const r of[52,72]){c.beginPath();c.arc(0,10,r,s-.45,s+.45);c.stroke()}c.restore()}
}

let ringing=0;
function draw(u,t){
 const i=Math.min(N-2,Math.floor(u)),f=u-i,A=K[i],B=K[i+1],sky=[0,1,2].map(k=>mixA(A[k],B[k],f));n=A[3]+(B[3]-A[3])*f;memo={};
 const e=f*f*(3-2*f),cam=(i+e)*GAP,b0=Math.max(10,V*.5-190),bx=b0,eff=ps.map((_,k)=>Math.max(0,1-Math.abs(u-k)*3.2));
 c.setTransform(S,0,0,S,0,0);
 let g=c.createLinearGradient(0,0,0,640);g.addColorStop(0,css(sky[0]));g.addColorStop(i===1?.4:.2,css(mixA(sky[0],sky[1],.12)));g.addColorStop(1,css(sky[1]));box(0,0,V,900,g);
 if(n>.45){for(const[a,b,r]of stars){c.globalAlpha=(n-.45)*3*(still?.8:.55+.45*Math.sin(t/700+r*20));ci(a*V,b*900,1.2+r*1.8,'#fff')}c.globalAlpha=1}
 /* sol y luna */
 const d=.12+u/2.7,sx=V*(.12+.8*d),sy=600-Math.sin(Math.min(1,d)*Math.PI*.96)*165+Math.max(0,d-1)*900;
 c.globalAlpha=.25;ci(sx,sy,84,'#FFFFFF');c.globalAlpha=1;ci(sx,sy,54,css(mixA(hex('#FFFFFF'),hex('#DDF4ED'),Math.min(1,Math.max(0,u-2.6)))));
 /* nubes con trama de puntos */
 for(const k of clouds){const x=k.x-cam*.12-(still?0:t/260%200),col=q('#ffffff');if(x>-260&&x<V+260){c.save();c.translate(x,k.y);c.scale(k.s,k.s);c.globalAlpha=.9;ci(-46,0,26,col);ci(-10,-18,38,col);ci(36,-4,30,col);rr(-76,-2,146,28,14,col);for(let a=0;a<11;a++)for(let b=0;b<3;b++)ci(-70+a*14+(b%2)*7,30+b*9,4.4-b*1.3,col);c.restore()}}
 /* cerro */
 const ce=V*.62-cam*.1;c.fillStyle=css(mixA(mixA(hex('#3FC0A6'),sky[1],.4),NIGHT,n*.6));c.beginPath();c.moveTo(ce-420,BASE);c.quadraticCurveTo(ce-120,BASE-215,ce,BASE-218);c.quadraticCurveTo(ce+160,BASE-215,ce+460,BASE);c.fill();rr(ce-44,BASE-238,88,26,3,css(mixA(mixA(hex('#F4FBF8'),sky[1],.3),NIGHT,n*.6)));box(ce-7,BASE-262,14,26,css(mixA(mixA(hex('#F4FBF8'),sky[1],.3),NIGHT,n*.6)));
 const fc=css(mixA(mixA(hex('#3FC0A6'),sky[1],.5),NIGHT,n*.75));for(const k of far){const x=k.x-cam*.28+200;if(x<V&&x+k.w>0){box(x,BASE-k.h,k.w,k.h,fc);if(n>.3)for(let a=0;a<k.h-30;a+=26)if((a+k.w|0)%3)box(x+12+(a*7+k.w)%(k.w-22),BASE-k.h+14+a,6,9,'#DDF4ED')}}
 /* ciudad cercana */
 const cc=cam*.62;
 for(const k of near){const x=k.x-cc;if(x>V||x+k.w<0)continue;const y=BASE-k.h;box(x,y,k.w,k.h,q(k.c));c.fillStyle='rgba(5,38,31,.15)';c.fillRect(x+k.w*.78,y,k.w*.22,k.h);box(x-4,y-8,k.w+8,10,q('#F4FBF8'));
  const cols=Math.floor((k.w-20)/34);for(let r=0;r<Math.floor((k.h-80)/42);r++)for(let a=0;a<cols;a++){box(x+16+a*34,y+20+r*42,17,25,n>.3&&(k.s+r*5+a*3)%3?'#DDF4ED':q('#0C6B5B'));box(x+13+a*34,y+46+r*42,23,4,q('#F4FBF8'))}
  if(k.shop){box(x+10,BASE-46,k.w-20,46,n>.3?'#DDF4ED':q('#0C6B5B'));for(let a=0;a<k.w-20;a+=20)box(x+10+a,BASE-58,Math.min(20,k.w-20-a),16,q(a/20%2?'#ffffff':'#0C6B5B'))}else rr(x+k.w/2-14,BASE-54,28,54,[14,14,0,0],q('#08453A'))}
 for(const[x,F]of[[740,tower],[1490,obelisco]]){const X=x-cc+V*.68;if(X>-560&&X<V+500){c.save();c.translate(X,BASE);c.scale(.72,.72);c.translate(0,-BASE);F(0);c.restore()}}
 /* vereda */
 box(0,BASE,V,48,q('#DDF4ED'));for(let x=-(cam%64);x<V;x+=64)box(x,BASE,3,48,q('#8CDCC9'));
 for(const k of palms){const x=k.x-cam;if(x>-120&&x<V+120)k.x<950?palm(x,k.h,t):tree(x,k.h*.95)}
 for(let k=0;k<N;k++){const x=k*GAP-cam+b0+330;if(x>-220&&x<V+200)stop(x,k)}
 /* calle */
 box(0,BASE+48,V,8,q('#8CDCC9'));box(0,BASE+56,V,66,q('#08453A'));for(let x=-(cam%150);x<V;x+=150)box(x,BASE+106,74,5,q('#DDF4ED'));
 bus(bx,BASE+100,cam,t,eff);
 /* murete y agua */
 box(0,BASE+122,V,12,q('#8CDCC9'));box(0,BASE+134,V,8,q('#12987F'));box(0,BASE+142,V,60,css(sky[2]))}

/* ---------- El movimiento ---------- */
let cur = 0, live = false, paso = -1;
const meta = () => Math.max(0, Math.min(1, -seccion.getBoundingClientRect().top / recorrido())) * (N - 1);
function turno(u) {
  const s = Math.round(u);
  if (s === paso) return;
  paso = s;
  ps.forEach((p, i) => { p.classList.toggle('es-actual', i === s); p.classList.toggle('es-pasado', i < s); });
  escena.classList.toggle('es-noche', s > 1);
  [...paradas.children].forEach((b, i) => i === s ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
function cuadro(t) {
  const m = meta();
  cur = still || Math.abs(m - cur) < .0005 ? m : cur + (m - cur) * .12;
  ringing *= .985;
  draw(cur, t); turno(cur);
  if (live) requestAnimationFrame(cuadro);
}
cur = meta();
size(); turno(cur);
new ResizeObserver(size).observe(escena);
new IntersectionObserver((e) => {
  const seVe = e[e.length - 1].isIntersecting;
  if (seVe && !live) { live = true; cur = meta(); requestAnimationFrame(cuadro); } else live = seVe;
}).observe(escena);

/* ---------- «Probar el aviso»: igual que en la app, suena y vibra una parada antes y vibra al llegar ---------- */
const ficha = escena.querySelector('[data-timbre]'), titulo = ficha.querySelector('[data-timbre-titulo]');
const texto = ficha.querySelector('[data-timbre-texto]'), probar = ficha.querySelector('[data-timbre-probar]');
const decir = (a, b) => { titulo.textContent = a; texto.textContent = b; };
const vibrar = (patron) => {
  ficha.classList.remove('vibra'); void ficha.offsetWidth; ficha.classList.add('vibra');
  try { if (navigator.vibrate) navigator.vibrate(patron); } catch (e) { /* no todos los celulares dejan */ }
};
let ac;
const nota = (f, cuando) => {
  for (const [m, v] of [[1, .25], [2.76, .09]]) {
    const o = ac.createOscillator(), k = ac.createGain();
    o.frequency.value = f * m; k.gain.setValueAtTime(v, cuando); k.gain.exponentialRampToValueAtTime(.0001, cuando + 1.1);
    o.connect(k).connect(ac.destination); o.start(cuando); o.stop(cuando + 1.2);
  }
};
probar.hidden = false;
probar.addEventListener('click', () => {
  probar.disabled = true;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* sin sonido */ }
  decir('Faltan 2 paradas', 'Podés guardar el celular');
  setTimeout(() => {
    decir('¡Bajate en la próxima!', 'Tocá el timbre: la siguiente es la tuya');
    ficha.classList.add('suena'); ringing = 1; vibrar([600, 200, 600, 200, 600]);
    try { nota(988, ac.currentTime); nota(784, ac.currentTime + .35); } catch (e) { /* sin sonido */ }
  }, 1600);
  setTimeout(() => { decir('Bajate acá', 'Desde acá caminás 3 minutos'); vibrar([400, 200, 400]); }, 5200);
  setTimeout(() => {
    ficha.classList.remove('suena', 'vibra'); decir('Faltan 5 paradas', 'Podés guardar el celular'); probar.disabled = false;
  }, 8800);
});
})();
