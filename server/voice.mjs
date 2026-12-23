import {randomBytes} from 'node:crypto'

// Voice lives only for the current game socket and match. No audio reaches the database.
export class TeamRadio {
  #connections=new Map()
  #pending=new Map()
  constructor(rooms){this.rooms=rooms}
  #team(u,m){
    if(!m||this.rooms.get(u.game)?.match!==m||u.ws?.readyState!==1||u.watching)return
    const p=m.players.find(p=>p.id===u.id&&!p.left&&!p.bot&&!p.out)
    if(!p||m.mode==='impostor')return
    if(['bombing','restoration','rescue','campaign','outage','invasion','survival'].includes(m.mode))return 0
    if(Number.isInteger(p.faction)&&p.faction>=0)return p.faction
    if(Number.isInteger(p.team)&&p.team>=0&&m.team)return p.team
  }
  request(u){
    const m=this.rooms.get(u.game)?.match
    if(this.#team(u,m)==null)return null
    const key=randomBytes(24).toString('hex')
    this.#pending.set(u,{key,m,deadline:Date.now()+30000})
    return key
  }
  connect(ws,key){
    for(const [u,t] of this.#pending){
      if(t.key!==key)continue
      this.#pending.delete(u)
      if(t.deadline<Date.now()||this.#team(u,t.m)==null)break
      this.#connections.get(u)?.ws.close()
      this.#connections.set(u,{ws,m:t.m,at:performance.now(),tokens:4})
      ws.once('close',()=>{if(this.#connections.get(u)?.ws===ws)this.#connections.delete(u)})
      return u
    }
    ws.close(1008)
  }
  talk(u,ws,pcm){
    const c=this.#connections.get(u)
    if(!c||ws!==c.ws||pcm.length!==1200)return
    const now=performance.now()
    c.tokens=Math.min(4,c.tokens+(now-c.at)/45)
    c.at=now
    if(c.tokens<1)return
    c.tokens-=1
    const team=this.#team(u,c.m)
    if(team==null)return
    for(const [other,d] of this.#connections){
      if(other!==u&&c.m===d.m&&this.#team(other,c.m)===team&&d.ws.readyState===1&&d.ws.bufferedAmount<4800)d.ws.send(pcm,{binary:true})
    }
  }
  drop(u){
    this.#pending.delete(u)
    this.#connections.get(u)?.ws.close()
    this.#connections.delete(u)
  }
}
