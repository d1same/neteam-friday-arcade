import { T, canvasMap, mesh, seeded } from './graphics.js'
import { fields } from '../shared/maps.mjs'

const profiles = {
  belt: { rock: 0xd2bdd9, edge: 0xd0a2ff, rim: 0xbe73ff, dust: '#b1a0ff', seed: 33 },
  channel: { rock: 0xb1e7ed, edge: 0x50e2ff, rim: 0x2cdeff, dust: '#61edff', seed: 97 },
  eye: { rock: 0xe9b9a7, edge: 0xff9272, rim: 0xff5d29, dust: '#ff9769', seed: 65 },
}

// Paint narrow filaments and debris once, in world space. These follow the
// asteroid layout, while the distant sky moves only a fraction as fast.
function orbitalDust(id, profile) {
  const rand = seeded(profile.seed)
  const atlas = canvasMap(1536, 1024, (c) => {
    c.translate(768, 512)
    c.scale(16, 16)
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = c.fillStyle = profile.dust
    c.lineCap = 'round'
    const arc = (radius, start, span, width, alpha) => {
      c.globalAlpha = alpha
      c.lineWidth = width
      c.beginPath()
      c.arc(0, 0, radius, start, start + span)
      c.stroke()
    }
    if (id === 'channel') {
      // Twin streams of twisting blue gas behind the two asteroid lanes.
      for (const side of [-1, 1]) {
        for (let n = 0; n < 108; n++) {
          const phase = rand() * 1.45,
            drift = (rand() - 0.5) * 2.4
          c.beginPath()
          for (let x = -46; x <= 46; x += 1) {
            const z =
              side *
              (7 +
                1.5 * Math.sin(0.28 * x + phase) +
                drift +
                Math.sin(x * 0.48 - phase) * 0.54 +
                0.096 * Math.sin(x * 1.33 + drift))
            c.lineTo(x, z)
          }
          c.globalAlpha = n < 20 ? 0.005 : 0.052
          c.lineWidth = n < 20 ? 1 + rand() * 4.7 : 0.034 + rand() * 0.16
          c.stroke()
        }
      }
      // Fade both ends to avoid a cut at the edge of the field.
      c.globalAlpha = 1
      c.globalCompositeOperation = 'destination-in'
      const fade = c.createLinearGradient(-48, 0, 48, 0)
      fade.addColorStop(0, 'transparent')
      fade.addColorStop(0.17, 'white')
      fade.addColorStop(0.83, 'white')
      fade.addColorStop(1, 'transparent')
      c.fillStyle = fade
      c.fillRect(-48, -32, 96, 64)
      return
    }
    const eye = id === 'eye'
    if (eye) {
      // An incandescent accretion disk behind the central rock.
      const halo = c.createRadialGradient(0, 0, 2, 0, 0, 15)
      halo.addColorStop(0, '#ff765100')
      halo.addColorStop(0.24, '#ff6018be')
      halo.addColorStop(0.48, '#ee450f40')
      halo.addColorStop(1, '#ff240000')
      c.fillStyle = halo
      c.fillRect(-16, -16, 32, 32)
      c.scale(1.5, 1)
    } else {
      // A shallow, inclined belt, with several gaps in the rings.
      c.rotate(-0.38)
      c.scale(1, 0.47)
    }
    for (let n = 0; n < 510; n++) {
      const radius = eye ? 4 + rand() ** 2 * 17 : 12 + rand() ** 1.4 * 29
      if (!eye && ((radius > 17 && radius < 20) || (radius > 23 && radius < 29))) continue
      const angle = rand() * Math.PI * 2
      const alpha = (eye ? 0.065 : 0.045) * (rand() + 0.2)
      arc(radius, angle, 0.25 + rand() * 2.6, n % 5 ? 0.05 + rand() * 0.15 : 0.36, alpha)
      if (!(n % 5)) arc(radius, angle, 2 * Math.PI, 1.08, alpha * 0.14)
      if (n % 2) arc(radius, angle, 0.009, 0.092, alpha * 5)
    }
  })
  atlas.wrapS = atlas.wrapT = T.ClampToEdgeWrapping
  atlas.anisotropy = 1
  return atlas
}

export function sector(scene, camera, { name, halfX, halfZ }, grain) {
  const id = name === fields.channel.name ? 'channel' : name === fields.eye.name ? 'eye' : 'belt'
  const profile = profiles[id]
  const dust = orbitalDust(id, profile)
  const sky = scene.background
  scene.background = null
  const offset = new T.Vector2(),
    view = new T.Vector2()
  const mat = new T.ShaderMaterial({
    uniforms: {
      sky: { value: sky },
      dust: { value: dust },
      grain: { value: grain },
      offset: { value: offset },
      view: { value: view },
      bounds: { value: new T.Vector2(halfX, halfZ) },
    },
    defines: { SECTOR: id === 'channel' ? 1 : id === 'eye' ? 2 : 0 },
    vertexShader: `
      varying vec2 skyUV, dustUV;
      uniform vec2 offset, view, bounds;
      void main(){
        vec2 uvSigned = vec2(position.x,position.y);
        skyUV = 0.5 + uvSigned*view / max(view.x,view.y*1.6) * vec2(0.446,0.714) + offset * 0.043;
        dustUV = 0.5 + (offset + uvSigned*view/bounds) * vec2(0.33333,0.3125);
        gl_Position = vec4(position.xy,0.9999,1.0);
      }`,
    fragmentShader: `
      varying vec2 skyUV, dustUV;
      uniform sampler2D sky, dust, grain;
      void main(){
        vec3 g = texture2D(sky,skyUV).rgb;
        float density = min(1.,texture2D(grain,dustUV*1.6).r * 6.);
        vec4 d = texture2D(dust,dustUV + vec2(.002,-.004)*(density-.5));
        #if SECTOR == 1
          g = vec3(g.g*.58, g.b*.52, g.b*.76 + g.r*.55);
        #elif SECTOR == 2
          g = vec3(g.b, g.g*.54 + g.r*.24, g.r*.52 + g.g*.27);
        #endif
        gl_FragColor = vec4(g*.78 + d.rgb*d.a*(.16 + density*.55),1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  })
  // Match world()'s normal scene cleanup for generated textures.
  mat.map = dust
  const skybox = mesh(scene, new T.PlaneGeometry(2, 2), mat)
  skybox.frustumCulled = false
  skybox.renderOrder = -1000
  return {
    ...profile,
    pan() {
      offset.set(camera.position.x / halfX, -camera.position.z / halfZ)
      view.set(camera.right, camera.top)
    },
  }
}
