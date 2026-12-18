extends RefCounted

const palette=["#192d42","#53ffc7","#ffb334","#eb5144","#fcf7ef","#4285fc","#af65fd"]
var design=""
var brush=1
func badge(ui,code,x,y,n):
 if code.length()!=64:return
 var img=Image.create(8,8,false,Image.FORMAT_RGB8)
 for i in 64:img.set_pixel(i%8,i/8,Color(palette[int(code[i])]))
 var tile=ui.element(TextureRect.new(),x,y,n,n)
 tile.texture=ImageTexture.create_from_image(img)
 tile.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
 tile.mouse_filter=Control.MOUSE_FILTER_IGNORE
func editor(ui):
 for i in 64:
  var btn=ui.button("",213+(i%8)*51,229+(i/8)*51,49,func():design=design.left(i)+str(brush)+design.substr(i+1);ui.paint(),false,true,49)
  btn.get_theme_stylebox("normal").bg_color=Color(palette[int(design[i])])
 ui.label("CHOOSE A COLOR   /   CLICK TO PAINT",709,229,512,55,24,ui.white,0,true)
 for i in palette.size():
  var tile=ui.button("•" if brush==i else "",709+68*i,294,63,func():brush=i;ui.paint(),false,true,63)
  tile.get_theme_stylebox("normal").bg_color=Color(palette[i])
 badge(ui,design,709,391,128)
 ui.label("Your avatar appears in the room roster.",864,390,340,119,18,ui.dim).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 ui.button("CLEAR",709,568,177,func():design="0".repeat(64);ui.paint())
 ui.button("SAVE AVATAR",899,568,271,func():ui.customize("badge",design);ui.open_picker(""),true)

func medal(rows,key,minimum=1):
 var best=null
 var high=0.
 for u in rows:
  var v=u.get(key,0)
  if key=="accuracy":v=u.hits/u.shots if u.shots>=4 else 0.
  if v>=minimum and v>high:
   best=u
   high=v
 return best.name if best else ""

func awards(ui):
 var rows=ui.result.rows.filter(func(p):return not p.get("bot",false))
 var j=0
 for key in ["xp","accuracy","top","grabs","heads","damage","deaths"]:
  var name=medal(rows,key,.01)
  if not name:continue
  var title={"xp":"Employee of the Match","accuracy":"Most Accurate","top":"Hot Streak","grabs":"Grapple Master","heads":"Sharpshooter","damage":"Fender Bender","deaths":"Coffee Break Champion"}[key]
  ui.label(title.to_upper(),958,205+j*65,404,29,15,ui.ice)
  ui.label(name,958,230+j*65,404,33,23,ui.white,0,true)
  j+=1
  if j==5:break

var opponent=0
func profile(ui):
 var p=ui.scores.get("profile")
 if not p:return
 ui.label(ui.nickname.to_upper()+"    /    LEVEL %d"%p.level,174,217,1050,60,39,ui.amber,0,true)
 ui.label("%d matches      %d wins      %d XP      Best streak ×%d"%[p.games,p.wins,p.xp,p.streak],174,282,1040,55,25,ui.white)
 var records=[]
 for rec in p.get("records",[]):records.append(ui.data.games[rec.game].name+"    "+str(int(rec.best)))
 ui.label("BEST SCORES       "+"      •      ".join(records),174,331,1090,34,16,ui.dim)
 ui.label("TROPHIES       "+"      /      ".join(p.get("trophies",[])),174,622,1090,36,18,ui.amber)
 ui.label("WEEKLY CHALLENGES    /    RANKED",174,363,1090,55,27,ui.ice,0,true)
 for i in 2:
  var n=[p.weekly,p.variety][i]
  var target=[5,3][i]
  ui.label(["Finish five matches","Play three different games"][i],175,418+i*58,416,49,22,ui.white)
  ui.box(618,437+i*58,425,10,"#374963")
  ui.box(618,437+i*58,425*minf(1.,n/target),10,ui.ice)
  ui.label("COMPLETE" if n>=target else "%d / %d"%[n,target],1073,414+i*58,166,51,20,ui.amber)
 var caption="Play with colleagues to discover your closest rival."
 if p.get("employee"):ui.label("EMPLOYEE OF THE WEEK    /    %s    •    %d XP"%[p.employee.name,p.employee.xp],174,528,1090,35,19,ui.ice)
 if p.get("opponents"):
  p.rival=p.opponents[opponent%p.opponents.size()]
  if p.opponents.size()>1:ui.button("NEXT RIVAL",1072,566,193,func():opponent+=1;ui.paint())
 if p.get("rival"):caption="RIVAL    /    %s     •     %d shared matches    •    %d wins to %d"%[p.rival.name,p.rival.games,p.rival.wins,p.rival.losses]
 ui.label(caption,174,561,1100,56,22,ui.dim)

func invite(ui):
 var players=ui.lobby.get("online",[]).filter(func(q):return q.id!=ui.me and not q.game and not q.get("watching") and not q.get("queued"))
 if players.is_empty():ui.label("No other players are idle in the lobby.",176,246,950,80,25,ui.dim)
 for j in mini(12,players.size()):
  var p=players[j]
  ui.button("INVITE    /    "+p.name,174+j%3*368,221+floori(j/3.)*91,350,func():ui.send({"type":"invite","id":p.id});ui.open_picker(""),false,true,67)

func office(ui,p):
 var f=ui.latest.event
 var mode=ui.info.mode
 var g=null
 var goals=f.markers
 var tip="E   Interact      SHIFT   Dash      SPACE   Jump      G   Wave"
 ui.hud.stat.text="%d PTS"%p.score
 ui.hud.item.text=ui.data.modes.office[mode].name
 ui.hud.bar.size.x=299*clampf(p.progress/60. if mode=="printer" else 1.-p.dash/2.2,0,1)
 ui.hud.ability.text="HOLD E TO REPAIR" if mode=="printer" else "DASH   %.1f"%p.dash if p.dash else "DASH READY"
 ui.hud.sub.text="E    /    Interact"
 match mode:
  "cable":
   g=goals[int(p.task)]
   ui.hud.sub.text="CONNECT LEAD" if p.carrying else "PICK UP LEAD"
  "monday":
   if p.coffee==3:g=goals[6]
   ui.hud.sub.text="DELIVER" if g else "%d / 3 COFFEES"%p.coffee
  "potato":
   ui.hud.sub.text="PASS IT   /   Touch a rival" if f.owner==p.id else "KEEP AWAY"
   for q in ui.latest.players:
    if q.id==f.owner and p.id!=q.id:g=q
  "impostor","meltdown":
   if mode=="impostor":
    ui.hud.item.text="SABOTEUR" if ui.info.get("saboteur") else "CREW"
    tip="E   Sabotage" if ui.info.get("saboteur") else "E   Cool rack     Click   Vote against a nearby player"
   for rack in goals:
    if not g or g.heat<rack.heat:g=rack
  "chairs":
   g=goals[int(p.gate)%goals.size()]
   ui.hud.sub.text="GATE   %d / 20"%(p.gate+1)
   tip="W   Push     Mouse   Turn     SHIFT   Kick"
  "lava":
   g=goals[int(f.get("safe",0))]
   ui.hud.sub.text="STAY ON THE LIT DESK"
  "printer":
   ui.hud.sub.text="Hold E   /   Tap to jam"
 if not g:
  var near=INF
  for j in goals.size():
   if mode=="monday" and (j>=6 or (int(p.get("collected",0))&(1<<j))):continue
   if mode=="printer" and goals[j].owner==p.id:continue
   var d=Vector2(p.x-goals[j].x,p.z-goals[j].z).length()
   if d<near:g=goals[j];near=d
 if g:
  var a=wrapf(atan2(g.x-p.x,g.z-p.z)-p.yaw,-PI,PI)
  ui.hud.alert.text+="    "+("AHEAD" if absf(a)<.3 else "BEHIND" if absf(a)>2.8 else "LEFT" if a>0 else "RIGHT")+"   %d m"%Vector2(p.x-g.x,p.z-g.z).length()
 return tip
