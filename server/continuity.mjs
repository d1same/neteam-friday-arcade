import {serialize,deserialize} from 'node:v8'
import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'

// Only the local server writes these files. Keep simulation maps, sets and references,
// but never sockets, device credentials, microphone bytes or input buffers.
export function checkpoint(dir,rooms,users,profile,leave,lobby){
  const path=join(dir,'active-v8.bin')
  let dirty=existsSync(path)
  function save(){
    try{
      const live=[]
      for(const r of rooms.values()){
        if(!r.match||!r.members.length)continue
        live.push({game:r.game,mode:r.mode,mapId:r.mapId,difficulty:r.difficulty,bots:r.bots,cup:r.cup,
          members:r.members.map(profile),match:{...r.match,history:[],events:[],loading:new Set()}})
      }
      if(!live.length){
        if(dirty&&existsSync(path))unlinkSync(path)
        dirty=false;return
      }
      writeFileSync(path+'.tmp',serialize({at:Date.now(),live}),{mode:0o600})
      renameSync(path+'.tmp',path);dirty=true
    }catch(e){console.error('Cannot save the active round',e.message)}
  }
  if(dirty)try{
    const {at,live}=deserialize(readFileSync(path))
    if(Date.now()-at<240000)for(const snapshot of live){
      const room=rooms.get(snapshot.game)
      if(!room || snapshot.cup?.schedule?.some(([id])=>!rooms.has(id)))continue
      Object.assign(room,snapshot)
      const m=room.match
      m.deadline=performance.now()+30000
      m.nextPreview=0
      room.recovered=true
      for(const u of room.members){
        u.ws=null;u.game=room.game
        users.set(u.id,u)
        m.loading.add(u.id)
        u.timeout=setTimeout(()=>{
          if(u.ws||users.get(u.id)!==u)return
          leave(u);users.delete(u.id);lobby()
        },30000)
        u.timeout.unref()
      }
    }
  }catch(e){console.error('Discarded an unreadable match checkpoint',e.message)}
  const timer=setInterval(save,4000)
  timer.unref()
  return save
}
