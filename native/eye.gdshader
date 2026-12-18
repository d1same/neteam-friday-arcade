shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, fog_disabled;
void fragment() {
 vec2 v = UV * 2. - 1.;
 float r = max(.001,length(v));
 float t = TIME * .29;
 float a = atan(v.y,v.x) + 5. / (r+.24) - t;
 float warp = r + .016 * sin(a*3. + t) + .006 * sin(8.*a - 2.*t);
 float fine = .5 + .5 * sin(266. * warp + 2. * sin(a*7.));
 float bands = .53 + .3 * sin(83.*warp + .72*sin(a*4.)) + .17*fine;
 float heat = exp(-abs(r-.39)*5.);
 float glow = heat * (.6 + .4*cos(a)) * (.62 + bands);
 glow += .68 * exp(-abs(warp-.425)*77.);
 ALBEDO = mix(vec3(.35,.11,.57), vec3(1.,.43,.14),heat) + vec3(.21,.24,.11)*fine*heat;
 ALPHA = clamp(glow * smoothstep(.24,.37,r) * (1.-smoothstep(.69,.98,r)),0.,1.);
}
