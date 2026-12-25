'use strict';
/* WebGL2 sprite batcher + procedural atlas + bloom post chain */
const GFX=(()=>{
const AS=2048, atlas=document.createElement('canvas'); atlas.width=atlas.height=AS;
const g=atlas.getContext('2d'); const S={};
let px=2,py=2,row=0; const PX=4; // atlas pixels per world unit
function alloc(name,w,h,draw,scale=PX){
  const W=Math.ceil(w*scale),H=Math.ceil(h*scale);
  if(px+W+4>AS){px=2;py+=row+4;row=0}
  if(py+H>AS) console.warn('atlas full',name);
  g.save();g.beginPath();g.rect(px,py,W,H);g.clip();g.translate(px+W/2,py+H/2);g.scale(scale,scale);draw(g);g.restore();
  S[name]={u0:px/AS,v0:py/AS,u1:(px+W)/AS,v1:(py+H)/AS,w:W/scale,h:H/scale};
  px+=W+4;row=Math.max(row,H);
}
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const poly=(c,p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath()};
const mir=p=>{const o=p.slice();for(let i=p.length-2;i>=0;i-=2)o.push(-p[i],p[i+1]);return o};
const lg=(c,x0,y0,x1,y1,...st)=>{const q=c.createLinearGradient(x0,y0,x1,y1);st.forEach((s,i)=>q.addColorStop(i/(st.length-1),s));return q};
const rg=(c,x,y,r,st)=>{const q=c.createRadialGradient(x,y,0,x,y,r);st.forEach(([o,s])=>q.addColorStop(o,s));return q};
function hull(c,pts,light,mid,dark,edge){
  poly(c,pts);let mx=0;for(let i=0;i<pts.length;i+=2)mx=Math.max(mx,Math.abs(pts[i]));
  c.fillStyle=lg(c,-mx,-mx*.4,mx,mx*.4,dark,mid,light,mid,dark);c.fill();
  c.lineJoin='round';c.lineWidth=.9;c.strokeStyle=edge;c.stroke();
}
function panel(c,p,col,w=.5){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function both(c,fn){fn(1);c.save();c.scale(-1,1);fn(-1);c.restore()}
function light(c,x,y,r,col){c.fillStyle=rg(c,x,y,r*2.4,[[0,col],[.35,col.replace(/[\d.]+\)$/,'.55)')],[1,col.replace(/[\d.]+\)$/,'0)')]]);c.beginPath();c.arc(x,y,r*2.4,0,7);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(x,y,r*.45,0,7);c.fill()}
function canopy(c,y,w,h,col){c.beginPath();c.ellipse(0,y,w,h,0,0,7);c.fillStyle=lg(c,-w,y-h,w,y+h,'#fff',col,'#08101f');c.fill();c.lineWidth=.6;c.strokeStyle='rgba(8,12,24,.9)';c.stroke()}

function build(){
  alloc('white',8,8,c=>{c.fillStyle='#fff';c.fillRect(-4,-4,8,8)},1);
  alloc('glow',64,64,c=>{c.fillStyle=rg(c,0,0,32,[[0,'rgba(255,255,255,1)'],[.18,'rgba(255,255,255,.55)'],[.5,'rgba(255,255,255,.14)'],[1,'rgba(255,255,255,0)']]);c.fillRect(-32,-32,64,64)},2);
  alloc('dot',16,16,c=>{c.fillStyle=rg(c,0,0,8,[[0,'#fff'],[.55,'#fff'],[1,'rgba(255,255,255,0)']]);c.fillRect(-8,-8,16,16)});
  alloc('spark',40,6,c=>{c.scale(1,.15);c.fillStyle=rg(c,0,0,20,[[0,'#fff'],[.3,'rgba(255,255,255,.8)'],[1,'rgba(255,255,255,0)']]);c.fillRect(-20,-20,40,40)},3);
  alloc('ring',128,128,c=>{c.strokeStyle='#fff';for(const[w,a]of[[9,.07],[5,.18],[2,.9]]){c.globalAlpha=a;c.lineWidth=w;c.beginPath();c.arc(0,0,58,0,7);c.stroke()}},2);
  alloc('flame',16,44,c=>{c.translate(0,-22);c.fillStyle=rg(c,0,8,1,[[0,'#fff'],[1,'#fff']]);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(9,4,7,16,0,44);c.bezierCurveTo(-7,16,-9,4,0,0);c.fillStyle=lg(c,0,0,0,44,'rgba(255,255,255,1)','rgba(255,255,255,.55)','rgba(255,255,255,0)');c.fill()});
  alloc('shot',9,30,c=>{c.save();c.scale(.3,1);c.fillStyle=rg(c,0,0,15,[[0,'#fff'],[.5,'rgba(255,255,255,.7)'],[1,'rgba(255,255,255,0)']]);c.fillRect(-15,-15,30,30);c.restore();c.fillStyle='#fff';c.beginPath();c.ellipse(0,-2,1.4,9,0,0,7);c.fill()});
  alloc('orbHalo',24,24,c=>{c.fillStyle=rg(c,0,0,12,[[0,'#fff'],[.42,'#fff'],[.55,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);c.fillRect(-12,-12,24,24)});
  alloc('orbCore',24,24,c=>{c.fillStyle=rg(c,0,0,5.4,[[0,'#fff'],[.7,'#fff'],[1,'rgba(255,255,255,0)']]);c.fillRect(-12,-12,24,24)});
  alloc('needle',10,26,c=>{poly(c,[0,-13,4,2,0,13,-4,2]);c.fillStyle='#fff';c.fill()});
  alloc('shard',14,18,c=>{poly(c,[0,-8,6,0,0,8,-6,0]);c.fillStyle=lg(c,-6,-8,6,8,'#fff','#9ff','#3bd');c.fill();poly(c,[0,-8,0,8,-6,0]);c.fillStyle='rgba(255,255,255,.55)';c.fill()});
  alloc('heal',26,26,c=>{c.strokeStyle='#8fffb0';c.lineWidth=2;c.beginPath();c.arc(0,0,10,0,7);c.stroke();c.fillStyle='#fff';c.fillRect(-2,-6,4,12);c.fillRect(-6,-2,12,4)});
  alloc('charge',26,26,c=>{c.strokeStyle='#ffd45c';c.lineWidth=2;c.beginPath();c.arc(0,0,10,0,7);c.stroke();poly(c,[2,-7,-5,2,-.5,2,-2,7,5,-2,.5,-2]);c.fillStyle='#fff';c.fill()});
  alloc('missile',10,24,c=>{hull(c,mir([0,-11,2.6,-6,2.6,5,4.5,10]),'#fff','#b9c6d8','#4a5670','#1a2030');light(c,0,-6,1.2,'rgba(255,160,60,1)')});
  alloc('orbiter',20,20,c=>{hull(c,mir([0,-8,7,0,3,7]),'#f2f8ff','#8fa6c4','#2c3850','#7fdcff');light(c,0,0,2,'rgba(90,220,255,1)')});

  // --- player ships (nose up) ---
  alloc('p0',52,56,c=>{ // Vanguard
    both(c,()=>{hull(c,[3,-6,23,12,23,20,14,16,5,18],'#dfe9f8','#7f93b4','#27324c','#0b1020');
      panel(c,[9,2,17,13],'#ff8a3d',2);panel(c,[20,9,20,-3],'#c7d6ee',1.4);light(c,20,-3,.9,'rgba(255,90,70,1)')});
    hull(c,mir([0,-27,4,-18,7,-2,9,14,5,23]),'#ffffff','#b4c4de','#45557a','#0b1020');
    panel(c,[0,-25,0,-15],'#ff8a3d',1.6);both(c,()=>panel(c,[4,-4,5,16,2,21],'rgba(20,30,55,.6)'));canopy(c,-7,3.4,8,'#38c8ff')});
  alloc('p1',52,58,c=>{ // Wraith
    both(c,()=>{hull(c,[2,-10,9,2,25,22,10,12,5,20],'#c9b8ff','#6a55b8','#1e1746','#b79bff');panel(c,[8,5,21,19],'#e8ddff',.8)});
    hull(c,mir([0,-28,3,-14,6,6,3,23]),'#efeaff','#8d7ad6','#2a2160','#0c0820');canopy(c,-6,2.6,9,'#ff5fd0');light(c,0,14,1.4,'rgba(190,120,255,1)')});
  alloc('p2',60,56,c=>{ // Bulwark
    both(c,()=>{hull(c,[6,-10,18,-6,27,6,27,19,17,22,8,14],'#e8f0d8','#8c9c78','#2e3828','#0d120a');
      c.fillStyle='#222a20';c.fillRect(19,-18,4,16);c.fillStyle='#ffd45c';c.fillRect(19,-18,4,3);panel(c,[12,0,23,9,23,17],'#ffd45c',1.6)});
    hull(c,mir([0,-24,7,-18,11,-4,11,17,6,24]),'#fbfff0','#b9c6a4','#4c583c','#0d120a');canopy(c,-9,5,7,'#ffb13d');panel(c,[-7,6,7,6],'#38422c',1);panel(c,[-7,11,7,11],'#38422c',1)});

  // --- enemies (nose down) ---
  const foe=(n,w,h,fn)=>alloc(n,w,h,c=>{c.scale(1,-1);fn(c)});
  foe('drone',34,32,c=>{both(c,()=>{hull(c,[3,-4,15,-12,13,4,6,10,4,3],'#ff9aa8','#a8304e','#3a0c1e','#ff6b86')});
    hull(c,mir([0,-10,6,-4,5,8,0,13]),'#f0c4cc','#7e2d48','#2a0a18','#1a040c');light(c,0,3,2,'rgba(255,200,80,1)')});
  foe('dart',30,44,c=>{both(c,()=>hull(c,[2,-6,13,-18,6,2],'#ffc46b','#b85a12','#471c02','#ffb04a'));
    hull(c,mir([0,21,4,4,5,-14,2,-19]),'#ffe2b0','#c26a1c','#3c1a04','#140700');light(c,0,2,1.6,'rgba(255,240,140,1)')});
  foe('gunner',56,48,c=>{both(c,()=>{hull(c,[8,-12,26,-16,25,8,18,18,14,4,8,8],'#8fe8c4','#1f8a68','#052e24','#4dffc0');
      c.fillStyle='#04140f';c.fillRect(17,6,5,16);light(c,19.5,20,1.3,'rgba(120,255,190,1)')});
    hull(c,mir([0,-20,10,-14,12,4,6,15,0,18]),'#d6fff0','#3c9c7e','#08382c','#021510');light(c,0,0,3.6,'rgba(90,255,190,1)')});
  foe('spinner',52,52,c=>{for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);hull(c,[-5,8,0,25,11,17,7,6],'#e0a8ff','#7a2cc0','#25074a','#d27bff');c.restore()}
    c.beginPath();c.arc(0,0,12,0,7);c.fillStyle=rg(c,-4,-4,18,[[0,'#f6e2ff'],[.4,'#8a3fc8'],[1,'#1c0536']]);c.fill();c.strokeStyle='#e9b8ff';c.lineWidth=1;c.stroke();light(c,0,0,3.4,'rgba(255,100,240,1)')});
  foe('mine',34,34,c=>{for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);poly(c,[-2.5,8,0,16,2.5,8]);c.fillStyle='#d8b060';c.fill();c.restore()}
    c.beginPath();c.arc(0,0,10,0,7);c.fillStyle=rg(c,-3,-3,14,[[0,'#8d8478'],[1,'#17130f']]);c.fill();c.strokeStyle='#d8a848';c.lineWidth=1;c.stroke();light(c,0,0,3,'rgba(255,60,40,1)')});
  foe('sniper',44,52,c=>{both(c,()=>hull(c,[3,-16,20,-22,14,-4,17,12,8,-2,3,4],'#9fd4ff','#2465a8','#061e40','#63c2ff'));
    hull(c,mir([0,-22,5,-14,6,8,2.5,24]),'#e4f4ff','#3f7cbc','#0a2648','#03101f');light(c,0,18,2,'rgba(80,220,255,1)')});
  foe('weaver',46,34,c=>{both(c,()=>{hull(c,[4,-4,14,-14,22,-6,21,12,14,2,6,8],'#f4ff9c','#8a9c14','#2b3204','#dfff4a')});
    hull(c,mir([0,-10,7,-3,4,9,0,12]),'#fbffd8','#a4b430','#333c06','#151800');light(c,0,0,2.4,'rgba(230,255,90,1)')});
  foe('tank',80,72,c=>{both(c,()=>{hull(c,[14,-30,36,-22,38,14,26,28,16,20],'#c8ccd8','#646c82','#1a1e2c','#8a93ac');c.fillStyle='#0c0e16';c.fillRect(24,14,7,19);c.fillStyle='#ff5468';c.fillRect(24,30,7,3);panel(c,[20,-18,32,-12,32,8],'#ff5468',1.6)});
    hull(c,mir([0,-34,18,-26,20,8,10,26,0,30]),'#e6e9f2','#7b849c','#232838','#0a0c14');for(let y=-20;y<0;y+=6)panel(c,[-11,y,11,y],'#272d40',1.6);light(c,0,9,5,'rgba(255,70,90,1)')});
  foe('carrier',96,70,c=>{both(c,()=>{hull(c,[10,-30,30,-28,46,-6,44,16,30,30,24,12,12,18],'#ffb8e4','#97306f','#2e0822','#ff78cc');for(let i=0;i<4;i++)light(c,38-i*1,-12+i*7,1,'rgba(255,180,240,1)')});
    hull(c,mir([0,-32,13,-24,15,14,6,24,0,20]),'#f6d8ec','#7c4268','#260b1e','#120410');c.fillStyle='#14030f';c.fillRect(-7,-4,14,20);light(c,0,6,5,'rgba(255,90,200,1)')});
  // asteroids
  for(let k=0;k<3;k++)alloc('rock'+k,64,64,c=>{const pts=[];for(let i=0;i<14;i++){const a=i/14*6.283,r=21+rnd()*9;pts.push(Math.cos(a)*r,Math.sin(a)*r)}
    poly(c,pts);c.save();c.clip();c.fillStyle=rg(c,-10,-12,48,[[0,'#b8a594'],[.45,'#6d5a50'],[1,'#1e151a']]);c.fillRect(-32,-32,64,64);
    for(let i=0;i<90;i++){const x=rnd()*60-30,y=rnd()*60-30,r=rnd()*rnd()*7+.6;c.beginPath();c.arc(x,y,r,0,7);c.fillStyle='rgba(20,10,14,.28)';c.fill();c.beginPath();c.arc(x+r*.25,y+r*.3,r*.75,0,7);c.fillStyle='rgba(210,180,160,.13)';c.fill()}
    c.restore();poly(c,pts);c.lineWidth=1;c.strokeStyle='#140c10';c.stroke()},3);

  // --- bosses (facing down) ---
  const boss=(n,w,h,fn)=>alloc(n,w,h,c=>{c.scale(1,-1);fn(c)},3);
  const greeble=(c,n,w,h,a,b)=>{for(let i=0;i<n;i++){const x=rnd()*w,y=rnd()*h*2-h,s=2+rnd()*7;c.fillStyle=rnd()<.5?a:b;c.fillRect(x,y,s,s*.35);c.fillRect(-x-s,y,s,s*.35)}};
  boss('b0',190,130,c=>{both(c,()=>{hull(c,[20,-40,66,-52,92,-24,88,26,66,48,60,14,26,22],'#ffc0a0','#a84428','#2e0c06','#ff8a5c');
      c.fillStyle='#160604';c.fillRect(70,18,9,36);light(c,74.5,50,3,'rgba(255,150,60,1)');panel(c,[30,-30,76,-34,80,10,66,22],'#ffd0a0',1.4)});
    hull(c,mir([0,-60,28,-46,34,6,18,40,0,52]),'#f8e0d4','#90584a','#321812','#120604');greeble(c,40,26,40,'rgba(255,220,200,.35)','rgba(20,4,0,.5)');
    c.beginPath();c.arc(0,4,17,0,7);c.fillStyle='#1c0804';c.fill();c.strokeStyle='#ffb070';c.lineWidth=2;c.stroke();light(c,0,4,7,'rgba(255,110,40,1)')});
  boss('b1',190,160,c=>{for(let i=0;i<6;i++){c.save();c.rotate(i*Math.PI/3+.5236);hull(c,[-12,26,-26,62,0,76,26,62,12,26],'#d4ff9a','#4d8c2a','#10280a','#a6ff6a');light(c,0,60,4,'rgba(190,255,90,1)');c.restore()}
    c.beginPath();c.arc(0,0,40,0,7);c.fillStyle=rg(c,-12,-14,55,[[0,'#e8ffcc'],[.35,'#5a8a34'],[1,'#0c1e06']]);c.fill();c.strokeStyle='#c8ff8a';c.lineWidth=2;c.stroke();
    for(let i=0;i<12;i++){const a=i/12*6.283;light(c,Math.cos(a)*29,Math.sin(a)*29,1.6,'rgba(220,255,120,1)')}light(c,0,0,11,'rgba(160,255,60,1)')});
  boss('b2',170,170,c=>{both(c,()=>{hull(c,[12,-50,44,-76,80,-60,52,-32,70,30,48,20,36,58,24,8],'#a8dcff','#2a6cb0','#061c3c','#6cc8ff');panel(c,[24,-40,60,-58],'#d8f0ff',1.6);light(c,68,26,3,'rgba(90,210,255,1)')});
    hull(c,mir([0,-70,20,-44,18,20,9,56,3,80]),'#f0faff','#5890c8','#102c50','#04101f');greeble(c,26,14,44,'rgba(220,245,255,.4)','rgba(0,10,30,.55)');c.fillStyle='#021020';c.fillRect(-4,30,8,46);light(c,0,70,5,'rgba(80,230,255,1)');light(c,0,-6,8,'rgba(80,190,255,1)')});
  boss('b3',120,120,c=>{both(c,()=>{hull(c,[14,-34,46,-46,56,-6,40,40,30,10,16,16],'#f0b0ff','#8028b8','#22043c','#e070ff');light(c,44,-6,3,'rgba(255,110,230,1)')});
    hull(c,mir([0,-48,20,-30,24,12,10,42,0,50]),'#fbe8ff','#7c4c9c','#24103a','#0e0418');greeble(c,20,18,30,'rgba(255,220,255,.35)','rgba(20,0,30,.55)');c.beginPath();c.arc(0,4,12,0,7);c.fillStyle='#170424';c.fill();light(c,0,4,7,'rgba(255,70,220,1)')});
  boss('b4',260,190,c=>{both(c,()=>{hull(c,[30,-30,84,-84,128,-50,100,-36,126,12,104,58,88,16,70,34,56,70,34,20],'#e8c27a','#8a6424','#22170a','#ffcf6a');
      panel(c,[44,-24,88,-66,112,-48],'#fff0c0',1.8);for(const[x,y]of[[106,50],[62,62],[118,0]]){light(c,x,y,3.4,'rgba(255,190,60,1)')}});
    hull(c,mir([0,-88,34,-66,46,-4,34,46,14,64,8,90,0,78]),'#fff0d0','#8c7248','#2a200e','#100a02');greeble(c,90,40,60,'rgba(255,240,200,.35)','rgba(20,10,0,.55)');
    for(const y of[-44,-14]){c.beginPath();c.arc(0,y,11,0,7);c.fillStyle='#1a0e00';c.fill();light(c,0,y,6,'rgba(255,80,60,1)')}c.beginPath();c.arc(0,30,22,0,7);c.fillStyle='#160a00';c.fill();c.strokeStyle='#ffd880';c.lineWidth=2.5;c.stroke();light(c,0,30,11,'rgba(255,200,60,1)')});

  alloc('planet',300,300,c=>{c.save();c.beginPath();c.arc(0,0,140,0,7);c.clip();c.fillStyle='#777';c.fillRect(-150,-150,300,300);
    for(let i=0;i<34;i++){const y=-140+rnd()*280;c.fillStyle=rnd()<.5?'rgba(255,255,255,.13)':'rgba(0,0,0,.16)';c.beginPath();c.ellipse(rnd()*60-30,y,190,3+rnd()*13,.18,0,7);c.fill()}
    for(let i=0;i<260;i++){const x=rnd()*280-140,y=rnd()*280-140,r=1+rnd()*rnd()*12;c.fillStyle=rnd()<.5?'rgba(255,255,255,.08)':'rgba(0,0,0,.11)';c.beginPath();c.ellipse(x,y,r*1.8,r*.7,.18,0,7);c.fill()}
    c.fillStyle=rg(c,-75,-85,270,[[0,'rgba(255,255,255,.35)'],[.35,'rgba(0,0,0,0)'],[.66,'rgba(0,0,0,.72)'],[1,'rgba(0,0,0,.95)']]);c.fillRect(-150,-150,300,300);c.restore();
    c.lineWidth=2.5;c.strokeStyle=lg(c,-100,-100,60,60,'rgba(255,255,255,.95)','rgba(255,255,255,.25)','rgba(255,255,255,0)');c.beginPath();c.arc(0,0,139,0,7);c.stroke()},1);
  // glyphs
  for(const ch of '0123456789x+')alloc('c'+ch,14,20,c=>{c.font='800 18px Oxanium, system-ui';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='rgba(0,0,0,.7)';c.strokeText(ch,0,1);c.fillStyle='#fff';c.fillText(ch,0,1)});
}

/* ---------- WebGL ---------- */
let gl,cv,prog,progBG,progDown,progUp,progPost,vao,vbo,tex,planetTex;
const MAX=9000,STR=8,data=new Float32Array(MAX*6*STR/1);let n=0;
let fScene,fBG,bl=[];let W=0,H=0,view={w:420,h:760,ox:0};
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
function mk(v,f){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));
  ['aP','aT','aC','aM'].forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const u={};const cnt=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<cnt;i++){const nm=gl.getActiveUniform(p,i).name.replace('[0]','');u[nm]=gl.getUniformLocation(p,nm)}return{p,u}}
const FSQ=`#version 300 es
out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const HEAD='#version 300 es\nprecision highp float;in vec2 v;out vec4 o;\n';
function fbo(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}}
function mkTex(src){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function init(canvas){
  cv=canvas;gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)return false;
  build();setup();return true;
}
function setup(){
  prog=mk(`#version 300 es
in vec2 aP;in vec2 aT;in vec4 aC;in vec2 aM;uniform vec2 uV;uniform vec2 uO;out vec2 t;out vec4 c;out vec2 m;
void main(){t=aT;c=aC;m=aM;vec2 p=(aP+uO)/uV*2.-1.;gl_Position=vec4(p.x,-p.y,0,1);}`,
  `#version 300 es
precision mediump float;in vec2 t;in vec4 c;in vec2 m;uniform sampler2D s;out vec4 o;
void main(){vec4 x=texture(s,t,-.4);x.rgb=mix(x.rgb,vec3(x.a),m.y);o=vec4(x.rgb*c.rgb*c.a,x.a*c.a*(1.-m.x));}`);
  progBG=mk(FSQ,HEAD+`uniform float uT,uAsp,uDim;uniform vec3 cA,cB,cC;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return r;}
void main(){vec2 p=vec2(v.x*uAsp,v.y)*2.2;p.y+=uT*.045;
 vec2 q=vec2(fbm(p+vec2(0,uT*.01)),fbm(p+vec2(5.2,1.3)));float f=fbm(p+2.2*q);float g=fbm(p*.6-q+9.);
 vec3 col=cA+cB*1.55*pow(smoothstep(.28,.88,f),1.6)+cC*1.35*pow(smoothstep(.42,.92,g),2.)+cB*.5*pow(smoothstep(.62,.95,f),3.);
 col*=1.-.55*smoothstep(.45,.75,fbm(p*1.7+q*3.+3.))*smoothstep(.3,.7,f);
 o=vec4(col*uDim,1);}`);
  progDown=mk(FSQ,HEAD+`uniform sampler2D s;uniform vec2 d;uniform float th;void main(){
 vec3 c=(texture(s,v+d*vec2(-1,-1)).rgb+texture(s,v+d*vec2(1,-1)).rgb+texture(s,v+d*vec2(-1,1)).rgb+texture(s,v+d).rgb)*.25;
 float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.35,l);o=vec4(c,1);}`);
  progUp=mk(FSQ,HEAD+`uniform sampler2D s;uniform vec2 d;void main(){vec3 c=vec3(0);float W[3]=float[](.25,.5,.25);
 for(int i=0;i<3;i++)for(int j=0;j<3;j++)c+=texture(s,v+d*vec2(i-1,j-1)*1.5).rgb*W[i]*W[j];o=vec4(c,1);}`);
  progPost=mk(FSQ,HEAD+`uniform sampler2D s,b1,b2,b3;uniform vec4 w[4];uniform float uAsp,uAb,uFlash,uT;
void main(){vec2 uv=v;for(int i=0;i<4;i++){if(w[i].w<=0.)continue;vec2 d=uv-w[i].xy;d.x*=uAsp;float r=length(d);float k=(r-w[i].z)*22.;
  uv-=(d/max(r,.001))*exp(-k*k)*w[i].w*vec2(1./uAsp,1.);}
 vec2 c=uv-.5;float ab=uAb*.012+.0012*dot(c,c)*4.;
 vec3 col=vec3(texture(s,uv+c*ab).r,texture(s,uv).g,texture(s,uv-c*ab).b);
 vec3 bloom=texture(b1,uv).rgb*.5+texture(b2,uv).rgb*.5+texture(b3,uv).rgb*.6;
 col+=bloom;col=mix(col,1.-exp(-col*1.6),smoothstep(.7,1.3,max(col.r,max(col.g,col.b))));
 col*=1.-.42*pow(length(c*vec2(1.,.9))*1.25,2.6);col+=uFlash;
 col+=(fract(sin(dot(v*vec2(913.1,71.7)+uT,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;o=vec4(col,1);}`);
  tex=mkTex(atlas);
  vao=gl.createVertexArray();gl.bindVertexArray(vao);vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  [[2,0],[2,2],[4,4],[2,8]].forEach(([s,off],i)=>{});
  const st=10*4;[[0,2,0],[1,2,2],[2,4,4],[3,2,8]].forEach(([i,s,off])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,gl.FLOAT,false,st,off*4)});
  gl.bindVertexArray(null);W=0;
}
const V=10,buf=new Float32Array(MAX*6*V);
function resize(cw,ch,dpr){
  const w=Math.round(cw*dpr),h=Math.round(ch*dpr);if(w===W&&h===H)return;W=cv.width=w;H=cv.height=h;
  for(const f of[fScene,fBG,...bl.flat()])if(f){gl.deleteTexture(f.t);gl.deleteFramebuffer(f.f)}
  fScene=fbo(w,h);fBG=fbo(Math.max(2,w>>2),Math.max(2,h>>2));bl=[2,3,4].map(i=>[fbo(Math.max(2,w>>i),Math.max(2,h>>i)),fbo(Math.max(2,w>>i),Math.max(2,h>>i))]);
}
/* sprite: centre x,y; scale sx,sy; rot; colour; add 0..1; flash 0..1 */
function spr(name,x,y,sx=1,sy=sx,rot=0,r=1,g_=1,b=1,a=1,add=0,fl=0){
  if(n>=MAX)flush();const s=S[name];const hw=s.w*sx/2,hh=s.h*sy/2;let c=1,sn=0;if(rot){c=Math.cos(rot);sn=Math.sin(rot)}
  const ax=hw*c,ay=hw*sn,bx=-hh*sn,by=hh*c;let o=n*6*V;
  const put=(X,Y,u,v)=>{buf[o]=X;buf[o+1]=Y;buf[o+2]=u;buf[o+3]=v;buf[o+4]=r;buf[o+5]=g_;buf[o+6]=b;buf[o+7]=a;buf[o+8]=add;buf[o+9]=fl;o+=V};
  put(x-ax-bx,y-ay-by,s.u0,s.v0);put(x+ax-bx,y+ay-by,s.u1,s.v0);put(x+ax+bx,y+ay+by,s.u1,s.v1);
  put(x-ax-bx,y-ay-by,s.u0,s.v0);put(x+ax+bx,y+ay+by,s.u1,s.v1);put(x-ax+bx,y-ay+by,s.u0,s.v1);n++;
}
const glow=(x,y,d,col,a=1)=>spr('glow',x,y,d/64,d/64,0,col[0],col[1],col[2],a,1);
const rect=(x,y,w,h,col,a,add=0)=>spr('white',x,y,w/8,h/8,0,col[0],col[1],col[2],a,add);
function flush(){if(!n)return;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferSubData(gl.ARRAY_BUFFER,0,buf,0,n*6*V);gl.drawArrays(gl.TRIANGLES,0,n*6);n=0}
function full(){gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
function target(f){gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);gl.viewport(0,0,f?f.w:W,f?f.h:H)}
function bindT(u,t,i){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u,i)}
function begin(t,pal,dim,shake){
  gl.disable(gl.BLEND);target(fBG);gl.useProgram(progBG.p);const u=progBG.u;gl.uniform1f(u.uT,t);gl.uniform1f(u.uAsp,W/H);gl.uniform1f(u.uDim,dim);
  gl.uniform3fv(u.cA,pal[0]);gl.uniform3fv(u.cB,pal[1]);gl.uniform3fv(u.cC,pal[2]);full();
  target(fScene);gl.useProgram(progDown.p);bindT(progDown.u.s,fBG.t,0);gl.uniform2f(progDown.u.d,0,0);gl.uniform1f(progDown.u.th,-1);full();
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog.p);bindT(prog.u.s,tex,0);
  gl.uniform2f(prog.u.uV,view.w,view.h);gl.uniform2f(prog.u.uO,view.ox+shake[0],shake[1]);n=0;
}
/* planet is its own texture-free trick: drawn straight into an atlas-independent quad */
function end(fx){
  flush();gl.disable(gl.BLEND);
  let src=fScene;
  for(let i=0;i<3;i++){const[a,b]=bl[i];target(a);gl.useProgram(progDown.p);bindT(progDown.u.s,src.t,0);gl.uniform2f(progDown.u.d,.5/a.w,.5/a.h);gl.uniform1f(progDown.u.th,i?-1:.68);full();
    target(b);gl.useProgram(progUp.p);bindT(progUp.u.s,a.t,0);gl.uniform2f(progUp.u.d,1/a.w,1/a.h);full();src=b}
  target(null);const p=progPost;gl.useProgram(p.p);bindT(p.u.s,fScene.t,0);bindT(p.u.b1,bl[0][1].t,1);bindT(p.u.b2,bl[1][1].t,2);bindT(p.u.b3,bl[2][1].t,3);
  const w=new Float32Array(16);fx.waves.slice(-4).forEach((q,i)=>{w.set([(q.x+view.ox)/view.w,1-q.y/view.h,q.r/view.h,q.s],i*4)});
  gl.uniform4fv(p.u.w,w);gl.uniform1f(p.u.uAsp,W/H);gl.uniform1f(p.u.uAb,fx.ab);gl.uniform1f(p.u.uFlash,fx.flash);gl.uniform1f(p.u.uT,fx.t%10);full();gl.activeTexture(gl.TEXTURE0);
}
return{init,setup,resize,begin,end,spr,glow,rect,flush,view,S};
})();
