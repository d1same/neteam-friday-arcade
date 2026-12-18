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
var career_page=0
var months_page=0
func profile(ui):
 var p=ui.scores.get("profile")
 if not p:return
 for i in 5:
  ui.button(["MY STATS","TEAMS & CHAMPIONS","OFFICE RECORDS","TITLES & BADGES","AIM REPORT"][i],174+220*i,214,211,func():career_page=i;ui.paint(),career_page==i)
 if career_page==1:champions(ui);return
 if career_page==2:records(ui,p);return
 if career_page==3:titles(ui,p);return
 if career_page==4:aim_report(ui,p);return
 ui.label(ui.nickname.to_upper()+"    /    LEVEL %d"%p.level,174,272,710,54,38,ui.amber,0,true)
 for t in p.get("titles",[]):
  if t.earned and ui.look.badge==t.badge:ui.label(t.name.to_upper(),858,272,400,54,28,ui.ice,2,true)
 ui.label("%d matches      %d wins      %d XP      Best streak ×%d"%[p.games,p.wins,p.xp,p.streak],174,325,1040,48,24,ui.white)
 ui.label("TROPHIES       "+"      /      ".join(p.get("trophies",[])),174,622,1090,36,18,ui.amber)
 ui.label("WEEKLY CHALLENGES    /    RANKED",174,374,1090,45,26,ui.ice,0,true)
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
 ui.label(caption,174,561,886,56,20,ui.dim)

func aim_report(ui,p):
 var stats=p.get("precision",{})
 ui.label("PULSE ARENA    /    RANKED",174,278,532,44,27,ui.ice,0,true)
 if not stats.get("shots",0):
  ui.label("Play a ranked Pulse match with a colleague to see your accuracy and hit locations.",174,345,960,82,22,ui.dim).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
  return
 ui.label("%.1f%%"%stats.accuracy,174,332,465,99,83,ui.white,0,true)
 ui.label("%d of %d shots hit    •    %d matches"%[stats.hits,stats.shots,stats.games],174,426,480,42,20,ui.dim)
 ui.box(174,476,421,8,"#2a4058")
 ui.box(174,476,421*stats.accuracy/100.,8,ui.ice)
 ui.label("LONGEST DIRECT HIT",174,509,460,36,19,ui.dim)
 ui.label("%.1f m"%stats.longest if stats.longest else "—",174,543,436,69,54,ui.amber,0,true)
 ui.box(647,290,1,321,"#314860")
 ui.label("HIT LOCATIONS",704,278,523,44,27,ui.ice,0,true)
 var values=[stats.heads,stats.torso,stats.legs]
 var total=maxf(1.,stats.heads+stats.torso+stats.legs)
 var colors=[Color(ui.amber),Color(ui.ice),Color("#b69aff")]
 var diagram=ui.element(Control.new(),700,339,143,264)
 diagram.mouse_filter=Control.MOUSE_FILTER_IGNORE
 diagram.draw.connect(func():
  diagram.draw_circle(Vector2(70,28),24,colors[0],true,-1,true)
  diagram.draw_line(Vector2(53,28),Vector2(87,28),Color("#132739"),8,true)
  diagram.draw_colored_polygon(PackedVector2Array([Vector2(26,68),Vector2(56,56),Vector2(84,56),Vector2(114,68),Vector2(100,100),Vector2(94,147),Vector2(46,147),Vector2(40,100)]),colors[1])
  for side in [-1,1]:
   var x=70+16*side
   diagram.draw_line(Vector2(x,152),Vector2(x+side*6,244),colors[2],24,true)
   diagram.draw_line(Vector2(x+side*6,247),Vector2(x+side*27,247),colors[2],14,true)
   diagram.draw_line(Vector2(70+41*side,82),Vector2(70+52*side,150),colors[1],15,true))
 for j in 3:
  var y=337+j*93
  var share=values[j]/total
  ui.label(["HEAD","TORSO","LEGS"][j],864,y,147,34,23,colors[j],0,true)
  ui.label("%d    /    %.1f%%"%[values[j],share*100.],978,y,276,34,20,ui.white,2)
  ui.box(864,y+43,390,8,"#2a4058")
  ui.box(864,y+43,390*share,8,colors[j])
 ui.label("Since v8    •    Accuracy counts each shot once. Locations count individual impacts. Range and Roof are excluded.",174,621,1090,38,16,ui.dim)

func champions(ui):
 var crews=ui.scores.get("departments",[])
 var history=ui.scores.get("champions",[])
 ui.label("DEPARTMENT WARS",174,280,513,44,27,ui.ice,0,true)
 ui.label("MONTHLY CHAMPIONS",756,280,493,44,27,ui.ice,0,true)
 ui.label("Ranked • all time",174,325,520,31,16,ui.dim)
 ui.label("Highest ranked XP per completed UTC month",756,325,520,31,16,ui.dim)
 ui.box(713,283,1,353,"#314860")
 for j in crews.size():
  var q=crews[j]
  var y=370+j*83
  var col=[ui.ice,ui.amber,"#c698ff"][int(q.faction)]
  ui.box(174,y+5,4,60,col)
  var home=ui.scores.profile.get("department",-1)==q.faction
  ui.label(q.name.to_upper()+("   /   YOUR TEAM" if home else ""),195,y,286,36,23,col,0,true)
  ui.label("%d WINS"%q.wins,435,y,230,36,22,ui.white,2,true)
  ui.label("%d matches    /    %d s in control"%[q.played,q.control],195,y+35,476,30,17,ui.dim)
 if history.is_empty():
  ui.label("The first champion appears after a ranked month closes.",756,386,473,94,20,ui.dim).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
  return
 var pages=ceili(history.size()/5.)
 months_page=months_page%pages
 for j in mini(5,history.size()-months_page*5):
  var q=history[months_page*5+j]
  var y=370+j*45
  ui.label(q.month,756,y,110,40,18,ui.dim)
  ui.label(q.name,872,y,230,40,23,ui.white,0,true)
  ui.label("%d XP"%q.xp,1096,y,163,40,19,ui.amber,2)
 if pages>1:ui.button("NEXT    /    %d OF %d"%[months_page+1,pages],756,605,500,func():months_page+=1;ui.paint())

func records(ui,p):
 ui.label("RANKED HIGH SCORES    /    ALL TIME",174,272,990,43,25,ui.ice,0,true)
 var rows=ui.scores.get("records",[])
 if not rows:
  ui.label("Finish a ranked match with a colleague to set a record.",174,351,1090,59,23,ui.dim)
  return
 var cols=[174,422,702,974,1120]
 var widths=[239,269,262,130,138]
 for i in 5:ui.label(["GAME","MODE","RECORD HOLDER","SCORE","YOUR BEST"][i],cols[i],318,widths[i],32,16,ui.dim,2 if i>2 else 0)
 for j in mini(9,rows.size()):
  var r=rows[j]
  var own="—"
  for a in p.get("records",[]):
   if a.game==r.game:own=str(int(a.best))
  var game=ui.data.games.get(r.game,{}).get("name",r.game)
  var mode=ui.data.modes.get(r.game,{}).get(r.mode,{}).get("name",r.mode)
  var values=[game,mode,r.name,int(r.score),own]
  for i in 5:ui.label(values[i],cols[i],354+j*35,widths[i],34,18,ui.amber if i==3 else ui.white,2 if i>2 else 0)

func equip(ui,p,code):
 if ui.look.badge==code:
  ui.customize("badge",ui.cfg.get_value("user","previous_avatar",""))
  return
 if not p.titles.any(func(t):return t.earned and t.badge==ui.look.badge):
  ui.cfg.set_value("user","previous_avatar",ui.look.badge)
 ui.customize("badge",code)

func titles(ui,p):
 ui.label("Equip a ranked title and its badge. Remove it to restore your previous avatar.",174,274,1090,37,18,ui.dim)
 var rewards=p.get("titles",[])
 for j in rewards.size():
  var t=rewards[j]
  var x=174+j%2*553
  var y=326+floori(j/2.)*110
  var active=ui.look.badge==t.badge and t.earned
  ui.box(x,y,540,99,"#223b4d" if active else "#17293c")
  badge(ui,t.badge,x+15,y+17,64)
  ui.label(t.name.to_upper(),x+97,y+10,282,38,23,ui.amber if t.earned else ui.dim,0,true)
  ui.label(t.goal,x+97,y+46,292,43,16,ui.white).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
  ui.button("REMOVE" if active else "EQUIP" if t.earned else "LOCKED",x+399,y+25,125,equip.bind(ui,p,t.badge),t.earned and not active,t.earned,49)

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
