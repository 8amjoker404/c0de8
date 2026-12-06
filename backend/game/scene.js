import { config } from './config.js'

export function initialScene() {
  return [
    { id: 'pillar_left', name: 'Left stone pillar', cover: true, hp: config.pillarHp },
    { id: 'pillar_right', name: 'Right stone pillar', cover: true, hp: config.pillarHp },
    { id: 'broken_chain', name: 'Broken chain', cover: false },
    { id: 'rubble', name: 'Loose rubble', cover: false },
    { id: 'crack', name: 'Deep crack in the floor', cover: false },
  ]
}

export const sceneIntro = 'Two stone pillars flank the room. A broken chain lies among loose rubble beside a deep crack in the floor.'

// Fixed world facts are kept separate from mutable object integrity and cover.
export const currentLocation = {
  id: 'warden_chamber',
  name: 'The Warden’s chamber',
  description: sceneIntro,
}

export function restoreScene(live) {
  live.objects ??= initialScene()
  live.cover ??= null
  for (const item of live.creations) {
    if (item.ammo === undefined && /machine[ -]?gun/i.test(item.name)) {
      item.ammo = item.uses * config.machineGunBurst
    }
  }
  return live
}
