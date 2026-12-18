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
 quit()
