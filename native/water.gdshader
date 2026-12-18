shader_type spatial;
render_mode unshaded, cull_disabled;
varying vec3 world;
void vertex() {
 world = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
}
void fragment() {
 vec3 ray = normalize(world - CAMERA_POSITION_WORLD);
 vec2 p = world.xz;
 float t = TIME * 1.25;
 float crest = sin(dot(p, vec2(1.4, 3.2)) + t) * .45
             + sin(dot(p, vec2(-2.4, 5.6)) - t * 1.63) * .37
             + sin(dot(p, vec2(5.4, 1.9)) + t * 1.82) * .18;
 float haze = pow(1.0 - abs(ray.y), 5.);
 float glint = pow(max(0., dot(ray.xz, vec2(.57, .8216))), 8.);
 vec3 sea = mix(vec3(.025,.205,.26), vec3(.34,.49,.57), haze);
 sea += vec3(.82,.48,.23) * glint * (.3 + smoothstep(.19,.85,crest));
 ALBEDO = sea + vec3(.065,.103,.105) * crest;
}
