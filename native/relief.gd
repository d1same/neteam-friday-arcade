extends SceneTree
# Bake once per build. No runtime image processing or per-frame height lookups.
func _initialize():
 DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://normal"))
 for key in ["asphalt","deck","cement","cladding","basalt","freight","brick"]:
  var src=Image.new()
  var bytes=FileAccess.get_file_as_bytes("res://"+("surfaces" if key=="brick" else "art")+"/"+key+".webp")
  if src.load_webp_from_buffer(bytes)!=OK:quit(1);return
  src.resize(512,512,Image.INTERPOLATE_LANCZOS)
  src.bump_map_to_normal_map(2.15 if key=="asphalt" else 1.18)
  if src.save_png("res://normal/"+key+".png")!=OK:quit(1);return
 var levels=JSON.parse_string(FileAccess.get_file_as_string("res://content.json")).maps.pulse
 for id in levels:
  var level=levels[id]
  var mask=Image.create(352,352,false,Image.FORMAT_RGBA8)
  for item in level.blocks:
   var halfw=item[2]*.5
   var halfd=item[3]*.5
   var base=item[5] if item.size()>5 and item[5]!=null else 0.
   var height=item[4]-base
   var falloff=clampf(height*.36,.58,3.8)
   var strength=.53/(1.+base*.6)
   var x0=clampi(floori((44+item[0]-halfw-falloff*3)*4),0,352)
   var z0=clampi(floori((44+item[1]-halfd-falloff*3)*4),0,352)
   var x1=clampi(ceili((44+item[0]+halfw+falloff*3)*4),0,352)
   var z1=clampi(ceili((44+item[1]+halfd+falloff*3)*4),0,352)
   for x in range(x0,x1):
    var dx=maxf(0.,absf((x+.5)/4.-44.-item[0])-halfw)
    for y in range(z0,z1):
     var z=(y+.5)/4.-44.
     if absf(z)<level.get("gap",0):continue
     var dz=maxf(0.,absf(z-item[1])-halfd)
     var a=strength*exp(-sqrt(dx*dx+dz*dz)/falloff)
     var prev=mask.get_pixel(x,y).a
     mask.set_pixel(x,y,Color(.034,.058,.094,minf(.72,prev+a*(1.-prev))))
  if mask.save_png("res://normal/ambient-"+id+".png")!=OK:quit(1);return
 quit()
