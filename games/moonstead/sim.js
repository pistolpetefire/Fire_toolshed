/* Moonstead simulation: pure game rules, no drawing. */
(function (root) {
  const R = 5, DAY = 70, NIGHT = 35, SOL = DAY + NIGHT
  const B = {
    lander:  { name: 'Lander',       cost: 0,   power: 3,  beds: 4, store: 80, desc: 'Home base. Small generator, 4 beds.' },
    solar:   { name: 'Solar array',  cost: 25,  power: 6,  desc: '+6 power in daylight. Nothing at night.' },
    drill:   { name: 'Ice drill',    cost: 35,  power: -3, out: { water: 1.2 }, needs: 'ice', desc: '+water. Goes on blue ice.' },
    oxygen:  { name: 'Oxygen plant', cost: 35,  power: -3, in: { water: .7 }, out: { o2: 1.3 }, desc: 'Splits water into oxygen.' },
    farm:    { name: 'Greenhouse',   cost: 45,  power: -2, in: { water: .5 }, out: { food: .8, o2: .15 }, desc: '+food. 25% more beside a habitat.' },
    mine:    { name: 'Regolith mine',cost: 30,  power: -2, out: { metal: .8 }, desc: '+metal. Double on orange ore.' },
    battery: { name: 'Battery',      cost: 30,  power: 0,  store: 160, desc: 'Stores power for the night.' },
    habitat: { name: 'Habitat',      cost: 50,  power: -1, beds: 4, desc: 'Beds for 4 more colonists.' },
    turret:  { name: 'Laser turret', cost: 60,  power: -1, desc: 'Shoots meteors up to 2 tiles away.' },
    reactor: { name: 'Reactor',      cost: 180, power: 16, unlock: 12, desc: '+16 power day and night. Needs 12 crew.' },
    turbine: { name: 'Wind turbine', cost: 40,  power: 4,  desc: '+4 power day and night. Stronger in a storm.' },
    fuel:    { name: 'Fuel plant',   cost: 70,  power: -4, in: { water: .8 }, out: { fuel: 1.2 }, desc: 'Turns water into rocket fuel.' },
    pad:     { name: 'Launch pad',   cost: 150, power: -1, unlock: 16, desc: 'Holds the rocket. Needs 16 crew.' },
    dome:    { name: 'Biodome',      cost: 300, power: -6, unlock: 30, in: { water: .6 }, out: { food: 2.2, o2: 1.4 }, desc: 'A living park. Food and air. Needs 30 crew.' }
  }
  // What changes on Mars.
  const MARS = {
    oxygen: { name: 'Air maker', power: -4, in: null, out: { o2: 1.2 }, desc: 'Makes air from the Martian sky. Needs no water.' },
    mine:   { name: 'Soil mine' }
  }
  // Who gets power first when there is not enough.
  const PRIORITY = ['turret', 'habitat', 'oxygen', 'drill', 'farm', 'mine', 'dome', 'pad', 'fuel']
  const CAP = { water: 200, o2: 200, food: 200, metal: 600, fuel: 300 }
  const goal = (text, done, reward, build) => ({ text, done, reward, build })
  const has = (type, n = 1) => s => count(s, type) >= n
  const crew = n => s => s.pop >= n
  const need = (type, text, reward, n = 1) => goal(text, has(type, n), reward, type)
  const basics = [need('solar', 'Build a solar array', 10), need('drill', 'Drill the blue ice', 15), need('oxygen', 'Make your own oxygen', 15), need('farm', 'Grow food in a greenhouse', 20), need('mine', 'Start a mine', 20)]
  const marsBasics = [need('turbine', 'Raise a wind turbine', 10), need('drill', 'Drill the buried ice', 15), need('oxygen', 'Make air from the sky', 15), need('farm', 'Grow food in a greenhouse', 20), need('mine', 'Start a mine', 20)]
  const MOON_KIT = ['solar', 'drill', 'oxygen', 'farm', 'mine', 'battery', 'habitat', 'turret', 'reactor']
  const MARS_KIT = ['solar', 'turbine', 'drill', 'oxygen', 'farm', 'mine', 'battery', 'habitat', 'turret', 'reactor']

  const LEVELS = [null,
    { name: 'First Landing', planet: 'moon', day: 70, night: 35, target: 24, meteor: 1, metal: 130, ice: 6,
      brief: 'Four of you have landed. Build a base that can breathe through the night, and grow it to 24 people.',
      won: 'Moonstead is home', kit: MOON_KIT, goals: [...basics,
        goal('Add a battery, then survive a night', s => count(s, 'battery') >= 1 && s.t >= solLen(s), 40, 'battery'),
        goal('Build a habitat and reach 8 crew', crew(8), 50, 'habitat'),
        need('turret', 'Guard the base with a laser turret', 30),
        goal('Reach 14 crew', crew(14), 80), need('reactor', 'Power up a reactor', 60),
        goal('Reach 24 crew and found Moonstead', crew(24), 100)] },
    { name: 'Shadow Rim', planet: 'moon', day: 55, night: 55, target: 28, meteor: 1.25, metal: 170, ice: 10,
      brief: 'A crater at the pole. Plenty of ice, but the nights are long and the meteors heavier. Grow to 28 people.',
      won: 'The Rim holds', kit: MOON_KIT, goals: [...basics,
        need('battery', 'Store power: two batteries', 40, 2),
        goal('Reach 12 crew', crew(12), 50, 'habitat'),
        need('turret', 'Two laser turrets', 40, 2),
        need('reactor', 'Power up a reactor', 80),
        goal('Reach 28 crew', crew(28), 100)] },
    { name: 'Launch Site', planet: 'moon', day: 70, night: 40, target: 30, meteor: 1, metal: 190, ice: 9, rocket: true,
      brief: 'Mars is next. Grow to 30 people, build a launch pad, and make 300 fuel. Then launch.',
      won: 'Liftoff', kit: [...MOON_KIT, 'fuel', 'pad'], goals: [...basics,
        goal('Reach 14 crew', crew(14), 80, 'habitat'),
        need('reactor', 'Power up a reactor', 80),
        need('fuel', 'Build a fuel plant', 60),
        need('pad', 'Build the launch pad', 60),
        goal('Reach 30 crew', crew(30), 50, 'habitat'),
        goal('Fill 300 fuel, then launch', s => !!s.launched, 0)] },
    { name: 'Red Landfall', planet: 'mars', day: 70, night: 35, target: 24, meteor: .4, metal: 180, ice: 7, storm: { every: 95, len: 22 },
      brief: 'Mars. Dust storms choke solar panels, but wind turbines love them. Air comes from the sky here. Grow to 24 people.',
      won: 'Boots on red ground', kit: MARS_KIT, goals: [...marsBasics,
        need('battery', 'Add a battery', 30),
        goal('Ride out a dust storm', s => s.storms >= 1, 50),
        goal('Reach 12 crew', crew(12), 50, 'habitat'),
        need('reactor', 'Power up a reactor', 80),
        goal('Reach 24 crew', crew(24), 100)] },
    { name: 'Dust Season', planet: 'mars', day: 60, night: 45, target: 30, meteor: .4, metal: 200, ice: 7, storm: { every: 70, len: 34 },
      brief: 'Storm season. The dust comes often and stays long. Grow to 30 people and outlast three storms.',
      won: 'The dust settles', kit: MARS_KIT, goals: [...marsBasics,
        need('turbine', 'Three wind turbines', 40, 3),
        need('battery', 'Two batteries', 40, 2),
        goal('Outlast three storms', s => s.storms >= 3, 60),
        need('reactor', 'Power up a reactor', 80),
        goal('Reach 30 crew', crew(30), 100)] },
    { name: 'New Home', planet: 'mars', day: 70, night: 40, target: 40, meteor: .5, metal: 220, ice: 9, storm: { every: 85, len: 28 },
      brief: 'Make it a town. Raise a biodome with trees under glass, and grow to 40 people.',
      won: 'You are Martians now', kit: [...MARS_KIT, 'dome'], goals: [...marsBasics,
        goal('Reach 16 crew', crew(16), 60, 'habitat'),
        need('reactor', 'Power up a reactor', 100),
        goal('Reach 30 crew', crew(30), 150, 'habitat'),
        need('dome', 'Raise the biodome', 100),
        goal('Reach 40 crew', crew(40), 100)] }
  ]
  const lv = s => LEVELS[s.level || 1]
  const def = (s, type) => lv(s).planet === 'mars' && MARS[type] ? { ...B[type], ...MARS[type] } : B[type]
  const dayLen = s => lv(s).day
  const solLen = s => lv(s).day + lv(s).night
  // The rocket can go once the earlier launch goals are met and the tanks are full.
  const ready = s => !!lv(s).rocket && !s.launched && s.goal === lv(s).goals.length - 1 && s.res.fuel >= 300 && s.pop >= 30 && count(s, 'pad') > 0
  function launch(s) { if (!ready(s)) return false; s.res.fuel = 0; s.launched = true; return true }
  const key = (q, r) => q + ',' + r
  const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2
  const count = (s, type) => s.tiles.filter(t => t.b === type).length
  function rand(s) { s.seed = (s.seed * 1664525 + 1013904223) >>> 0; return s.seed / 4294967296 }

  function create(seed = Date.now() >>> 0, level = 1) {
    const L = LEVELS[level], sl = L.day + L.night
    const s = { seed, level, t: 0, pop: 4, tiles: [], res: { power: 60, water: 50, o2: 90, food: 80, metal: L.metal, fuel: 0 },
      goal: 0, won: false, over: false, arrive: 25, starve: 0, choke: 0, meteorAt: sl * .8, podAt: 20,
      storm: 0, storms: 0, stormAt: L.storm ? sl * .85 : 0,
      meteors: [], pods: [], events: [], zapped: 0, peak: 4 }
    for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) s.tiles.push({ q, r, b: null, dep: null, hp: 1, cd: 0 })
    at(s, 0, 0).b = 'lander'
    // A guaranteed ice and ore tile close to home, the rest scattered.
    at(s, -2, 1).dep = 'ice'; at(s, 2, -1).dep = 'ore'; at(s, -2, 2).dep = 'ice'
    const scatter = (dep, n) => { while (n > 0) { const t = s.tiles[rand(s) * s.tiles.length | 0]; if (!t.b && !t.dep && dist(t, { q: 0, r: 0 }) > 1 && (dep !== 'ice' || t.q <= 0) && (dep !== 'ore' || t.q >= -1)) { t.dep = dep; n-- } } }
    scatter('ice', L.ice); scatter('ore', 7)
    return s
  }
  const at = (s, q, r) => s.tiles.find(t => t.q === q && t.r === r)

  function canBuild(s, type, t) {
    const d = B[type]
    if (!lv(s).kit.includes(type)) return 'Not available on this level'
    if ((type === 'pad' || type === 'dome') && count(s, type)) return 'One is enough'
    if (!t || t.b) return 'That tile is taken'
    if (d.unlock && s.peak < d.unlock) return 'Needs ' + d.unlock + ' crew first'
    if (d.needs === 'ice' && t.dep !== 'ice') return 'The drill goes on blue ice'
    if (!s.tiles.some(o => o.b && dist(o, t) <= 2)) return 'Too far from the base'
    if (s.res.metal < d.cost) return 'Need ' + Math.ceil(d.cost - s.res.metal) + ' more metal'
    return ''
  }
  function build(s, type, t) {
    const why = canBuild(s, type, t)
    if (why) return why
    s.res.metal -= B[type].cost; t.b = type; t.hp = 1; t.cd = 0
    s.pods = s.pods.filter(p => { if (p.q === t.q && p.r === t.r) { collect(s, p); return false } return true })
    s.events.push({ type: 'build', tile: t })
    return ''
  }
  function remove(s, t) {
    if (!t.b || t.b === 'lander') return
    s.res.metal = Math.min(CAP.metal, s.res.metal + Math.floor(B[t.b].cost / 2)); t.b = null; t.hp = 1
    s.events.push({ type: 'remove', tile: t })
  }
  function repair(s, t) {
    if (!t.b || t.hp >= 1 || s.res.metal < 10) return false
    s.res.metal -= 10; t.hp = 1; s.events.push({ type: 'repair', tile: t }); return true
  }
  const isDay = s => (s.t % solLen(s)) < dayLen(s)
  const sol = s => Math.floor(s.t / solLen(s)) + 1

  function rates(s) {
    const day = isDay(s)
    let gen = 0, store = 0, beds = 0
    const users = []
    for (const t of s.tiles) {
      if (!t.b || t.hp < 1) continue
      const d = def(s, t.b)
      store += d.store || 0; beds += d.beds || 0
      if (d.power > 0) gen += t.b === 'solar' ? (day ? d.power * (s.storm > 0 ? .25 : 1) : 0) : t.b === 'turbine' && s.storm > 0 ? 7 : d.power
      if (d.power < 0) users.push(t)
    }
    users.sort((a, b) => PRIORITY.indexOf(a.b) - PRIORITY.indexOf(b.b))
    const net = { water: -.05 * s.pop, o2: -.13 * s.pop, food: -.07 * s.pop, metal: 0, fuel: 0 }
    let budget = s.res.power > .5 ? Infinity : gen, use = 0, short = false
    const water = { have: s.res.water }
    for (const t of users) {
      const d = def(s, t.b), need = -d.power
      t.on = budget >= need
      if (!t.on) { short = true; continue }
      if (d.in && d.in.water && water.have <= .1) { t.on = false; t.dry = true; continue }
      t.dry = false
      // Full fuel tanks: the plant idles and saves water and power.
      if (t.b === 'fuel' && s.res.fuel >= CAP.fuel) continue
      budget -= need; use += need
      let mult = 1
      if (t.b === 'mine' && t.dep === 'ore') mult = 2
      if (t.b === 'farm' && s.tiles.some(o => o.b === 'habitat' && dist(o, t) === 1)) mult = 1.25
      for (const k in d.in || {}) net[k] -= d.in[k]
      for (const k in d.out || {}) net[k] += d.out[k] * mult
    }
    return { gen, use, power: gen - use, store, beds, net, short }
  }

  function collect(s, p) {
    s.res[p.kind] = Math.min(CAP[p.kind], s.res[p.kind] + p.amount)
    s.events.push({ type: 'collect', pod: p })
  }
  function zap(s, m, by) {
    s.meteors = s.meteors.filter(x => x !== m); s.zapped++
    s.res.metal = Math.min(CAP.metal, s.res.metal + 4)
    s.events.push({ type: 'zap', meteor: m, by })
  }
  function impact(s, m) {
    const t = at(s, m.q, m.r)
    s.events.push({ type: 'impact', meteor: m, tile: t })
    if (!t.b || t.b === 'lander') return
    if (t.hp < 1) { t.b = null; t.hp = 1; s.events.push({ type: 'destroyed', tile: t }) }
    else { t.hp = .5; s.events.push({ type: 'damaged', tile: t }) }
  }

  function step(s, dt) {
    if (s.over) return
    const wasDay = isDay(s), drill = s.train != null, soft = s.ease && sol(s) <= 2
    if (!drill) s.t += dt
    if (wasDay && !isDay(s)) s.events.push({ type: 'night' })
    if (!wasDay && isDay(s)) s.events.push({ type: 'day' })
    const r = rates(s)
    s.res.power = Math.max(0, Math.min(r.store, s.res.power + r.power * dt))
    for (const k in r.net) s.res[k] = Math.max(0, Math.min(CAP[k], s.res[k] + r.net[k] * dt))

    // Crew: arrivals when supplied and housed, losses when something runs out.
    const fed = s.res.o2 > 30 && s.res.food > 25 && s.res.water > 15
    if (!drill && s.pop < r.beds && fed) { s.arrive -= dt; if (s.arrive <= 0) { const n = Math.min(2, r.beds - s.pop); s.pop += n; s.arrive = 24; s.events.push({ type: 'arrive', n }) } }
    s.peak = Math.max(s.peak, s.pop)
    s.choke = s.res.o2 <= 0 ? s.choke + dt : 0
    s.starve = (s.res.food <= 0 || s.res.water <= 0) ? s.starve + dt : 0
    if (drill) { s.choke = s.starve = 0; for (const k of ['power', 'water', 'o2', 'food']) s.res[k] = Math.max(s.res[k], 25); s.res.metal = Math.max(s.res.metal, 180) }
    const air = soft ? 20 : 8
    if (s.choke > air || s.starve > (soft ? 45 : 20)) {
      const why = s.choke > air ? 'oxygen' : s.res.food <= 0 ? 'food' : 'water'
      s.pop--; s.choke = 0; s.starve = 0; s.events.push({ type: 'leave', why })
      if (s.pop <= 0) { s.over = why; s.events.push({ type: 'over', why }) }
    }

    // Supply pods.
    if (!drill) s.podAt -= dt
    if (s.podAt <= 0) {
      s.podAt = 26 + rand(s) * 20
      const free = s.tiles.filter(t => !t.b && dist(t, { q: 0, r: 0 }) <= 3 && !s.pods.some(p => p.q === t.q && p.r === t.r))
      if (free.length && s.pods.length < 3) {
        const t = free[rand(s) * free.length | 0]
        const low = ['o2', 'food', 'water'].find(k => s.res[k] < 25)
        const kind = low || (rand(s) < .7 ? 'metal' : ['o2', 'food', 'water'][rand(s) * 3 | 0])
        const p = { q: t.q, r: t.r, kind, amount: kind === 'metal' ? 22 + Math.min(20, sol(s) * 3) : 35, born: s.t }
        s.pods.push(p); s.events.push({ type: 'pod', pod: p })
      }
    }

    // Dust storms on Mars, with a short warning.
    const L = lv(s)
    if (L.storm && !drill) {
      if (s.storm > 0) {
        s.storm -= dt
        if (s.storm <= 0) { s.storm = 0; s.storms++; s.stormAt = s.t + L.storm.every * (.8 + rand(s) * .4); s.warned = false; s.events.push({ type: 'clear' }) }
      } else if (s.t >= s.stormAt) { s.storm = L.storm.len; s.events.push({ type: 'storm' }) }
      else if (!s.warned && s.stormAt - s.t < 12) { s.warned = true; s.events.push({ type: 'stormwarn' }) }
    }

    // Meteor showers, growing slowly.
    if (!drill && s.t >= s.meteorAt) {
      s.meteorAt = s.t + 48 + rand(s) * 30
      const n = soft ? 1 + (sol(s) > 1 ? 1 : 0) : Math.max(1, Math.round(Math.min(8, 1 + sol(s)) * L.meteor))
      const targets = s.tiles.filter(t => t.b && t.b !== 'lander')
      for (let i = 0; i < n; i++) {
        const t = targets.length && rand(s) < .6 ? targets[rand(s) * targets.length | 0] : s.tiles[rand(s) * s.tiles.length | 0]
        const fall = (soft ? 10 : 6) + i * .9
        s.meteors.push({ q: t.q, r: t.r, left: fall, fall, dx: rand(s) * 8 - 4, id: s.seed })
      }
      s.events.push({ type: 'shower', n })
    }
    for (const t of s.tiles) {
      if (t.b !== 'turret' || t.hp < 1 || !t.on) continue
      t.cd -= dt
      if (t.cd > 0) continue
      const m = s.meteors.find(m => dist(m, t) <= 2 && m.left < m.fall * .7)
      if (m) { t.cd = 2.5; zap(s, m, t) }
    }
    for (const m of [...s.meteors]) { m.left -= dt; if (m.left <= 0) { s.meteors = s.meteors.filter(x => x !== m); impact(s, m) } }

    const goals = lv(s).goals, g = goals[s.goal]
    if (g && g.done(s)) {
      s.res.metal = Math.min(CAP.metal, s.res.metal + g.reward); s.goal++
      s.events.push({ type: 'goal', text: g.text, reward: g.reward })
      if (s.goal === goals.length && !s.won) { s.won = true; s.events.push({ type: 'won' }) }
    }
  }

  root.SIM = { R, DAY, NIGHT, SOL, B, CAP, LEVELS, lv, def, dayLen, solLen, ready, launch, create, at, dist, count, canBuild, build, remove, repair, rates, step, zap, collect, isDay, sol }
})(typeof window === 'undefined' ? globalThis : window)
