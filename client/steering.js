// The orthographic camera looks down -Y, so screen right is +X and
// screen down is +Z. Convert local thrust to world axes once, before
// both sending the input and simulating the next local frame.
export function steer(input, ship, targetX, targetZ, lastHeading) {
  const dx = targetX - ship.x,
    dz = targetZ - ship.z
  // The cursor may cross the center of a turning ship. Keep the heading
  // while the pointer is over the cockpit instead of spinning in place.
  const angle = dx * dx + dz * dz < 0.16 ? lastHeading : Math.atan2(dx, dz)
  const forward = input.z,
    right = input.x
  const gain = 1 / Math.max(1, Math.hypot(right, forward))
  const x = Math.sin(angle),
    z = Math.cos(angle)
  input.x = (forward * x - right * z) * gain
  input.z = (forward * z + right * x) * gain
  return angle
}
