import { randomUUID, randomInt } from 'node:crypto'
import { createServer } from 'node:http'
import { db } from './db.js'
import { playTurn } from './game/actions.js'
import { config } from './game/config.js'
import { currentLocation, restoreScene, sceneIntro } from './game/scene.js'
import { bossSheet, initialCombat } from './game/boss.js'

const accidents = [
  'A cracked step gave way and sent you tumbling down a stairwell.',
  'A tree fell across the road just as you rounded the bend.',
  'A loose sign broke free in a storm and struck you in the street.',
]
const skills = Object.entries(config.skills).map(([id, { name, description }]) => ({ id, name, description }))

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

async function readBody(request) {
  let raw = ''
  request.setEncoding('utf8')
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    raw += chunk
    if (raw.length > 8192) {
      // Leave the socket open long enough to send the error.
      request.resume()
      fail(413, 'Request is too large.')
    }
  }
  try {
    return JSON.parse(raw) ?? {}
  } catch {
    fail(400, 'Send a valid JSON body.')
  }
}

async function load(id, internal = false) {
  const [[row]] = await db.execute(
    'SELECT g.*, b.sheet, b.live FROM rpg_games g LEFT JOIN rpg_bosses b ON b.gameId = g.id WHERE g.id = ?',
    [id],
  )
  if (!row) fail(404, 'Game not found.')
  const { sheet: storedSheet, live: storedLive, ...state } = row
  if (!storedLive || !storedSheet) fail(503, 'Boss data is missing. Run npm run migrate in the backend folder.')
  const sheet = JSON.parse(storedSheet)
  const live = restoreScene(JSON.parse(storedLive))
  state.bossHp = live.hp
  const [rows] = await db.execute(
    'SELECT number, playerText, result, narration FROM rpg_turns WHERE gameId = ? AND number <= ? ORDER BY number',
    [id, state.revision],
  )
  const turns = rows.map(row => ({ ...row, result: JSON.parse(row.result) }))
  if (internal) return { state, turns, sheet, live }
  return {
    state, turns, skills, maxHp: config.hp, maxMp: config.mp,
    boss: {
      name: sheet.name, look: sheet.look, hp: live.hp, maxHp: sheet.hp,
      effects: Object.keys(live.effects),
      warning: sheet.skills.find(skill => skill.id === live.prepared)?.name ?? null,
      discoveries: live.discoveries,
    },
    playerEffects: Object.keys(live.playerEffects),
    scene: { intro: sceneIntro, location: currentLocation, objects: live.objects, cover: live.cover },
    creations: live.creations,
  }
}

async function start() {
  const id = randomUUID()
  const intro = `${accidents[randomInt(accidents.length)]} You died. You wake on cold stone in a dungeon in a world you know nothing about. A voice calling itself the System offers you one skill. Beyond it waits ${bossSheet.name}.`
  await transaction(async connection => {
    await connection.execute(
      "INSERT INTO rpg_games (id, intro, hp, mp, bossHp, status) VALUES (?, ?, ?, ?, ?, 'choosing')",
      [id, intro, config.hp, config.mp, bossSheet.hp],
    )
    await connection.execute('INSERT INTO rpg_bosses (gameId, sheet, live) VALUES (?, ?, ?)', [
      id, JSON.stringify(bossSheet), JSON.stringify(initialCombat(bossSheet.hp)),
    ])
  })
  return load(id)
}

async function choose(id, skill) {
  if (!skills.some(option => option.id === skill)) fail(400, 'Choose one offered skill.')
  const [update] = await db.execute(
    "UPDATE rpg_games SET skill = ?, status = 'fighting' WHERE id = ? AND status = 'choosing'",
    [skill, id],
  )
  if (!update.affectedRows) fail(409, 'This game is no longer choosing a skill.')
  return load(id)
}

async function turn(id, input) {
  const playerText = typeof input.text === 'string' ? input.text : ''
  if (!playerText.trim() || playerText.length > 1000) fail(400, 'Enter a move of 1 to 1000 characters.')
  const { state, turns, sheet, live } = await load(id, true)
  if (state.status !== 'fighting') fail(409, 'This game is not in a fight.')
  if (input.revision !== state.revision) fail(409, 'The fight has advanced. Review the latest turn.')

  const history = turns.slice(-config.historyLimit)
  const olderTurns = turns.slice(0, -config.historyLimit)
  const turnSummary = olderTurns.map(({ number, playerText, result }) => {
    const attempted = result.attemptedText || playerText
    const ruling = result.ruling || result.verdict || 'Resolved'
    return `Turn ${number}: ${attempted} — ${ruling}`
  }).join('\n').slice(-3000)
  const pending = input.clarification
  const pendingNotice = typeof pending?.notice === 'string' ? pending.notice.slice(0, 300) : null
  const clarification = typeof pending?.text === 'string' && pendingNotice
    ? { text: pending.text.slice(0, 1000), notice: pendingNotice } : null
  const outcome = await playTurn(state, sheet, live, history, turnSummary, playerText, clarification)
  if (outcome.question) fail(422, outcome.question)
  const { next, boss, result, narration } = outcome
  const number = state.revision + 1

  await transaction(async connection => {
    const [update] = await connection.execute(
      "UPDATE rpg_games SET hp = ?, mp = ?, bossHp = ?, status = ?, revision = ? WHERE id = ? AND revision = ? AND status = 'fighting'",
      [next.hp, next.mp, boss.hp, next.status, number, id, state.revision],
    )
    if (!update.affectedRows) fail(409, 'The fight has advanced. Review the latest turn.')
    await connection.execute('UPDATE rpg_bosses SET live = ? WHERE gameId = ?', [JSON.stringify(boss), id])
    await connection.execute(
      'INSERT INTO rpg_turns (gameId, number, playerText, result, narration) VALUES (?, ?, ?, ?, ?)',
      [id, number, playerText, JSON.stringify(result), narration],
    )
  })
  return load(id)
}

async function transaction(run) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    await run(connection)
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  const method = request.method
  const path = request.url
  const route = /^\/api\/games\/([0-9a-f-]{36})(?:\/(skill|turns))?$/.exec(path)
  try {
    let game
    if (method === 'POST' && path === '/api/games') {
      game = await start()
      response.statusCode = 201
    } else if (method === 'GET' && route && !route[2]) {
      game = await load(route[1])
    } else if (method === 'POST' && route?.[2] === 'skill') {
      game = await choose(route[1], (await readBody(request)).skill)
    } else if (method === 'POST' && route?.[2] === 'turns') {
      game = await turn(route[1], await readBody(request))
    } else {
      fail(404, 'Route not found.')
    }
    response.end(JSON.stringify(game))
  } catch (error) {
    if (!error.status) console.error('Request failed:', error.code || error.name)
    response.statusCode = error.status || 500
    response.end(JSON.stringify({ error: error.status ? error.message : 'Could not load or save the game.', retryable: Boolean(error.retryable) }))
  }
}).listen(Number(process.env.PORT || 3000), '127.0.0.1', () => {
  console.log(`RPG API listening on http://127.0.0.1:${process.env.PORT || 3000}`)
})
