'use strict';
(()=>{
const $=id=>document.getElementById(id),cv=$('cv');
const TAU=Math.PI*2,rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,pick=a=>a[Math.random()*a.length|0];
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem('emberline.'+k));return v??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem('emberline.'+k,JSON.stringify(v))}catch{}};
const opt=Object.assign({sound:true,easy:false,sens:1.25,ship:0},load('opt',{}));
const rec=Object.assign({score:0,sector:1,bosses:0},load('rec',{}));
let W=420,H=760,cssScale=1;

const SECTORS=[
 {name:'Cinder Reach',pal:[hex(0x0a0716),hex(0x5b1c3a),hex(0x123a5c)],boss:'Warden',types:['drone','dart','gunner','rock'],key:45,star:hex(0xffd9c8)},
 {name:'Verdant Hive',pal:[hex(0x03100f),hex(0x135244),hex(0x3a4a0e)],boss:'Broodmother',types:['drone','weaver','gunner','spinner','mine'],key:43,star:hex(0xd4ffe0)},
 {name:'Glass Ocean',pal:[hex(0x020b1c),hex(0x0e4a7a),hex(0x2a1a62)],boss:'Lancer',types:['dart','sniper','weaver','gunner','rock'],key:47,star:hex(0xd0e8ff)},
 {name:'Violet Maw',pal:[hex(0x0d0418),hex(0x4a1470),hex(0x6a1030)],boss:'The Twins',types:['drone','spinner','carrier','mine','sniper','dart'],key:41,star:hex(0xf0d4ff)},
 {name:'The Emberline',pal:[hex(0x100803),hex(0x7a3608),hex(0x4a0c14)],boss:'Leviathan',types:['dart','spinner','tank','sniper','carrier','weaver','gunner'],key:38,star:hex(0xffe8b0)}];
const SHIPS=[
 {name:'Vanguard',desc:'Balanced. 5 hull. Twin cannons.',hp:5,spd:1,r:5,up:{},col:hex(0x55d4ff)},
 {name:'Wraith',desc:'Tiny hitbox, nimble, fast Nova from grazing. 4 hull.',hp:4,spd:1.15,r:3.4,up:{graze:1,crit:1},col:hex(0xc08cff),lock:1},
 {name:'Bulwark',desc:'7 hull and seeker missiles. Bigger target.',hp:7,spd:.92,r:6.5,up:{missile:1},col:hex(0xffc050),lock:3}];
const UPS={
 spread:{n:'Spread Array',d:'One more cannon stream.',max:4},
 rate:{n:'Overclock',d:'Fire 15% faster.',max:5},
 dmg:{n:'Hot Rounds',d:'Cannon damage up 25%.',max:5},
 pierce:{n:'Piercing Bolts',d:'Shots pass through one more target.',max:3},
 missile:{n:'Seekers',d:'Launch homing missiles.',max:4},
 orbit:{n:'Wing Drones',d:'Orbiting drone that shoots and soaks bullets.',max:3},
 side:{n:'Flank Guns',d:'Angled cannons cover your sides.',max:3},
 chain:{n:'Arc Coil',d:'Hits can jump lightning to nearby enemies.',max:3},
 crit:{n:'Weak Points',d:'+12% chance to deal triple damage.',max:3},
 nova:{n:'Nova Core',d:'Nova charges faster and hits harder.',max:3},
 graze:{n:'Daredevil',d:'Wider graze zone, more charge per graze.',max:3},
 magnet:{n:'Tractor Field',d:'Pull shards from much farther.',max:3},
 shield:{n:'Barrier',d:'A shield that blocks one hit, then recharges.',max:3},
 hull:{n:'Armor Plate',d:'+1 hull and repair 2.',max:4},
 lance:{n:'Rail Lance',d:'FUSION. A huge beam fires ahead every few seconds.',max:1,need:{pierce:2,dmg:2}},
 swarm:{n:'Hornet Swarm',d:'FUSION. Drones fire their own seekers.',max:1,need:{missile:2,orbit:2}},
 storm:{n:'Tempest',d:'FUSION. Nova leaves a lightning storm behind.',max:1,need:{chain:2,nova:2}},
};

const later=[];let ck=null,state='title',P,G,shots,eb,en,parts,drops,pops,lasers,arcs,stars=[],t=0,fx={waves:[],ab:0,flash:0,t:0},shake=0,hitstop=0,slow=0;
const up=k=>P.up[k]||0;

/* ---------- run setup ---------- */
function clearWorld(){later.length=0;shots=[];eb=[];en=[];parts=[];drops=[];pops=[];lasers=[];arcs=[];fx.waves=[];shake=hitstop=slow=0;fx.ab=fx.flash=0}
function newRun(snap){
  clearWorld();const s=SHIPS[opt.ship];
  P={ship:opt.ship,x:W/2,y:H*.78,tx:W/2,ty:H*.78,bank:0,hp:s.hp+(opt.easy?2:0),max:s.hp+(opt.easy?2:0),inv:2,up:{...s.up},nova:50,cd:0,mcd:1,lcd:3,shield:0,scd:0,dead:false};
  G={sector:1,loop:0,score:0,lvl:1,xp:0,mult:1,chain:0,chainT:0,kills:0,grazes:0,pending:0};
  if(snap){Object.assign(G,snap.G);Object.assign(P,snap.P);P.x=P.tx=W/2;P.y=P.ty=H*.78;P.inv=2;P.dead=false;P.shield=0}
  startSector();
}
function startSector(){
  const s=SECTORS[G.sector-1];
  G.wave=0;G.waveT=2.2;G.phase='waves';G.phaseT=0;G.waves=9+Math.min(G.sector,4);
  SFX.mood.root=s.key;SFX.mood.hot=0;
  banner(`Sector ${G.sector}${G.loop?' · Loop '+(G.loop+1):''}`,s.name);
  G.pending=0;G.reroll=1;ck=JSON.stringify({G:{...G,wavefront:null,storm:0},P:{up:P.up,hp:P.hp,max:P.max,nova:P.nova,ship:P.ship}});if(G.sector+G.loop*5>1)save('run',JSON.parse(ck));
}
function banner(a,b,warn){const el=$('banner');el.querySelector('small').textContent=a;el.querySelector('b').textContent=b;el.className='';void el.offsetWidth;el.className=warn?'show warn':'show'}

/* ---------- effects ---------- */
function part(x,y,vx,vy,life,size,col,type=0,drag=2){if(parts.length<1400)parts.push({x,y,vx,vy,life,max:life,size,col,type,drag,rot:rand(TAU)})}
function burst(x,y,col,count,spd,size=1){
  for(let i=0;i<count;i++){const a=rand(TAU),v=rand(.25,1)*spd;part(x,y,Math.cos(a)*v,Math.sin(a)*v,rand(.25,.7),rand(.5,1.1)*size,col,1,2.6)}
}
function explode(x,y,col,s=1){
  part(x,y,0,0,.16,110*s,[1,.95,.85],0);part(x,y,0,0,.4,80*s,col,0);
  part(x,y,0,0,.38,46*s,col,2);
  for(let i=0;i<7*s;i++){const a=rand(TAU),v=rand(20,90)*s;part(x+rand(-8,8)*s,y+rand(-8,8)*s,Math.cos(a)*v,Math.sin(a)*v,rand(.3,.8),rand(18,40)*s,i%2?col:[1,.55,.15],0,3)}
  burst(x,y,col,12*s|0,240*s,1);burst(x,y,[1,.9,.6],6*s|0,330*s,.8);
  for(let i=0;i<4*s;i++){const a=rand(TAU),v=rand(30,160);part(x,y,Math.cos(a)*v,Math.sin(a)*v,rand(.5,1.1),rand(.12,.26)*s,[.45,.4,.42],3,1)}
}
const ripple=(x,y,s=.03,spd=700,life=.6)=>fx.waves.push({x,y,r:0,s,s0:s,spd,age:0,life});
const pop=(x,y,txt,col=[1,1,1],s=1)=>{if(pops.length<50)pops.push({x,y,txt,col,s,age:0})};

/* ---------- enemies ---------- */
const DEF={ // hp, radius, score, xp, colour
 drone:[20,13,50,1,hex(0xff5470)], dart:[30,13,80,1,hex(0xffa23c)], gunner:[95,22,200,3,hex(0x44ffb0)],
 spinner:[140,22,260,4,hex(0xc66cff)], mine:[40,13,90,2,hex(0xffc040)], sniper:[90,19,240,3,hex(0x50c8ff)],
 weaver:[55,17,130,2,hex(0xd8ff40)], tank:[420,34,700,9,hex(0xff5468)], carrier:[480,40,900,11,hex(0xff70c8)],
 rock:[110,27,120,3,hex(0xc09880)], rocklet:[34,14,50,1,hex(0xc09880)],
 b0:[6200,58,8000,30,hex(0xff7a40)], b1:[11500,62,12000,36,hex(0x9cff50)], b2:[9800,56,16000,40,hex(0x58c4ff)], b3:[10500,40,10000,22,hex(0xe468ff)], b4:[36000,80,40000,60,hex(0xffc050)]};
const hpScale=()=>(1+(G.sector-1)*.38)*(1+G.loop*.8)*(opt.easy?.85:1);
const bspd=()=>(1+(G.sector-1)*.07+G.loop*.2)*(opt.easy?.78:1);
const rate=()=>(1-(G.sector-1)*.09-Math.min(G.loop,2)*.1)*(opt.easy?1.35:1);
function spawn(type,x,y,o={}){
  const d=DEF[type],boss=type[0]==='b';
  const e=Object.assign({type,x,y,vx:0,vy:0,hp:d[0]*(boss?(1+G.loop*.8)*(opt.easy?.8:1):hpScale()),r:d[1],col:d[4],age:0,fl:0,cd:rand(.8,1.8),rot:0,boss,dead:false,n:0},o);
  e.max=e.hp;en.push(e);return e;
}
function bullet(x,y,a,v,kind=0){if(eb.length<600){v*=bspd();eb.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,kind,r:kind===1?7:kind===2?3.5:4.2,age:0,grazed:false})}}
const aim=(x,y)=>Math.atan2(P.y-y,P.x-x);
const fan=(x,y,a,count,spread,v,k=0)=>{for(let i=0;i<count;i++)bullet(x,y,a+(i-(count-1)/2)*spread,v,k)};
const ring=(x,y,count,v,off=0,k=0)=>{for(let i=0;i<count;i++)bullet(x,y,off+i/count*TAU,v,k)};

function think(e,dt){
  e.age+=dt;e.cd-=dt*(e.elite?1.45:1);e.fl=Math.max(0,e.fl-dt*8);
  const on=e.y>20&&e.y<H*.62&&e.x>0&&e.x<W;
  switch(e.type){
  case'drone':{ if(e.swoop){e.x+=e.vx*dt;e.y+=Math.cos(e.age*1.7)*90*dt+25*dt}else{e.y+=e.vy*dt;e.x+=Math.sin(e.age*2.4+e.ph)*e.amp*dt}
    if(on&&e.cd<0){e.cd=rand(2.6,5)*rate();if(G.sector>1||Math.random()<.7)bullet(e.x,e.y+8,aim(e.x,e.y),150,2)} break}
  case'dart':{ if(e.n===0){e.y+=(e.stop-e.y)*dt*3+10*dt;e.rot=aim(e.x,e.y)-Math.PI/2;if(e.age>1.3){e.n=1;const a=aim(e.x,e.y);e.vx=Math.cos(a)*90;e.vy=Math.sin(a)*90}}
      else{const k=1+dt*2.6;e.vx*=k;e.vy*=k;const s=Math.hypot(e.vx,e.vy);if(s>520){e.vx*=520/s;e.vy*=520/s}e.x+=e.vx*dt;e.y+=e.vy*dt;part(e.x-e.vx*.03,e.y-e.vy*.03,0,0,.25,22,e.col)} break}
  case'gunner':{ e.y+=(e.y<e.stop?95:e.age>11?70:0)*dt;e.x+=Math.sin(e.age*.9)*30*dt;
    if(on&&e.cd<0){e.cd=2.1*rate();fan(e.x,e.y+18,aim(e.x,e.y),G.sector>2?5:3,.2,165)} break}
  case'spinner':{ e.y+=(e.y<e.stop?80:e.age>12?60:0)*dt;e.rot+=dt*1.6;
    if(on&&e.cd<0){e.cd=.22*rate();e.n++;const arms=G.sector>3?4:3;if(e.n%14<9)ring(e.x,e.y,arms,120,e.rot,0)} break}
  case'mine':{ e.y+=62*dt;e.rot+=dt;const d=Math.hypot(P.x-e.x,P.y-e.y);if(d<150){e.x+=(P.x-e.x)/d*35*dt}
    if(d<62&&!e.fuse)e.fuse=.55;if(e.fuse){e.fuse-=dt;e.fl=(e.fuse*14%1)>.5?1:0;if(e.fuse<=0){ring(e.x,e.y,10,140,rand(1),1);explode(e.x,e.y,e.col,.8);e.dead=true}} break}
  case'sniper':{ e.y+=(e.y<e.stop?110:e.age>12?80:0)*dt;
    if(!e.lock)e.rot=aim(e.x,e.y)-Math.PI/2;
    if(on&&e.cd<0){e.cd=3.2*rate();e.lock={a:aim(e.x,e.y),t:.85}}
    if(e.lock){e.lock.t-=dt;if(e.lock.t<0){for(let i=0;i<5;i++)bullet(e.x,e.y,e.lock.a,330+i*28,2);e.lock=null}} break}
  case'weaver':{ e.y+=78*dt;e.x=e.bx+Math.sin(e.age*2.2+e.ph)*95;e.rot=Math.cos(e.age*2.2+e.ph)*-.4;
    if(on&&e.cd<0){e.cd=1.1*rate();bullet(e.x,e.y+8,Math.PI/2,140,0);if(G.sector>2){bullet(e.x,e.y,Math.PI/2+.7,110);bullet(e.x,e.y,Math.PI/2-.7,110)}} break}
  case'tank':{ e.y+=(e.y<e.stop?60:e.age>16?45:0)*dt;
    if(on&&e.cd<0){e.n++;e.cd=1.5*rate();if(e.n%3===0)ring(e.x,e.y+10,18,105,e.n*.17,1);else{fan(e.x-24,e.y+28,Math.PI/2,3,.14,190,2);fan(e.x+24,e.y+28,Math.PI/2,3,.14,190,2)}} break}
  case'carrier':{ e.y+=(e.y<e.stop?55:e.age>18?40:0)*dt;e.x+=Math.sin(e.age*.6)*40*dt;
    if(on&&e.cd<0){e.cd=2.4*rate();e.n++;for(const s of[-1,1])spawn('drone',e.x+s*20,e.y+10,{vy:100,ph:s>0?0:3.14,amp:s*90});if(e.n%2)fan(e.x,e.y+20,aim(e.x,e.y),5,.26,130,1)} break}
  case'rock':case'rocklet':{ e.x+=e.vx*dt;e.y+=e.vy*dt;e.rot+=e.spin*dt;if((e.x<e.r&&e.vx<0)||(e.x>W-e.r&&e.vx>0))e.vx*=-1; break}
  default: bossThink(e,dt);
  }
  if(!e.boss&&(e.y>H+80||(e.age>3&&(e.x<-90||e.x>W+90||e.y<-90))))e.dead=true;
}

function bossThink(e,dt){
  const f=e.hp/e.max,ph=f>.66?0:f>.33?1:2,i=+e.type[1];
  if(e.y<e.stop-2){e.y+=(e.stop-e.y)*dt*1.1+12*dt;return}
  if(ph!==e.lastPh){if(e.lastPh!==undefined){clearBullets();ripple(e.x,e.y,.05);shake=10;SFX.play('big');e.cd=1.4;e.n=0}e.lastPh=ph}
  e.t2=(e.t2||0)+dt;
  const fire=e.cd<0;if(fire)e.n++;
  const sway=(amp,sp)=>{const tx=W/2+Math.sin(e.t2*sp)*amp;e.x+=(tx-e.x)*dt*1.5};
  if(i===0){ sway(W*.28,.55);
    if(fire){const c=e.n%14;
      if(c<6){e.cd=.55*rate();fan(e.x-72,e.y+40,aim(e.x-72,e.y+40),3,.17,180);if(ph)fan(e.x+72,e.y+40,aim(e.x+72,e.y+40),3,.17,180)}
      else if(c<9){e.cd=.7*rate();ring(e.x,e.y,18+ph*3,115,e.n*.13,1)}
      else if(ph===2){e.cd=.13;ring(e.x,e.y,4,140,e.n*.29)}
      else{e.cd=.5;fan(e.x,e.y+40,Math.PI/2,5+ph*2,.19,150,2)}}}
  if(i===1){ sway(W*.18,.4);e.rot+=dt*(.25+ph*.2);
    if(fire){const c=e.n%40;
      if(c<22){e.cd=.16*rate();const a=e.t2*(1.3+ph*.2);ring(e.x,e.y,2,125,a);if(ph)ring(e.x,e.y,2,125,-a)}
      else if(c===24||c===30){e.cd=.4;const gap=aim(e.x,e.y);for(let k=0;k<34;k++){const a=k/34*TAU;if(Math.abs(Math.atan2(Math.sin(a-gap),Math.cos(a-gap)))>.3)bullet(e.x,e.y,a,108,1)}}
      else if(c===34){e.cd=.6;for(let k=0;k<3+ph;k++)spawn('drone',e.x+(k-1.5)*30,e.y+30,{vy:85,ph:k*2,amp:70})}
      else e.cd=.2}}
  if(i===2){ 
    if(e.dash){e.dash-=dt;sway(W*.4,2.3)}else sway(W*.25,.5);
    if(fire){const c=e.n%12;
      if(c===0||c===3||(ph===2&&c===6)){e.cd=.75*rate();lasers.push({x:clamp(P.x,30,W-30),w:44,warn:.9,on:.55,src:e})
        ;if(ph){const off=Math.random()<.5?-1:1;lasers.push({x:clamp(P.x+off*130,20,W-20),w:30,warn:1.1,on:.45,src:e})}}
      else if(c<8){e.cd=.34*rate();fan(e.x-40,e.y+30,Math.PI/2+.25*Math.sin(e.t2*2),3,.28,170,2);fan(e.x+40,e.y+30,Math.PI/2-.25*Math.sin(e.t2*2),3,.28,170,2)}
      else if(c===9){e.cd=.6;e.dash=3}
      else{e.cd=.45*rate();fan(e.x,e.y+60,aim(e.x,e.y),5+ph*2,.13,200)}}}
  if(i===3){ const alone=!en.some(o=>o!==e&&o.type==='b3'&&!o.dead);
    const a=e.t2*(alone?1.1:.7)+e.side*Math.PI/2;const tx=W/2+Math.sin(a)*W*.32,ty=e.stop+Math.cos(a*2)*40;e.x+=(tx-e.x)*dt*2;e.y+=(ty-e.y)*dt*2;e.rot=Math.sin(a)*.25;
    if(fire){const c=(e.n+(e.side>0?8:0))%16;
      if(c<8||alone){e.cd=(alone?.42:.5)*rate();if(e.side<0)fan(e.x,e.y+36,aim(e.x,e.y),alone?5:3,.16,185);else ring(e.x,e.y,alone?14:11,112,e.n*.21,1);
        if(alone&&e.n%5===0)lasers.push({x:clamp(P.x,30,W-30),w:34,warn:.85,on:.45,src:e})}
      else{e.cd=.5;if(e.n%3===0)fan(e.x,e.y+36,Math.PI/2,3,.4,120,2)}}}
  if(i===4){ sway(W*.2,.35);
    if(fire){const c=e.n%48;
      if(c<10){e.cd=.3*rate();for(const s of[-1,1])fan(e.x+s*105,e.y+30,aim(e.x+s*105,e.y+30),3,.15,190)}
      else if(c<14){e.cd=.62*rate();ring(e.x,e.y+25,24+ph*3,100+ph*8,c*.13,1)}
      else if(c===14){e.cd=1.5;const n=4,gap=Math.random()*n|0;for(let k=0;k<n;k++)if(k!==gap)lasers.push({x:(k+.5)*W/n,w:W/n*.72,warn:1.2,on:.6,src:e})}
      else if(c<36){e.cd=.14*rate();const a=e.t2*(1.1+ph*.25);ring(e.x,e.y+25,3+ph,135,a,0)}
      else if(c===37){e.cd=1;for(let k=0;k<(ph?4:2);k++)spawn('dart',(k+.5)*W/(ph?4:2),-30,{stop:90+rand(60)})}
      else if(c<46){e.cd=.42*rate();for(let k=0;k<4+ph;k++)bullet(rand(20,W-20),e.y-20,Math.PI/2+rand(-.12,.12),rand(120,200),2)}
      else e.cd=.5}}
}

/* ---------- director ---------- */
function wave(){
  const S=SECTORS[G.sector-1],w=G.wave++;
  const unlocked=S.types.slice(0,Math.min(S.types.length,2+Math.floor(w/2)));
  let budget=1+Math.floor(w/4)+(G.sector>2?1:0)+G.loop;
  const newest=unlocked[unlocked.length-1];
  const groups=Math.min(1+(w>1)+(w>5)+(G.sector>2&&w>3),2+(G.sector>1));
  for(let g=0;g<groups;g++){
    const type=g===0&&w%2===0?newest:pick(unlocked);const dy=-g*110;
    const L=rand(70,W-70);
    switch(type){
    case'drone':{const f=Math.random()*4|0,n=5+Math.min(budget,4);
      for(let i=0;i<n;i++){
        if(f===0)spawn('drone',L+(i-(n-1)/2)*30,dy-30-Math.abs(i-(n-1)/2)*26,{vy:105,ph:0,amp:20});
        else if(f===1)spawn('drone',L,dy-30-i*36,{vy:120,ph:i*.55,amp:170});
        else{const s=(f===2)?1:-1;spawn('drone',s>0?-30-i*42:W+30+i*42,110+g*60,{swoop:1,vx:s*125,age:-i*.12})}}break}
    case'dart':{const n=2+Math.min(budget,3);for(let i=0;i<n;i++)spawn('dart',(i+.5)*W/n,-30-i*18+dy,{stop:70+rand(110)});break}
    case'gunner':{const n=Math.min(1+(budget>1),2);for(let i=0;i<n;i++)spawn('gunner',n===1?L:W*(.25+.5*i)+rand(-36,36),-40+dy-rand(30),{stop:100+g*55+rand(60)});break}
    case'spinner':spawn('spinner',L,-40+dy,{stop:120+rand(100)});break;
    case'mine':for(let i=0;i<4+budget;i++)spawn('mine',rand(30,W-30),-30-rand(220)+dy);break;
    case'sniper':for(const x of budget>2?[W*.15,W*.85]:[Math.random()<.5?W*.15:W*.85])spawn('sniper',x,-40+dy,{stop:80+rand(70)});break;
    case'weaver':{const bx=W*rand(.35,.65);for(let i=0;i<3+Math.min(budget,3);i++)spawn('weaver',bx,-30-i*55+dy,{bx,ph:i*.6});break}
    case'tank':spawn('tank',L,-60+dy,{stop:140});break;
    case'carrier':spawn('carrier',clamp(L,100,W-100),-60+dy,{stop:120});break;
    case'rock':for(let i=0;i<2+Math.min(budget,3);i++)spawn('rock',rand(40,W-40),-40-rand(200)+dy,{vx:rand(-35,35),vy:rand(55,100),spin:rand(-1,1),v:Math.random()*3|0});break;
    }
  }
  if(w>2&&Math.random()<.22+.06*G.sector){const c=en.filter(e=>!e.elite&&e.age===0&&!['drone','mine','rock','rocklet','dart','weaver'].includes(e.type));
    const e=c.length&&pick(c);if(e){e.elite=true;e.hp=e.max=e.max*2.4;e.r*=1.2}}
  G.waveT=8.5;G.waveAge=0;
}
function director(dt){
  if(G.phase==='waves'){G.waveT-=dt;G.waveAge=(G.waveAge||0)+dt;
    if(G.wave&&G.waveAge>2.5&&en.length===0&&G.waveT>.7)G.waveT=.7;
    if(G.waveT<=0){if(G.wave<G.waves&&en.length<26)wave();else if(G.wave>=G.waves&&!en.length){G.phase='warn';G.phaseT=2.6;banner('Warning',SECTORS[G.sector-1].boss,true);SFX.play('warn')}else G.waveT=1}}
  else if(G.phase==='warn'){G.phaseT-=dt;if(G.phaseT<=0){G.phase='boss';SFX.mood.hot=1;const k=G.sector-1,stop=Math.max(150,H*.2);
      if(k===3)for(const s of[-1,1])spawn('b3',W/2+s*100,-90,{stop,side:s});else spawn('b'+k,W/2,-110,{stop})}}
  else if(G.phase==='boss'){if(!en.some(e=>e.boss)){G.phase='clear';G.phaseT=3.4;clearBullets();lasers.length=0;SFX.mood.hot=0;
      rec.bosses=Math.max(rec.bosses,G.sector+(G.loop?5:0));save('rec',rec);
      P.hp=Math.min(P.max,P.hp+2);banner('Sector clear','Hull repaired')}}
  else if(G.phase==='clear'){G.phaseT-=dt;for(const d of drops)d.pull=true;
    if(G.phaseT<=0&&!G.pending){if(G.sector===5){win()}else{G.sector++;startSector()}}}
}
function clearBullets(){for(const b of eb)drops.push({x:b.x,y:b.y,vx:rand(-30,30),vy:rand(-60,20),type:'spark',pull:true,age:0});eb.length=0}

/* ---------- combat ---------- */
function hurtEnemy(e,dmg,x,y,canArc=true){
  if(e.dead||(e.boss&&e.y<e.stop-30))return;
  let crit=false;if(Math.random()<up('crit')*.12){dmg*=3;crit=true}
  e.hp-=dmg;e.fl=Math.max(e.fl,crit?1:.6);SFX.play('hit');
  if(crit)pop(x,y,''+Math.round(dmg),[1,.8,.3],.8);
  if(canArc&&up('chain')&&Math.random()<.1+.07*up('chain'))arc(e,up('chain'),dmg*.8);
  if(e.hp<=0)kill(e);
}
function arc(from,jumps,dmg){
  let src=from;const hit=new Set([from]);
  for(let j=0;j<jumps;j++){let best=null,bd=170*170;for(const e of en){if(e.dead||hit.has(e)||e.y<0)continue;const d=(e.x-src.x)**2+(e.y-src.y)**2;if(d<bd){bd=d;best=e}}
    if(!best)break;hit.add(best);arcs.push({x0:src.x,y0:src.y,x1:best.x,y1:best.y,age:0});hurtEnemy(best,dmg,best.x,best.y,false);src=best}
}
function kill(e){
  if(e.dead)return;e.dead=true;const d=DEF[e.type];G.kills++;
  G.chain++;G.chainT=3.5;const was=G.mult;G.mult=Math.min(8,1+Math.floor(G.chain/8));if(was<5&&G.mult>=5){banner('Kill streak ×5','Overdrive');SFX.play('level')}
  const pts=d[2]*G.mult*(e.elite?3:1);G.score+=pts;
  if(e.r>=20||e.boss)pop(e.x,e.y,''+pts,e.col,e.boss?1.8:1);
  const s=e.boss?2.8:clamp(e.r/17,.7,2);
  explode(e.x,e.y,e.col,s);SFX.play(e.boss||e.r>30?'big':'boom');
  shake=Math.max(shake,e.boss?22:e.r>30?11:e.r>20?5:2);
  if(e.r>20)ripple(e.x,e.y,e.boss?.07:.025,e.boss?900:600,e.boss?1.1:.5);
  if(e.boss){hitstop=.14;slow=1.3;fx.flash=.55;navigator.vibrate?.(120);for(let i=0;i<14;i++)setTimeoutG(i*.09,()=>{explode(e.x+rand(-80,80),e.y+rand(-60,60),e.col,rand(.6,1.4));SFX.play('boom')})}
  else if(e.r>30)hitstop=.05;
  for(let i=0;i<d[3];i++)drops.push({x:e.x+rand(-e.r,e.r)*.6,y:e.y+rand(-e.r,e.r)*.6,vx:rand(-90,90),vy:rand(-150,40),type:'xp',age:0,pull:e.boss});
  if(e.elite){pop(e.x,e.y-26,''+pts,[1,.82,.3],1.5);drops.push({x:e.x,y:e.y,vx:0,vy:-90,type:P.hp<P.max&&Math.random()<.6?'heal':'charge',age:0});for(let i=0;i<8;i++)drops.push({x:e.x,y:e.y,vx:rand(-140,140),vy:rand(-160,60),type:'xp',age:0})}
  else if(e.r>=22&&Math.random()<(e.boss?1:.14))drops.push({x:e.x,y:e.y,vx:0,vy:-60,type:P.hp<P.max?'heal':'charge',age:0});
  else if(Math.random()<.02)drops.push({x:e.x,y:e.y,vx:0,vy:-60,type:'charge',age:0});
  if(e.type==='rock')for(const s of[-1,1])spawn('rocklet',e.x+s*14,e.y,{vx:s*rand(45,90),vy:rand(60,110),spin:s*2,v:Math.random()*3|0});
}
function setTimeoutG(s,fn){later.push({s,fn})}
function damage(){
  if(P.inv>0||P.dead||G.phase==='clear')return;
  if(P.shield){P.shield=0;P.scd=0;P.inv=1;ripple(P.x,P.y,.03);burst(P.x,P.y,[.5,.85,1],30,300);SFX.play('hit');return}
  P.hp--;P.inv=1.7;G.chain=0;G.mult=1;shake=16;hitstop=.1;fx.ab=1;fx.flash=.18;SFX.play('hurt');navigator.vibrate?.(60);
  explode(P.x,P.y,[1,.35,.3],.6);
  for(let i=eb.length;i--;)if((eb[i].x-P.x)**2+(eb[i].y-P.y)**2<90*90)eb.splice(i,1);
  if(P.hp<=0){P.dead=true;explode(P.x,P.y,SHIPS[P.ship].col,2.2);ripple(P.x,P.y,.08,800,1);slow=1.6;G.deadT=1.9;SFX.play('big')}
}
function nova(){
  if(state!=='play'||P.dead||P.nova<100)return;
  P.nova=0;P.inv=Math.max(P.inv,1.3);G.wavefront={x:P.x,y:P.y,r:10,hit:new Set()};
  ripple(P.x,P.y,.085,1100,.9);shake=12;fx.flash=.3;fx.ab=.7;SFX.play('nova');navigator.vibrate?.(40);
  if(up('storm'))G.storm=4;
}
function fire(dt){
  P.cd-=dt;
  const dmg=9*(1+.25*up('dmg'));
  if(P.cd<=0){
    P.cd+=.112*Math.pow(.85,up('rate'))*(G.mult>=5?.75:1);if(P.cd<0)P.cd=0;
    const n=2+up('spread'),pierce=up('pierce');
    for(let i=0;i<n;i++){const k=i-(n-1)/2;shots.push({hot:G.mult>=5,x:P.x+k*9,y:P.y-18+Math.abs(k)*4,vx:k*(n>2?52:0),vy:-920,dmg,pierce,hit:null})}
    for(let l=1;l<=up('side');l++)for(const s of[-1,1]){const a=-Math.PI/2+s*(.28+l*.3);shots.push({x:P.x+s*14,y:P.y,vx:Math.cos(a)*760,vy:Math.sin(a)*760,dmg:dmg*.6,pierce:0})}
    part(P.x,P.y-28,0,-60,.06,22,SHIPS[P.ship].col);SFX.play('shot');
  }
  const seek=(x,y,vx)=>shots.push({x,y,vx,vy:-120,dmg:26*(1+.15*up('dmg')),pierce:0,seek:true,age:0});
  if(up('missile')){P.mcd-=dt;if(P.mcd<=0){P.mcd=1.05;for(let i=0;i<up('missile');i++)seek(P.x+(i%2?14:-14),P.y+6,(i%2?1:-1)*(150+i*40))}}
  const o=up('orbit');P.orbs=[];
  if(o){P.ocd=(P.ocd||0)-dt;const sh=P.ocd<=0;if(sh)P.ocd=.32;P.scd2=(P.scd2||0)-dt;const sw=up('swarm')&&P.scd2<=0;if(sw)P.scd2=.8;
    for(let i=0;i<o;i++){const a=t*2.4+i*TAU/o,x=P.x+Math.cos(a)*44,y=P.y+Math.sin(a)*34;P.orbs.push({x,y});
      if(sh)shots.push({x,y:y-6,vx:0,vy:-820,dmg:dmg*.6,pierce:0});if(sw)seek(x,y,Math.cos(a)*200)}}
  if(up('lance')){P.lcd-=dt;if(P.lcd<=0){P.lcd=4.2;P.beam=.45;SFX.play('laser');shake=6}}
  if(P.beam>0){P.beam-=dt;for(const e of en)if(!e.dead&&e.y<P.y&&e.y>-10&&Math.abs(e.x-P.x)<e.r+18)hurtEnemy(e,420*dt*(1+.25*up('dmg')),e.x,e.y,false);
    for(let i=eb.length;i--;){const b=eb[i];if(b.y<P.y&&Math.abs(b.x-P.x)<16)eb.splice(i,1)}}
}

/* ---------- step ---------- */
function gainXP(n){G.xp+=n;const need=()=>5+G.lvl*4+(G.lvl>14?(G.lvl-14)*6:0);while(G.xp>=need()){G.xp-=need();G.lvl++;G.pending++}G.need=need()}
function step(dt){
  t+=dt;
  for(let i=later.length;i--;){later[i].s-=dt;if(later[i].s<=0){const f=later[i].fn;later.splice(i,1);f()}}
  if(!P.dead){
    const kx=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0),ky=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0);
    P.tx+=kx*380*dt;P.ty+=ky*380*dt;P.tx=clamp(P.tx,14,W-14);P.ty=clamp(P.ty,60,H-34);
    const k=1-Math.exp(-dt*24*SHIPS[P.ship].spd),nx=P.x+(P.tx-P.x)*k,ny=P.y+(P.ty-P.y)*k;
    P.bank+=(clamp((nx-P.x)/dt/420,-1,1)-P.bank)*Math.min(1,dt*10);P.x=nx;P.y=ny;
    P.inv-=dt;fire(dt);
    if(up('shield')&&!P.shield){P.scd+=dt;if(P.scd>=18-up('shield')*4){P.shield=1;SFX.play('ready')}}
    for(const s of[-1,1])if(Math.random()<.5)part(P.x+s*5+rand(-1,1),P.y+22,rand(-8,8),rand(120,220),.22,rand(8,15),SHIPS[P.ship].col,0,1);
    director(dt);
  }else{G.deadT-=dt;if(G.deadT<=0)over()}
  if(G.chainT>0){G.chainT-=dt;if(G.chainT<=0){G.chain=0;G.mult=1}}

  // nova wavefront
  const wf=G.wavefront;if(wf){wf.r+=1050*dt;const r2=wf.r*wf.r;
    for(let i=eb.length;i--;){const b=eb[i];if((b.x-wf.x)**2+(b.y-wf.y)**2<r2){drops.push({x:b.x,y:b.y,vx:0,vy:0,type:'spark',pull:true,age:0});eb.splice(i,1)}}
    for(const e of en)if(!e.dead&&!wf.hit.has(e)&&e.y>-20&&(e.x-wf.x)**2+(e.y-wf.y)**2<r2){wf.hit.add(e);hurtEnemy(e,(110+80*up('nova'))*(1+.2*G.sector),e.x,e.y,false)}
    if(wf.r>Math.hypot(W,H))G.wavefront=null}
  if(G.storm>0){G.storm-=dt;G.stormCd=(G.stormCd||0)-dt;if(G.stormCd<=0){G.stormCd=.18;const L=en.filter(e=>!e.dead&&e.y>0);if(L.length){const e=pick(L);arcs.push({x0:P.x,y0:P.y,x1:e.x,y1:e.y,age:0});hurtEnemy(e,45,e.x,e.y,false)}}}

  const n=en.length;for(let i=0;i<n;i++){const e=en[i];if(!e.dead)think(e,dt);
    if(!e.dead&&!P.dead){const d=(e.x-P.x)**2+(e.y-P.y)**2,rr=(e.r*.75+SHIPS[P.ship].r)**2;if(d<rr){const hurt=P.inv<=0;damage();if(hurt&&!e.boss)hurtEnemy(e,120,e.x,e.y,false)}}}

  for(let i=shots.length;i--;){const s=shots[i];
    if(s.seek){s.age+=dt;let best=s.tg;if(!best||best.dead){let bd=1e9;best=null;for(const e of en){if(e.dead||e.y<0)continue;const d=(e.x-s.x)**2+(e.y-s.y)**2;if(d<bd){bd=d;best=e}}s.tg=best}
      const sp=Math.min(720,200+s.age*900);let a=Math.atan2(s.vy,s.vx);const want=best?Math.atan2(best.y-s.y,best.x-s.x):-Math.PI/2;a+=clamp(Math.atan2(Math.sin(want-a),Math.cos(want-a)),-7*dt,7*dt);s.vx=Math.cos(a)*sp;s.vy=Math.sin(a)*sp;
      if(Math.random()<.6)part(s.x,s.y,0,0,.25,9,[1,.55,.2])}
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    let gone=s.y<-30||s.y>H+30||s.x<-30||s.x>W+30||(s.seek&&s.age>3);
    if(!gone)for(const e of en){if(e.dead||(s.hit&&s.hit.has(e))||e.y<-e.r*.4)continue;const dx=e.x-s.x,dy=e.y-s.y;if(dx*dx+dy*dy<(e.r+4)**2){
      hurtEnemy(e,s.dmg,s.x,s.y);part(s.x,s.y,rand(-60,60),rand(20,140),.18,.7,[1,.95,.7],1);part(s.x,s.y,0,0,.1,e.boss?16:26,e.col);
      if(s.pierce>0){s.pierce--;(s.hit||(s.hit=new Set())).add(e)}else gone=true;break}}
    if(gone)shots.splice(i,1)}

  const gr=20+up('graze')*7,hr=SHIPS[P.ship].r;
  for(let i=eb.length;i--;){const b=eb[i];if(!b)continue;b.age+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<-20||b.x>W+20||b.y<-40||b.y>H+20){eb.splice(i,1);continue}
    let gone=false;for(const o of P.orbs||[])if((b.x-o.x)**2+(b.y-o.y)**2<(b.r+9)**2){gone=true;burst(b.x,b.y,[.5,.9,1],5,120,.6);break}
    if(!gone&&!P.dead){const d=Math.hypot(b.x-P.x,b.y-P.y);
      if(d<hr+b.r*.6){if(P.inv<=0){damage();continue}}
      else if(!b.grazed&&d<gr+b.r&&P.inv<=0){b.grazed=true;G.grazes++;G.score+=10*G.mult;G.chainT=Math.max(G.chainT,2);charge(2.2*(1+.35*up('graze')));part(P.x+(b.x-P.x)*.5,P.y+(b.y-P.y)*.5,rand(-90,90),rand(-90,90),.25,.8,[1,1,1],1);SFX.play('graze')}}
    if(gone)eb.splice(i,1)}

  for(let i=lasers.length;i--;){const l=lasers[i];if(l.src.dead&&l.warn>0){lasers.splice(i,1);continue}
    if(l.warn>0){l.warn-=dt;if(l.warn<=0){SFX.play('laser');shake=Math.max(shake,7)}}else{l.on-=dt;if(Math.abs(P.x-l.x)<l.w/2+hr-3&&!P.dead)damage();if(l.on<=0)lasers.splice(i,1)}}

  const mag=105+up('magnet')*65;
  for(let i=drops.length;i--;){const d=drops[i];d.age+=dt;const dx=P.x-d.x,dy=P.y-d.y,dist=Math.hypot(dx,dy)||1;
    if(!P.dead&&(dist<mag||(d.pull&&d.age>.35)||(d.age>.5&&P.y<H*.3)))d.seek=true;
    if(d.seek&&!P.dead){d.v=(d.v||200)+1400*dt;d.vx=dx/dist*d.v;d.vy=dy/dist*d.v}else{d.vx*=1-dt*2.5;d.vy+=(55-d.vy)*dt*1.6}
    d.x=clamp(d.x+d.vx*dt,6,W-6);d.y+=d.vy*dt;
    if(!P.dead&&dist<20){drops.splice(i,1);
      if(d.type==='xp'){G.chainG=(t-(G.lastGem||0)<.4)?(G.chainG||0)+1:0;G.lastGem=t;gainXP(1);G.score+=5*G.mult;charge(.55);SFX.play('gem',G.chainG)}
      else if(d.type==='spark'){G.score+=10*G.mult;SFX.play('gem',5)}
      else if(d.type==='heal'){P.hp=Math.min(P.max,P.hp+1);pop(P.x,P.y-30,'+1',[.5,1,.6],1.3);SFX.play('pick')}
      else{charge(50);SFX.play('pick')}
      continue}
    if(d.y>H+30)drops.splice(i,1)}
  en=en.filter(e=>!e.dead);
  if(G.pending&&!P.dead){G.lvT=(G.lvT||0)+dt;if(G.lvT>.45){G.lvT=0;levelUp()}}
}
function charge(n){const b=P.nova;P.nova=Math.min(100,P.nova+n*(1+.3*up('nova')));if(b<100&&P.nova>=100){SFX.play('ready');ripple(P.x,P.y,.012,300,.4)}}
function effects(dt){
  for(let i=parts.length;i--;){const p=parts[i];p.life-=dt;if(p.life<=0){parts.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;const k=Math.max(0,1-p.drag*dt);p.vx*=k;p.vy*=k}
  for(let i=pops.length;i--;){const p=pops[i];p.age+=dt;p.y-=30*dt;if(p.age>.9)pops.splice(i,1)}
  for(let i=arcs.length;i--;){arcs[i].age+=dt;if(arcs[i].age>.14)arcs.splice(i,1)}
  for(let i=fx.waves.length;i--;){const w=fx.waves[i];w.age+=dt;w.r+=w.spd*dt;w.s=w.s0*(1-w.age/w.life);if(w.age>w.life)fx.waves.splice(i,1)}
  shake*=Math.exp(-dt*9);fx.ab*=Math.exp(-dt*4);fx.flash*=Math.exp(-dt*7);
  const sp=state==='play'&&G&&G.phase==='clear'?7:1;
  for(const s of stars){s.y+=s.v*dt*sp;if(s.y>H+20){s.y=-20;s.x=rand(-.5*(GFX.view.w-W),W+.5*(GFX.view.w-W))}}
}

/* ---------- draw ---------- */
const DUST=[];
function seedStars(){stars=[];const m=(GFX.view.w-W)/2;for(let i=0;i<170;i++){const z=Math.random()**2.2;stars.push({x:rand(-m,W+m),y:rand(H),v:14+z*260,z})}}
function draw(){
  const sec=G?SECTORS[G.sector-1]:SECTORS[0],sp=state==='play'&&G&&G.phase==='clear'?7:1;
  const sx=(Math.random()-.5)*shake,sy=(Math.random()-.5)*shake;
  GFX.begin(t,sec.pal,.82,[sx,sy]);
  const {spr,glow,rect}=GFX;
  {const k=G?G.sector-1:0,pc=sec.pal[k%2?1:2],px_=W*[.82,.14,.9,.1,.5][k],py=((t*5+H*[.3,.2,.45,.25,.15][k])%(H+520))-260,ps=[1,.75,1.25,.9,1.7][k];
    glow(px_,py,330*ps,pc,.5);spr('planet',px_,py,ps,ps,.25,pc[0]*1.7+.12,pc[1]*1.7+.12,pc[2]*1.7+.12,.92)}
  for(const s of stars){const a=.25+s.z*.75;if(s.z>.7||sp>1)spr('spark',s.x,s.y,(.1+s.z*.22)*(sp>1?5:1),.35+s.z*.25,Math.PI/2,...sec.star,a*.65,1);else spr('dot',s.x,s.y,.1+s.z*.35,undefined,0,...sec.star,a,1)}
  const off=GFX.view.w-W;if(off>2){rect(-off/4,H/2,off/2,H+40,[0,0,.02],.55);rect(W+off/4,H/2,off/2,H+40,[0,0,.02],.55);rect(-1,H/2,1.5,H,[.5,.7,1],.25,1);rect(W+1,H/2,1.5,H,[.5,.7,1],.25,1)}
  if(!G&&innerHeight<560){GFX.end(fx);return}
  if(!G){ // title hero ship
    const y=H*.43+Math.sin(t*1.4)*6,x=W/2,c=SHIPS[opt.ship].col;glow(x,y,260,c,.22);
    for(const s of[-1,1]){spr('flame',x+s*11,y+88+Math.sin(t*40+s)*3,1.7,2+Math.sin(t*47)*.2,0,...c,1,1);glow(x+s*11,y+62,44,c,.8)}
    spr('p'+opt.ship,x,y,2.6);GFX.end(fx);return}

  for(const l of lasers){const c=l.src.col;
    if(l.warn>0){const p=.5+.5*Math.sin(t*30);rect(l.x,H/2,l.w,H,c,.07+.05*p,1);for(const s of[-1,1])rect(l.x+s*l.w/2,H/2,1.5,H,c,.5+.4*p,1)}
    else{const k=Math.min(1,l.on*8),y0=l.src.boss?l.src.y+30:0,h=H-y0+40;rect(l.x,y0+h/2,l.w*k*1.25,h,c,.35,1);rect(l.x,y0+h/2,l.w*k*.8,h,c,.85,1);rect(l.x,y0+h/2,l.w*k*.36,h,[1,1,1],.95,1);glow(l.x,y0,l.w*3,c);for(let i=0;i<2;i++)part(l.x+rand(-l.w/2,l.w/2),H-rand(20),rand(-80,80),-rand(80,300),.3,1,c,1)}}

  for(const d of drops){const b=1+.12*Math.sin(t*9+d.x);
    if(d.type==='xp'){glow(d.x,d.y,20,[.2,.9,1],.55);spr('shard',d.x,d.y,.62*b,.62*b,Math.sin(t*3+d.age*4)*.4)}
    else if(d.type==='spark'){glow(d.x,d.y,16,[1,.85,.4],.8);spr('dot',d.x,d.y,.35)}
    else{glow(d.x,d.y,58,d.type==='heal'?[.3,1,.5]:[1,.75,.2],.7);spr(d.type,d.x,d.y,b)}}

  for(const s of shots){const a=Math.atan2(s.vy,s.vx)+Math.PI/2;
    if(s.seek)spr('missile',s.x,s.y,.8,.8,a);else{const c=s.hot?[1,.68,.2]:SHIPS[P.ship].col;spr('shot',s.x,s.y,1.05,1,a,...c,1,.75);spr('shot',s.x,s.y,.45,.7,a,1,1,1,.9,1)}}

  for(const e of en){
    const c=e.col;glow(e.x,e.y,e.r*4.2,c,e.boss?.13:.2);
    if(e.lock){const k=1-e.lock.t/.85,L=900;spr('white',e.x+Math.cos(e.lock.a)*L/2,e.y+Math.sin(e.lock.a)*L/2,L/8,.1+k*.14,e.lock.a,1,.25,.25,.25+.6*k,1);glow(e.x,e.y+16,20+40*k,[.4,.9,1])}
    let name=e.type,sc=1;if(name==='rock'||name==='rocklet'){sc=name==='rock'?1:.52;name='rock'+(e.v||0)}
    if(!e.boss&&e.type[0]!=='r'&&e.type!=='mine'){const ex=Math.sin(e.rot),ey=-Math.cos(e.rot);spr('flame',e.x+ex*e.r*1.15,e.y+ey*e.r*1.15,e.r/22,e.r/30*(1+.15*Math.sin(t*40+e.x)),e.rot+Math.PI,...c,.8,1)}
    if(e.elite){sc*=1.2;glow(e.x,e.y,e.r*4,[1,.75,.2],.4);spr('ring',e.x,e.y,(e.r+9)/58,undefined,0,1,.8,.3,.55+.3*Math.sin(t*7),1)}const sh_=e.boss?.86:1;spr(name,e.x,e.y,sc,sc,e.rot,sh_,sh_,sh_,1,0,Math.min(e.boss?.16:.75,e.fl));
    if(e.boss){glow(e.x,e.y+(e.type==='b4'?-30:-4),30+8*Math.sin(t*6),c,.35)}
    else if(e.max>80&&e.hp<e.max){const w=e.r*1.5;rect(e.x,e.y-e.r-9,w,3,[0,0,0],.6);rect(e.x-w/2*(1-e.hp/e.max),e.y-e.r-9,w*Math.max(0,e.hp/e.max),3,c,1)}}

  if(!P.dead){const c=SHIPS[P.ship].col,fl=1+.18*Math.sin(t*53)+.1*Math.random(),bx=1-Math.abs(P.bank)*.28,vis=P.inv>0&&(t*14%1)<.4?.35:1;
    glow(P.x,P.y,100,c,.28);
    if(G.mult>=5){glow(P.x,P.y,150,[1,.65,.15],.3+.08*Math.sin(t*12));for(const s of[-1,1])part(P.x+s*24*bx,P.y+12,0,230,.3,16,[1,.7,.2])}
    for(const s of[-1,1]){spr('flame',P.x+s*5*bx,P.y+32+fl*2,.7,.85*fl,0,...c,1,1);spr('flame',P.x+s*5*bx,P.y+27,.34,.45*fl,0,1,1,1,1,1)}
    spr('p'+P.ship,P.x,P.y,.95*bx,.95,P.bank*.12,1,1,1,vis);
    for(const o of P.orbs||[]){glow(o.x,o.y,30,[.4,.85,1],.6);spr('orbiter',o.x,o.y,.9)}
    if(P.shield)spr('ring',P.x,P.y,.55+.02*Math.sin(t*5),undefined,0,.4,.85,1,.85,1);
    if(P.beam>0){const k=Math.min(1,P.beam*7),h=P.y+20;rect(P.x,h/2-20,38*k,h,c,.5,1);rect(P.x,h/2-20,20*k,h,c,.9,1);rect(P.x,h/2-20,8*k,h,[1,1,1],1,1);glow(P.x,P.y-24,90*k,c)}
  }

  for(const p of parts){const k=p.life/p.max;
    if(p.type===0)glow(p.x,p.y,p.size*(1.3-k*.3),p.col,Math.min(1,k*1.2)*.85);
    else if(p.type===1)spr('spark',p.x,p.y,p.size*(.2+k*.7),p.size*.8,Math.atan2(p.vy,p.vx),...p.col,Math.min(1,k*2),1);
    else if(p.type===2)spr('ring',p.x,p.y,(1-k*k*k)*p.size/48+.1,undefined,0,...p.col,k,1);
    else spr('rock0',p.x,p.y,p.size*k,undefined,p.rot+t*5,1,.8,.7,Math.min(1,k*2))}

  for(const a of arcs){let px_=a.x0,py_=a.y0;for(let i=1;i<=6;i++){const k=i/6,j=i<6?11:0,x=a.x0+(a.x1-a.x0)*k+rand(-j,j),y=a.y0+(a.y1-a.y0)*k+rand(-j,j),an=Math.atan2(y-py_,x-px_),L=Math.hypot(x-px_,y-py_);
    spr('white',(x+px_)/2,(y+py_)/2,L/8,.5,an,.45,.75,1,1,1);spr('white',(x+px_)/2,(y+py_)/2,L/8,.16,an,1,1,1,1,1);px_=x;py_=y}glow(a.x1,a.y1,46,[.5,.8,1])}

  // enemy fire sits above everything so it can always be read
  const BC=[[1,.18,.55],[1,.55,.08],[.75,.3,1]];
  for(const b of eb){const c=BC[b.kind],born=Math.max(0,1-b.age*6);
    if(b.kind===2){const a=Math.atan2(b.vy,b.vx)+Math.PI/2;glow(b.x,b.y,24,c,.6);spr('needle',b.x,b.y,1.15,1,a,...c,1);spr('needle',b.x,b.y,.5,.7,a,1,1,1,1)}
    else{const s=b.r/5.2*(1+born*.8+.07*Math.sin(t*18+b.x*.1));glow(b.x,b.y,b.r*6,c,.45);spr('orbHalo',b.x,b.y,s,s,0,...c,1);spr('orbCore',b.x,b.y,s,s)}}
  if(!P.dead){spr('dot',P.x,P.y+1,(SHIPS[P.ship].r+2)/8,undefined,0,1,.25,.35,.95);spr('dot',P.x,P.y+1,SHIPS[P.ship].r/9.5)}
  if(!P.dead&&P.nova>=100)spr('ring',P.x,P.y,.4+.04*Math.sin(t*8),undefined,0,1,.8,.35,.6,1);
  if(G.wavefront){const w=G.wavefront;spr('ring',w.x,w.y,w.r/58,undefined,0,...SHIPS[P.ship].col,.9,1);spr('ring',w.x,w.y,w.r*.86/58,undefined,0,1,.85,.5,.55,1)}
  for(const p of pops){const s=p.s*(1+Math.max(0,.15-p.age)*3),a=Math.min(1,(.9-p.age)*3),w=10*s;let x=clamp(p.x,30,W-30)-(p.txt.length-1)*w/2;for(const ch of p.txt){spr('c'+ch,x,p.y,s*.85,s*.85,0,...p.col,a);x+=w}}
  GFX.end(fx);
}

/* ---------- HUD ---------- */
const H_={};
function set(k,v,fn){if(H_[k]!==v){H_[k]=v;fn(v)}}
function hud(){
  if(!G)return;
  set('hint',state==='play'&&!opt.seen&&G.sector===1,v=>$('hint').hidden=!v);
  set('score',G.score,v=>$('score').textContent=v.toLocaleString());
  set('mult',G.mult,v=>{$('mult').textContent='×'+v;$('mult').className=v>1?'on':''});
  set('hp',P.hp+'/'+P.max+'/'+P.shield,()=>{$('hull').innerHTML=Array.from({length:P.max},(_,i)=>`<i class="${i<P.hp?'f':''}"></i>`).join('')+(P.shield?'<i class="s"></i>':'')});
  set('xp',Math.round(G.xp/(G.need||11)*200),v=>$('xp').firstElementChild.style.transform=`scaleX(${v/200})`);
  set('lv',G.lvl,v=>$('lvl').textContent='LV '+v);
  set('nova',Math.floor(P.nova),v=>{$('nova').style.setProperty('--p',v);$('nova').classList.toggle('ready',v>=100);$('nova').querySelector('small').textContent=v>=100?'TAP':v+'%'});
  const bs=en.filter(e=>e.boss);let f=-1;if(bs.length){const tot=DEF[bs[0].type][0]*(1+G.loop*.8)*(opt.easy?.8:1)*(bs[0].type==='b3'?2:1);f=Math.round(bs.reduce((a,e)=>a+Math.max(0,e.hp),0)/tot*300)}
  set('boss',f,v=>{$('boss').hidden=v<0;if(v>=0){$('boss').querySelector('b').textContent=SECTORS[G.sector-1].boss;$('boss').querySelector('i').style.transform=`scaleX(${v/300})`}});
}

/* ---------- screens ---------- */
function show(id){if(id)$('hint').hidden=true,delete H_.hint;if(id)$('banner').className='';for(const s of document.querySelectorAll('.screen'))s.hidden=s.id!==id;$('hud').hidden=state==='title';$('nova').hidden=state!=='play'}
function title(){
  $('hint').hidden=true;
  state='title';G=null;P=null;clearWorld();fx.waves=[];SFX.mood.play=false;
  if(SHIPS[opt.ship].lock>rec.bosses)opt.ship=0;
  $('ships').innerHTML=SHIPS.map((s,i)=>{const locked=(s.lock||0)>rec.bosses;return `<button data-ship="${i}" aria-pressed="${i===opt.ship}" ${locked?'data-locked':''}>${s.name}</button>`}).join('');
  shipText();
  $('best').textContent=rec.score?`Best ${rec.score.toLocaleString()} · reached sector ${rec.sector}`:'Drag to fly. Guns fire on their own.';
  const run=load('run',null);$('cont').hidden=!(run&&run.G.sector+run.G.loop*5>1);if(!$('cont').hidden)$('cont').textContent=`Continue from sector ${run.G.sector}`;
  toggles();show('title');
}
function shipText(msg){const s=SHIPS[opt.ship];$('shipdesc').textContent=msg||s.desc}
function toggles(){for(const b of document.querySelectorAll('[data-t]')){const k=b.dataset.t;b.textContent=k==='sound'?`Sound ${opt.sound?'on':'off'}`:k==='easy'?(opt.easy?'Relaxed':'Standard'):`Drag ${opt.sens===1?'1×':opt.sens===1.25?'1.25×':'1.6×'}`}}
function go(snap){SFX.init();SFX.mood.play=true;state='play';for(const k in H_)delete H_[k];show('');newRun(snap);seedStars();hud()}
function levelUp(){
  state='levelup';ptr=null;
  const ok=Object.keys(UPS).filter(k=>up(k)<UPS[k].max&&(!UPS[k].need||Object.entries(UPS[k].need).every(([a,v])=>up(a)>=v)));
  const fus=ok.filter(k=>UPS[k].need),rest=ok.filter(k=>!UPS[k].need).sort(()=>Math.random()-.5);
  const opts=[...fus.slice(0,1),...rest].slice(0,3);
  if(!opts.length){G.pending=0;state='play';G.score+=5000;return}
  $('cards').innerHTML=opts.map(k=>{const u=UPS[k];return `<button data-up="${k}" class="${u.need?'fusion':''}"><b>${u.n}</b><span>${u.d}</span><em>${Array.from({length:u.max},(_,i)=>`<i class="${i<up(k)?'f':i===up(k)?'n':''}"></i>`).join('')}</em></button>`}).join('');
  $('reroll').hidden=!G.reroll;show('levelup');SFX.play('level');$('levelup').classList.add('wait');setTimeout(()=>$('levelup').classList.remove('wait'),420);
}
function take(k){
  if($('levelup').classList.contains('wait'))return;
  P.up[k]=up(k)+1;if(k==='hull'){P.max++;P.hp=Math.min(P.max,P.hp+2)}if(k==='shield')P.shield=1;
  G.pending--;P.inv=Math.max(P.inv,1.2);
  if(G.pending>0)levelUp();else{state='play';show('');P.tx=P.x;P.ty=P.y}
}
function pause(){if(state!=='play')return;state='paused';ptr=null;
  $('build').textContent=Object.entries(P.up).map(([k,v])=>UPS[k].n+(v>1?' '+v:'')).join(' · ')||'No upgrades yet';show('paused')}
function resume(){state='play';show('');SFX.init()}
function record(){const s=G.sector+G.loop*5;const nb=G.score>rec.score;rec.score=Math.max(rec.score,G.score);rec.sector=Math.max(rec.sector,s);save('rec',rec);return nb}
function stats(){return `<b>${G.score.toLocaleString()}</b><span>${G.kills} kills · ${G.grazes} grazes · level ${G.lvl}</span>`}
function over(){state='over';ptr=null;SFX.mood.play=false;const nb=record();
  $('ohead').textContent=nb?'New best':'Ship lost';$('ostats').innerHTML=stats();
  $('retry').hidden=!ck;$('retry').textContent=`Retry sector ${G.sector}`;$('again').textContent='New run';$('again').dataset.a='again';show('over')}
function win(){state='over';SFX.mood.play=false;record();$('ohead').textContent='Emberline crossed';$('ostats').innerHTML=stats();$('retry').hidden=true;$('again').textContent='Fly the next loop';$('again').dataset.a='loop';show('over')}

document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;SFX.init();
  if(b.dataset.ship!==undefined){const i=+b.dataset.ship,s=SHIPS[i];if(b.hasAttribute('data-locked')){shipText(`Locked. Beat the sector ${s.lock} boss to fly the ${s.name}.`);return}opt.ship=i;save('opt',opt);for(const o of $('ships').children)o.setAttribute('aria-pressed',o===b);shipText();return}
  if(b.dataset.up){take(b.dataset.up);return}
  if(b.id==='reroll'){if(G.reroll&&!$('levelup').classList.contains('wait')){G.reroll=0;levelUp()}return}
  if(b.dataset.t){const k=b.dataset.t;if(k==='sens')opt.sens=opt.sens===1?1.25:opt.sens===1.25?1.6:1;else opt[k]=!opt[k];SFX.on=opt.sound;save('opt',opt);toggles();return}
  const a=b.dataset.a;
  if(a==='play')go();
  else if(a==='cont')go(load('run',null));
  else if(a==='retry'){const r=ck&&JSON.parse(ck);if(r){r.G.score=r.G.score/2|0;opt.ship=r.P.ship;go(r)}}
  else if(a==='again')go();
  else if(a==='loop'){state='play';SFX.mood.play=true;show('');G.loop++;G.sector=1;startSector()}
  else if(a==='pause')pause();else if(a==='resume')resume();else if(a==='quit'){record();title()}
});

/* ---------- input ---------- */
let ptr=null;const keys={};
cv.addEventListener('pointerdown',e=>{e.preventDefault();SFX.init();if(state!=='play')return;
  if(ptr!==null){nova();return}ptr={id:e.pointerId,x:e.clientX,y:e.clientY};if(!opt.seen)setTimeout(()=>{opt.seen=true;save('opt',opt)},2500);try{cv.setPointerCapture(e.pointerId)}catch{}});
cv.addEventListener('pointermove',e=>{if(!ptr||e.pointerId!==ptr.id||state!=='play')return;
  const k=opt.sens/cssScale;P.tx=clamp(P.tx+(e.clientX-ptr.x)*k,14,W-14);P.ty=clamp(P.ty+(e.clientY-ptr.y)*k,60,H-34);ptr.x=e.clientX;ptr.y=e.clientY});
const lift=e=>{if(ptr&&e.pointerId===ptr.id)ptr=null};cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);cv.addEventListener('lostpointercapture',lift);
$('nova').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();nova()});
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&state==='play'){e.preventDefault();nova()}if(e.code==='KeyP'||e.code==='Escape'){state==='play'?pause():state==='paused'&&resume()}});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();SFX.suspend()}else SFX.init()});
for(const ev of['gesturestart','contextmenu','dblclick'])document.addEventListener(ev,e=>e.preventDefault());

/* ---------- loop ---------- */
function resize(){
  const cw=innerWidth,ch=innerHeight;if(!cw||!ch)return;const asp=cw/ch;
  let vh=760,vw=vh*asp;if(vw<420){vw=420;vh=vw/asp}
  const ow=W,oh=H;GFX.view.w=vw;GFX.view.h=vh;W=Math.min(vw,600);H=vh;GFX.view.ox=(vw-W)/2;cssScale=ch/vh;
  const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3.2e6/(cw*ch)));GFX.resize(cw,ch,Math.max(1,dpr));
  if(Math.abs(ow-W)>1||Math.abs(oh-H)>1){if(P){for(const k of['x','tx'])P[k]*=W/ow;for(const k of['y','ty'])P[k]*=H/oh}seedStars()}
}
let last=0,acc=0,manual=false;
function update(dt){
  fx.t+=dt;
  if(state==='play'){
    if(hitstop>0){hitstop-=dt;return}
    if(slow>0){slow-=dt;dt*=.4}
    step(dt);effects(dt);
  }else if(state!=='paused'&&state!=='levelup'){t+=dt;effects(dt)}
}
function frame(ts){
  requestAnimationFrame(frame);if(manual)return;
  acc+=Math.min(.1,(ts-last)/1000||0);last=ts;
  let k=0;while(acc>=1/60&&k<5){update(1/60);acc-=1/60;k++}if(k===5)acc=0;
  if(k){draw();hud()}
}
async function boot(){
  try{await Promise.race([document.fonts.load('800 18px Oxanium'),new Promise(r=>setTimeout(r,1500))])}catch{}
  if(!GFX.init(cv)){$('title').innerHTML='<p>This game needs WebGL 2. Update iOS or try another browser.</p>';return}
  W=420;resize();addEventListener('resize',resize);
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});cv.addEventListener('webglcontextrestored',()=>{GFX.setup();resize()});
  SFX.on=opt.sound;seedStars();title();
  const hot=window.claude?.hot;
  hot?.snapshot(()=>G&&!P.dead?{G:{...G,wavefront:null},P:{up:P.up,hp:P.hp,max:P.max,nova:P.nova,ship:P.ship}}:{});
  const start=d=>{if(d&&d.G){opt.ship=d.P.ship;go(d);pause()}};hot?.ready?hot.ready(start):start(hot?.data);
  window.__game={ready:true,manual(v){manual=v},tick(n,bot){for(let i=0;i<n;i++){bot&&bot(this.s());update(1/60)}},render(){draw();hud()},
    s:()=>({state,P,G,en,eb,drops,lasers,W,H,parts:parts.length}),take(){const b=$('cards').querySelector('button');$('levelup').classList.remove('wait');b&&take(b.dataset.up)},nova,go,
    jump(sec,up){go();G.sector=sec;clearWorld();Object.assign(P.up,up);startSector();G.wave=G.waves;G.waveT=.1}};
  requestAnimationFrame(frame);
}
boot();
})();
