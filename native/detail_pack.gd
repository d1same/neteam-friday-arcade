extends RefCounted

# Only load explicit WebP/PNG entries. This pack can never overlay scripts or scenes.
const local="user://ultra-v8.zip"
const identifier="Neteam Solutions | material library 8"
var source
var textures={}

func mount():
 if not FileAccess.file_exists(local):return false
 var zip=ZIPReader.new()
 if zip.open(local)!=OK:return false
 if zip.read_file("format.txt").get_string_from_utf8()!=identifier:
  zip.close()
  return false
 source=zip
 return true

func texture(key,fallback=null):
 if source==null:return fallback
 if textures.has(key):return textures[key]
 if not source.file_exists(key):return fallback
 var bytes=source.read_file(key)
 var img=Image.new()
 var err=img.load_png_from_buffer(bytes) if key.ends_with(".png") else img.load_webp_from_buffer(bytes)
 if err!=OK or img.get_width()>2048 or img.get_height()>2048:return fallback
 if img.has_mipmaps()==false:img.generate_mipmaps()
 var tex=ImageTexture.create_from_image(img)
 textures[key]=tex
 return tex

func character(model):
 if not source:return
 for node in model.find_children("*","MeshInstance3D",true,false):
  if node.mesh==null:continue
  for j in node.mesh.get_surface_count():
   var old=node.mesh.surface_get_material(j)
   if not old is StandardMaterial3D:continue
   var k=old.resource_name.to_lower()
   if not (k.ends_with("_head") or k.ends_with("_body")):continue
   var color=texture("crew/"+k+"_color.webp")
   if not color:continue
   var fresh=old.duplicate()
   fresh.albedo_texture=color
   fresh.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
   var normal=texture("crew/"+k+"_normal.webp")
   if normal:
    fresh.normal_enabled=true
    fresh.normal_texture=normal
    fresh.normal_scale=.79
   fresh.roughness=.58 if k.ends_with("_head") else .79
   node.set_surface_override_material(j,fresh)
