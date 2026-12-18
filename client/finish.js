import * as T from 'three'

// Bloom comes from bright parts of the rendered scene, so geometry also
// occludes the glow. Blur in linear light at reduced resolution.
const vertexShader = `
varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
const extract = `
uniform sampler2D frame;
uniform vec2 texel;
varying vec2 coord;
vec3 bright(vec2 offset){
  vec3 c = texture2D(frame,coord+texel*offset).rgb;
  float v=max(c.x,max(c.y,c.z));
  return min(c,vec3(6.0))*smoothstep(0.88,1.85,v);
}
void main(){
  gl_FragColor=vec4((bright(vec2(1,1))+bright(vec2(-1,1))+bright(vec2(1,-1))+bright(vec2(-1,-1)))*.25,1.);
}`
const blur = `
uniform sampler2D frame;
uniform vec2 stepUV;
varying vec2 coord;
void main(){
  vec3 sum = texture2D(frame,coord).rgb*.227027;
  vec2 a=stepUV*1.384615;
  vec2 b=stepUV*3.230769;
  sum+=(texture2D(frame,coord+a).rgb+texture2D(frame,coord-a).rgb)*.316216;
  sum+=(texture2D(frame,coord+b).rgb+texture2D(frame,coord-b).rgb)*.070270;
  gl_FragColor=vec4(sum,1.);
}`
const combine = `
uniform sampler2D frame, shine, halo;
uniform float intensity;
uniform sampler2D depth;
uniform vec2 pixel;
uniform float nearZ;
varying vec2 coord;
float eyeDepth(vec2 p){
  float z=texture2D(depth,p).r;
  return nearZ/(1.-z*(1.-nearZ/1100.));
}
// Opposing samples cancel the slope of flat roads and building faces.
// Reject large depth discontinuities to avoid halos around silhouettes.
float crease(vec2 axis,float z){
  vec2 d=vec2(eyeDepth(coord+axis),eyeDepth(coord-axis))-z;
  vec2 valid=1.-smoothstep(vec2(.22),vec2(.84),abs(d)/max(.09,z*.09));
  return clamp(-dot(d,valid)/(z*.025)-.035,0.,1.);
}
void main(){
  vec3 c=texture2D(frame,coord).rgb;
  vec3 light=texture2D(shine,coord).rgb+.72*texture2D(halo,coord).rgb;
  if(nearZ>0.){
    float z=eyeDepth(coord);
    vec2 r=pixel*clamp(85./z,2.,11.);
    float ao=crease(vec2(r.x,0.),z)+crease(vec2(0.,r.y),z)+crease(r*.53,z)+crease(vec2(-r.x,r.y)*.53,z);
    c*=1.-ao*.13*(1.-smoothstep(26.,72.,z));
  }
  c+=intensity*light;
  // Split-tone the image in linear light. Preserve neutral HUD whites.
  c*=mix(vec3(.89,.97,1.08),vec3(1.09,1.025,.956),smoothstep(.02,.65,dot(c,vec3(.22,.7,.08))));
  // Gentle shoulder on highlights keeps paint and glowing trim distinct.
  vec3 over=max(c-.73,0.);
  c=min(c,.73)+.27*over/(over+.27);
  vec2 v=coord-.5;
  c=pow(c,vec3(1.045))*(1.065-.46*dot(v,v));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

export function finish(renderer, game) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return
  const fbo = (main = false) =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: main,
      samples: main ? Math.min(2, renderer.capabilities.maxSamples) : 0,
      resolveDepthBuffer: main && game !== 'orbit',
    })
  const main = fbo(true),
    small = fbo(),
    mid = fbo(),
    wide = fbo()
  if (game !== 'orbit') main.depthTexture = new T.DepthTexture(1, 1)
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null)
  quad.frustumCulled = false
  const pass = (fragmentShader, values) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])),
    })
  const bright = pass(extract, { frame: main.texture, texel: new T.Vector2() })
  const blurPass = pass(blur, { frame: null, stepUV: new T.Vector2() })
  const composite = pass(combine, {
    frame: main.texture,
    nearZ: game === 'orbit' ? 0 : game === 'pulse' ? 0.045 : 0.26,
    depth: main.depthTexture,
    pixel: bright.uniforms.texel.value,
    shine: small.texture,
    halo: wide.texture,
    intensity: game === 'orbit' ? 0.78 : game === 'pulse' ? 0.29 : 0.28,
  })
  function resize() {
    const { width, height } = renderer.domElement
    main.setSize(width, height)
    bright.uniforms.texel.value.set(1 / width, 1 / height)
    for (const target of [small, mid, wide]) target.setSize(Math.ceil(width / 4), Math.ceil(height / 4))
  }
  function render(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(quad, cam)
  }
  function spread(from, to, x, y) {
    blurPass.uniforms.frame.value = from.texture
    blurPass.uniforms.stepUV.value.set(x / from.width, y / from.height)
    render(blurPass, to)
  }
  function draw(scene, camera) {
    renderer.setRenderTarget(main)
    renderer.render(scene, camera)
    render(bright, small)
    spread(small, mid, 1, 0)
    spread(mid, small, 0, 1)
    spread(small, mid, 3, 0)
    spread(mid, wide, 0, 3)
    render(composite, null)
  }
  function dispose() {
    for (const r of [main, small, mid, wide, bright, blurPass, composite, quad.geometry]) r.dispose()
  }
  return { resize, draw, dispose }
}
