// Seamless motor, tire, air and city beds. Loops are pre-rendered so the
// client only has to pitch and crossfade sampled audio on the mixer thread.
import {writeFileSync} from 'node:fs'
import {mkdirSync} from 'node:fs'
mkdirSync('native/audio',{recursive:true})
const rate=32000, tau=Math.PI*2
let seed=84364
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
function bake(name,duration,fn){
 const count=duration*rate,buf=Buffer.alloc(44+count*2)
 buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8)
 for(const [pos,v] of [[16,16],[24,rate],[28,rate*2],[40,count*2]])buf.writeUInt32LE(v,pos)
 for(const [pos,v] of [[20,1],[22,1],[32,2],[34,16]])buf.writeUInt16LE(v,pos)
 buf.write('data',36)
 let low=0,mid=0,high=0
 const s=(hz,t,phase=0)=>Math.sin(tau*hz*t+phase)
 for(let i=0;i<count;i++){
  const w=rand(),t=i/rate
  low+=.024*(w-low);mid+=.21*(w-mid);high+=.51*(w-high)
  const value=fn(t,s,low,mid-low,w-high)
  buf.writeInt16LE(Math.round(Math.tanh(value)*29300),44+2*i)
 }
 writeFileSync('native/audio/'+name+'.wav',buf)
}
bake('motor',2,(t,s,l,m)=>{
 let v=0
 for(let j=0;j<8;j++){
   const a=(t*28+j/8+[0,.004,.007,.002,-.004,0,-.003,.001][j])%1
   v+=(.7+.25*Math.cos(1.9*j))*Math.exp(-19*a)*(s(1.16,a)+.48*s(4.7,a)+.17*s(16,a))
 }
 return v+.37*s(56,t)+.31*s(112,t,.18*s(14,t))+.23*s(224,t)+.44*l+.12*m
})
bake('whine',2,(t,s,l,m)=>.18*s(448,t,.16*s(28,t))+.09*s(672,t)+.045*s(1274,t)+.55*m+.26*l)
bake('road',4,(t,s,l,m,h)=>3*l+.35*m+.08*h)
bake('skid',3,(t,s,l,m,h)=>.46*s(1020,t,1.35*s(72,t)+l*2)+.28*s(780,t,2*s(40,t))+.36*m+.12*h)
bake('traffic',18,(t,s,l,m,h)=>{
 let air=2.1*l+.21*m+.013*h
 for(let i=0;i<4;i++){
   const d=t-2-i*4.4
   air+=Math.exp(-d*d*.79)*(.7*m+1.45*l+.18*s(97+i*10,t,-26*Math.sqrt(.1+d*d)))
 }
 const horn=(t>5.7&&t<5.93)||(t>6.1&&t<6.35)
 return air+(horn?.043*(s(386,t)+s(485,t)):0)+.028*s(580,t,124*s(.5,t))*Math.exp(-((t-13)**2)/7)
})
bake('orbit',6,(t,s,l,m)=>l*1.6+.3*s(47,t)+.19*s(94,t,.6*s(1,t))+.07*s(189,t)+.055*s(235,t)+m*.17)
bake('charge',2,(t,s,l,m)=>.29*s(224,t)+.22*s(227,t)+.19*s(446,t,.6*s(43,t))+.09*m)
bake('glass',1.25,(t,s,l,m,h)=>{
 let v=(h+2*m)*Math.exp(-20*t)
 for(let i=1;i<=24;i++){
  const d=t-.001*i*i
  if(d>0)v+=(.17*s(1610+i*167,d)+.32*h)*Math.exp(-d*22-1.6*t)
 }
 return v
})
// Breach Ops. Short pressure transient, action clack and damped room reflections.
for(const [slot,base] of [108,154,72,85].entries()){
 bake('fx_ops'+slot,.65,(t,s,l,m,h)=>{
  const snap=(h+1.8*m)*Math.exp(-t*(slot===2?44:91))
  const thump=(s(base,t,3.4*(1-Math.exp(-t*155)))+3*l)*Math.exp(-t*(slot===1?56:27))
  const action=Math.max(0,1-Math.abs(t-.057)*130)*(h+m)
  const tail=(m+.4*h)*Math.exp(-t*9)*(t>.038?.8:.16)
  return .84*snap+thump+.24*action+tail
 })
}
// Discharge transient, resonant cavity and rising capacitor recharge.
// Integrate the sweep frequency for a clean phase at every sample.
bake('discharge',.57,(t,s,l,m,h)=>{
 const a=1-Math.exp(-1850*t)
 const phase=242*t+55*(1-Math.exp(-76*t))
 const plasma=Math.sin(tau*phase+.38*Math.sin(tau*phase*1.91))
 const sub=Math.sin(tau*(64*t+3.85*(1-Math.exp(-58*t))))
 const attack=(1.28*h+1.75*m)*Math.exp(-177*t)
 const tail=.16*s(405,t,6.5*s(3,t))+.087*s(806,t)+.26*m
 const ring=t<.33?0:.052*s(750,t,(t-.33)**2*810)*Math.sin(Math.PI*(t-.33)/.24)**2
 return a*(attack+.83*plasma*Math.exp(-23*t)+1.37*sub*Math.exp(-21*t)+tail*Math.exp(-8*t)+ring)
})
// Five distinct envelopes, transients and harmonic signatures for the arsenal.
for(let i=1;i<=8;i++)bake('beam'+i,[0,.17,.61,.94,.42,.74,.82,1.04,.21][i],(t,s,l,m,h)=>{
 const root=[0,462,695,87,122,55,76,325,623][i]
 const fall=[0,64,15,6,22,9,7,5,34][i]
 const chirp=2*Math.PI*root*t+(i===3?72:18)*(1-Math.exp(-t*32))
 const tone=Math.sin(chirp+1.6*s(root*1.97,t))+s(root*.5,t)
 const body=i===4?(h+m*3+l*6):tone+(i===2?.88*s(1391,t):1.35*l)
 return (1-Math.exp(-1200*t))*(body*Math.exp(-fall*t)+h*Math.exp(-71*t)+
    (i===5||i===6?1.24*s(56,t)*Math.exp(-5*t):0))
})
// Four-bar original synth loop. The client lifts it on boosts and final countdowns.
bake('nightline',8,(t,s,l,m,h)=>{
 const beat=t%.5,sub=t%.125,bar=Math.floor(t/2)
 const hz=[55,41.203,48.999,36.708][bar]
 const bass=s(hz,beat,.38*s(hz*2,beat))*Math.exp(-beat*6)
 const kick=s(53,beat,6*(1-Math.exp(-beat*56)))*Math.exp(-beat*16)
 const seq=[0,7,12,15,19,12,7,22][Math.floor(t*8)%8]
 const lead=s(4*hz*2**(seq/12),sub,.42*s(3*hz,sub))*Math.sin(Math.PI*sub*8)**2
 const drum=t%1>.5?m*Math.exp(-beat*21):0
 return (.56*bass+.84*kick+.117*lead+.49*drum+.18*h*Math.exp(-sub*87))*Math.min(1,sub*360,(.125-sub)*370)
})
bake('fx_lock',.48,(t,s)=>s(1020,t)*Math.sin(Math.PI*(t%.16)/.16)**6)
bake('fx_valves',2,(t,s,l,m)=>.43*s(47,t,.39*s(94,t))+.29*s(141,t)+(.41*m+2*l)*Math.exp(-130*(t%(.5/47))))
bake('fx_pass',1.37,(t,s,l,m,h)=>{
 const pitch=2*Math.PI*(290*t-79*t*t)
 return (.22*Math.sin(pitch)+.12*Math.cos(pitch*2.05)+l*2.8+m+.13*h)*Math.sin(Math.PI*t/1.37)**4
})
// Capacitor crack, barrel snap, magnetic spool and a seamless server-room fan.
bake('fx_pulse',.28,(t,s,l,m,h)=>{
 const burst=(h+.35*m)*Math.exp(-116*t)
 const coil=s(215,t,3.9*Math.sin(tau*100*t)*Math.exp(-21*t))
 return burst+.45*coil*Math.exp(-18*t)+.27*s(64,t)*Math.exp(-24*t)
})
bake('fx_breach',.72,(t,s,l,m,h)=>{
 const d=Math.max(0,t-.033)
 return (h+m)*Math.exp(-85*t)+.59*s(59,t,8*(1-Math.exp(-43*t)))*Math.exp(-11*t)
       +(.62*m+1.4*l+.16*s(156,d))*Math.exp(-8*d)*Math.min(1,d*250)
})
bake('fx_hook',.67,(t,s,l,m,h)=>{
 const whirr=3*Math.sin(tau*38*t)
 return .15*s(165+340*t,t,whirr)*Math.sin(Math.PI*t/.67)**2
       +(h+m+2*l)*Math.exp(-52*t)+m*Math.exp(-Math.abs(t-.16)*33)
})
bake('fx_grid',4,(t,s,l,m,h)=>{
 const fans=.27*s(60,t)+.13*s(121,t)+.105*s(179,t,s(.5,t))
 return fans+(.72*l+.22*m+.046*h)*(.78+.22*s(.75,t))
})
