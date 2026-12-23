extends Node

const face=preload("res://art/barlow.woff2")
const body=preload("res://art/inter.woff2")
const amber="#ffba4a"
const ice="#6ae8fc"
const white="#f1f6ff"
const dim="#a1b6cd"
const shade="#101e30ed"
const dark="#070f1d"
const titles=["Marcus","Sophia","Arjun","Mia","Priya","James","Aisha","Kenji","Olivia"]
const controls={
 "breach":"WASD   Move     1–4   Guns     LEFT   Fire     RIGHT   Aim     R   Reload     CTRL   Crouch     E   Upload",
 "pulse":"WASD  Move    /    Mouse  Aim    /    Left  Fire    /    Right  Grapple    /    Q  Sight    /    Space  Jump    /    Shift  Dash    /    E  Upload",
 "apex":"W  Drive    /    S  Brake    /    A D  Steer    /    Space  Drift    /    Shift  Nitro    /    Click  Blasters    /    E  Item    /    C  Camera",
 "orbit":"Mouse  Aim    /    W S  Forward & reverse    /    A D  Strafe    /    Left  Fire    /    Space  Charge    /    Shift  Dash    /    E  Reflect"
}
var data
var ui=Control.new()
var sound=preload("res://sound.gd").new()
var cfg=ConfigFile.new()
var profile_path="user://profile.cfg"
var server="http://127.0.0.1:4802"
var tour=preload("res://tour.gd").new()
var version="8.2.3" if OS.has_feature("web") else "8.2.0"
var quick_link=false
var customizing=false
var more_options=false
var diagnostics=false
var pending_scene={}
var waiting_draw=false
var sync_frame=false
var hub=preload("res://hub.gd").new()
var month=false
var invite={}
var jitter=0.
var missing=0
var received=0
var check_bench=0.
var bench_frames=0
var theater=preload("res://reel.gd").new()
var threat=""
var inspect=false
var look={"paint":0,"bodykit":0,"plane":0,"livery":0,"badge":"","plate":"","spoiler":1,"rim":0,"glow":0,"car":0,"hair":0,"style":0,"kit":0}
var gun=0
var selecting=""
var vote=""
var cup_history=false
var previews={}
var browser=OS.has_feature("web")
var requested_game=""
var need_lock=false
var socket
var connected=false
var link=""
var offline=false
var portfile=""
var port=0
var timer=0
var retry=0
var ping=0
var me=""
var nickname=""
var avatar=0
var key=""
var quality=1
var video={"shadows":true,"wet":true,"details":true,"adaptive":true,"vsync":true}
var broadcast=false
var voice_on=false
var voice_status=""
func toggle_voice():
 if voice_on:
  JavaScriptBridge.eval("window.neteamRadio?.close()")
  voice_on=false
  paint()
  return
 if not server.begins_with("https://"):
  alert("Microphone access requires a trusted HTTPS server.")
  return
 send({"type":"voiceTicket"})
var switch_at=0
var sense=1.0
var invert=false
var volume=.83
var muted=false
var page="lobby"
var lobby={}
var scores={}
var week=false
var solo=false
var filter=""
var result={}
var notice=""
var expire=0
var banner
var world
var info={}
var latest={}
var playback=preload("res://playback.gd").new()
var recv=0.
var hud_tick=-999999
var hud_tab=false
var hud_place=1
var hud_board=""
var hud_target_id=""
var net_at=0
var follow=0
var player={}
var yaw=0.0
var pitch=0.0
var view={}
var action_clock=0.0
var resolution=preload("res://resolution.gd").new()
var menu=false
var fx=[]
var fx_tick=-1
var hud={}
var hurt=0.0
var marker=0.0
var marker_crit=false
var message=""
var until=0
var last_count=4

func _ready():
 data=JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
 for arg in OS.get_cmdline_user_args():
  if arg.begins_with("--server="):server=arg.substr(9)
  if arg.begins_with("--version="):version=arg.substr(10)
 if browser:
  var location=JavaScriptBridge.get_interface("window").location
  server=location.origin
  requested_game=String(location.hash).trim_prefix("#")
  quick_link=requested_game.begins_with("quick-")
  if quick_link:requested_game=requested_game.substr(6)
  if requested_game in ["apex","pulse","orbit","breach"]:
   JavaScriptBridge.eval("history.replaceState(null,'',location.pathname+location.search)")
  elif requested_game!="tv":
   requested_game=""
 cfg.load(profile_path)
 key=pref("key",Crypto.new().generate_random_bytes(16).hex_encode())
 nickname=pref("name",OS.get_environment("USERNAME").left(16))
 if nickname.is_empty():nickname="Player"
 avatar=pref("avatar",0)
 for k in look:look[k]=str(pref(k,"")) if k in ["plate","badge"] else int(pref(k,look[k]))
 sound.music=pref("music",true)
 sound.radio=pref("radio",true)
 volume=pref("volume",.83)
 sense=pref("sense",1.0)
 invert=pref("invert",false)
 # Default existing and new office profiles to Fast once. Preserve the previous choice.
 quality=clampi(int(pref("render81",0)),0,3)
 for k in video:video[k]=pref(k,true)
 apply_frame_pacing()
 tour.start(self)
 # Older builds auto-saved "full" even when nobody chose a window mode.
 # Only a deliberate F / Settings action overrides the new launch default.
 if not browser and pref("launch_fullscreen",true) and not "--windowed" in OS.get_cmdline_args():
  DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
 var layer=CanvasLayer.new()
 add_child(layer)
 layer.add_child(ui)
 ui.set_anchors_preset(Control.PRESET_CENTER)
 ui.offset_left=-720;ui.offset_right=720;ui.offset_top=-405;ui.offset_bottom=405
 ui.mouse_filter=Control.MOUSE_FILTER_IGNORE
 add_child(sound)
 save()
 dial()
func pref(k,v):
 return cfg.get_value("user",k,v)
func apply_frame_pacing():
 if browser or DisplayServer.get_name()=="headless":return
 DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if video.vsync else DisplayServer.VSYNC_DISABLED)
 Engine.max_fps=0 if video.vsync else 240
func target_fps():
 if not browser and not video.vsync:return 120.
 var hz=DisplayServer.screen_get_refresh_rate()
 return clampf(hz if hz>0. else 60.,60.,120.)
func set_text(lbl,s):
 if lbl.text!=s:lbl.text=s
func save():
 if tour.tv:return
 var opts={"key":key,"name":nickname,"avatar":avatar,"volume":volume,"sense":sense,"invert":invert,"render81":quality}
 opts.merge(look)
 opts.merge(video)
 opts.hd8=tour.hd
 opts.music=sound.music
 opts.radio=sound.radio
 for k in opts:cfg.set_value("user",k,opts[k])
 cfg.save(profile_path)
 sound.set_level(0 if muted else volume)
func dial():
 if socket:socket.close()
 socket=WebSocketPeer.new()
 socket.inbound_buffer_size=1048576
 socket.max_queued_packets=200
 connected=false;me="";lobby={};retry=Time.get_ticks_msec()+5000
 link="CONNECTING"
 var url="ws://127.0.0.1:"+str(port) if offline else server.replace("http","ws")
 socket.connect_to_url(url+"/ws")
 # Direct web links already show the selected game's artwork. Avoid decoding
 # every lobby poster and creating controls that would be discarded immediately.
 if not requested_game:paint()
func switch_server():
 offline=not offline
 solo=offline;page="lobby";scores={}
 if not offline or port>0:dial();return
 if socket:socket.close()
 socket=null;connected=false;me="";lobby={}
 var path=OS.get_executable_path().get_base_dir()
 if OS.has_feature("editor"):path=ProjectSettings.globalize_path("res://../windows/out")
 portfile="user://port-"+str(OS.get_process_id())+".txt"
 if FileAccess.file_exists(portfile):DirAccess.remove_absolute(ProjectSettings.globalize_path(portfile))
 var pid=OS.create_process(path+"/node.exe",[path+"/practice.cjs","--practice",str(OS.get_process_id()),ProjectSettings.globalize_path(portfile),ProjectSettings.globalize_path("user://training")])
 link="STARTING PRACTICE" if pid>0 else "PRACTICE UNAVAILABLE"
 retry=Time.get_ticks_msec()+9000
 paint()
func send(msg):
 if socket and socket.get_ready_state()==WebSocketPeer.STATE_OPEN:socket.send_text(JSON.stringify(msg))
func poll(now):
 if not socket:
  if offline and portfile and FileAccess.file_exists(portfile):
   port=int(FileAccess.get_file_as_string(portfile))
   if port>0:
    DirAccess.remove_absolute(ProjectSettings.globalize_path(portfile));dial()
  elif offline and portfile and now>retry:
   link="PRACTICE UNAVAILABLE";portfile="";paint()
  return
 socket.poll()
 var state=socket.get_ready_state()
 if state==WebSocketPeer.STATE_OPEN:
  if not connected:
   if not browser:socket.set_no_delay(true)
   connected=true
   send({"type":"hello","protocol":82,"web":browser,"readySignal":true,"key":key,"name":nickname,"avatar":avatar}.merged(look))
  while socket and socket.get_available_packet_count()>0:
   var d=JSON.parse_string(socket.get_packet().get_string_from_utf8())
   if d and d is Dictionary:
    if d.type=="start":
     pending_scene=d
     waiting_draw=true
     if browser:JavaScriptBridge.eval("window.arcadeLaunch?.prepare()")
     box(-1600,-800,4800,2400,"#070e1af5")
     label("GETTING READY",180,301,1080,52,20,ice,1)
     label(data.games[d.game].name.to_upper(),110,355,1220,91,62,white,1,true)
     label(data.modes[d.game][d.mode].name+"    /    "+data.maps[d.game][d.mapId].name,150,461,1140,42,22,white,1)
     RenderingServer.frame_post_draw.connect(func():waiting_draw=false,CONNECT_ONE_SHOT)
     return
    receive(d)
  if now>timer:
   send({"type":"ping","now":now,"ms":ping,"fps":Engine.get_frames_per_second()})
   timer=now+1800
 elif state==WebSocketPeer.STATE_CLOSED and (connected or link=="CONNECTING"):
  if world:finish()
  link="RECONNECTING";me="";connected=false;lobby={}
  retry=now+2500
  paint()
 elif now>retry:dial()
func receive(d):
 match d.type:
  "welcome":
   me=d.id;link="PRACTICE" if offline else "LAN"
   if page=="scores":go("scores")
  "voiceTicket":
   if not world or not menu or info.spectating or typeof(d.ticket)!=TYPE_STRING or d.ticket.length()!=48 or not d.ticket.is_valid_hex_number():return
   if browser:
    voice_on=true
    voice_status="Connecting"
    JavaScriptBridge.eval("(()=>{const start=()=>window.neteamRadio.start('"+d.ticket+"');if(window.neteamRadio)return start();const s=document.createElement('script');s.src='/voice.js';s.onload=start;document.head.appendChild(s)})()")
    paint()
   else:OS.shell_open(server+"/voice.html#"+d.ticket)
  "pong":ping=Time.get_ticks_msec()-int(d.now)
  "lobby":
   lobby=d
   if requested_game:
    var game=requested_game
    requested_game=""
    if not world and not current():
     for room_info in lobby.rooms:
      if room_info.game==game:
       var action="watch" if room_info.playing and room_info.members.size()>=9 else "queue" if room_info.members.size()>=9 else "join"
       send({"type":action,"game":game,"quick":quick_link})
       quick_link=false
       return
   if not current():customizing=false
   if not world and page=="lobby":paint()
  "invite":
   invite=d
   if not world:paint()
  "start":
   invite={}
   theater.reset()
   missing=0;received=0;jitter=0.;inspect=false
   if d.game=="breach":
    d.title=d.game
    d.game="pulse"
   if world:finish()
   selecting="";vote="";gun=0;customizing=false;sync_frame=browser
   info=d;yaw=d.yaw;pitch=d.get("pitch",0);follow=0;last_count=4
   world=preload("res://world.gd").new()
   add_child(world)
   for k in ["details","wet","shadows"]:world.set(k,video[k] and quality>0)
   switch_at=0
   broadcast=tour.tv
   world.hd_pack=tour.hd and quality>0
   world.build(data,d,quality)
   if d.mode=="relay":
    for site in world.level.get("sites",data.sites):
     var at=Vector3(site.x,0,site.z)
     world.text3(world,site.name,at+Vector3.UP*3,1.5,amber).billboard=BaseMaterial3D.BILLBOARD_ENABLED
     world.part(world.group(world),"+"+amber,at+Vector3.UP*.08,Vector3(6,.4,6),Vector3.ZERO,"ring")
   playback.reset(info.game)
   get_viewport().scaling_3d_scale=resolution.configure(get_window().size,quality,Time.get_ticks_msec(),target_fps())
   get_viewport().msaa_3d=Viewport.MSAA_4X if quality==3 else Viewport.MSAA_2X if quality==2 else Viewport.MSAA_DISABLED
   page="lobby";menu=false
   capture();paint()
  "frame":
   if not world:return
   if not latest and browser:
    world.prepare_effects()
    RenderingServer.frame_post_draw.connect(web_ready,CONNECT_ONE_SHOT)
   var received_at=Time.get_ticks_usec()*.001
   if latest and sync_frame:
    playback.reset(info.game)
    latest={};sync_frame=false
   if latest and latest.tick>0 and d.has("seq"):
    jitter=lerpf(jitter,absf(received_at-recv-(d.tick-latest.tick)*1000./60.),.13)
    missing+=maxi(0,int(d.seq-latest.get("seq",d.seq))-1)
    received+=1
   latest=d;recv=received_at
   playback.push(d,recv)
   theater.record(d,me,info)
   # On resume, old tracers and their sounds would all play in one frame.
   # Preserve gameplay notifications, orientation and the original replay.
   if fx and d.tick-fx_tick>10:
    fx=fx.filter(func(e):return e.type!="ray")
    fx_tick=d.tick
   if not fx:fx_tick=d.tick
   for e in d.events:
    if e.type=="spawn" and e.id==me:yaw=e.yaw;pitch=e.get("pitch",0)
    fx.append(e)
  "end":
   if tour.tv:tour.after=Time.get_ticks_msec()+6000;tour.cue=false
   theater.archive()
   finish();result=d;page="results";paint()
   sound.callout("won" if d.rows.any(func(row):return row.id==me and row.win) else "over")
  "watchStopped":finish();paint()
  "scores":
   scores=d
   if page=="scores" and not world:paint()
  "linked":
   key=d.key;nickname=d.name;avatar=int(d.avatar);save();page="lobby";dial()
  "pairCode":alert("Enter "+d.code+" in Settings on the new PC within two minutes.")
  "replaced":
   socket.close();socket=null;me="";lobby={};link="PROFILE IN USE";finish();paint()
  "error":
   if not world and not banner:paint()
   alert(d.message)
func web_ready():
 JavaScriptBridge.eval("window.arcadeLaunch?.finish()")
 send({"type":"loaded"})
func capture():
 var wants=world and (info.game=="pulse" or world.wings) and not menu and not info.spectating
 need_lock=browser and wants
 Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if wants and not browser else Input.MOUSE_MODE_VISIBLE
func finish():
 if browser and voice_on:
  JavaScriptBridge.eval("window.neteamRadio?.close()")
  voice_on=false
 if world:world.queue_free()
 world=null;latest={};player={};view={};fx.clear();menu=false
 hud_tick=-999999;hud_tab=false;hud_place=1;hud_board="";hud_target_id="";net_at=0
 playback.reset("")
 get_viewport().scaling_3d_scale=1
 get_viewport().msaa_3d=Viewport.MSAA_DISABLED
 sound.stop();capture();hurt=0;marker=0;until=0
func alert(s):
 notice=s;expire=Time.get_ticks_msec()+4700
 if is_instance_valid(banner):banner.text=s
func element(o,x,y,w,h):
 ui.add_child(o)
 o.position=Vector2(x,y);o.size=Vector2(w,h)
 return o
func box(x,y,w,h,color):
 var o=ColorRect.new()
 o.color=Color(color)
 o.mouse_filter=Control.MOUSE_FILTER_IGNORE
 return element(o,x,y,w,h)
func label(s,x,y,w,h,size=18,c=white,align=0,strong=false):
 var l=Label.new()
 l.text=str(s)
 l.add_theme_font_override("font",face if strong else body)
 l.add_theme_font_size_override("font_size",size)
 l.add_theme_color_override("font_color",Color(c))
 if world:
  l.add_theme_color_override("font_shadow_color",Color("#020714cf"))
  l.add_theme_constant_override("shadow_offset_y",2)
  l.add_theme_constant_override("shadow_offset_x",1)
 l.horizontal_alignment=align;l.vertical_alignment=1;l.clip_text=true
 return element(l,x,y,w,h)
func art(file,x,y,w,h,crop=true):
 var o=TextureRect.new()
 if browser and (file.ends_with("-map.webp") or file in ["vanguard.webp","apex.webp","orbit.webp","breach.webp"]):
  var id=file.trim_suffix("-map.webp")
  o.texture=previews.get(id,preload("res://art/skyline.webp"))
  if not previews.has(id):
   var req=HTTPRequest.new()
   o.add_child(req)
   req.request_completed.connect(func(ok,status,_headers,body):
    req.queue_free()
    if ok!=HTTPRequest.RESULT_SUCCESS or status!=200:return
    var img=Image.new()
    if img.load_webp_from_buffer(body)!=OK:return
    if previews.size()>=12:previews.erase(previews.keys()[0])
    previews[id]=ImageTexture.create_from_image(img)
    o.texture=previews[id])
   req.call_deferred("request",server+("/map-"+id+".webp" if file.ends_with("-map.webp") else "/"+file))
 else:o.texture=load("res://art/"+file)
 o.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 o.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED if crop else TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 o.mouse_filter=Control.MOUSE_FILTER_IGNORE
 return element(o,x,y,w,h)
func button(s,x,y,w,cb,hot=false,enabled=true,h=46):
 var b=Button.new()
 b.text=s;b.disabled=not enabled;b.focus_mode=Control.FOCUS_NONE
 b.add_theme_font_override("font",face)
 b.add_theme_font_size_override("font_size",21)
 for k in ["normal","hover","pressed","disabled"]:
  var style=StyleBoxFlat.new()
  style.bg_color=Color((amber if hot else "#22354c") if k=="normal" else "#111e2c" if k=="disabled" else "#fff1cd" if hot else "#34516c")
  style.set_corner_radius_all(5)
  b.add_theme_stylebox_override(k,style)
  b.add_theme_color_override("font_"+("" if k=="normal" else k+"_")+"color",Color("#6d8197" if k=="disabled" else dark if hot else white))
 b.pressed.connect(func():sound.play("switch_003",-17,1.23);cb.call())
 return element(b,x,y,w,h)
func entry(value,placeholder,x,y,w):
 var o=LineEdit.new()
 o.text=value;o.placeholder_text=placeholder;o.max_length=16
 o.add_theme_font_override("font",body);o.add_theme_font_size_override("font_size",19)
 return element(o,x,y,w,50)
func go(k):
 more_options=false
 selecting=""
 page=k
 if k=="scores":
  send({"type":"scores","week":week,"month":month,"game":filter,"practice":solo})
 paint()
func current():
 for r in lobby.get("rooms",[]):
  for u in r.members+r.waiting:
   if u.id==me:return r
 return null
func paint():
 if browser and not world:JavaScriptBridge.eval("window.arcadeLaunch?.finish()")
 for o in ui.get_children():ui.remove_child(o);o.queue_free()
 hud={}
 if world:
  draw_hud()
  return
 box(-2000,-1000,5600,3000,dark)
 art("skyline.webp",0,0,1440,810).modulate=Color("#35486588")
 box(0,0,1440,810,"#050c18a6")
 box(-1800,0,5040,91,"#0b0d12")
 box(0,90,1440,1,"#ffffff22")
 var mark=art("company.png",54,16,42,58,false)
 var symbol=AtlasTexture.new()
 symbol.atlas=mark.texture
 symbol.region=Rect2(0,0,164,233)
 mark.texture=symbol
 label("NETEAM",105,14,118,62,33,white,0,true)
 label("ARCADE",213,14,125,62,33,amber,0,true)
 var i=0
 for k in ["lobby","scores","settings"]:
  var nav=button(["PLAY","STANDINGS","SETTINGS"][i],464+i*164,23,152,go.bind(k))
  nav.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
  nav.add_theme_color_override("font_color",white if page==k else dim)
  if page==k:box(486+i*164,88,108,3,amber)
  i+=1
 if look.badge:hub.badge(self,look.badge,996,20,50)
 label(nickname,1056,11,319,40,22,white,2,true)
 label(link+"    /    "+str(lobby.get("online",[]).size())+" ONLINE",978,47,397,27,14,ice,2)
 var r=current()
 match page:
  "settings":settings()
  "scores":board()
  "results":results()
  _:
   if r:room(r)
   else:home()
 box(52,741,1336,1,"#3b4c62")
 label("NETEAM SOLUTIONS    /    "+("WEB   " if browser else "WINDOWS   ")+version,54,753,392,42,14,dim)
 banner=label(notice,440,751,797,43,16,amber,1)
 if invite and not r and not selecting:
  button(invite.name+"    /    JOIN "+data.games[invite.game].name.to_upper(),401,746,528,func():send({"type":"join","game":invite.game});invite={};paint(),true)
  button("DISMISS",936,746,164,func():invite={};paint())
 if selecting:picker(r)
 if not browser:button("EXIT",1268,751,118,get_tree().quit.bind(0),false,true,40)
func home():
 if FileAccess.file_exists(theater.local):button("LAST REEL",914,123,219,theater.watch_saved.bind(self))
 label("SELECT A GAME",53,102,800,83,58,white,0,true)
 if not browser:button("RETURN TO LAN" if offline else "OFFLINE PRACTICE",1160,123,224,switch_server)
 var i=0
 for g in ["pulse","apex","orbit","breach"]:
  var x=54+(i%4)*336
  var y=192
  var game=data.games[g]
  var r=null
  for slot in lobby.get("rooms",[]):
   if slot.game==g:r=slot;break
  var live=r and r.playing
  var cover=art(("vanguard" if g=="pulse" else g)+".webp",x,y,322,486)
  var shade_map=GradientTexture2D.new()
  shade_map.gradient=Gradient.new()
  shade_map.gradient.offsets=PackedFloat32Array([0.,.28,.57,1.])
  shade_map.gradient.colors=PackedColorArray([Color("#090b1024"),Color("#090b1000"),Color("#090b10ee"),Color("#090b10")])
  shade_map.fill_to=Vector2.DOWN
  var fade=element(TextureRect.new(),x,y,322,486)
  fade.texture=shade_map
  fade.mouse_filter=Control.MOUSE_FILTER_IGNORE
  box(x,y,322,3,game.color)
  box(x+18,y+12,90,31,"#080c14e6")
  box(x+30,y+25,6,6,"#ff6f57" if live else "#55e5ac" if r else dim)
  label("CUP" if r and r.get("cup") else "LIVE" if live else "OPEN" if r else "LAN",x+46,y+12,60,31,14,white)
  label(game.genre.to_upper(),x+18,y+271,288,27,15,game.color)
  label(game.name.to_upper(),x+17,y+297,288,65,40,white,0,true)
  var status=link
  if r:status=("Friday Cup   /   %d of %d"%[r.cup,r.total] if r.get("cup") else data.maps[g][r.mapId].name)+"   /   "+str(r.members.size())+" of 9 players"
  label(status,x+19,y+365,288,32,15,white)
  var full=r and r.members.size()>=9
  var waiting=r and not live and r.members.size()>0
  var caption=("WATCH" if live else "JOIN QUEUE") if full else "JOIN LIVE" if live else "JOIN ROOM" if waiting else "PLAY NOW"
  var enter=button(caption,x+18,y+415,120 if live and not full else 162 if not waiting or full else 286,send.bind({"type":"join","game":g,"quick":true}),true,r!=null,46)
  enter.get_theme_stylebox("normal").bg_color=Color(game.color)
  if live:
   if not full:button("WATCH",x+145,y+415,78,send.bind({"type":"watch","game":g}))
   button("NEXT",x+(188 if full else 228),y+415,116 if full else 76,send.bind({"type":"queue","game":g}))
  elif not waiting:
   button("ROOM",x+188,y+415,116,send.bind({"type":"join","game":g}),false,r!=null)
  i+=1
 if not me and not offline:button("RETRY",949,123,190,dial)
func room(r):
 tour.prepare(self,r)
 var game=r.game
 var map=data.maps[game][r.mapId]
 var host=r.members.size()>0 and r.members[0].id==me and not r.playing
 var queued=r.waiting.any(func(u):return u.id==me)
 label(("NEXT MATCH" if queued else data.games[game].name.to_upper())+"    /    "+map.name.to_upper(),54,99,1130,81,45,white,0,true)
 button("LEAVE ROOM",1198,116,186,send.bind({"type":"leave"}))
 box(54,186,884,477,shade)
 art(r.mapId+"-map.webp",54,186,884,189)
 box(54,329,884,46,"#030d1bea")
 label(map.hint,71,329,857,46,16,white)
 var modes=data.modes[game]
 if customizing and game=="pulse" and host and not r.get("cup"):
  button("FRIDAY CUP    /    SET UP",899,116,282,open_picker.bind("cup"))
 if not customizing:
  label(modes[r.mode].name.to_upper(),82,392,810,59,36,white,0,true)
  label(modes[r.mode].hint,84,453,776,80,20,dim).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
  label("%d bots   •   "%int(r.bots)+str(r.difficulty).capitalize(),84,570,392,60,21,ice)
  if not queued and not r.get("cup"):
   button("CUSTOMIZE" if host else "VOTE FOR MAP",610,570,300,func():
    if host:customizing=true;paint()
    else:open_picker("map"),false,true,55)
 else:
  button("DONE",655,195,257,func():customizing=false;paint(),true)
  label("GAME MODE",76,387,395,32,15,ice)
  label("VOTE FOR LOCATION" if not r.playing and not r.get("cup") else "LOCATION",506,387,395,32,15,ice)
  button(modes[r.mode].name+"    ›",74,422,410,open_picker.bind("mode"),true,host and not r.get("cup"),59)
  button(map.name+"    ›",504,422,410,open_picker.bind("map"),false,not queued and not r.playing and not r.get("cup"),59)
  label(modes[r.mode].hint,75,487,833,81,18,white).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
  label("BOTS   "+str(int(r.bots)),74,585,98,47,24,white,0,true)
  button("-",175,585,58,send.bind({"type":"bots","count":r.bots-1}),false,host and r.bots>0)
  button("+",239,585,58,send.bind({"type":"bots","count":r.bots+1}),false,host and r.bots+r.members.size()<9)
  for j in 3:
   var k=["casual","mixed","sharp"][j]
   button(k.to_upper(),403+j*174,585,164,send.bind({"type":"difficulty","difficulty":k}),r.difficulty==k,host or r.difficulty==k)
 box(955,186,429,477,shade)
 if not offline:button("INVITE",1246,207,108,open_picker.bind("invite"),false,not queued,39)
 label("CREW   /   "+str(r.members.size())+" OF 9",981,201,370,50,31,ice,0,true)
 for j in r.members.size():
  var u=r.members[j]
  if u.get("badge"):hub.badge(self,u.badge,981,255+j*32,26)
  label(("       " if u.get("badge") else "%02d    "%(j+1))+u.name+("   /   HOST" if j==0 else "")+("    •    "+u.title if u.get("title") else ""),981,252+j*32,390,31,15,amber if u.id==me else white)
 label(str(r.waiting.size())+" waiting    /    "+str(int(r.audience))+" watching",981,546,392,37,16,dim)
 if queued:
  button("WATCH MATCH",976,591,185,send.bind({"type":"watch","game":game}),true,r.playing)
  button("JOIN NOW",1174,591,185,send.bind({"type":"join","game":game}),false,r.playing and r.members.size()<9)
 else:button("CUP   /   ROUND %d"%r.cup if r.get("cup") else "START MATCH" if host else "WAITING FOR HOST",977,587,383,send.bind({"type":"start"}),true,host and not r.get("cup"),55)
 label("Mouse   Aim      W S   Thrust      LEFT   Fire      E   Drop payload      C   Camera" if r.mode=="bombing" else "Mouse   Aim     W S   Thrust     A D   Strafe     SHIFT   Boost     LEFT   Fire     RIGHT   Missile     SPACE   Charge     E   Reflect     C   Camera" if modes[r.mode].get("family")=="air" else "W S   Drive & reverse      A D   Turn      SPACE   Drift      SHIFT   Boost      E   Item      C   Camera" if modes[r.mode].get("family")=="road" else controls[game],56,675,1320,48,17,white,1)
func open_picker(k):
 selecting=k
 paint()
func choose_item(k):
 send({"type":"mapVote" if selecting=="map" and current().members[0].id!=me else selecting,("mode" if selecting=="mode" else "mapId"):k})
 open_picker("")
func customize(k,i):
 look[k]=i
 save()
 send({"type":"profile","name":nickname,"avatar":avatar}.merged(look))
 paint()
func picker(r):
 if selecting not in ["style","trim","career","badge","video","garage"] and not r:
  selecting=""
  return
 box(-1700,-800,4900,2400,"#020811dc").mouse_filter=Control.MOUSE_FILTER_STOP
 box(129,111,1182,583,"#101c2c")
 box(129,111,1182,4,amber)
 label({"garage":"PAINT & BODY","custom":"BUILD YOUR CUP","video":"GRAPHICS OPTIONS","style":"CREW & GARAGE","trim":"VEHICLES & AIRCRAFT","badge":"DESIGN YOUR AVATAR","invite":"INVITE A COLLEAGUE","career":"MY CAREER","cup":"CHOOSE YOUR TOURNAMENT","mode":"SELECT GAME MODE","map":"SELECT LOCATION"}[selecting],173,132,750,72,43,white,0,true)
 button("DONE",1087,148,178,open_picker.bind(""))
 if selecting=="video":
  var j=0
  for k in video:
   if browser and k=="vsync":continue
   label({"shadows":"Sun shadows","wet":"Wet surface reflections","details":"Rain, glow, impact marks and sun movement","adaptive":"Adaptive resolution on Fast and Balanced","vsync":"V-Sync (OFF unlocks 120+ FPS on 60 Hz screens)"}[k],177,218+74*j,760,56,22,white)
   button("ON" if video[k] else "OFF",965,222+74*j,279,func():video[k]=not video[k];apply_frame_pacing();save();paint(),video[k])
   j+=1
  tour.video(self)
  return
 if selecting=="custom":tour.custom(self);return
 if selecting=="garage":tour.garage(self);return
 if selecting=="badge":hub.editor(self);return
 if selecting=="cup":
  var presets=["classic","lunch","all"]
  for j in 3:
   var id=presets[j]
   button(["ORIGINAL   /   8 ROUNDS","LUNCH BREAK   /   4 ROUNDS","SQUAD MIX   /   6 ROUNDS"][j],180,235+j*119,422,func():send({"type":"cup","preset":id});open_picker(""),j==2,true,76)
   label(["Laser, battle racing, disguise, squad and flag games","Snipers, stunts, sky duel and tactical uplinks","Breach Ops, rally, arsenal, air soccer and heavy"][j],632,235+j*119,638,76,20,white)
  button("CUSTOM CUP",180,595,422,open_picker.bind("custom"))
  return
 if selecting=="invite":hub.invite(self);return
 if selecting=="career":hub.profile(self);return
 if selecting=="trim":
  showroom()
  button("PAINT & BODY KITS",176,211,413,open_picker.bind("garage"))
  var plate=entry(look.plate,"Plate • 8 characters",176,268,368)
  plate.max_length=8
  button("SAVE PLATE",556,268,252,func():customize("plate",plate.text.to_upper()),true)
  var lists={"livery":["Stock","Cyan","Ember","Ice"],"rim":["5 spokes","8 spokes","12 spokes"],"spoiler":["Clean","Touring","Race"],"glow":["Off","Turquoise","Coral","Purple"]}
  var j=0
  for k in lists:
   label(k.to_upper(),174,323+j*78,502,37,16,ice)
   var w=650./lists[k].size()
   for n in lists[k].size():button(lists[k][n],174+n*w,358+j*78,w-7,customize.bind(k,n),look[k]==n,true,42)
   j+=1
  for j2 in 3:button(["KESTREL","SWIFT","ATLAS"][j2],864+j2*136,520,132,customize.bind("plane",j2),look.plane==j2)
  label("AIRCRAFT   /   BALANCED • AGILE • ARMORED",866,478,412,39,16,ice)
  button("BACK TO CREW",866,594,400,open_picker.bind("style"))
  return
 if selecting=="style":
  button("CARS & AIRCRAFT",817,148,245,open_picker.bind("trim"))
  showroom()
  var options={"style":["Original","Azure","Tangerine","Jade","Violet"],"hair":["Original","Beanie","Cap","Headset","Bun","Curls"],"kit":["ID badge","Tool pack","Glasses","Comms","Courier"],"car":data.cars}
  var j=0
  for k in options:
   label({"style":"Crew color","hair":"Headwear","kit":"Equipment","car":"Vehicle"}[k],174,211+j*111,623,38,18,ice)
   var w=(1094. if k=="car" else 670.)/options[k].size()
   for n in options[k].size():
    button(options[k][n],174+n*w,253+j*111,w-8,customize.bind(k,n),look[k]==n,true,52)
   j+=1
  return
 var modes=selecting=="mode"
 var items=(data.modes[r.game] if modes else data.maps[r.game]).duplicate()
 var family=data.modes[r.game][r.mode].get("family","")
 var j=0
 for k in items:
  if not modes:
   if r.game=="pulse" and k in ["treasury","highrise"]:continue
   var fixed={"range":"terminal","attack":"manhattan","ravine":"canyon","rescue":"cloud","campaign":"cloud","bombing":"cloud","royale":"park"}
   if fixed.has(r.mode) and fixed[r.mode]!=k:continue
   if r.mode in ["pursuit","stunt"] and not items[k].get("tour"):continue
   if items[k].get("tour") and r.mode not in ["sprint","rally","drift","knockout","pursuit","stunt"]:continue
   if items[k].get("airOnly") and family!="air":continue
   if r.game=="apex":
    if family=="road" and k=="coast":continue
    if family!="road" and items[k].get("roadOnly"):continue
    if r.mode=="roam" and k!="neon":continue
   if r.mode=="roof" and k!="bridge" or r.mode=="escort" and k!="hq":continue
   if k=="gap" and r.mode in ["last","departments","hide","props"]:continue
  var count=r.get("ballots",[]).count(k) if not modes else 0
  var btn=button(items[k].name+("  •  %d"%count if count else ""),174+(j%5)*220,224+floori(j/5.)*88,210,choose_item.bind(k),k==(r.mode if modes else r.mapId),true,74)
  btn.tooltip_text=items[k].hint
  j+=1
 label("Hover for details. The host chooses for everyone in the room." if modes else "Most votes wins. The host breaks ties.",174,602,1080,53,18,dim)
func showroom():
 var panel=SubViewportContainer.new()
 element(panel,864,210,401,255 if selecting=="trim" else 324)
 panel.mouse_filter=Control.MOUSE_FILTER_IGNORE
 panel.stretch=true
 var stage=SubViewport.new()
 stage.own_world_3d=true
 stage.size=Vector2i(401,324)
 panel.add_child(stage)
 var studio=preload("res://world.gd").new()
 stage.add_child(studio)
 var sky=Environment.new()
 sky.background_mode=Environment.BG_COLOR
 sky.background_color=Color("#21364d")
 sky.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 sky.ambient_light_color=Color("#d5ebff")
 sky.ambient_light_energy=.72
 studio.night=false
 studio.cam.environment=sky
 studio.add_child(studio.cam)
 studio.cam.position=Vector3(0,1.42,4.03)
 studio.cam.look_at(Vector3(0,.9,0))
 studio.cam.fov=35
 studio.cam.current=true
 for s in [-1,1]:
  var light=DirectionalLight3D.new()
  studio.add_child(light)
  light.rotation_degrees=Vector3(-36,34 if s==1 else -140,0)
  light.light_color=Color("#ffe6cb" if s==1 else "#5edcff")
  light.light_energy=1.61
 var p={"id":"preview","name":nickname,"avatar":avatar}.merged(look)
 studio.game="pulse"
 studio.laser.build()
 var runner=studio.actor(p)
 runner.root.position=Vector3(-.59,0,.72)
 runner.root.rotation.y=.47
 runner.tag.visible=false
 runner.cable.visible=false
 runner.rifle.visible=false
 runner.hat.position=runner.runner.pos(runner.runner.bones.Head)+Vector3.UP*.05
 runner.vest.position=runner.runner.pos(runner.runner.bones.Spine2)
 runner.top.visible=false
 studio.game="apex"
 p.id="car"
 var car=studio.actor(p)
 car.tag.visible=false
 car.root.position=Vector3(.64,.08,-.7)
 car.root.scale=Vector3.ONE*.52
 car.root.rotation.y=-.82
 var spin=car.root.create_tween().set_loops()
 spin.tween_property(car.root,"rotation:y",TAU-.82,14.).from(-.82)
 for jet in car.glow:jet.visible=false
 studio.part(studio.group(studio),"#354761",Vector3(0,-.11,0),Vector3(14,.18,14))
 studio.part(studio.group(studio),"+#45edff",Vector3(-.59,0,.72),Vector3(1.44,.09,1.44),Vector3.ZERO,"filament")
 label(data.roles[avatar]+"     /     "+data.cars[look.car],864,535,401,34,18,ice,1)
func simple_settings():
 label("SETTINGS",54,102,700,80,55,white,0,true)
 button("ALL SETTINGS",1135,120,247,func():more_options=true;paint())
 box(54,191,643,514,shade)
 box(716,191,667,514,shade)
 label("PLAYER",84,216,540,54,32,ice,0,true)
 var field=entry(nickname,"Player name",85,293,393)
 var commit=func():
  nickname=field.text.strip_edges().left(16)
  if nickname=="":nickname="Player"
  save()
  send({"type":"profile","name":nickname,"avatar":avatar}.merged(look))
  alert("Name saved")
 button("SAVE",494,293,172,commit,true,true,50)
 field.text_submitted.connect(func(_value):commit.call())
 label("SOUND",84,382,400,46,26,white,0,true)
 for row in 2:
  var slider=HSlider.new()
  slider.min_value=.2 if row else 0.
  slider.max_value=2.6 if row else 1.
  slider.step=.01
  slider.value=sense if row else volume
  element(slider,86,430+133*row,574,42)
  slider.value_changed.connect(func(v):
   if row:sense=v
   else:volume=v;muted=false
   save())
 label("MOUSE SPEED",84,516,510,46,26,white,0,true)
 button("INVERT MOUSE Y   /   "+("ON" if invert else "OFF"),85,631,579,func():invert=not invert;save();paint(),invert)
 label("GRAPHICS",750,216,580,54,32,ice,0,true)
 for i in 3:
  button(["FAST","BALANCED","HIGH"][i],750+i*206,291,192,func():quality=i;save();paint(),mini(quality,2)==i,true,54)
 label(["Fast skips HD, shadows and extra effects.","Balanced adjusts resolution as you play.","High favors detail on faster PCs.","Ultra is selected in All settings."][quality],751,358,595,56,18,dim)
 button("FULL SCREEN    /    F",750,447,605,fullscreen,DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN)
 button("CREW & GARAGE",750,515,605,open_picker.bind("style"))
 if not browser:button("CHECK FOR UPDATES",750,583,605,update_check)
 else:button("GRAPHICS OPTIONS",750,583,605,open_picker.bind("video"))
 label("NETEAM ARCADE    /    "+version,752,643,604,38,15,dim)

func settings():
 if not more_options:
  simple_settings()
  return
 button("BACK",1190,117,185,func():more_options=false;paint())
 label("ALL SETTINGS",54,102,1100,80,55,white,0,true)
 box(54,191,650,524,shade);box(724,191,661,524,shade)
 label("PLAYER PROFILE",78,203,600,60,30,ice,0,true)
 var field=entry(nickname,"Player name",79,273,394)
 var submit=func():
  nickname=field.text.strip_edges().left(16)
  if nickname=="":nickname="Player"
  save();send({"type":"profile","name":nickname,"avatar":avatar}.merged(look));paint();alert("Profile saved")
 button("SAVE",485,273,189,submit,true,true,50)
 for i in 9:
  var choose=func():
   avatar=i
   submit.call()
  button(data.roles[i],78+(i%3)*201,348+floori(i/3.)*56,192,choose,avatar==i)
 button("AVATAR",489,209,186,func():hub.design=look.badge if look.badge else "0".repeat(64);open_picker("badge"))
 button("CREW & GARAGE",79,538,264,open_picker.bind("style"),true)
 button("GET LINK CODE",355,538,319,send.bind({"type":"pairCode"}),false,not offline and not current())
 var code=entry("","12-character code",79,621,394)
 button("LINK",485,621,189,func():send({"type":"pair","code":code.text.strip_edges().to_upper()}),true,not offline and not current(),50)
 label("VIDEO & INPUT",750,203,600,60,30,ice,0,true)
 button("GRAPHICS",975,210,173,open_picker.bind("video"))
 button("BENCHMARK",1157,210,192,func():check_bench=3.;bench_frames=0;open_picker("style"))
 for i in 4:
  button(["FAST","BALANCED","HIGH","ULTRA"][i],750+i*153,268,142,func():quality=i;save();paint(),quality==i)
 button("FULL SCREEN   /   F",750,334,293,fullscreen,DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN)
 button("INVERT MOUSE Y",1055,334,293,func():invert=not invert;save();paint(),invert)
 for i in 2:
  var s=HSlider.new()
  s.min_value=.2 if i==0 else 0
  s.max_value=2.6 if i==0 else 1
  s.step=.01;s.value=sense if i==0 else volume
  var title="Aim speed" if i==0 else "Volume"
  var value=label(title+"   "+str(roundi(s.value*100))+"%",751,410+i*68,217,44)
  element(s,966,410+i*68,375,44)
  s.value_changed.connect(func(v):
   if i==0:sense=v
   else:volume=v;muted=false
   value.text=title+"   "+str(roundi(v*100))+"%";save())
 button("MUSIC   /   "+("ON" if sound.music else "OFF"),750,523,292,func():sound.music=not sound.music;save();paint(),sound.music,true,39)
 button("ANNOUNCER   /   "+("ON" if sound.radio else "OFF"),1056,523,292,func():sound.radio=not sound.radio;save();paint(),sound.radio,true,39)
 label("VERSION   "+version+"     /     "+server,750,560,591,45,17,dim)
 if browser:label("Reload the tab to get the latest version.",750,620,600,52,17,white)
 else:button("CHECK FOR UPDATES",750,620,597,update_check,true,true,52)
func update_check():
 var app=OS.get_executable_path().get_base_dir().get_base_dir()+"/NeteamArcade.exe"
 if not FileAccess.file_exists(app) or OS.create_process(app,["--check",str(OS.get_process_id())])<=0:alert("Update checks require the installed Windows app.")
func fullscreen():
 var enable=DisplayServer.window_get_mode()!=DisplayServer.WINDOW_MODE_FULLSCREEN
 DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if enable else DisplayServer.WINDOW_MODE_WINDOWED)
 if not browser:cfg.set_value("user","launch_fullscreen",enable)
 save()
 if not world:paint()
func board():
 label("STANDINGS",54,104,400,80,57,white,0,true)
 button("MY CAREER",458,123,209,open_picker.bind("career"))
 button("THIS MONTH",682,123,216,func():month=not month;week=false;go("scores"),month)
 button("LAST 7 DAYS" if week else "ALL TIME",914,123,229,func():week=not week;month=false;go("scores"),week)
 button("PRACTICE" if solo else "RANKED",1161,123,222,func():solo=not solo;go("scores"),true,not offline)
 for i in 5:
  var k=["","pulse","apex","orbit","breach"][i]
  button(["ALL GAMES","PULSE ARENA","APEX RUSH","VOID SHIFT","BREACH OPS"][i],55+i*268,195,257,func():filter=k;go("scores"),filter==k)
 box(54,266,864,441,shade)
 for i in 6:label(["RANK","PLAYER","PLAYED","WINS","AIM","XP"][i],[76,170,430,545,670,796][i],283,110,36,17,ice)
 var rows=scores.get("board",[])
 for j in mini(rows.size(),9):
  var u=rows[j]
  var values=[j+1,u.name,int(u.played),int(u.wins),str(roundi(u.hits*100/u.shots))+"%" if u.shots>0 else "-",int(u.xp)]
  for i in 6:label(values[i],[76,170,430,545,670,796][i],326+40*j,245 if i==1 else 102,38,19,amber if u.id==me else white)
 if not rows:label("Finish a match to post a score.",80,362,773,72,21,dim)
 box(935,266,449,441,shade)
 button("CUP CHAMPIONS   /   Switch" if cup_history else "RECENT WINNERS   /   Switch",953,280,411,func():cup_history=not cup_history;paint())
 if cup_history:
  var wins=scores.get("cups",[]).filter(func(c):return not week or Time.get_unix_time_from_system()-c.ended/1000.<604800)
  for j in mini(8,wins.size()):
   var champion=wins[j].board[0]
   label(champion.name+"    /    %d pts"%champion.points,964,330+j*42,399,38,18,amber)
  if not wins:label("Complete a Friday Cup to qualify.",960,339,410,52,18,dim)
  return
 for j in mini(8,scores.get("history",[]).size()):
  var m=scores.history[j]
  var who=m.results[0].name if m.results.size() else "-"
  var title=data.maps.get(m.game,{}).get(m.mapId,{}).get("name",data.archived.get(m.mapId,"Legacy map"))
  label(title+"    /    "+who,963,330+j*42,406,38,17,white)
func cast_vote(k):
 vote=k
 send({"type":"vote","mapId":k})
 paint()
func results():
 if result.get("cup"):
  var c=result.cup
  label("FRIDAY CUP     /     "+("FINAL" if c.final else "ROUND %d OF %d"%[c.round,c.total]),54,104,1260,76,52,white,0,true)
  box(54,189,1330,512,shade)
  for j in mini(9,c.board.size()):
   var u=c.board[j]
   label("%02d      %s"%[j+1,u.name],91,209+j*50,430,46,30,amber if not j else white,0,true)
   label("%d pts     /     %d wins"%[u.points,u.wins],537,209+j*50,270,46,21,dim)
  label("AWARDS" if c.final else "NEXT    /    "+c.next,830,222,526,54,34,ice,0,true)
  if not c.final and not result.get("spectating"):
   label("Vote now. Next round starts automatically in 12s.",832,282,525,50,18,dim)
   for j in (1 if c.vote[0]==c.vote[1] else 2):
    var k=c.vote[j]
    button(data.maps[c.game][k].name,831,340+63*j,460,cast_vote.bind(k),vote==k)
  label("\n".join(c.awards),831,467,520,114,20,white)
  button("CONTINUE",1040,610,265,go.bind("lobby"),true)
  return
 var title="VICTORY" if result.rows.any(func(u):return u.id==me and u.win) else "MATCH RESULTS"
 var heading=label(title,54,104,924,76,52,amber if title=="VICTORY" else white,0,true)
 heading.position.x-=34
 heading.create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT).tween_property(heading,"position:x",54.,.34)
 var mvp=result.rows.filter(func(u):return not u.bot)
 mvp.sort_custom(func(a,b):return a.xp>b.xp)
 if mvp:label("MVP    /    "+mvp[0].name,777,110,570,61,32,ice,2,true)
 box(54,189,1330,505,shade)
 for j in result.rows.size():
  var u=result.rows[j]
  label("%02d      %s"%[j+1,u.name],93,213+j*49,510,46,30,amber if u.win else white,0,true)
  label("%d points    /    %d XP"%[u.score,u.xp],610,213+j*49,510,46,21,dim)
 hub.awards(self)
 var r=current()
 if r and r.members and r.members[0].id==me:button("REMATCH",946,598,178,send.bind({"type":"start"}),true)
 button("CONTINUE",1139,598,189,go.bind("lobby"))
 if theater.clip.size()>1:button("LAST TAG   /   SLOW MO" if theater.final_tag else "HIGHLIGHT",946,542,382,func():theater.highlight(self))
func draw_hud():
 if theater.showing:
  box(32,32,580,85,"#050a18cf")
  hud.status=label("",58,33,532,79,36,white,0,true)
  label("ESC    /    BACK TO RESULTS",924,724,453,52,19,ice,2)
  return
 box(484,18,472,74,"#07101cde")
 hud.time=label("",490,16,460,46,33,white,1,true)
 hud.mode=label("",493,59,454,27,15,ice,1)
 hud.left=label("",31,22,435,54,26,white,0,true)
 hud.net=label("",959,20,451,50,15,white,2)
 hud.direction=label("",430,526,580,43,24,"#ff7650",1,true)
 hud.status=label("",356,136,728,78,52,white,1,true)
 hud.toast=label("",340,202,760,69,33,amber,1,true)
 box(37,668,347,109,"#06101bdc")
 hud.stat=label("",57,671,312,51,32,white,0,true)
 box(58,727,299,6,"#4d5868")
 hud.bar=box(58,727,299,6,ice)
 hud.ability=label("",57,737,322,35,16,white)
 if info.game=="orbit" or info.mode=="clash" or world.variant or world.tactical:
  box(1045,632,356,89,"#06101bed")
  hud.accent=box(1045,632,5,89,ice)
  hud.item=label("",1067,635,325,46,29,white,0,true)
  hud.sub=label("",1067,678,325,34,16,white)
  hud.arrow=label("➤",0,0,54,54,34,amber,1)
  hud.arrow.pivot_offset=Vector2(27,27)
  hud.arrow.visible=false
  hud.alert=label("",415,96,610,36,23,amber,1,true)
 hud.hint=label("",411,719,990,58,16,white,2)
 hud.board=label("",33,99,348,425,23,white,0,true)
 hud.board.vertical_alignment=0
 if info.game=="apex" or world.wings:
  hud.instruments=element(preload("res://instruments.gd").new(),0,0,1440,810)
  hud.instruments.mouse_filter=Control.MOUSE_FILTER_IGNORE
 if info.game=="pulse" or world.wings:
  hud.ch=[
   box(707,404,9,3,white),box(725,404,9,3,white),
   box(719,392,3,9,white),box(719,410,3,9,white),
  ]
  box(716,401,8,8,"#0b1e2eb0")
  box(718,403,4,4,ice)
 hud.hit=label("",690,372,60,62,38,amber,1,true)
 hud.hit.pivot_offset=Vector2(30,31)
 hud.red=box(-1024,-720,3500,2200,"#ff120000")
 if info.mode in ["hide","props"]:
  hud.blind=box(-1024,-720,3500,2200,"#071121")
  hud.count=label("",100,288,1240,212,59,ice,1,true)
 if menu:
  box(-1024,-720,3500,2200,"#040b19bf")
  box(481,143,478,519,shade)
  label("MATCH LIVE",506,165,426,58,42,white,1,true)
  button("RESUME",517,242,406,toggle_menu,true)
  button("INVERT MOUSE Y",517,300,406,func():invert=not invert;save();paint(),invert)
  button("MUTE AUDIO",517,358,406,func():muted=not muted;save();paint(),muted)
  if info.spectating:
   button("JOIN LIVE",517,416,197,send.bind({"type":"join","game":info.get("room",info.game)}))
   button("QUEUE NEXT",725,416,198,func():send({"type":"queue","game":info.get("room",info.game)});toggle_menu())
  elif not offline:
   button("DISCONNECT VOICE" if voice_on else "ENABLE TEAM VOICE   /   MIC",517,416,406,toggle_voice,voice_on)
  button("STOP WATCHING" if info.spectating else "LEAVE MATCH",517,490,406,depart)
  banner=label(notice,507,550,427,86,16,amber,1)
  banner.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
func depart():
 send({"type":"unwatch" if info.spectating else "leave"})
 finish();lobby={};paint()
func toggle_menu():
 menu=not menu
 if menu:send({"type":"input","yaw":yaw,"pitch":pitch,"cancelCharge":true})
 capture();paint()
func pressed(k):
 return Input.is_key_pressed(k)
func _notification(what):
 if what==NOTIFICATION_APPLICATION_FOCUS_OUT and world and not menu:toggle_menu()
func _input(e):
 if pending_scene:return
 if browser and need_lock and e is InputEventMouseButton and e.pressed:
  Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
  need_lock=false
  return
 if e is InputEventKey and e.pressed and not e.echo:
  if tour.tv and e.keycode==KEY_ESCAPE:JavaScriptBridge.eval("location.replace('/')");return
  if e.keycode==KEY_F3:diagnostics=not diagnostics;return
  if get_viewport().gui_get_focus_owner() is LineEdit:
   if e.keycode==KEY_ESCAPE:get_viewport().gui_release_focus()
   return
  if world and e.keycode==KEY_I:inspect=not inspect
  if world and e.keycode>=KEY_1 and e.keycode<=(KEY_4 if world.tactical else KEY_9):gun=e.keycode-KEY_1
  if e.keycode==KEY_F:fullscreen()
  if world and not menu and e.keycode==KEY_C:
   if world.wings:world.sky_duel.inside=not world.sky_duel.inside
   if info.game=="apex":world.district.camera=(world.district.camera+1)%4
  if e.keycode==KEY_M:muted=not muted;save()
  if e.keycode==KEY_ESCAPE:
   if theater.showing:theater.stop(self)
   elif world:toggle_menu()
   elif selecting:open_picker("")
   elif more_options:more_options=false;paint()
   elif customizing:customizing=false;paint()
   else:go("lobby")
  if world and info.spectating and e.keycode==KEY_B:
   broadcast=not broadcast;switch_at=0
  if world and info.spectating and e.keycode in [KEY_LEFT,KEY_RIGHT]:
   broadcast=false
   follow+=1 if e.keycode==KEY_RIGHT else -1
 if not world or menu or info.spectating:return
 if browser and need_lock:return
 if e is InputEventMouseMotion and (info.game=="pulse" or world.wings):
  var factor=.0022*sense*(1-.47*world.optic)
  yaw-=e.relative.x*factor
  pitch=clampf(pitch+e.relative.y*factor*(1 if invert else -1),-1.51,1.51)
 if player and e is InputEventMouseButton:controls_now()
 if player and e is InputEventKey and not e.echo:
  var move_key=e.keycode in [KEY_W,KEY_A,KEY_S,KEY_D,KEY_LEFT,KEY_RIGHT,KEY_UP,KEY_DOWN,KEY_SHIFT,KEY_CTRL,KEY_SPACE]
  if e.keycode==KEY_E or (info.game=="pulse" and move_key):controls_now()
func controls_now():
 var x=int(pressed(KEY_D) or pressed(KEY_RIGHT))-int(pressed(KEY_A) or pressed(KEY_LEFT))
 var z=int(pressed(KEY_W) or pressed(KEY_UP))-int(pressed(KEY_S) or pressed(KEY_DOWN))
 if info.game=="orbit" and not world.wings:
  var diff=get_viewport().get_mouse_position()-world.cam.unproject_position(Vector3(player.x,0,player.z))
  if diff.length()>6:yaw=atan2(diff.x,diff.y)
  var v=Vector2(z*sin(yaw)-x*cos(yaw),z*cos(yaw)+x*sin(yaw)).limit_length()
  x=v.x;z=v.y
 send({"type":"input","x":x,"z":z,"yaw":yaw,"pitch":pitch,"weapon":gun,"reload":pressed(KEY_R),"emote":pressed(KEY_G),"slide":pressed(KEY_CTRL),"flare":pressed(KEY_Q),"jump":pressed(KEY_SPACE),"charge":info.game=="orbit" and pressed(KEY_SPACE),"dash":pressed(KEY_SHIFT),"use":pressed(KEY_E),"hook":not world.tactical and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT),"fire":Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT),"view":view})
func _process(dt):
 var now=Time.get_ticks_msec()
 if pending_scene:
  if waiting_draw:return
  var start=pending_scene
  pending_scene={}
  receive(start)
  now=Time.get_ticks_msec()
 poll(now)
 if pending_scene:return
 tour.tick(self,now)
 if notice and now>expire:alert("")
 if check_bench>0:
  check_bench-=dt;bench_frames+=1
  if check_bench<=0:
   quality=0 if bench_frames<117 else 1 if bench_frames<180 else 2
   save();open_picker("");alert("3D preview   /   %d FPS   /   "%roundi(bench_frames/3.)+["Economy","Balanced","High"][quality])
 if browser and voice_on and Engine.get_process_frames()%12==0:
  voice_status=str(JavaScriptBridge.eval("window.neteamRadio?.status() || 'Connecting'"))
  if menu and is_instance_valid(banner):banner.text=voice_status
 if theater.playing(self,dt):return
 if not world or not latest:return
 var a=latest.players.filter(func(q):return not q.get("left",false))
 if not a:return
 if info.spectating and a.any(func(q):return not q.get("bot")):
  a.sort_custom(func(x,y):return not x.get("bot") and y.get("bot",false))
 if broadcast and info.spectating and latest.tick>=switch_at:
  var picks=a.filter(func(q):return not q.dead and not q.get("out"))
  picks.sort_custom(func(x,y):return (x.score+10000*int(x.get("carrying",false)))>(y.score+10000*int(y.get("carrying",false))))
  if picks:follow=a.find(picks[0] if a[posmod(follow,a.size())]!=picks[0] or picks.size()==1 else picks[1])
  switch_at=latest.tick+345
 var id=a[posmod(follow,a.size())].id if info.spectating else me
 if world.tactical and not info.spectating:
  for own in a:
   if own.id==me and own.dead:
    for mate in a:
     if mate.team==own.team and not mate.dead:
      id=mate.id
      break
 playback.advance(Time.get_ticks_usec()*.001)
 view={"start":playback.start.tick,"end":playback.finish.tick,"t":playback.weight,"steps":0,"x":0,"z":0,"yaw":yaw,"jump":false,"dash":false}
 var frame=latest.duplicate()
 frame.players=[]
 player={}
 for q in a:
  var b=q.duplicate()
  if id==q.id and id==me and not info.spectating and info.game=="pulse":
   if not q.dead and latest.tick>0 and not (latest.get("team") and latest.team.restart):
    var frozen=(info.mode in ["hide","props"] and (not q.get("faction") or latest.tick<900)) or info.mode in ["chairs","cart"] or q.get("stun")
    playback.local_player(b,view,world.level,info.mapId,not frozen)
   b.yaw=yaw;b.pitch=pitch
  else:
   playback.interpolate(b)
  if world.wings and id==q.id and not info.spectating:
   b.yaw=yaw
   b.pitch=clampf(pitch,-1.47,1.47)
  if id==q.id:player=b
  frame.players.append(b)
 if not player:return
 world.update_frame(frame,player,dt,not menu and (Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT) if world.tactical else pressed(KEY_Q)) and info.mode not in world.seven.special and info.mode not in ["restoration","packets"])
 if inspect and world.gun:
  world.gun.rotation.y+=.88
  world.gun.rotation.z+=.38
  world.gun.position.x-=.025
  if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):inspect=false
 for e in fx:
  if e.type=="shatter":world.campus.crack(e)
  var mine=e.get("id")==id
  if e.type=="ray":world.beam(e,mine)
  if world.wings:world.sky_duel.explosion(e)
  elif info.game=="orbit":world.arcade.burst(e)
  elif info.game=="apex" and e.type in ["crash","wreck","car_hit","car_shot"]:
   var fx_pos=Vector3(e.x,e.get("y",.6),e.z) if e.has("x") else (world.road(e.get("s",player.get("s",0.)),e.get("lane",player.get("lane",0.)),.6) if not world.roam and not world.variant else Vector3(player.get("x",0.),.6,player.get("z",0.)))
   if e.type=="wreck":
    world.arcade.crash_burst(fx_pos,22,"+#ff6a1c",15.)
    if mine or e.get("target")==id:world.district.jolt(1.0,.28)
    if mine and e.get("target")!=id:
     marker=.32;marker_crit=true;message="TAKEDOWN   /   +NITRO";until=now+1150
    elif e.get("target")==id:
     hurt=.5;message="WRECKED";until=now+1150
   elif e.type=="crash":
    world.arcade.crash_burst(fx_pos,12,"+#ffad3b",10.)
    if mine or e.get("target")==id:world.district.jolt(.62,.14)
   elif e.type=="car_hit":
    world.arcade.crash_burst(fx_pos,7,"+#53eeff",8.)
    if mine and e.get("target")!=id:marker=.2;marker_crit=false
    if e.get("target")==id:world.district.jolt(.32,0.)
   elif e.type=="car_shot" and mine:
    world.district.jolt(.11,0.)
  sound.cue(e,mine)
  if mine and e.type=="recover":
   message="MISSED CROSSING   /   BACK ON ROOF";until=now+1150
  if mine and e.type=="vent":sound.play("select_002",-5);message="COOLING";until=now+880
  if mine and e.type in ["block","draft","drift","dodge","spin","return","flux","deploy"]:
   message={"block":"SHIELD BLOCK","draft":"SLIPSTREAM","drift":"DRIFT BOOST","dodge":"EVADED","spin":"IMPACT","return":"REFLECTED","flux":"RING   +1","deploy":str(e.get("kind","")).to_upper()}[e.type]
   until=now+550
  if e.get("target")==id:
   hurt=.35
   var rival=frame.players.filter(func(q):return q.id==e.id)
   if rival:
    var angle=wrapf(atan2(rival[0].x-player.x,rival[0].z-player.z)-player.yaw,-PI,PI)
    threat="FRONT" if absf(angle)<.8 else "BEHIND" if absf(angle)>2.35 else "LEFT" if angle>0 else "RIGHT"
  if mine and e.type in ["tag","hit","pickup","core","flag","lap"]:
   marker=.24;marker_crit=e.type=="tag";message={"tag":"KNOCKOUT   +3" if info.game=="orbit" else "TAG   +1","hit":"HIT","pickup":"POWER UP","core":"CORE   +1","flag":"FLAG","lap":"CHECKPOINT" if world.variant else "LAP COMPLETE"}[e.type]
   until=now+820
 for e in fx:
  if e.get("id")!=id:continue
  if e.type=="revenge":message="REVENGE   /   BONUS XP";until=now+1250
  if e.type=="landing":message="LANDED   +%d"%e.value;until=now+1200
  if e.type=="core" and info.mode in world.seven.special:message="OBJECTIVE COMPLETE"
 if fx.any(func(e):return e.type=="head" and e.get("id")==id):
  marker=.32;marker_crit=true;message="HEADSHOT";until=now+1000
 fx.clear()
 sound.nearby(world,frame.players,player,dt)
 sound.rhythm(latest,player,info.game,dt)
 sound.move(player,info.game,dt,info.mapId=="reactor")
 action_clock+=dt
 if not menu and not need_lock and not info.spectating and action_clock>=.016:
  action_clock=fmod(action_clock,.016);controls_now()
 if quality<=1:
  var pixels=get_window().size
  var v=get_viewport()
  if pixels!=resolution.size:
   v.scaling_3d_scale=resolution.configure(pixels,quality,now,target_fps())
  elif latest.tick<=0 or menu:resolution.restart(now)
  elif video.adaptive:
   var scale3d=resolution.sample(now)
   if not is_equal_approx(v.scaling_3d_scale,scale3d):v.scaling_3d_scale=scale3d
 hurt=maxf(0,hurt-dt);marker=maxf(0,marker-dt)
 refresh(now)
# Compare one server snapshot. The camera follows a slightly older,
# interpolated position and must never count the driver's own car twice.
func ahead(a,b):
 if world.variant:
  if bool(a.get("out",false))!=bool(b.get("out",false)):return not a.get("out")
  var ta=a.get("raceTime",0) if world.wings else a.get("finish",0)
  var tb=b.get("raceTime",0) if world.wings else b.get("finish",0)
  if ta!=tb:return bool(ta) and (not tb or ta<tb)
  if a.get("rank",0)!=b.get("rank",0):return a.rank>b.rank
  return a.score>b.score
 if info.game=="apex":
  if a.finish!=b.finish:return bool(a.finish) and (not b.finish or a.finish<b.finish)
  return a.s>b.s
 if a.score!=b.score:return a.score>b.score
 if a.deaths!=b.deaths:return a.deaths<b.deaths
 return a.hits>b.hits
func refresh(now):
 var p=player
 var g=info.game
 var seconds=ceili((latest.end-maxf(0,latest.tick))/60)
 var clock="%02d:%02d"%[floori(seconds/60.),seconds%60]
 var team=latest.get("team")
 var show_scores=pressed(KEY_TAB)
 if latest.tick!=hud_tick or show_scores!=hud_tab or p.id!=hud_target_id:
  hud_tick=latest.tick;hud_tab=show_scores;hud_target_id=p.id
  var place=1
  var board_text=""
  var racers=latest.players.filter(func(q):return not q.get("left"))
  var target=p
  for q in racers:
   if q.id==p.id:
    target=q
    break
  if show_scores:racers.sort_custom(ahead)
  for q in racers:
   if q.id!=target.id and ahead(q,target):place+=1
   if show_scores:
    var score="%.2f s"%q.finish if g=="apex" and q.finish else "LAP %d/3"%mini(3,q.score+1) if g=="apex" else str(int(q.score))
    if world.variant:score=str(int(q.score))
    board_text+=q.name+"    /    "+score+"\n"
  hud_place=place
  hud_board=board_text
 set_text(hud.board,hud_board)
 set_text(hud.time,("%d     /     %s     /     %d"%[team.points[0],clock,team.points[1]]) if team else clock)
 set_text(hud.mode,world.level.name+"    /    "+data.modes[info.get("title",g)][info.mode].name)
 var show_net=diagnostics or show_scores
 var net_opened=show_net and not hud.net.visible
 if hud.net.visible!=show_net:hud.net.visible=show_net
 if show_net and (net_opened or now>=net_at):
  net_at=now+250
  set_text(hud.net,"%d FPS  •  %d%% 3D  •  %d ms  ±%d  •  %d skipped  •  ESC"%[Engine.get_frames_per_second(),roundi(get_viewport().scaling_3d_scale*100.),ping,jitter,missing])
 set_text(hud.direction,"HIT   /   "+threat if hurt>0 else "")
 set_text(hud.left,("WATCHING   /   "+p.name if info.spectating else ("#%d    /    "%hud_place)+p.name))
 if browser and world and (g=="pulse" or world.wings) and not menu and not info.spectating:
  need_lock=Input.mouse_mode!=Input.MOUSE_MODE_CAPTURED
 hud.status.text="CLICK TO AIM" if need_lock else "RESPAWNING" if p.dead else ""
 if latest.get("loading",false):
  if not need_lock:hud.status.text="LOADING"
 elif latest.tick<0 and not need_lock:
  var n=ceili(-latest.tick/60.)
  hud.status.text=str(n)
  hud.status.scale=Vector2.ONE*(1.+.16*exp(-fposmod(float(latest.tick),60.)*.13))
  hud.status.pivot_offset=hud.status.size*.5
  if last_count!=n:sound.play("select_002",-9);last_count=n
 elif last_count>0:
  hud.status.scale=Vector2.ONE
  sound.play("confirmation_003",-7);last_count=0;tour.intro(self)
 hud.toast.text=message if now<until else world.level.name.to_upper()+"    /    "+data.modes[info.get("title",g)][info.mode].name.to_upper() if latest.tick<0 else ""
 hud.red.color.a=hurt*.72
 if hud.has("ch"):
  var bloom=clampf(exp(-world.recoil_age*12.)*18.+Vector2(p.get("vx",0.),p.get("vz",0.)).length()*.45+(8. if absf(p.get("vy",0.))>.2 else 0.),0.,28.)*(1.-world.optic*.78)
  var spread=8.+bloom
  hud.ch[0].position=Vector2(711.-spread,404.)
  hud.ch[1].position=Vector2(720.+spread,404.)
  hud.ch[2].position=Vector2(719.,396.-spread)
  hud.ch[3].position=Vector2(719.,405.+spread)
 var show_hit=marker>0 and (g=="pulse" or world.wings or g=="apex")
 set_text(hud.hit,"×" if show_hit else "")
 if show_hit:
  hud.hit.scale=Vector2.ONE*(1.+(marker/.32)*(.65 if marker_crit else .38))
  hud.hit.add_theme_color_override("font_color",Color("#ff4d3b" if marker_crit else amber))
 var hint=controls[g] if latest.tick<245 or menu else "TAB   Standings    /    M   Audio    /    F   Full screen"
 if hud.has("instruments"):hud.instruments.update_data(world,p,latest)
 if world.roam:
  hud.stat.text="%d KM/H   /   %.1f KM"%[p.speed*3.6,p.s/1000.]
  hud.bar.size.x=299*p.fuel
  hud.ability.text="REVERSE" if p.gear<0 else "NITRO    /    SHIFT"
  hint="FREE DRIVE    /    C   Camera     W S   Drive & reverse     A D   Turn     SPACE   Drift"
 elif g=="apex":
  hud.stat.text="%d KM/H    /    LAP %d/3"%[p.speed*3.6,mini(3,p.score+1)]
  hud.bar.size.x=299*p.fuel
  hud.ability.text="ICE" if p.ice else "GATE MISSED" if p.miss else "NITRO    /    SHIFT"
  if info.mode=="clash":
   var item=p.get("item","")
   var accent=world.arcade.colors.get(item,ice)
   hud.accent.color=Color(accent)
   hud.item.text="E     /     "+item.to_upper() if item else "BLASTERS READY"
   hud.sub.text=world.arcade.tips.get(item,"Click or Right-Click to shoot  •  Hull %d%%"%(100-int(p.get("damage",0))))
   if p.get("guard"):hud.ability.text="SHIELD   %.1f s"%(p.guard/60.)
   elif p.get("damage",0)>=70:hud.ability.text="CRITICAL DAMAGE   %d%%"%int(p.damage)
   elif p.get("skid",0)>=28:hud.ability.text="RELEASE SPACE   /   BOOST"
   elif p.get("draft"):hud.ability.text="SLIPSTREAM    %d%%"%(p.draft*100./42.)
   hud.alert.text=""
   for b in latest.bolts:
    if b.get("target")==p.id:hud.alert.text="SEEKER   /   "+("CHANGE LANE NOW" if b.ticks<=30 else "INCOMING")
  if p.finish:hud.status.text="FINISHED"
  else:
   var near=120.
   var warn=""
   for item in world.level.hazards:
    var dist=fposmod(item[0]*world.level.length-p.s,world.level.length)
    if dist<near:
     near=dist
     warn={"jump":"RAMP","sweep":"MOVING BARRIER"}.get(item[2],"BARRIER")+"    %d m"%dist
   if warn:hint=warn+"    /    "+hint
  hint="C   Camera    /    "+hint if latest.tick>245 else hint
 elif world.tactical:
  var slot=int(p.weapon)
  var arm=data.firearms[slot]
  hud.stat.text="%d HP     /     %d KILLS"%[p.hp,p.get("elims",0)]
  hud.bar.size.x=299.*clampf(p.hp/100.,0.,1.)
  hud.ability.text=("ATTACK" if p.team==team.attack else "DEFEND")+"    /    ROUND %d"%team.round
  hud.item.text=arm.name.to_upper()+"    %d / %d"%[p.mags[slot],arm.mag]
  hud.sub.text="RELOADING    %.1fs"%(p.reload/60.) if p.reload else "1 Rifle   2 SMG   3 Shotgun   4 DMR"
  hud.accent.color=Color(amber if p.reload else ice)
  hud.alert.text=(("CYAN" if team.last.won==0 else "AMBER")+"    /    "+team.last.reason.to_upper()) if team.restart else ""
  if p.dead:hud.status.text="OUT UNTIL NEXT ROUND"
  elif p.id!=me and not info.spectating:
   hud.left.text="WATCHING   /   "+p.name
   hud.status.text="OUT UNTIL NEXT ROUND"
 elif g=="pulse":
  if info.mapId=="gap" and not p.dead and p.y < -2.5:hud.status.text="FALLING"
  hud.stat.text="%d TAGS     /     %d STREAK"%[p.score,p.streak]
  hud.bar.size.x=299*clampf(1-p.cool/.57,0,1)
  hud.ability.text="GRAPPLE ACTIVE" if p.hook else ("HOOK    %.1fs"%p.hookCool if p.hookCool else "HOOK READY")+"    /    "+("SHIELD" if p.shield else "LIVE")
 elif world.wings:
  hud.stat.text="%d HULL   /   %d OF 10"%[p.hp,int(p.score/3)]
  hud.ability.text="CHARGED" if p.charge>=72 else "SHIELDED" if p.guard or p.shield else "HOLD SPACE   /   CHARGE"
  hud.bar.size.x=299*p.charge/72.
  hud.item.text="MISSILE    %.1f s"%p.missile if p.missile else "LOCKED    /   RIGHT CLICK" if p.lock else "ACQUIRE TARGET"
  hud.sub.text="REFLECT   %.1f s"%(p.rearm/60.) if p.rearm else "E    /    Reflect incoming shots"
  hud.alert.text="TURN BACK   /   SECTOR EDGE" if world.sky_duel.bound else ""
  for b in latest.bolts:
   if b.target==p.id:hud.alert.text="MISSILE INBOUND    /    E   REFLECT"
  hint="W S   Thrust     A D   Strafe     SHIFT   Boost     LEFT   Fire     SPACE   Charge     C   Camera"
 else:
  hud.item.text="REFLECTING" if p.get("reflect") else "E     /     REFLECT   %.1f s"%(p.rearm/60.) if p.get("rearm") else "E     /     REFLECT"
  hud.sub.text="Return incoming fire for 0.45 s"
  hud.alert.text=""
  if latest.get("flux"):
   var zone=latest.flux
   var offset=Vector2(zone.x-p.x,zone.z-p.z)
   var screen=world.cam.unproject_position(Vector3(zone.x,0,zone.z))*Vector2(1440.,810.)/get_viewport().get_visible_rect().size
   var away=screen-Vector2(720,405)
   var edge=maxf(abs(away.x)/636.,abs(away.y)/249.)
   hud.arrow.visible=edge>1. and offset.length()>zone.r
   if hud.arrow.visible:
    hud.arrow.position=Vector2(693,378)+away/edge
    hud.arrow.rotation=away.angle()
   var bearing=["E","SE","S","SW","W","NW","N","NE"][posmod(roundi(offset.angle()*4/PI),8)]
   var state="MOVING" if zone.moving else "CONTESTED" if zone.get("contested") else "HOLDING" if zone.get("owner")==p.id else "ENEMY HOLD" if zone.get("owner") else "OPEN"
   hud.alert.text="RING    /    %s     %d s"%[state,ceili(zone.remaining)]
   if offset.length()>zone.r:hud.alert.text+="     /     %s    %d m"%[bearing,offset.length()]
   else:hud.sub.text="Hold alone to score every second"
   hud.accent.color=Color("#55ffb2" if zone.get("owner")==p.id else "#ff7344" if zone.get("contested") else ice)
  hud.stat.text="%d HULL    /    %d POINTS"%[p.hp,p.score]
  hud.bar.size.x=299*p.charge/72.
  hud.ability.text="CHARGED" if p.charge>=72 else "SHIELD" if p.guard or p.shield else "OVERDRIVE" if p.overdrive else "SPACE    /    CHARGE"
 if team:
  hint=("CYAN" if p.team==0 else "AMBER")+"    /    "
  if info.mode=="relay":hint+=("HOLD E TO UPLOAD" if team.attack==p.team else "DEFEND")+"     A  %d%%   /   B  %d%%"%[team.charge[0]/1.8,team.charge[1]/1.8]
  elif info.mode=="ctf":
   var f=team.flags[1-int(p.team)]
   var home=team.flags[int(p.team)]
   var goal=Vector2(home.homeX,home.homeZ) if f.carrier==p.id else Vector2(f.x,f.z)
   var delta=goal-Vector2(p.x,p.z)
   var angle=wrapf(atan2(delta.x,delta.y)-(p.yaw if g=="pulse" else PI),-PI,PI)
   hint+=("RETURN HOME" if f.carrier==p.id else "ENEMY FLAG")+"   %d m   /   "%delta.length()+("AHEAD" if abs(angle)<.25 else "BEHIND" if abs(angle)>2.85 else "LEFT" if angle>0 else "RIGHT")
  else:hint+="FIRST TO 35"
 if info.get("cup"):hud.mode.text="CUP %d/%d    /    "%[info.cup,info.total]+hud.mode.text
 if world.wings:hint+="     Q   Flares"+("  %.1f"%p.flare if p.flare else "")
 if g=="pulse" and not team:hint="CTRL   Slide     G   Wave     SPACE   Jump ×2     RIGHT   Grapple     S   Brake     SPACE   Launch     TAB   Scores"
 if world.tactical:
  hint+="     1–4   Guns     RIGHT   Aim     R   Reload"
  if not team.restart:
   var distances=[]
   for site in world.level.get("sites",data.sites):
    var delta=Vector2(site.x-p.x,site.z-p.z)
    var angle=wrapf(atan2(delta.x,delta.y)-p.yaw,-PI,PI)
    var way="HERE" if delta.length()<=4.5 else "AHEAD" if absf(angle)<.35 else "BEHIND" if absf(angle)>2.8 else "LEFT" if angle>0 else "RIGHT"
    distances.append("%s    %d m   %s"%[site.name,delta.length(),way])
   hud.alert.text="       /       ".join(distances)
 if latest.get("event"):hint=season_status(p,hint)
 if hud.has("blind") and hud.blind.visible:hud.count.text+="    /    CLICK TO AIM" if need_lock else ""
 if voice_on:hint=voice_status+"    /    ESC   Disconnect voice"
 hud.hint.text=("B    Auto camera "+("ON" if broadcast else "OFF")+"      LEFT / RIGHT    Switch view      ESC    Join or exit") if info.spectating else hint
 tour.telemetry(self,p)
 if not world.tactical and latest.tick>540 and not info.spectating and not show_scores and not menu and not voice_on:hud.hint.text="TAB   Scores     ESC   Menu"

func season_status(p,hint):
 var f=latest.event
 var mode=info.mode
 var side=int(p.get("faction",-1))
 if side>=0:hud.left.text+="    /    "+["CYAN","AMBER","VIOLET"][side]
 hud.alert.text=f.label
 if p.get("out"):hud.status.text="OUT THIS ROUND"
 if p.get("raceTime") or p.get("finish"):hud.status.text="FINISHED"
 if info.mode in ["packets","restoration"]:return world.eight_games.hud(self,p)
 if world.wings:
  var flight_hint=world.expansion.flight8.hud(self,p)
  if flight_hint:return flight_hint
 if info.mode in ["vault","collapse","helpdesk","slacker","dodge","cart","coffee","outage"]:return world.seven.hud(self,p)
 if info.get("office"):return hub.office(self,p)
 if world.roam:
  hint="C   Camera     W S   Drive & reverse     A D   Turn     SPACE   Drift     SHIFT   Boost     E   Use item"
  hud.item.text="E   /   "+p.device if p.device else "%d POINTS"%p.score
  hud.sub.text="DAMAGE   %d%%"%p.damage
  if world.level.get("tour") and mode in ["sprint","rally"]:
   hint="LAP TWO    /    BRIDGE CLOSED    •    HIT THE OUTSIDE BOOST" if p.gate>=f.markers.size() else "LAP ONE    /    GREEN BRIDGE OPEN    •    WATCH THE ORANGE POSTS"
  if mode=="royale":hud.item.text="HULL  %d%%"%p.hp
  if mode=="stunt":hud.item.text="%d AIR PTS"%p.score
  if mode=="drift":hud.sub.text="CHAIN   ×%.1f"%minf(4.,1.+p.skid/90.)
  if mode=="case":hud.item.text="DELIVER" if p.get("caseHeld") else "STEAL"
  if mode=="chase":hud.item.text="POLICE" if side else "GETAWAY"
  if mode=="derby":hud.item.text="HULL   %d%%"%p.hp
 elif world.wings:
  hud.stat.text="%d HULL   /   %d PTS"%[p.hp,p.score]
  if mode in ["rings","ravine","soccer","meteor"]:
   hud.item.text="AIR SOCCER" if mode=="soccer" else "EVADE" if mode=="meteor" else "TIME TRIAL"
   hud.sub.text=("Score at the amber goal" if side==0 else "Score at the cyan goal") if mode=="soccer" else "Watch for falling rocks" if mode=="meteor" else ""
   hud.ability.text="BOOST   /   SHIFT"
   hud.bar.size.x=299*(1.-p.dash/2.75)
   hint="W S   Thrust      A D   Strafe      SHIFT   Boost      C   Camera"
 elif info.game=="pulse":
  hud.item.text=data.weapons[int(p.weapon)]
  hud.sub.text="1–9   Switch    /    %d HP"%p.hp if mode=="arsenal" else data.modes.pulse[mode].name
  hud.stat.text="%d PTS   /   %d STREAK"%[p.score,p.streak]
  if p.weapon==3:hud.bar.size.x=299*p.get("energy",0)/60.
  if mode in ["props","hide"]:
   hud.blind.visible=side==1 and latest.tick<900
   hud.count.visible=hud.blind.visible
   hud.count.text="SEEK IN    /    %d"%ceili((900-latest.tick)/60.)
   if side==0:
    hud.item.text=["HIDE","Chair","Printer","Screen","Coffee","Tower"][int(p.get("prop",0))]
    hud.sub.text="E   Change disguise" if mode=="props" else "Stay out of sight"
  if mode=="escort" and p.get("vip"):hud.item.text="CEO    /    %d HP"%p.hp
  if mode=="infected":hud.item.text="INFECTED" if side else "SURVIVOR"
 var goal=null
 var markers=f.markers
 if markers.size():
  var gate=int(p.get("gate",0))
  goal=markers[gate%markers.size()]
  if mode in ["sprint","rally","rings","ravine","knockout","pursuit"]:
   hud.sub.text="GATE   %d / %d     LAP   %d"%[gate%markers.size()+1,markers.size(),1+floori(float(gate)/markers.size())]
  if mode=="case" and f.get("carrier"):
   if f.carrier==p.id:goal=markers[1]
   else:
    for q in latest.players:
     if q.id==f.carrier:goal=q
 if f.get("deck") and not f.phase:
  hud.item.text="LAND" if p.get("passenger") else "RESCUE"
  hud.sub.text="Under 24 m/s • %.0f m/s"%Vector3(p.vx,p.vy,p.vz).length() if p.get("passenger") else "Fly through a gold ring"
  if p.get("passenger"):goal=f.deck
  else:
   for v in markers:
    if world.seven.pt(p).distance_to(world.seven.pt(v))<world.seven.pt(p).distance_to(world.seven.pt(goal)):goal=v
 if p.get("warning"):hud.sub.text="MISSILE   /   Q FLARES"
 if f.get("ball"):goal=f.ball
 for v in f.get("vessels",[]):
  if v.side==side:continue
  if not goal or v.get("kind")=="node":goal=v
  if v.get("kind")=="node":break
 if goal:
  var offset=Vector3(goal.x-p.x,goal.y-p.y,goal.z-p.z)
  var angle=wrapf(atan2(offset.x,offset.z)-p.yaw,-PI,PI)
  var arrow="AHEAD" if abs(angle)<.26 else "BEHIND" if abs(angle)>2.86 else "LEFT" if angle>0 else "RIGHT"
  if world.wings:arrow+="   "+("CLIMB" if offset.y>9 else "DIVE" if offset.y< -9 else "")
  hud.alert.text+="    "+arrow+"    %d m"%offset.length()
 return hint
