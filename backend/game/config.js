export const config = {
  hp: 30,
  mp: 12,
  historyLimit: 5,
  attack: [6, 8, 10],
  creationUses: 3,
  machineGunBurst: 3,
  recovery: { open: 3, cover: 5 },
  coverPenalty: 35,
  pillarHp: 8,
  utilityCreations: {
    clone: {
      name: 'a simple decoy clone',
      levels: [
        { cost: 1, turns: 1, effect: 'Distracts the Warden for this response.', penalty: 20 },
        { cost: 2, turns: 2, effect: 'Distracts the Warden while it lasts.', penalty: 20 },
      ],
    },
    watch: {
      name: 'a mana-gathering watch',
      levels: [
        { cost: 1, turns: 1, effect: 'Gathers 1 MP at the end of this turn.', gain: 1 },
        { cost: 2, turns: 2, effect: 'Gathers 1 MP at the end of each turn.', gain: 1 },
      ],
    },
  },
  hitChance: 85,
  impairedHitChance: { trapped: 25, blinded: 20, stunned: 5 },
  dodgeChance: { low: 20, medium: 40, high: 60 },
  skills: {
    create: {
      name: 'Create Anything',
      description: 'Manifest something to strike, shield, heal, or hinder the Warden.',
      mp: [2, 3, 4],
      damage: [9, 12, 15],
      shield: [3, 5, 7],
      heal: [6, 9, 12],
      control: [0, 0, 0],
    },
    stop: {
      name: 'Stop Time',
      description: 'Freeze the Warden and land a blow while it cannot retaliate.',
      mp: [3, 4, 5],
      damage: [7, 9, 11],
    },
    fireball: {
      name: 'Fireball',
      description: 'Hurl fire for heavy damage.',
      mp: [2, 3, 4],
      damage: [10, 13, 16],
    },
  },
}
