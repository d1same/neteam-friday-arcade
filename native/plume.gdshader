shader_type spatial;
render_mode blend_add, unshaded, depth_draw_never;
uniform bool damaged = false;
varying float axial;
void vertex() {
 axial = clamp(0.5-VERTEX.z,0.0,1.0);
 VERTEX.xy *= 1.35-axial;
}
void fragment() {
 float hot = max(dot(NORMAL,VIEW),0.0);
 float ripple = 0.85+0.15*sin(axial*37.0+TIME*48.0);
 vec3 core = vec3(0.95,1.0,1.0);
 vec3 edge = damaged ? vec3(1.,0.18,0.025) : vec3(.04,.45,1.);
 ALBEDO = mix(edge,core,hot*hot*(1.-axial));
 ALPHA = ripple*min(1.,hot*2.5)*(1.-smoothstep(0.12,1.,axial));
}
