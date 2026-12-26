/* Moonstead coach: the training mission and the next-move adviser. Pure rules, no drawing. */
(function (root) {
  const S = root.SIM
  const home = { q: 0, r: 0 }

  // The closest sensible tile for a module; null when nothing fits.
  function spot(s, type) {
    const probe = { ...s, res: { ...s.res, metal: 1e6 } }
    const rank = t => S.dist(t, home) * 10 +
      (type === 'mine' && t.dep !== 'ore' ? 100 : 0) +
      (type !== 'mine' && type !== 'drill' && t.dep ? 100 : 0) +
      (type === 'farm' && !s.tiles.some(o => o.b === 'habitat' && S.dist(o, t) === 1) ? 4 : 0) +
      (t.r < 0 ? 3 : 0) + Math.abs(t.q + t.r / 2)
    return s.tiles.filter(t => !S.canBuild(probe, type, t)).sort((a, b) => rank(a) - rank(b))[0] || null
  }

  const build = (type, title, text, focus) => ({ title, text, build: type, focus, done: s => S.count(s, type) >= 1 })
  const STEPS = [
    { title: 'Your goal', text: 'Grow this base from 4 people to 24. Lose everyone and it is over. The five numbers on top keep them alive.', next: 'Show me' },
    build('solar', 'Power comes first', 'Every module needs power. Tap Solar array, then the glowing tile.', 'power'),
    build('drill', 'Then water', 'Drill the blue ice. Water gets drunk, and it makes your air.', 'water'),
    build('oxygen', 'Then air', 'The oxygen plant turns water into air. Air running out is the fastest way to lose.', 'o2'),
    build('farm', 'Then food', 'A greenhouse feeds the crew. It grows more beside a habitat.', 'food'),
    build('mine', 'Metal pays for building', 'Put a mine on orange ore for double metal.', 'metal'),
    { title: 'Supply crate', text: 'Free supplies fall now and then. Tap the crate.', crate: true, done: (s, m) => !s.pods.length && m.entered },
    { title: 'Meteor', text: 'Tap it before it lands. A hit damages a module; a second hit destroys it.', meteor: true, done: (s, m) => s.zapped > m.zapped },
    build('battery', 'Get ready for night', 'Solar stops after dark. A battery stores daytime power to carry you through.', 'power'),
    { title: 'Night', text: 'Solar is off and the battery is paying the bills. Before each night, have plenty stored.', next: 'Bring the sunrise', night: true, focus: 'power' },
    build('habitat', 'Room to grow', 'New crew only land when there is a free bed and enough air, water and food.'),
    { title: 'What to fix first', text: '1 Air. 2 Water. 3 Food. 4 Power for the night. 5 Beds. Then turrets and the reactor. Stuck? Tap Hint.', next: 'Take the controls' }
  ]

  // Best next move right now. urgent: 2 act now, 1 worth fixing, 0 growth.
  function advise(s) {
    const r = S.rates(s), n = k => S.count(s, k), L = S.lv(s), mars = L.planet === 'mars'
    const has = k => L.kit.includes(k)
    const move = (urgent, type, text, focus) => {
      const d = S.def(s, type), tile = spot(s, type)
      if (!tile) return { urgent, text: `${text} No room: scrap something first.`, focus }
      const short = Math.ceil(d.cost - s.res.metal)
      return { urgent, build: type, tile, focus, text: short > 0 ? `${text} Save ${short} more metal for ${d.name.toLowerCase()}.` : text }
    }
    // The kind of power to add: wind for Mars nights and storms, solar otherwise.
    const source = () => has('turbine') && (!S.isDay(s) || s.storm > 0 || n('turbine') <= n('solar') + 1) ? 'turbine' : 'solar'
    const power = (urgent, why) => move(urgent, source(), `${why} Add a ${S.B[source()].name.toLowerCase()}.`, 'power')
    const hurt = s.tiles.find(t => t.b && t.hp < 1)
    if (s.meteors.length) return { urgent: 2, text: 'Meteors falling. Tap them.' }
    if (hurt) return { urgent: 2, tile: hurt, text: s.res.metal >= 10 ? `Repair the ${S.def(s, hurt.b).name.toLowerCase()}: tap it, then Repair.` : 'A module is damaged. You need 10 metal to repair it.' }
    if (S.ready(s)) return { urgent: 1, text: 'The rocket is fueled. Tap Launch.' }
    const lasts = k => r.net[k] < 0 ? s.res[k] / -r.net[k] : Infinity
    // Without any metal income, a mine is what unlocks every other fix.
    if (!n('mine') && s.res.metal < 90 && s.res.metal >= S.B.mine.cost && Math.min(lasts('o2'), lasts('water'), lasts('food')) > 60) return move(1, 'mine', 'Start a mine so you keep earning metal.', 'metal')
    if (!n('solar') && !n('turbine')) return move(1, has('turbine') ? 'turbine' : 'solar', 'Build power first.', 'power')
    if (r.short && r.power < 0) {
      if (S.isDay(s) || has('turbine')) return power(2, 'Not enough power.')
      if (s.peak >= S.B.reactor.unlock) return move(2, 'reactor', 'Not enough power at night.', 'power')
    }
    for (const [k, type, fix, name] of [['o2', 'oxygen', `Add an ${mars ? 'air maker' : 'oxygen plant'}.`, 'Air'], ['water', 'drill', 'Drill more ice.', 'Water'], ['food', 'farm', 'Add a greenhouse.', 'Food']]) {
      const left = lasts(k)
      const none = !n(type)
      if (none || left < 90 || (r.net[k] < 0 && s.res[k] < 60)) {
        const urgent = left < 45 ? 2 : 1
        if (k === 'o2' && !mars && !n('drill') && s.res.water < 30) return move(urgent, 'drill', 'Air needs water. Drill the ice.', 'water')
        // Plants that are standing idle need power or water, not another copy.
        if (!none && s.tiles.some(t => t.b === type && t.on === false)) {
          if (s.res.water < 1 && k !== 'water') return move(urgent, 'drill', 'Out of water. Drill more ice.', 'water')
          return S.isDay(s) || has('turbine') ? power(urgent, `${name} plants have no power.`) : move(urgent, 'battery', `${name} plants have no power.`, 'power')
        }
        return move(urgent, type, `${name} is running short. ${fix}`, k)
      }
    }
    // Will the stored power see the base through a night, or a storm?
    let demand = 0, steady = 0
    for (const t of s.tiles) { if (!t.b || t.hp < 1) continue; const p = S.def(s, t.b).power; if (p < 0) demand -= p; else if (t.b !== 'solar') steady += p }
    const gap = Math.max(0, demand - steady), night = gap * L.night
    if (night > r.store) return n('battery') >= 5 && s.peak >= S.B.reactor.unlock ? move(1, 'reactor', 'Nights need a bigger source.', 'power') : move(1, 'battery', 'Not enough storage for the night. Add a battery.', 'power')
    if (night > 0 && S.isDay(s) && s.res.power + Math.max(0, r.power) * (L.day - s.t % S.solLen(s)) < night) return power(1, 'You will run dry tonight.')
    if (!n('mine')) return move(1, 'mine', 'Start a mine for steady metal.', 'metal')
    // Then whatever the current goal asks for.
    const g = L.goals[s.goal]
    if (g && g.build && g.build !== 'habitat' && !(S.B[g.build].unlock > s.peak)) return move(0, g.build, `Goal: ${g.text.toLowerCase()}.`)
    if (L.rocket && n('pad') && n('fuel') < 2) return move(0, 'fuel', 'A second fuel plant fills the tanks faster.')
    if (has('turret') && !n('turret') && !mars && S.sol(s) >= 2) return move(0, 'turret', 'Guard the base with a laser turret.')
    if (s.peak >= S.B.reactor.unlock && !n('reactor')) return move(0, 'reactor', 'A reactor gives power day and night.', 'power')
    if (s.pop >= r.beds && s.pop < L.target) return move(0, 'habitat', 'All beds are full. Add a habitat.')
    if (s.pop < r.beds) {
      const low = [['o2', 30, 'air'], ['food', 25, 'food'], ['water', 15, 'water']].find(([k, v]) => s.res[k] <= v)
      if (low) return { urgent: 0, text: `New crew wait until ${low[2]} is above ${low[1]}.`, focus: low[0] }
      return { urgent: 0, text: 'All good. New crew are on the way.' }
    }
    if (L.rocket && !s.launched) return { urgent: 0, text: `Filling the tanks: ${Math.floor(s.res.fuel)} of 300 fuel.`, focus: 'fuel' }
    return { urgent: 0, text: 'All good. Keep tapping crates and meteors.' }
  }

  // How much the adviser speaks up on its own: everything, then warnings only, then nothing.
  // Level 1 and the first Mars landing talk the most.
  const level = s => {
    const n = s.level || 1
    if (s.peak >= 16 || S.sol(s) >= 5) return 'off'
    if (n === 1) return s.peak >= 10 || S.sol(s) >= 3 ? 'warn' : 'all'
    return n === 4 && S.sol(s) < 2 ? 'all' : 'warn'
  }

  root.COACH = { STEPS, spot, advise, level }
})(typeof window === 'undefined' ? globalThis : window)
