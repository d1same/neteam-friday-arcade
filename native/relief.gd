extends SceneTree
# Bake contact shadows and material maps once. The base pack keeps 512px relief.
# Optional 1K relief and the original crew textures are streamed from a local ZIP.
var pack=ZIPPacker.new()
var seen={}
func entry(name,bytes):
 if seen.has(name):return
 seen[name]=true
 if pack.start_file(name)!=OK or pack.write_file(bytes)!=OK or pack.close_file()!=OK:
  push_error("Could not write "+name)

func crew(id):
 # The source GLBs include high-resolution maps. Godot caps the base import at
 # 512. Copy only original color/normal maps for head and uniform, capped at 1K.
 var f=FileAccess.open("res://models/"+id+".glb",FileAccess.READ)
 f.seek(12)
 var length=f.get_32()
 f.get_32()
 var gltf=JSON.parse_string(f.get_buffer(length).get_string_from_utf8())
 var binary=f.get_position()+8
 for part in gltf.images:
  var key=part.get("name","")
  if not (key.ends_with("_head_color") or key.ends_with("_head_normal") or key.ends_with("_body_color") or key.ends_with("_body_normal")):continue
  var view=gltf.bufferViews[part.bufferView]
  f.seek(binary+int(view.get("byteOffset",0)))
  var bytes=f.get_buffer(int(view.byteLength))
  var img=Image.new()
  if img.load_webp_from_buffer(bytes)!=OK:continue
  var size=maxi(img.get_width(),img.get_height())
  if size<=512:continue
  if size>1024:
   img.resize(roundi(img.get_width()*1024./size),roundi(img.get_height()*1024./size),Image.INTERPOLATE_LANCZOS)
   bytes=img.save_webp_to_buffer(true,.92)
  entry("crew/"+key+".webp",bytes)
 f.close()

func finish_map(name,source,size):
 var pic=source.duplicate()
 pic.resize(size,size,Image.INTERPOLATE_LANCZOS)
 pic.convert(Image.FORMAT_L8)
 var luminance=pic.get_data()
 # Compress large painted color changes to avoid deep seams around printed lines.
 # Use independent periodic surface grain for polished metal and masonry.
 var alloy=name in ["cladding","deck","freight"]
 var metal=1. if alloy else 0.
 var rough={"deck":.45,"cladding":.38,"freight":.52,"brick":.81,"asphalt":.74,"cement":.69,"basalt":.65}[name]
 var intensity=(1.92 if name=="asphalt" else .98 if alloy else 1.32)*(size/512.)
 var n=FastNoiseLite.new()
 n.seed=name.hash()
 n.frequency=.024
 n.fractal_octaves=3
 var variation=n.get_seamless_image(size,size)
 variation.convert(Image.FORMAT_L8)
 var pitting=variation.get_data()
 var heights=PackedByteArray()
 heights.resize(size*size)
 var surface=PackedByteArray()
 surface.resize(size*size)
 for j in size*size:
  var pore=(pitting[j]-128)/128.
  var brushed=sin(floorf(float(j)/size)*PI*.75)*metal
  heights[j]=clampi(int(25+luminance[j]*.76+pore*(8.-metal*5.)+brushed*1.6),0,255)
  surface[j]=clampi(int(rough*255.+pore*31+brushed*6.),24,247)
 var normal=Image.create_from_data(size,size,false,Image.FORMAT_L8,heights)
 normal.bump_map_to_normal_map(intensity)
 var finish=Image.create_from_data(size,size,false,Image.FORMAT_L8,surface)
 if size==512:
  if normal.save_png("res://normal/"+name+".png")!=OK:return false
  if finish.save_png("res://normal/"+name+"-rough.png")!=OK:return false
 else:
  entry("surfaces/"+name+".png",normal.save_png_to_buffer())
  entry("surfaces/"+name+"-rough.png",finish.save_png_to_buffer())
 return true

func _initialize():
 DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://normal"))
 var folder=ProjectSettings.globalize_path("res://").path_join("../downloads").simplify_path()
 DirAccess.make_dir_recursive_absolute(folder)
 if pack.open(folder.path_join("ultra-v8.zip"))!=OK:
  push_error("HD material archive could not be created")
  quit(1)
  return
 entry("format.txt","Neteam Solutions | material library 8".to_utf8_buffer())
 for name in ["asphalt","deck","cement","cladding","basalt","freight","brick"]:
  var src=Image.new()
  var bytes=FileAccess.get_file_as_bytes("res://"+("surfaces" if name=="brick" else "art")+"/"+name+".webp")
  if src.load_webp_from_buffer(bytes)!=OK:quit(1);return
  for size in [512,1024]:
   if not finish_map(name,src,size):quit(1);return
 for id in ["marcus","sophia","arjun","mia","priya","james","aisha","kenji","olivia"]:crew(id)
 if pack.close()!=OK:quit(1);return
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
