import { readFile } from 'node:fs/promises'
import { restoreScene } from './game/scene.js'
import { bossSheet, initialCombat } from './game/boss.js'
import { db } from './db.js'

try {
  for (const file of ['001_rpg.sql', '002_boss.sql']) {
    const sql = await readFile(new URL(`./migrations/${file}`, import.meta.url), 'utf8')
    for (const statement of sql.split(';').map(part => part.trim()).filter(Boolean)) {
      await db.query(statement)
    }
  }
  const [games] = await db.query(
    'SELECT g.id, g.bossHp FROM rpg_games g LEFT JOIN rpg_bosses b ON b.gameId = g.id WHERE b.gameId IS NULL',
  )
  for (const { id, bossHp } of games) {
    await db.execute(
      'INSERT INTO rpg_bosses (gameId, sheet, live) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE gameId = gameId',
      [id, JSON.stringify(bossSheet), JSON.stringify(initialCombat(bossHp))],
    )
  }
  const [bosses] = await db.query('SELECT gameId, live FROM rpg_bosses')
  for (const { gameId, live } of bosses) {
    const normalized = JSON.stringify(restoreScene(JSON.parse(live)))
    if (normalized !== live) {
      await db.execute('UPDATE rpg_bosses SET live = ? WHERE gameId = ? AND live = ?', [normalized, gameId, live])
    }
  }
  console.log('RPG tables are ready.')
} catch (error) {
  console.error('Migration failed:', error.code || error.name)
  process.exitCode = 1
} finally {
  await db.end()
}
