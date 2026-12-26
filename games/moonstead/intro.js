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
  const total = SHOTS.reduce((n, s) => n + s.len, 0)

  function create(view) {
    const state = S.create(11); state.res.metal = 1e6; state.peak = 24
    view.setup(state)
    let t = 0, shot = -1, built = 0
    function step(dt) {
      t += dt
      let i = 0, start = 0
      while (i < SHOTS.length - 1 && t >= start + SHOTS[i].len) { start += SHOTS[i].len; i++ }
      const s = SHOTS[i], u = clamp((t - start) / s.len), fresh = i !== shot
      shot = i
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
      if (s.grow) {
        const want = Math.min(GROWTH.length, Math.floor(u / .7 * GROWTH.length))
        while (built < want) {
          const type = GROWTH[built++], tile = window.COACH.spot(state, type)
          if (tile && !S.build(state, type, tile)) for (const e of state.events.splice(0)) view.event(e)
        }
        for (const tl of state.tiles) if (tl.b) tl.on = true
      }
      const k = ease(u), cam = mix(s.a, s.b, k)
      // Tall screens see less to the sides, so stand further back.
      const back = window.innerWidth < window.innerHeight ? 1.35 : 1
      for (let n = 0; n < 3; n++) cam[n] = cam[n + 3] + (cam[n] - cam[n + 3]) * back
      view.shot(cam, s.earth ? 1 - ease((u - .7) / .3) : 0)
      // Fade through black between shots.
      const edge = Math.min((t - start) / .5, (start + s.len - t) / .5)
      return { state, text: s.text, shot: i, dark: 1 - clamp(edge), alpha: clamp(Math.min((t - start - .3) / .6, (start + s.len - t - .2) / .5)), done: t >= total }
    }
    return { step, end: () => view.shot(null) }
  }
  window.INTRO = { create, total }
})()
