// These rooms reuse existing collision maps, with their own scene dressing and rules.
export const eightMaps = { hours: 'floor', packet: 'data' }
export const eightTitles = {
  hours: {
    name: 'Neteam After Hours', genre: 'Co-op survival', color: '#62f6c0',
    description: 'Restore the network together while security drones sweep the dark office.',
    duration: 135, goal: 7,
  },
  packet: {
    name: 'Packet Panic', genre: 'Three-team raid', color: '#e397ff',
    description: 'Steal packets, jam rival servers and deliver the gold packet for double points.',
    duration: 120, goal: 5,
  },
}
export const eightModes = {
  hours: {
    restoration: {
      name: 'Blackout', family: 'survival',
      hint: 'Hold E at each lit relay, then reboot the core. Avoid the red scans. Q disables nearby drones. Every alarm costs a shared fuse.',
    },
  },
  packet: {
    packets: {
      name: 'Packet Raid', family: 'raid',
      hint: 'Hold E at a rival server or the gold packet. Bring it home to score. Click to stun. Q jams a rival server or repairs yours. First to five wins.',
    },
  },
}
