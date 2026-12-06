import { db } from '../db.js'
import { config } from './config.js'

export const startLocationId = 'warden_chamber'

// Locations live in the database (tables: locations, location_objects).
// This returns the fixed description plus a fresh copy of its objects for a new game.
export async function getLocation(id, connection = db) {
  const [[location]] = await connection.execute(
    'SELECT id, name, description FROM locations WHERE id = ?', [id],
  )
  if (!location) throw Object.assign(new Error('Location not found.'), { status: 500 })
  const [rows] = await connection.execute(
    'SELECT id, name, cover, hp FROM location_objects WHERE locationId = ? ORDER BY sortOrder', [id],
  )
  const objects = rows.map(({ id, name, cover, hp }) => (
    cover ? { id, name, cover: true, hp } : { id, name, cover: false }
  ))
  return { ...location, objects }
}

// Repairs older saves. Objects are only filled in for games saved before locations existed.
export function restoreScene(live, defaultObjects = []) {
  live.objects ??= structuredClone(defaultObjects)
  live.cover ??= null
  for (const item of live.creations) {
    if (item.ammo === undefined && /machine[ -]?gun/i.test(item.name)) {
      item.ammo = item.uses * config.machineGunBurst
    }
  }
  return live
}
