import {games} from './world.mjs'

// Keep the public roster independent of the retired simulations and their records.
export const lineup = {...games,breach:{
  name:'Breach Ops',genre:'Tactical FPS',color:'#ffc67a',
  description:'Two squads, two uplinks. Attack, defend and switch sides every round.',
  controls:[['WASD','Move'],['1–4','Switch gun'],['Left click','Fire'],['Right click','Aim'],['R','Reload'],['E','Upload']],
}}

// Damage per hit, magazine capacity and timings in simulation ticks at 60 Hz.
export const firearms=[
  {name:'Vektor AR',type:'Rifle',damage:34,mag:24,cycle:7,reload:105,range:58},
  {name:'Swift 9',type:'SMG',damage:23,mag:32,cycle:4,reload:83,range:21},
  {name:'Bison 12',type:'Shotgun',damage:18,mag:6,cycle:49,reload:135,range:11},
  {name:'Sentinel',type:'Marksman',damage:78,mag:5,cycle:58,reload:144,range:110},
]
