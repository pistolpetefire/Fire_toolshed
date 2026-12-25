'use strict';
const SFX=(()=>{
let ac,master,mus,fx,noise,on=true,last={},step=0,next=0,mood={root:45,hot:0,play:false};
function init(){if(ac){if(ac.state!=='running')ac.resume();return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();
  const comp=ac.createDynamicsCompressor();comp.connect(ac.destination);
  master=ac.createGain();master.gain.value=on?.9:0;master.connect(comp);
  fx=ac.createGain();fx.gain.value=.55;fx.connect(master);mus=ac.createGain();mus.gain.value=.3;mus.connect(master);
  noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  next=ac.currentTime+.1;setInterval(seq,60);}
function tone(type,f0,f1,dur,vol,out=fx,t=ac.currentTime){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);
  if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.02)}
function hiss(f0,f1,dur,vol,type='lowpass',out=fx,t=ac.currentTime){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type=type;
  f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(out);s.start(t,Math.random()*.5);s.stop(t+dur+.02)}
const lib={
  shot:()=>tone('square',880,330,.05,.05),
  hit:()=>tone('triangle',300,120,.05,.12),
  boom:()=>{hiss(1800,90,.35,.5);tone('sine',140,35,.3,.45)},
  big:()=>{hiss(3000,50,1.3,.9);tone('sine',110,24,1.1,.9);tone('sawtooth',70,28,.8,.25)},
  graze:()=>tone('sine',2400,3200,.05,.07),
  gem:(k=0)=>tone('sine',660*Math.pow(2,(k%12)/12),1320*Math.pow(2,(k%12)/12),.08,.09),
  pick:()=>[0,4,7,12].forEach((s,i)=>tone('triangle',523*2**(s/12),523*2**(s/12),.18,.2,fx,ac.currentTime+i*.05)),
  level:()=>[0,7,12,16,19].forEach((s,i)=>tone('square',392*2**(s/12),392*2**(s/12),.25,.09,fx,ac.currentTime+i*.06)),
  nova:()=>{hiss(200,9000,.5,.5,'bandpass');tone('sine',60,700,.45,.5);hiss(6000,60,1,.7,'lowpass',fx,ac.currentTime+.1)},
  hurt:()=>{tone('sawtooth',220,40,.4,.5);hiss(1200,100,.3,.5)},
  warn:()=>{for(let i=0;i<4;i++)tone('sawtooth',440,300,.3,.18,fx,ac.currentTime+i*.45)},
  laser:()=>{tone('sawtooth',160,900,.25,.2);hiss(5000,1500,.5,.25,'bandpass')},
  ready:()=>{tone('sine',784,784,.15,.2);tone('sine',1175,1175,.3,.2,fx,ac.currentTime+.09)},
};
function play(n,a){if(!ac||!on)return;const gap={shot:.09,hit:.045,boom:.06,graze:.05,gem:.035}[n]||0;const t=ac.currentTime;if(gap&&t-(last[n]||0)<gap)return;last[n]=t;lib[n](a)}
const hz=m=>440*2**((m-69)/12);
const PROG=[0,0,-4,-2, 0,3,-4,-5],ARP=[0,7,12,15,19,15,12,7];
function seq(){if(!ac||ac.state!=='running'||!on){if(ac)next=ac.currentTime+.1;return}
  const spb=60/(mood.hot?142:120)/4;
  while(next<ac.currentTime+.2){const s=step%16,bar=(step/16|0)%8,r=mood.root+PROG[bar],t=next;
    if(mood.play){
      if(s%4===0)tone('sine',130,42,.18,.8,mus,t);
      if(s%4===2)hiss(9000,7000,.05,.18,'highpass',mus,t);
      if(s%8===4)hiss(2500,900,.14,.3,'bandpass',mus,t);
      if(mood.hot&&s%2===1)hiss(9000,8000,.03,.1,'highpass',mus,t);
      if(s%2===0)tone('sawtooth',hz(r-12+(s%8===6?12:0)),hz(r-12+(s%8===6?12:0)),spb*1.7,.17,mus,t);
      if(bar>1||mood.hot)tone('square',hz(r+12+ARP[(s+bar)%8]),hz(r+12+ARP[(s+bar)%8]),spb*.9,.045,mus,t);
    }
    if(s===0){for(const k of[0,3,7,10])tone('triangle',hz(r+k),hz(r+k),spb*15,.05,mus,t)}
    next+=spb;step++}}
return{init,play,mood,set on(v){on=v;if(master)master.gain.value=v?.9:0},get on(){return on},suspend(){ac&&ac.suspend()}};
})();
