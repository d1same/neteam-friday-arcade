shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
uniform sampler2D tarmac : source_color,repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D city : source_color,repeat_enable,filter_linear_mipmap;
uniform vec3 driver;
uniform vec2 forward;
uniform vec4 lamps[9];
uniform int lamp_count = 9;
uniform bool grid;
varying vec3 world;
void vertex(){
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
float spread(float x,float width) {return width/(width+x*x);}
void fragment(){
 vec2 st=world.xz;
 vec2 lane=grid?st/6.:UV*vec2(3.,1.);
 vec3 base=texture(tarmac,lane).rgb;
 float grit=texture(tarmac,st*.059).r;
 vec2 v=st-CAMERA_POSITION_WORLD.xz;
 float d=length(v);
 float fade=1.-smoothstep(38.,125.,d);
 vec3 emission=vec3(0.);
 if (fade>.001){
  vec2 ray=v/max(.01,d);
  float noise=(base.b-.26)*.9+(grit-.25)*.66;
  float puddles=.45+.48*smoothstep(.1,.48,grit);
  float z=grid?dot(st,vec2(.024,.015)):UV.y*.156;
  float x=grid?sin(st.x*.17+st.y*.13):UV.x*2.-1.;
  float waves=noise*.34+.015*sin(8.*st.x+TIME);
  vec2 uv=vec2(z+.71*x+waves*.21,.97-.54*abs(x)+waves);
  vec3 windows=texture(city,uv).rgb;
  vec3 hue=mix(vec3(.04,.61,1.),vec3(1.,.064,.22),smoothstep(-.26,.26,sin(z*1.64+3.*x)));
  float pools=pow(max(0.,cos(2.7*z+1.8*x+waves)),10.);
  vec3 wet=(windows*vec3(.6,.84,1.)+hue*(.28+1.1*pools))*smoothstep(.02,1.,abs(x+waves*.24));
  vec2 ahead=st-driver.xz;
  float f=dot(ahead,forward);
  float side=dot(ahead,vec2(forward.y,-forward.x));
  float cone=1.-smoothstep(1.1,1.7+max(0.,f)*.33,abs(side));
  wet+=vec3(.57,.79,.97)*cone*smoothstep(1.7,3.3,f)*(1.-smoothstep(6.,24.,f));
  for (int i=0;i<9;i++){
   if (i>=lamp_count) break;
   vec2 delta=lamps[i].xy-st;
   float along=dot(ray,delta);
   float cross_dist=dot(vec2(ray.y,-ray.x),delta)+waves*.77;
   float streak=spread(along,5.)*spread(abs(cross_dist)-.68,.093);
   wet+=vec3(1.,.032,.009)*lamps[i].z*streak;
   wet+=vec3(.018,.52,1.)*lamps[i].w*streak;
  }
  emission=wet*(.39+1.12*base.g)*puddles*fade;
 }
 ALBEDO=base*vec3(.12,.16,.24);
 ROUGHNESS=clamp(.35+base.r*.45-grit*.28,.19,.63);
 METALLIC=.36;
 EMISSION=emission;
}
