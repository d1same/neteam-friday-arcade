(()=>{
 let socket,ctx,mic,processor,active=false,status='Off',session=0
 const panel=document.getElementById('message')
 const show=s=>{status=s;if(panel)panel.textContent=s}
 function transmit(v){
   active=!!v&&socket?.readyState===1
   if(mic)for(const track of mic.getTracks())track.enabled=!!active
   if(socket?.readyState===1)show(active?'Talking':'Muted • hold V to speak')
 }
 function close(){
   ++session
   transmit(false)
   if(mic)for(const track of mic.getTracks())track.stop()
   if(processor)processor.disconnect()
   mic=null;processor=null
   if(ctx)ctx.close()
   if(socket){socket.onclose=null;socket.close()}
   ctx=null;socket=null
   show('Off')
 }
 async function start(ticket){
   close()
   const generation=session
   if(!isSecureContext||!navigator.mediaDevices){show('HTTPS required');return}
   show('Requesting microphone')
   try{
    ctx=new AudioContext()
    await ctx.resume()
    if(generation!==session)return
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
    if(generation!==session){stream.getTracks().forEach(t=>t.stop());return}
    mic=stream
    transmit(false)
    socket=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws')
    socket.binaryType='arraybuffer'
    socket.onopen=()=>{socket.send(JSON.stringify({type:'voice',ticket}));transmit(false)}
    socket.onclose=()=>{close();show('Disconnected')}
    let playAt=0
    socket.onmessage=e=>{
      if(e.data.byteLength!==1200)return
      const b=ctx.createBuffer(1,600,12000),data=b.getChannelData(0),pcm=new Int16Array(e.data)
      for(let i=0;i<600;i++)data[i]=pcm[i]/32768
      const out=ctx.createBufferSource()
      out.buffer=b;out.connect(ctx.destination)
      const now=ctx.currentTime
      if(playAt<now||playAt>now+.3)playAt=now+.08
      out.start(playAt)
      playAt+=b.duration
    }
    const source=ctx.createMediaStreamSource(stream)
    processor=ctx.createScriptProcessor(2048,1,1)
    source.connect(processor);processor.connect(ctx.destination)
    let pos=0,phase=0,sum=0,n=0
    const frame=new Int16Array(600)
    processor.onaudioprocess=e=>{
      if(!active||generation!==session||socket?.readyState!==1){pos=phase=sum=n=0;return}
      const input=e.inputBuffer.getChannelData(0)
      for(const v of input){
        phase+=12000;sum+=v;n++
        if(phase>=ctx.sampleRate){
          frame[pos++]=Math.max(-32767,Math.min(32767,sum*32767/n))
          phase-=ctx.sampleRate;sum=n=0
          if(pos===600){if(socket.bufferedAmount<4800)socket.send(frame);pos=0}
        }
      }
    }
    if(panel)document.querySelector('#talk').disabled=false
   }catch{if(generation===session){close();show('Mic unavailable')}}
 }
 window.neteamRadio={start,close,status:()=>status}
 addEventListener('blur',()=>transmit(false))
 addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat)transmit(true)})
 addEventListener('keyup',e=>{if(e.code==='KeyV')transmit(false)})
 addEventListener('pagehide',close)
 if(panel){
   const ticket=location.hash.slice(1)
   history.replaceState(null,'',location.pathname)
   document.querySelector('#join').onclick=()=>start(ticket)
   document.querySelector('#stop').onclick=close
   document.querySelector('#talk').onpointerdown=()=>transmit(true)
   for(const k of ['pointerup','pointercancel'])addEventListener(k,()=>transmit(false))
 }
})()
