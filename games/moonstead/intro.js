/* Moonstead lead-in: a short flight over the base, played live by the game's own 3D engine. */
(function () {
  const S = window.SIM
  const clamp = v => Math.max(0, Math.min(1, v))
  const ease = v => { v = clamp(v); return v * v * (3 - 2 * v) }
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k)
  // Each shot: seconds, caption, camera from and to (position, then the point it looks at).
  const SHOTS = [
    { len: 5, text: 'The Moon. A long way from home.', a: [0, 9, 30, 0, 9, -20], b: [0, 8, 24, 0, 7, -20], earth: 1 },
    { len: 6, text: 'Four of you have landed, and this time you are staying.', a: [7, 3.2, 9, 0, 4.2, 0], b: [4, 3.6, 7, 0, .9, 0], land: true },
    { len: 5, text: 'Nights are long. When the sun goes, so does solar power.', a: [-6, 5, 9, 0, .5, 0], b: [2, 6, 10, 0, .5, 0], night: true },
    { len: 5, text: 'Rocks fall without warning.', a: [6, 4, 10, 0, 2.5, -1], b: [-3, 5, 11, 0, 1.2, 0], night: true, rocks: true },
    { len: 8, text: 'Make air, water and food. Grow this camp to 24 people.', a: [-4, 6, 8, 0, 0, 0], b: [3, 12, 14, 0, 0, -1], grow: true }
  ]
  const GROWTH = ['solar', 'drill', 'oxygen', 'farm', 'habitat', 'mine', 'battery', 'solar', 'turret', 'habitat', 'farm', 'reactor']
  const MARS_GROWTH = ['turbine', 'drill', 'oxygen', 'farm', 'habitat', 'mine', 'solar', 'turbine', 'battery', 'habitat', 'farm', 'reactor']
  // After level 3: from the launch pad to the red planet.
  const PAD = { q: 1, r: 1 }
  const LAUNCH = [
    { len: 5.5, text: 'The tanks are full. Twelve of you are going on.', a: [8, 3.5, 9, 1.8, 1, 1.5], b: [5, 2.4, 6, 1.8, 1.2, 1.5] },
    { len: 7, text: 'Liftoff. Moonstead will keep the lights on.', a: [8, 3, 10, 1.8, 1.5, 1.5], b: [9, 6, 13, 1.8, 11, 0], lift: true },
    { len: 7.5, text: 'Months of dark, with a red dot growing ahead.', a: [0, 0, 20, 0, 0, 0], b: [0, 0, 17, 0, 0, 0], space: true },
    { len: 7.5, text: 'Mars. Time to build again.', a: [9, 6, 12, 0, 3, 0], b: [5, 4, 9, 0, .8, 0], mars: true }
  ]

  // Before level 4: what is waiting on Mars, and what to do about it.
  const MARS = [
    { len: 6, text: 'Mars. Butterscotch sky, rust underfoot, no one for miles.', a: [16, 11, 20, 0, 0, 0], b: [11, 7, 14, 0, .5, 0] },
    { len: 6, text: 'Your crew is coming down to start again.', a: [7, 3.5, 10, 0, 2.5, 0], b: [5, 2.6, 7.5, 0, .8, 0], land: true },
    { len: 7, text: 'Dust storms choke solar panels. Wind turbines love them.', a: [-7, 5, 9, 0, .5, 0], b: [-4, 4, 8, 0, .5, 0], grow: true, storm: true },
    { len: 6, text: 'The nights are cold and dark. Store power.', a: [6, 4, 8, 0, .4, 0], b: [8, 6, 9, 0, .4, 0], night: true },
    { len: 7, text: 'Make air from the sky. Grow food. Grow your people.', a: [5, 5, 8, 0, 0, 0], b: [11, 10, 13, 0, 0, 0] }
  ]

  function create(view, kind = 'intro') {
    const launch = kind === 'launch', mars = kind === 'mars', shots = launch ? LAUNCH : mars ? MARS : SHOTS, total = shots.reduce((n, s) => n + s.len, 0)
    let state = S.create(11, launch ? 3 : mars ? 4 : 1); state.res.metal = 1e6; state.peak = 40
    view.setup(state)
    if (launch) {
      // A finished base with the rocket standing on the pad.
      S.build(state, 'pad', S.at(state, PAD.q, PAD.r))
      for (const type of GROWTH) { const tile = window.COACH.spot(state, type); if (tile) S.build(state, type, tile) }
      state.events = []; state.pop = 18
    }
    let t = 0, shot = -1, built = 0
    function step(dt) {
      t += dt
      let i = 0, start = 0
      while (i < shots.length - 1 && t >= start + shots[i].len) { start += shots[i].len; i++ }
      const s = shots[i], u = clamp((t - start) / s.len), fresh = i !== shot
      shot = i
      const k = ease(u), cam = mix(s.a, s.b, k)
      // Tall screens see less to the sides, so stand further back.
      const back = window.innerWidth < window.innerHeight ? 1.35 : 1
      for (let n = 0; n < 3; n++) cam[n] = cam[n + 3] + (cam[n] - cam[n + 3]) * back
      // Put up the base a module at a time.
      const grow = (types, share) => {
        const want = Math.min(types.length, Math.floor(u / share * types.length))
        while (built < want) {
          const type = types[built++], tile = window.COACH.spot(state, type)
          if (tile && !S.build(state, type, tile)) for (const e of state.events.splice(0)) view.event(e)
        }
        for (const tl of state.tiles) if (tl.b) tl.on = true
      }
      if (mars) {
        state.landerY = i === 0 ? 40 : s.land ? 7 * Math.pow(1 - clamp(u / .75), 2) : 0
        state.pop = i < 2 ? 0 : 4 + i * 4
        state.storm = s.storm ? 20 : 0
        state.t = s.night ? S.dayLen(state) + 8 : 25
        if (s.grow) grow(MARS_GROWTH, .7)
      } else if (!launch) {
        state.landerY = i === 0 ? 40 : s.land ? 7 * Math.pow(1 - clamp(u / .75), 2) : 0
        state.pop = i < 2 ? 0 : s.grow ? 4 + Math.round(u * 20) : 4
        if (i < 2) state.t = 14
        else if (s.night) state.t = S.DAY + 8
        else state.t = 30
        if (s.rocks && fresh) state.meteors = [[0, 3, 2.6], [2, -1, 3.6], [-3, 2, 4.6]].map(([q, r, left]) => ({ q, r, left, fall: left + .4, dx: q * 2 || -3 }))
        for (const m of [...state.meteors]) {
          m.left -= dt
          if (m.left <= 0) { state.meteors.splice(state.meteors.indexOf(m), 1); view.event({ type: 'impact', meteor: m }) }
        }
        if (s.grow) grow(GROWTH, .7)
      } else if (s.mars) {
        if (fresh) { view.space(null); view.fly(null); state = S.create(11, 4); view.setup(state); state.pop = 0 }
        state.t = 30; state.landerY = 9 * Math.pow(1 - clamp(u / .7), 2); state.pop = u > .75 ? 6 : 0
      } else {
        state.t = 30
        const pad = view.hexPos(PAD.q, PAD.r)
        if (s.lift) {
          const rise = Math.pow(clamp((u - .18) / .82), 2.2) * 24
          state.liftoff = true
          view.fly({ x: pad.x, y: .95 + rise, z: pad.z, burn: u > .08 })
          // Follow the ship upward, with a shudder on the way off the pad.
          cam[4] = Math.max(cam[4], rise * .85)
          if (u > .08 && u < .5) { cam[0] += (Math.random() - .5) * .18; cam[1] += (Math.random() - .5) * .18 }
        }
        if (s.space) {
          view.space(u)
          view.fly({ x: -2.6 + u * 5.2, y: -2 + u * 3.2, z: 2, tilt: -1.0, burn: true, size: 1.7 })
        }
      }
      view.shot(cam, s.earth ? 1 - ease((u - .7) / .3) : 0)
      // Fade through black between shots.
      const edge = Math.min((t - start) / .5, (start + s.len - t) / .5)
      return { state, text: s.text, shot: i, dark: 1 - clamp(edge), alpha: clamp(Math.min((t - start - .3) / .6, (start + s.len - t - .2) / .5)), done: t >= total }
    }
    return { step, end: () => { view.space(null); view.fly(null); view.shot(null) } }
  }
  window.INTRO = { create }
})()
