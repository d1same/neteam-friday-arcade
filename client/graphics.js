import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { config } from './audio.js'
import { finish } from './finish.js'
export { T }
export const pi = Math.PI
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function surface(color, metalness = 0.25, roughness = 0.53, options = {}) {
  if (config.quality === 'Performance' && options.bumpMap) options = { ...options, bumpMap: null }
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...options })
}
export const light = (color, power = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) })
export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function shadow(parent, x, y, z, w, d, opacity = 0.7) {
  const map = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#000')
    g.addColorStop(0.42, '#000c')
    g.addColorStop(0.72, '#0005')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const m = mesh(
    parent,
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ map, opacity, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  )
  m.rotation.x = -Math.PI / 2
  return m
}
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = !mat.isMeshBasicMaterial
  m.receiveShadow = m.castShadow
  parent.add(m)
  return m
}
export function box(parent, mat, x, y, z, w, h, d, r = 0) {
  return mesh(parent, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), mat, x, y, z)
}
export function cyl(parent, mat, x, y, z, a, b, h, n = 20) {
  return mesh(parent, new T.CylinderGeometry(a, b, h, n), mat, x, y, z)
}
export function ball(parent, mat, x, y, z, w, h = w, d = w) {
  const m = mesh(parent, new T.SphereGeometry(1, 16, 10), mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function ring(parent, mat, x, y, z, r, thickness) {
  const o = mesh(parent, new T.TorusGeometry(r, thickness, 6, 48), mat, x, y, z)
  o.rotation.x = pi / 2
  return o
}
export function canvasMap(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = config.quality === 'High' ? 8 : 2
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
const signs = new Map(),
  maps = new Map(),
  decoded = new Map()
function imageAsset(name) {
  if (!decoded.has(name)) {
    const img = new Image()
    img.src = '/' + (name === 'city' ? 'skyline' : name) + '.webp'
    decoded.set(name, img)
  }
  return decoded.get(name)
}
// Decode just the selected map as teammates assemble. Spectators and
// mid-round arrivals use the same path if there was no time to preload.
export function warmMap(game, level) {
  const names = [level.sky]
  if (game === 'orbit') names.push('basalt')
  else if (game === 'apex') names.push('asphalt', 'basalt')
  else if (level.sky === 'harbor') names.push('alloy', 'cement', 'tarmac', 'freight')
  else if (level.gap) names.push('cladding', 'deck', 'facade')
  else names.push('cladding', 'deck')
  if (game === 'pulse') names.push('visor')
  for (const key of decoded.keys()) if (!names.includes(key)) decoded.delete(key)
  for (const name of names)
    if (!decoded.has(name))
      imageAsset(name)
        .decode()
        .catch(() => decoded.delete(name))
}
export function texture(name, x = 1, y = 1) {
  let record = maps.get(name)
  if (!record) {
    const pending = []
    const img = imageAsset(name)
    const source = new T.Texture()
    const ready = () => {
      source.image = img
      for (const t of pending) t.needsUpdate = true
      pending.length = 0
    }
    if (img.naturalWidth && img.complete) ready()
    else img.addEventListener('load', ready, { once: true })
    record = { source, pending }
    maps.set(name, record)
  }
  const t = record.source.clone()
  if (!record.source.image) record.pending.push(t)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(x, y)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = config.quality === 'Performance' ? 1 : 4
  return t
}
let glowTex
export function glow(parent, color, x, y, z, size, alpha = 0.65) {
  glowTex ??= canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.15, '#ffffff99')
    g.addColorStop(0.5, '#ffffff26')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: alpha,
    }),
  )
  s.position.set(x, y, z)
  s.scale.setScalar(size)
  parent.add(s)
  return s
}
// Write one indexed buffer per compatible finish. Parts may share source
// geometry, so apply their transforms while copying rather than mutating them.
function pack(parts, tint) {
  let count = 0,
    indices = 0
  for (const { geometry: g } of parts) {
    count += g.attributes.position.count
    indices += g.index?.count ?? g.attributes.position.count
  }
  const first = parts[0].geometry.attributes
  const out = new T.BufferGeometry()
  for (const [key, attr] of Object.entries(first))
    out.setAttribute(
      key,
      new T.BufferAttribute(
        new attr.array.constructor(count * attr.itemSize),
        attr.itemSize,
        attr.normalized,
      ),
    )
  if (tint) out.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3))
  const index = count > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  const v = new T.Vector3(),
    normal = new T.Matrix3()
  let base = 0,
    offset = 0
  for (const { geometry: g, matrix, color } of parts) {
    const src = g.attributes,
      dest = out.attributes,
      n = src.position.count
    normal.getNormalMatrix(matrix)
    for (let j = 0; j < n; j++) {
      v.fromBufferAttribute(src.position, j).applyMatrix4(matrix)
      dest.position.setXYZ(base + j, v.x, v.y, v.z)
      if (src.normal) {
        v.fromBufferAttribute(src.normal, j).applyNormalMatrix(normal)
        dest.normal.setXYZ(base + j, v.x, v.y, v.z)
      }
      if (tint) dest.color.setXYZ(base + j, color.r, color.g, color.b)
    }
    for (const key in src)
      if (key !== 'position' && key !== 'normal')
        dest[key].array.set(src[key].array, base * src[key].itemSize)
    const reverse = matrix.determinant() < 0
    for (let j = 0, m = g.index?.count ?? n; j < m; j++) {
      const k = reverse ? j + (1 - (j % 3)) * 2 : j
      index[offset++] = base + (g.index ? g.index.array[k] : k)
    }
    base += n
  }
  out.setIndex(new T.BufferAttribute(index, 1))
  return out
}

export function batch(parent) {
  parent.updateWorldMatrix(true, true)
  const inv = parent.matrixWorld.clone().invert(),
    groups = new Map()
  parent.traverse((o) => {
    if (!o.isMesh) return
    const { material: m, geometry } = o
    // A name opts a panel out of tint baking, e.g. animated brake lights.
    const paint =
      !m.name &&
      !m.transparent &&
      !m.vertexColors &&
      !geometry.attributes.color &&
      (m.isMeshBasicMaterial || m.isMeshStandardMaterial) &&
      !m.map &&
      !m.normalMap &&
      !m.bumpMap &&
      !m.roughnessMap &&
      !m.metalnessMap &&
      !m.alphaMap &&
      !m.emissiveMap &&
      !m.envMap &&
      !m.aoMap &&
      !m.polygonOffset &&
      !m.wireframe &&
      !m.isMeshPhysicalMaterial
    const finish = paint
      ? [
          m.type,
          m.roughness,
          m.metalness,
          m.emissive?.getHex(),
          m.emissiveIntensity,
          m.side,
          m.flatShading,
          m.fog,
          m.depthWrite,
          m.depthTest,
          m.toneMapped,
          m.blending,
          m.envMapIntensity,
        ].join('/')
      : m.uuid
    const key = [
      finish,
      o.castShadow,
      o.receiveShadow,
      o.renderOrder,
      Object.keys(geometry.attributes).sort(),
    ].join('|')
    if (!groups.has(key)) groups.set(key, { parts: [], material: m, source: o, colors: false })
    const entry = groups.get(key)
    if (paint && !entry.material.color.equals(m.color)) entry.colors = true
    entry.parts.push({
      geometry,
      color: m.color,
      matrix: new T.Matrix4().multiplyMatrices(inv, o.matrixWorld),
    })
  })
  parent.clear()
  for (const { material, parts, source, colors } of groups.values()) {
    const mat = colors ? material.clone() : material
    if (colors) {
      mat.vertexColors = true
      mat.color.set(0xffffff)
    }
    const obj = mesh(parent, pack(parts, colors), mat)
    obj.castShadow = source.castShadow
    obj.receiveShadow = source.receiveShadow
    obj.renderOrder = source.renderOrder
    obj.matrixAutoUpdate = false
  }
  return parent
}
export function textPlane(parent, txt, x, y, z, w, h, fg = '#ffffff', bg = '#10131c') {
  const key = JSON.stringify([txt, fg, bg])
  if (signs.has(key)) return mesh(parent, new T.PlaneGeometry(w, h), signs.get(key), x, y, z)
  const t = canvasMap(1024, 192, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 192)
    c.font = 'italic 900 126px Brand,Arial'
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(txt, 512, 94, 972)
  })
  const mat = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide })
  signs.set(key, mat)
  return mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z)
}
export function world(canvas, key, level) {
  const renderer = new T.WebGLRenderer({
    canvas,
    // High already multisamples the HDR target. A second multisampled
    // backbuffer would only smooth the edge of a fullscreen rectangle.
    antialias: config.quality === 'Balanced',
    powerPreference: 'high-performance',
  })
  const post = config.quality === 'High' ? finish(renderer, key) : null
  const scene = new T.Scene(),
    space = key === 'orbit',
    race = key === 'apex'
  const camera = space
    ? new T.OrthographicCamera(-32, 32, 20, -20, 0.1, 200)
    : new T.PerspectiveCamera(race ? 63 : 79, 1, race ? 0.26 : 0.045, 1100)
  scene.add(camera)
  const backdrop = imageAsset(level.sky)
  const night = level.sky === 'midnight',
    alpine = level.sky === 'ridge'
  const sky = new T.Texture()
  const uploadSky = () => {
    sky.image = backdrop
    sky.needsUpdate = true
  }
  if (backdrop.complete && backdrop.naturalWidth) uploadSky()
  else backdrop.addEventListener('load', uploadSky, { once: true })
  sky.colorSpace = T.SRGBColorSpace
  if (space) scene.background = sky
  if (!space) {
    const dome = mesh(
      camera,
      new T.SphereGeometry(780, 64, 32),
      new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false, depthWrite: false }),
    )
    dome.renderOrder = 10000
    // Keep the backdrop independent of reflection filtering on integrated GPUs.
    scene.userData.dome = dome
    if (config.quality !== 'Performance') {
      // The roughness-filtered reflection probe needs much less detail
      // than the backdrop. Reuse the same decoded image.
      const probe = document.createElement('canvas')
      probe.width = config.quality === 'High' ? 768 : 512
      probe.height = probe.width / 2
      const reflect = () => {
        if (scene.environment || !sky.image) return
        probe.getContext('2d').drawImage(sky.image, 0, 0, probe.width, probe.height)
        const env = new T.CanvasTexture(probe)
        env.colorSpace = T.SRGBColorSpace
        env.mapping = T.EquirectangularReflectionMapping
        scene.environment = env
      }
      if (sky.image) reflect()
      else backdrop.addEventListener('load', reflect, { once: true })
    }
    scene.environmentIntensity = night ? 1.8 : race ? 1.16 : 0.78
    scene.environmentRotation.y = race ? 1.95 : 0.4
    scene.fog = new T.FogExp2(
      night ? 0x4a3f80 : alpine ? 0xbddfff : race ? 0xffbd98 : 0xadc7df,
      race ? 0.0044 : 0.0051,
    )
  }
  scene.add(
    new T.HemisphereLight(
      space ? 0xbacbff : night ? 0x89aaff : alpine ? 0xe8fbff : race ? 0xffedde : 0xd9fbff,
      space ? 0x8e39ed : race ? 0x50344c : 0x415573,
      space ? 1.3 : night ? 1.68 : 1.03,
    ),
  )
  const sun = new T.DirectionalLight(
    space ? 0xffe1ff : night ? 0xaacaff : alpine ? 0xfff8ee : race ? 0xffd3a2 : 0xffddab,
    space ? 3.1 : night ? 1.7 : race ? 3.04 : 3.25,
  )
  const sunPos = race ? new T.Vector3(50, 23, -34) : new T.Vector3(-37, 22, -24)
  sun.position.copy(sunPos)
  scene.add(sun, sun.target)
  if (!space && config.quality !== 'Performance') {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(config.quality === 'High' ? 2048 : 1024)
    Object.assign(sun.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 0.1, far: 148 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.019
    sun.shadow.bias = -0.00018
  }
  // A single reusable instance buffer for impacts and sparks, even in a full room.
  const particles = [],
    pool = new T.InstancedMesh(new T.OctahedronGeometry(1), light(0xffffff), 512)
  pool.setColorAt(0, new T.Color(0xffffff))
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pool.count = 0
  pool.frustumCulled = false
  scene.add(pool)
  const skyRotation = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), race ? 1.65 : -0.4)
  const transform = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    heading = new T.Vector3()
  function burst(x, y, z, color, n = 22, v = 8) {
    const tint = new T.Color(color).multiplyScalar(3.6)
    for (let j = 0; j < n && particles.length < pool.instanceMatrix.count; j++) {
      particles.push({
        position: new T.Vector3(x, y, z),
        tint,
        size: (space ? 0.067 : 0.034) * (0.55 + Math.random()),
        life: Math.random() * 0.42 + 0.18,
        velocity: new T.Vector3(
          Math.random() - 0.5,
          space ? 0 : Math.random() - 0.25,
          Math.random() - 0.5,
        ).multiplyScalar(v * 2),
      })
    }
  }
  // Reduce fragment load only after multiple slow windows. Ignore loading,
  // inactive tabs and individual hitches. A new match resets this budget.
  let renderScale = 1,
    fastWindows = 0,
    slowWindows = 0,
    disableBloom = false
  function budget(fps) {
    if (!document.hidden && fps >= 58 && renderScale < 1) {
      if (++fastWindows >= 12) {
        renderScale = Math.min(1, renderScale + 0.06)
        fastWindows = 0
        resize()
      }
    } else fastWindows = 0
    if (document.hidden || !fps || fps >= 47) {
      slowWindows = 0
      return
    }
    if (++slowWindows < 3) return
    slowWindows = 0
    if (renderScale > 0.72) {
      renderScale = Math.max(0.7, renderScale * 0.84)
      resize()
    } else if (post && !disableBloom) {
      disableBloom = true
      post.dispose()
    }
  }
  function resize() {
    const aspect = innerWidth / innerHeight
    const maxPixels = config.quality === 'High' ? 3200000 : config.quality === 'Balanced' ? 1800000 : 960000
    renderer.setPixelRatio(
      Math.min(
        Math.sqrt(maxPixels / (innerWidth * innerHeight)),
        devicePixelRatio,
        config.quality === 'High' ? 1.7 : config.quality === 'Balanced' ? 1.1 : 0.78,
      ) * renderScale,
    )
    renderer.setSize(innerWidth, innerHeight, false)
    if (!disableBloom) post?.resize()
    if (space) {
      const half = Math.max(34, 24 * aspect)
      Object.assign(camera, { left: -half, right: half, top: half / aspect, bottom: -half / aspect })
    } else camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  resize()
  function draw(delta) {
    pool.count = 0
    for (let n = particles.length - 1; n >= 0; n--) {
      const e = particles[n]
      e.position.addScaledVector(e.velocity, delta)
      if (!space) e.velocity.y -= 13 * delta
      if ((e.life -= delta) <= 0) {
        particles.splice(n, 1)
        continue
      }
      if (!space && e.position.distanceToSquared(camera.position) < 1.6) continue
      const size = e.size * Math.min(1, e.life * 3.8)
      transform.position.copy(e.position)
      transform.quaternion.setFromUnitVectors(up, heading.copy(e.velocity).normalize())
      transform.scale.set(size, size * (1 + e.velocity.length() * 0.38), size)
      transform.updateMatrix()
      pool.setMatrixAt(pool.count, transform.matrix)
      pool.setColorAt(pool.count++, e.tint)
    }
    if (pool.count) {
      pool.instanceMatrix.needsUpdate = true
      pool.instanceColor.needsUpdate = true
    }
    if (race) {
      sun.position.copy(camera.position).add(sunPos)
      sun.target.position.copy(camera.position)
    }
    if (!space) {
      const dome = scene.userData.dome
      dome.quaternion.copy(camera.quaternion).invert().multiply(skyRotation)
    }
    if (post && !disableBloom) post.draw(scene, camera)
    else renderer.render(scene, camera)
  }
  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
    })
    signs.clear()
    maps.clear()
    decoded.clear()
    scene.environment?.dispose()
    sky.dispose()
    sun.shadow.dispose()
    if (!disableBloom) post?.dispose()
    // Instanced trails own extra attribute buffers.
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return { scene, camera, draw, resize, burst, dispose, budget }
}
// Live substitutions retire the previous participant's private meshes. Preserve
// existing vehicles and their animation state for the rest of the roster.
export function retireModels(models, players) {
  for (const [id, model] of models) {
    if (players.some((p) => p.id === id)) continue
    for (const root of [model.root, model.trail]) {
      if (!root) continue
      root.removeFromParent()
      root.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
    }
    models.delete(id)
  }
}
