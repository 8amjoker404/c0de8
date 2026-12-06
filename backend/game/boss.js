import { initialScene } from './scene.js'

export const bossSheet = {
  name: 'The Hollow Warden',
  look: 'A giant empty suit of rusted armor with a blue flame inside',
  hp: 36,
  mp: 12,
  personality: 'Patient, proud, silent. Guards the only door.',
  stats: { strength: 'high', speed: 'low', intelligence: 'medium' },
  skills: [
    { id: 'cleave', name: 'Rusted Cleave', mp: 0, damage: [3, 5], effect: 'Basic swing at close range' },
    { id: 'chain', name: 'Grave Chain', mp: 3, damage: [2, 4], effect: 'Binds the player for 1 turn', cooldown: 2 },
    { id: 'guard', name: 'Iron Guard', mp: 3, damage: [0, 0], effect: "Halves damage from the player's next attack", cooldown: 2 },
    { id: 'slam', name: 'Hollow Slam', mp: 6, damage: [7, 9], effect: 'Heavy hit, warned one turn before', uses: 1 },
  ],
  weaknesses: ['Blue flame behind the chest plate', 'Slow to turn', 'Heavy body sinks and falls hard'],
  resistances: ['Small blades', 'Poison', 'Bleeding'],
  behavior: [
    'Starts slow and tests the player',
    'Uses Grave Chain if the player keeps distance',
    'Uses Iron Guard if the player repeats an attack',
    'Below half HP, becomes angry and prepares Hollow Slam',
    'Protects his chest after it has been hit',
  ],
}

export function initialCombat(hp) {
  return {
    hp, mp: bossSheet.mp, cooldowns: {}, uses: { slam: 1 }, effects: {},
    playerEffects: {}, prepared: null, observations: [], discoveries: [], creations: [], objects: initialScene(), cover: null,
  }
}
