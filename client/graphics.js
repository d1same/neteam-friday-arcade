import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { config } from './audio.js'
export { T }
export const pi = Math.PI
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function surface(color, metalness = 0.25, roughness = 0.53, options = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...options })
}
export const light = (color) => new T.MeshBasicMaterial({ color })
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
  t.anisotropy = 8
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
export function texture(name, x = 1, y = 1) {
  const t = new T.TextureLoader().load('/' + name + '.png')
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(x, y)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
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
// Combine static parts with the same finish into one draw call.
export function batch(parent) {
  parent.updateWorldMatrix(true, true)
  const inv = parent.matrixWorld.clone().invert(),
    mats = new Map()
  parent.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    if (!mats.has(o.material)) mats.set(o.material, [])
    mats.get(o.material).push(g)
    o.geometry.dispose()
  })
  parent.clear()
  for (const [mat, geos] of mats) mesh(parent, mergeGeometries(geos), mat)
  return parent
}
export function textPlane(parent, txt, x, y, z, w, h, fg = '#ffffff', bg = '#10131c') {
  const t = canvasMap(1024, 192, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 192)
    c.font = 'italic 900 126px Brand,Arial'
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(txt, 512, 94, 972)
  })
  return mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }),
    x,
    y,
    z,
  )
}
export function world(canvas, key) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: config.quality !== 'Performance',
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    space = key === 'orbit',
    race = key === 'apex'
  const camera = space
    ? new T.OrthographicCamera(-32, 32, 20, -20, 0.1, 200)
    : new T.PerspectiveCamera(race ? 63 : 79, 1, 0.045, 1100)
  scene.add(camera)
  const loader = new T.TextureLoader()
  const sky = loader.load('/' + (space ? 'galaxy' : race ? 'coast' : 'city') + '.png')
  sky.colorSpace = T.SRGBColorSpace
  if (space) scene.background = sky
  if (!space) {
    const dome = mesh(
      camera,
      new T.SphereGeometry(780, 64, 32),
      new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false, depthWrite: false }),
    )
    dome.renderOrder = -1000
    // Keep the backdrop independent of reflection filtering on integrated GPUs.
    scene.userData.dome = dome
    if (config.quality !== 'Performance') {
      const env = loader.load('/' + (race ? 'coast' : 'city') + '.png')
      env.colorSpace = T.SRGBColorSpace
      env.mapping = T.EquirectangularReflectionMapping
      scene.environment = env
    }
    scene.environmentIntensity = race ? 1.16 : 0.78
    scene.environmentRotation.y = race ? 1.95 : 0.4
    scene.fog = new T.FogExp2(race ? 0xffbd98 : 0x85d9ee, race ? 0.0044 : 0.007)
  }
  scene.add(
    new T.HemisphereLight(
      space ? 0xbacbff : race ? 0xffedde : 0xd9fbff,
      space ? 0x8e39ed : race ? 0x50344c : 0x415573,
      space ? 1.3 : 1.03,
    ),
  )
  const sun = new T.DirectionalLight(
    space ? 0xffe1ff : race ? 0xffcb85 : 0xfff1d8,
    space ? 3.1 : race ? 2.75 : 2.3,
  )
  const sunPos = race ? new T.Vector3(50, 23, -34) : new T.Vector3(-22, 34, -16)
  sun.position.copy(sunPos)
  scene.add(sun, sun.target)
  if (!space && config.quality !== 'Performance') {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(config.quality === 'High' ? 2048 : 1024)
    Object.assign(sun.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 0.1, far: 148 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.028
    sun.shadow.bias = -0.00018
  }
  const particles = [],
    spark = new T.OctahedronGeometry(0.06)
  function burst(x, y, z, color, n = 22, v = 8) {
    const mat = light(color)
    for (let j = 0; j < n; j++) {
      const m = mesh(scene, spark, mat, x, y, z)
      m.scale.setScalar(1 + Math.random() * 2)
      particles.push({
        m,
        life: Math.random() * 0.46 + 0.15,
        velocity: new T.Vector3(
          Math.random() - 0.5,
          space ? 0 : Math.random() - 0.25,
          Math.random() - 0.5,
        ).multiplyScalar(v * 2),
      })
    }
  }
  function resize() {
    const aspect = innerWidth / innerHeight
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        config.quality === 'High' ? 1.7 : config.quality === 'Balanced' ? 1.1 : 0.78,
      ),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    if (space) {
      const half = Math.max(34, 24 * aspect)
      Object.assign(camera, { left: -half, right: half, top: half / aspect, bottom: -half / aspect })
    } else camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  resize()
  function draw(delta) {
    for (let n = particles.length - 1; n >= 0; n--) {
      const e = particles[n]
      e.m.position.addScaledVector(e.velocity, delta)
      e.m.visible = space || e.m.position.distanceToSquared(camera.position) > 1.6
      if (!space) e.velocity.y -= 13 * delta
      e.m.scale.multiplyScalar(Math.exp(-delta * 3))
      if ((e.life -= delta) < 0) {
        e.m.removeFromParent()
        e.m.material.dispose()
        particles.splice(n, 1)
      }
    }
    if (race) {
      sun.position.copy(camera.position).add(sunPos)
      sun.target.position.copy(camera.position)
    }
    if (!space) {
      const dome = scene.userData.dome
      dome.quaternion
        .copy(camera.quaternion)
        .invert()
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), race ? 1.65 : -0.4))
    }
    renderer.render(scene, camera)
  }
  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
    })
    scene.environment?.dispose()
    sky.dispose()
    sun.shadow.dispose()
    spark.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return { scene, camera, draw, resize, burst, dispose }
}
