shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,depth_test_disabled,cull_disabled,fog_disabled;
uniform float velocity;
float rain(vec2 p, float seed) {
 vec2 grid=vec2(187.,8.9);
 vec2 cell=floor(p*grid);
 float k=fract(sin(dot(cell,vec2(13.13,71.7))+seed)*43758.);
 vec2 f=fract(p*grid)-.5;
 float line=1.-smoothstep(.0,.083,abs(f.x));
 return line*step(.89,k)*max(0.,1.-abs(f.y)*2.)*k;
}
void fragment(){
 vec2 p=UV-.5;
 p.x-=p.y*(.12+p.x*velocity*.94);
 p.y+=TIME*(1.36+.44*velocity);
 float a=rain(p,2.)+rain(p*1.73-vec2(0.,TIME*.36),9.)*.61;
 ALBEDO=vec3(.56,.8,1.);
 ALPHA=a*.225;
}
