export const gameIds = ['overdrive', 'parry', 'clutch'] as const
export type GameId = (typeof gameIds)[number]

export const ROUND_SECONDS = 60
export const COUNTDOWN_SECONDS = 3
export const KIOSK_TIMEOUT_SECONDS = 90
export const NORMALIZATION: Record<GameId, number> = { overdrive: 6500, parry: 11000, clutch: 7000 }

export const games = {
  overdrive: {
    title: 'OVERDRIVE', color: '#45e4ff', genre: 'SURVIVAL',
    description: 'Collect energy, dodge hazards, and bank your haul before it disappears.',
    skills: ['Movement', 'Reflexes', 'Risk'],
    objective: 'Collect crystals, then fly through the center to bank them. Getting hit wipes your unbanked energy.',
    controls: [['WASD / ↑↓←→', 'Move'], ['SPACE', 'Dash'], ['ENTER', 'Start or replay']],
    tip: 'Long chains raise your multiplier. Watch for striped laser warnings and expanding danger circles.',
    seed: 90271, duration: ROUND_SECONDS,
    speed: 255, dashSpeed: 760, dashDuration: 0.16, dashCooldown: 2.2,
    droneSpeed: 84, droneSpeedRamp: 130, droneInterval: 5, laserInterval: 7.6, dangerInterval: 10,
    crystalScore: 100, rareScore: 275, nearMissScore: 30, bankBonus: 200,
  },
  parry: {
    title: 'PARRY', color: '#b99aff', genre: 'REACTION',
    description: 'Read the attack, hit the timing window, and keep your streak alive.',
    skills: ['Timing', 'Reaction', 'Patterns'],
    objective: 'Parry in the incoming direction when the two rings meet. Dodge heavy triangles. Wait for hollow feints to turn solid.',
    controls: [['WASD / ↑↓←→', 'Directional parry'], ['SPACE', 'Dodge heavy attacks']],
    tip: 'Square is a standard attack, triangle is a heavy, and a hollow diamond is a feint. Early inputs leave you open.',
    seed: 90313, duration: ROUND_SECONDS,
    travel: 1.36, travelRamp: 0.55, timingWindow: 0.255, windowRamp: 0.115, recovery: 0.28,
    attackGap: 0.56, gapRamp: 0.34, perfectScore: 300, greatScore: 200, goodScore: 110,
  },
  clutch: {
    title: 'CLUTCH', color: '#ff9b79', genre: 'TACTICAL',
    description: 'Outplay waves of drones with sharp aim and well-timed abilities.',
    skills: ['Precision', 'Tactics', 'Abilities'],
    objective: 'Eliminate drones and chain abilities to score. Circle behind shielded drones or break their guard with a blast.',
    controls: [['WASD', 'Move'], ['MOUSE / LMB', 'Aim / fire'], ['Q', 'Dash'], ['E', 'Shield'], ['R', 'Energy blast']],
    tip: 'Shield incoming fire for points, then blast a group for a combo. Eliminations at low health score extra.',
    seed: 90547, duration: ROUND_SECONDS,
    speed: 225, dashSpeed: 790, dashDuration: 0.17, dashCooldown: 3.1, shieldCooldown: 7, shieldDuration: 1.45,
    blastCooldown: 10, shotInterval: 0.23, enemySpeed: 84, enemySpeedRamp: 56, waveInterval: 3.8,
    dodgeScore: 80, blockScore: 85, abilityComboScore: 220, respawnPenalty: 300,
  },
} as const

export const statLabels: Record<string, string> = {
  crystals: 'Crystals collected', banks: 'Banks', nearMisses: 'Near misses', hits: 'Hits taken',
  perfect: 'Perfect', great: 'Great', good: 'Good', misses: 'Misses', dodges: 'Dodges',
  kills: 'Eliminations', accuracy: 'Accuracy', blocks: 'Blocks', multiKills: 'Multi-kills', deaths: 'Respawns',
}
