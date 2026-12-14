export function drawRadar(canvas, { halfX, halfZ, rocks }, camera, players, me, cores) {
  const c = canvas.getContext('2d'),
    k = canvas.width / (halfX * 2)
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2)
  c.clearRect(-halfX, -halfZ, 2 * halfX, 2 * halfZ)
  c.strokeStyle = '#9973ff42'
  c.lineWidth = 1 / k
  for (let x = -halfX; x < halfX; x += halfX / 4)
    for (let z = -halfZ; z < halfZ; z += halfZ / 3) c.strokeRect(x, z, halfX / 4, halfZ / 3)
  const {
    position: { x, z },
    right,
    top,
  } = camera
  c.fillStyle = '#9872fc26'
  c.fillRect(x - right, z - top, 2 * right, 2 * top)
  c.strokeStyle = '#c1bbffad'
  c.lineWidth = 2 / k
  c.strokeRect(x - right, z - top, 2 * right, 2 * top)
  const dot = (x, z, r, color) => {
    c.beginPath()
    c.arc(x, z, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  for (const [x, z, r] of rocks) dot(x, z, r, '#777994')
  for (const p of cores) dot(p.x, p.z, 3.8 / k, '#ffdb4e')
  for (const p of players) if (!p.dead && p !== me) dot(p.x, p.z, 6 / k, '#ff7487')
  if (!me.dead) {
    c.save()
    c.translate(me.x, me.z)
    c.rotate(-me.yaw)
    c.scale(1 / k, 1 / k)
    c.beginPath()
    c.moveTo(0, 14)
    c.lineTo(-10, -10)
    c.lineTo(0, -6)
    c.lineTo(10, -10)
    c.closePath()
    c.fillStyle = '#c2ff45'
    c.fill()
    c.restore()
  }
}
