// A state is the two robot positions, a two-bit cargo mask and an RFID latch.
// Keyboard moves, tap targets and route hints all consult the same Blood rules.
export const missions = [
  { start: [0, -1], cubes: [4, 20], docks: [24], pads: [] },
  { start: [10, -1], cubes: [0, 4], docks: [24], pads: [21] },
  { start: [0, 4], cubes: [15, 19], docks: [20, 24], pads: [6, 18] },
]
export const directions = {
  ArrowLeft: [-1, 0, '↖'],
  ArrowUp: [0, -1, '↗'],
  ArrowDown: [0, 1, '↙'],
  ArrowRight: [1, 0, '↘'],
}
export function puzzle(level, engine) {
  const map = missions[level - 1]
  const initial = { bots: map.start, mask: 3, latch: false }
  const open = (s) => !!engine.fleet_gate(level, ...s.bots, s.latch)
  const done = (s) => !!engine.fleet_delivery(level, ...s.bots, s.mask)
  const wall = (cell) => !!engine.fleet_wall(level, cell)
  function step(s, bot, key) {
    const [dx, dy] = directions[key]
    const next = engine.fleet_move(level, s.bots[bot], dx, dy, s.bots[1 - bot], open(s))
    if (next === s.bots[bot]) return null
    const bots = s.bots.slice()
    bots[bot] = next
    let mask = s.mask
    if (next === map.cubes[0]) mask &= 2
    if (next === map.cubes[1]) mask &= 1
    return { bots, mask, latch: s.latch || (level === 2 && next === 21) }
  }
  // A breadth-first search minimises moves, not switches. Only the first
  // move is revealed to the player. The same search can test solvability.
  function plan(start, selected = 0) {
    const signature = (s) => ((s.bots[0] * 26 + s.bots[1] + 1) * 4 + s.mask) * 2 + Number(s.latch)
    const visited = new Set([signature(start)])
    const queue = [{ s: start, parent: null }]
    const robots = level === 3 ? [selected, 1 - selected] : [0]
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i]
      if (done(item.s)) {
        const path = []
        for (let cur = item; cur.parent; cur = cur.parent) path.push({ bot: cur.bot, key: cur.key })
        return path.reverse()
      }
      for (const bot of robots)
        for (const key of Object.keys(directions)) {
          const s = step(item.s, bot, key)
          if (!s || visited.has(signature(s))) continue
          visited.add(signature(s))
          queue.push({ s, bot, key, parent: item })
        }
    }
    return null
  }
  return { map, initial, open, done, wall, step, plan }
}
