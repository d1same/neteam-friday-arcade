extends RefCounted

# Scale only the 3D pass. The HUD, menus and crosshair stay at display size.
var size=Vector2i.ZERO
var ceiling=1.
var scale=1.
var floor_scale=1.
var goal=60.
var since=0
var frames=0
var last=0
var good=0
var slow=0

func configure(pixels,quality,now,target_fps=60.):
 size=pixels
 goal=clampf(target_fps,60.,120.)
 var budget=1920.*1080. if quality==0 else 2560.*1440.
 ceiling=minf(1.,sqrt(budget/maxf(1.,float(size.x)*size.y))) if quality<2 else 1.
 floor_scale=ceiling*(.72 if quality==0 else .83)
 scale=ceiling
 restart(now)
 return scale

func restart(now):
 since=now+750
 frames=0
 last=now
 slow=0
 good=0

func sample(now):
 if now-last>400:restart(now)
 last=now
 if now<=since:return scale
 frames+=1
 if now-since<1000:return scale
 var fps=frames*1000./(now-since)
 since=now
 frames=0
 # Promote browser/unreported high-refresh displays once they run above 60 Hz.
 if fps>75. and goal<120.:goal=120.
 slow=slow+1 if fps<goal*(49./60.) else 0
 good=good+1 if fps>=goal*(56./60.) else 0
 # Wait out transient shader loads. Allow recovery on 60 Hz and 120 Hz monitors.
 if slow>=2 and scale>floor_scale:
  scale=maxf(floor_scale,scale-ceiling*(.16 if fps<goal*(35./60.) else .08))
  restart(now)
 elif good>=4 and scale<ceiling:
  scale=minf(ceiling,scale+ceiling*.08)
  restart(now)
 return scale
