extends RefCounted

# Scale only the 3D pass. The HUD, menus and crosshair stay at display size.
var size=Vector2i.ZERO
var ceiling=1.
var scale=1.
var floor_scale=1.
var since=0
var frames=0
var last=0
var good=0
var slow=0

func configure(pixels,quality,now):
 size=pixels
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
 slow=slow+1 if fps<49. else 0
 good=good+1 if fps>=56. else 0
 # Wait out transient shader loads. Allow recovery on a 60 Hz monitor.
 if slow>=2 and scale>floor_scale:
  scale=maxf(floor_scale,scale-ceiling*(.16 if fps<35. else .08))
  restart(now)
 elif good>=4 and scale<ceiling:
  scale=minf(ceiling,scale+ceiling*.08)
  restart(now)
 return scale
