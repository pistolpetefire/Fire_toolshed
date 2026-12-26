/* Moonstead: touch input, HUD, sound, saving and the main loop. */
(function () {
  const S = window.SIM, C = window.COACH, $ = id => document.getElementById(id)
  const load = k => { try { return JSON.parse(localStorage.getItem('moonstead-' + k)) } catch (e) { return null } }
  const save = (k, v) => { try { localStorage.setItem('moonstead-' + k, JSON.stringify(v)) } catch (e) { /* private browsing */ } }
  const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`
  const RES = [
    ['power', 'Power', '#ffd34d', '<path d="M11 2 4 11h5l-1 7 7-9h-5z"/>'],
    ['o2', 'Oxygen', '#7fe4ff', '<circle cx="8" cy="11" r="5"/><circle cx="14.5" cy="5.500" r="2.500"/>'],
    ['water', 'Water', '#5a9bff', '<path d="M10 2c3 4 5 6.500 5 9.500a5 5 0 0 1-10 0C5 8.500 7 6 10 2z"/>'],
    ['food', 'Food', '#7ee879', '<path d="M4 16C3 8 8 3 17 3c0 9-5 14-13 13zM4 16l7-7"/>'],
    ['metal', 'Metal', '#ffab6b', '<path d="M10 2l7 4v8l-7 4-7-4V6zM3 6l7 4 7-4M10 10v8"/>'],
    ['fuel', 'Rocket fuel', '#ff8ad0', '<path d="M10 2c3 3 4 6 3 11H7C6 8 7 5 10 2zM7 10l-3 4v3l3-2M13 10l3 4v3l-3-2M10 15v3"/>']
  ]
  $('stats').innerHTML = RES.map(([k, n, c, p]) => `<div class="stat" id="st-${k}" style="--c:${c};--f:0" aria-label="${n}">${icon(p)}<b></b><small></small><i></i></div>`).join('')
  const SUN = icon('<circle cx="10" cy="10" r="3.500"/><path d="M10 1.500v2M10 16.500v2M1.500 10h2M16.500 10h2M4 4l1.500 1.500M14.500 14.500 16 16M16 4l-1.500 1.500M5.500 14.500 4 16"/>')
  const MOON = icon('<path d="M16 12.500A7 7 0 0 1 7.500 4a7 7 0 1 0 8.500 8.500z"/>')

  let view, state, running = false, speed = 1, picking = { type: null, tile: null }, time = 0, last = 0, saveT = 0, hudT = 0
  let muted = !!load('mute'), ctx
  let lesson = null, hint = null, hintUntil = 0, told = '', film = null, pick = 1, thumbs = null
  // Highest level open to play. Adding ?unlock=1 to the address opens them all.
  const unlocked = () => /[?&]unlock/.test(location.search) ? 6 : Math.max(1, load('progress') || 1)
  const unlock = n => { if (n <= 6 && n > (load('progress') || 1)) save('progress', n) }
  const savedRun = () => { const o = load('run'); return o && o.tiles && !o.over ? Object.assign({ level: 1, storm: 0, storms: 0, stormAt: 0 }, o, { events: [], meteors: [], pods: [], res: Object.assign({ fuel: 0 }, o.res) }) : null }

  /* sound: short synth cues, started by the first tap */
  function tone(f, dur, type = 'sine', vol = .12, slide = 1, delay = 0) {
    if (muted || !ctx) return
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur)
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur)
  }
  const SFX = {
    build: () => { tone(180, .18, 'square', .08, .6); tone(520, .16, 'triangle', .1, 1.5, .08) },
    zap: () => { tone(1400, .2, 'sawtooth', .08, .15); tone(90, .3, 'square', .06, .5, .04) },
    impact: () => tone(110, .6, 'sawtooth', .18, .3),
    collect: () => [660, 880, 1320].forEach((f, i) => tone(f, .14, 'triangle', .1, 1, i * .06)),
    goal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .11, 1, i * .1)),
    shower: () => [0, .28, .56].forEach(d => tone(740, .18, 'square', .06, .7, d)),
    night: () => tone(330, 1.2, 'sine', .12, .5), day: () => tone(330, 1.2, 'sine', .12, 2),
    no: () => tone(160, .15, 'square', .06, .8)
  }

  function toast(text, kind = '') {
    const d = document.createElement('div'); d.textContent = text; d.className = kind
    $('toast').append(d); while ($('toast').children.length > 2) $('toast').firstChild.remove()
    setTimeout(() => d.remove(), 3400)
  }

  // The build bar holds this level's modules.
  function dock() {
    $('dock').innerHTML = S.lv(state).kit.map(k => `<button data-k="${k}"><img alt="" src="${thumbs[k]}"><em>${S.def(state, k).name}</em><strong></strong></button>`).join('')
    for (const b of $('dock').children) b.onclick = () => {
      const want = state.train != null && C.STEPS[state.train].build
      if (state.train != null && b.dataset.k !== want) { SFX.no(); toast(want ? `This lesson: ${S.B[want].name.toLowerCase()}` : 'No building in this lesson', 'bad'); return }
      picking = { type: picking.type === b.dataset.k ? null : b.dataset.k, tile: null }; tone(600, .07, 'triangle'); card(); hud()
    }
  }

  let cardKey = ''
  function card() {
    const el = $('card'), t = picking.tile, type = picking.type
    let html = ''
    if (state.train != null) html = ''
    else if (type) {
      const d = S.def(state, type), why = (type === 'pad' || type === 'dome') && S.count(state, type) ? 'One is enough' : d.unlock && state.peak < d.unlock ? `Unlocks at ${d.unlock} crew` : state.res.metal < d.cost ? `Need ${Math.ceil(d.cost - state.res.metal)} more metal` : 'Tap a lit tile'
      html = `<div class="txt"><b>${d.name}</b><span>${d.desc}</span><span class="warn">${why}</span></div><button data-a="cancel">Cancel</button>`
    } else if (t && t.b) {
      const d = S.def(state, t.b), status = t.hp < 1 ? 'Damaged. Another hit destroys it.' : t.on === false && d.power < 0 ? (t.dry ? 'Stopped: no water.' : 'Stopped: not enough power.') : d.desc
      html = `<div class="txt"><b>${d.name}</b><span class="${t.hp < 1 || t.on === false ? 'warn' : ''}">${status}</span></div>` +
        (t.hp < 1 ? '<button data-a="repair">Repair 10</button>' : '') + (t.b === 'lander' ? '' : `<button data-a="remove">Scrap +${Math.floor(d.cost / 2)}</button>`) + '<button data-a="cancel">Close</button>'
    } else if (t) {
      const what = t.dep === 'ice' ? ['Blue ice', 'Put an ice drill here.'] : t.dep === 'ore' ? ['Metal ore', 'A mine here gets double metal.'] : ['Open ground', 'Pick a module below to build.']
      html = `<div class="txt"><b>${what[0]}</b><span>${what[1]}</span></div><button data-a="cancel">Close</button>`
    }
    if (html === cardKey) return
    cardKey = html; el.innerHTML = html; el.hidden = !html
    for (const b of el.querySelectorAll('button')) b.onclick = () => {
      if (b.dataset.a === 'repair') { if (!S.repair(state, picking.tile)) { SFX.no(); toast('Repair needs 10 metal', 'bad') } }
      else { if (b.dataset.a === 'remove') S.remove(state, picking.tile); picking = { type: null, tile: null } }
      drain(); card(); hud()
    }
  }

  function hud() {
    const r = S.rates(state), L = S.lv(state)
    $('st-fuel').hidden = !L.rocket
    $('launch').hidden = !S.ready(state)
    for (const [k] of RES) {
      const el = $('st-' + k), v = state.res[k], cap = k === 'power' ? r.store : S.CAP[k], net = k === 'power' ? r.power : r.net[k]
      el.children[1].textContent = Math.floor(v)
      el.children[2].textContent = (net >= .05 ? '+' : '') + (Math.abs(net) < .05 ? '0' : net.toFixed(1))
      el.style.setProperty('--f', Math.min(1, v / cap))
      el.classList.toggle('focus', !!hint && hint.focus === k)
      el.classList.toggle('low', k === 'power' ? v < 15 && net < 0 : k !== 'metal' && k !== 'fuel' && v < 30 && net < 0)
    }
    const DAY = L.day, SOL = S.solLen(state), phase = state.t % SOL, day = phase < DAY, left = Math.ceil(day ? DAY - phase : SOL - phase)
    $('clock').classList.toggle('night', !day)
    $('arc').style.strokeDashoffset = 113.1 * (day ? phase / DAY : (phase - DAY) / L.night)
    if ($('skyicon').dataset.d !== String(day)) { $('skyicon').dataset.d = String(day); $('skyicon').innerHTML = day ? SUN : MOON }
    $('sol').textContent = state.train != null ? 'Training' : state.storm > 0 ? `Dust storm ${Math.ceil(state.storm)}s` : `${day ? 'Night' : 'Sunrise'} in ${left}s`
    // Edge markers for meteors stay below whatever the top bar is showing (landscape phones keep the right side clear).
    view.view.top = window.innerHeight < 500 ? 40 : $('hud').getBoundingClientRect().bottom + 26
    $('crew').textContent = `${state.train != null ? 'Clock stopped' : 'Sol ' + S.sol(state)} · Crew ${state.pop} of ${r.beds} beds`
    const g = L.goals[state.goal]
    $('goal').children[0].textContent = g ? g.text : 'Level complete. Keep it growing.'
    $('goal').children[1].textContent = g && g.reward ? '+' + g.reward + ' metal' : ''
    for (const b of $('dock').children) {
      const d = S.def(state, b.dataset.k), locked = d.unlock && state.peak < d.unlock
      b.classList.toggle('sel', picking.type === b.dataset.k)
      b.classList.toggle('hint', !!hint && hint.build === b.dataset.k && picking.type !== b.dataset.k)
      b.classList.toggle('locked', !!locked)
      b.classList.toggle('poor', !locked && state.res.metal < d.cost)
      b.lastChild.textContent = locked ? d.unlock + ' crew' : d.cost
    }
    card()
  }

  /* coaching: the training mission first, then tips that fade as the colony grows */
  function show(title, text, next, skip) {
    $('coach').hidden = !text
    if (!text) return
    $('ctitle').textContent = title; $('ctext').textContent = text
    $('cnext').hidden = !next; $('cnext').textContent = next || ''
    $('cskip').hidden = !skip; $('cskip').textContent = skip || ''
  }
  function scrollDock(k) {
    const d = $('dock'), b = d.querySelector(`[data-k="${k}"]`)
    if (b) d.scrollTo({ left: b.offsetLeft - d.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' })
  }
  function enter(i) {
    state.train = i
    const st = C.STEPS[i]
    lesson = { entered: false, zapped: state.zapped }
    picking = { type: null, tile: null }; hint = { focus: st.focus, build: st.build }
    const SOL = S.solLen(state), day = Math.floor(state.t / SOL) * SOL
    state.t = st.night ? day + S.DAY + 6 : state.t % SOL >= S.DAY ? day + SOL + 8 : day + 8
    if (st.build) { hint.tile = C.spot(state, st.build); scrollDock(st.build) }
    if (st.crate) {
      const t = C.spot(state, 'solar'), p = { q: t.q, r: t.r, kind: 'metal', amount: 30, born: state.t }
      state.pods = [p]; hint.tile = t
    }
    if (hint.tile) view.reveal(hint.tile); else { view.view.x = view.view.z = 0; view.place() }
    if (st.night) { SFX.night(); state.res.power = Math.max(state.res.power, 60) }
    lesson.entered = true
    show(`${i + 1} of ${C.STEPS.length}: ${st.title}`, st.text, st.next, 'Skip training')
    hud()
  }
  function teach() {
    const st = C.STEPS[state.train]
    if (st.meteor && !state.meteors.length && state.zapped <= lesson.zapped) state.meteors.push({ q: 0, r: 2, left: 11, fall: 26, dx: 1 })
    if (st.done && st.done(state, lesson)) {
      if (st.build === 'habitat') { state.pop += 2; state.events.push({ type: 'arrive', n: 2 }) }
      SFX.collect(); advance()
    }
  }
  function advance() { if (state.train + 1 < C.STEPS.length) enter(state.train + 1); else graduate() }
  function graduate() {
    save('trained', true)
    if (savedRun()) {
      // A replay: the saved colony is still there.
      state = savedRun(); view.setup(state); dock()
      toast('Training done. Back to your colony.', 'good')
    } else {
      Object.assign(state, { train: null, ease: true, t: 0, meteorAt: S.SOL * 1.1, podAt: 16, arrive: 24, choke: 0, starve: 0 })
      Object.assign(state.res, { power: 80, water: 70, o2: 110, food: 90, metal: 110 })
      state.meteors = []; state.pods = []
      toast('You have the controls. Tips fade as you grow.', 'good')
    }
    lesson = null; hint = null; told = ''; cardKey = ''; show('', ''); $('hud').classList.remove('training'); hud()
  }
  function train() {
    state = S.create(11); state.train = 0; view.setup(state); dock(); play(); enter(0)
  }
  // Refreshes the next-move tip. It speaks up on its own early on, or when the player taps Hint.
  function tips() {
    if (state.train != null) return
    const a = C.advise(state), level = C.level(state), asked = time < hintUntil
    const speak = asked || (!state.tipsOff && (level === 'all' || (level === 'warn' && a.urgent > 0) || a.urgent === 2))
    if (level !== 'all' && told !== level && told) toast(level === 'warn' ? 'Tips now only when something needs you.' : 'You know the ropes. Tap Hint any time.', 'good')
    told = level
    hint = speak ? { ...a, tile: asked ? a.tile : null } : null
    show(a.urgent === 2 ? 'Act now' : 'Next move', speak ? a.text : '', '', asked ? 'Close' : state.tipsOff ? '' : 'Tips off')
    $('goal').hidden = speak && window.innerHeight < 500
  }

  function drain() {
    for (const e of state.events.splice(0)) {
      view.event(e)
      if (SFX[e.type]) SFX[e.type]()
      if (e.type === 'night') toast('Night. Solar arrays are dark.')
      if (e.type === 'day') toast('Sunrise. Solar is back.', 'good')
      if (e.type === 'shower') toast(`${e.n} meteors coming. Tap them.`, 'bad')
      if (e.type === 'damaged') toast(`${S.def(state, e.tile.b).name} hit. Tap it to repair.`, 'bad')
      if (e.type === 'destroyed') toast('A module was destroyed', 'bad')
      if (e.type === 'arrive') toast(`${e.n} new crew landed`, 'good')
      if (e.type === 'leave') toast(`Crew member evacuated: out of ${e.why}`, 'bad')
      if (e.type === 'goal' && state.train == null && e.reward) toast(`${e.text}: done. +${e.reward} metal`, 'good')
      if (e.type === 'collect') toast(`+${e.pod.amount} ${e.pod.kind === 'o2' ? 'oxygen' : e.pod.kind}`, 'good')
      if (e.type === 'stormwarn') toast('Dust storm coming. Store power.', 'bad')
      if (e.type === 'storm') toast('Dust storm. Solar is weak, wind is strong.', 'bad')
      if (e.type === 'clear') toast('The sky is clearing', 'good')
      if (e.type === 'won') win()
      if (e.type === 'over') end('The base went quiet', `The crew evacuated after running out of ${e.why}, on sol ${S.sol(state)}.`, 'Try again', false)
    }
  }

  // Level finished: open the next one. Level 3 ends with the flight to Mars.
  function win() {
    const n = state.level, L = S.lv(state)
    unlock(n + 1)
    const done = load('done') || []; if (!done.includes(n)) save('done', [...done, n])
    const text = n === 6 ? `40 people call Mars home, and it started with four on the Moon. Final level done on sol ${S.sol(state)}.` : `${state.pop} people live here now. It took ${S.sol(state)} sols.${n < 6 ? ` Next: ${S.LEVELS[n + 1].name}.` : ''}`
    const show = () => { end(L.won, text, n < 6 ? `Start level ${n + 1}` : 'Keep building', true); $('again').textContent = 'Keep building'; $('again').hidden = n === 6 }
    if (n !== 3) return show()
    record(); running = false; save('run', state)
    watch(show, 'launch')
  }

  function record() {
    if (state.train != null) return
    const b = load('best') || { pop: 0, sols: 0, win: 0 }
    b.pop = Math.max(b.pop, state.peak); b.sols = Math.max(b.sols, S.sol(state)); if (state.won) b.win = b.win ? Math.min(b.win, S.sol(state)) : S.sol(state)
    save('best', b)
  }
  const bestText = () => { const b = load('best'); return b ? `Best: ${b.pop} crew, ${b.sols} sols${b.win ? `, founded on sol ${b.win}` : ''}` : '' }

  let mode = 'title'
  function end(title, text, button, won) {
    record(); running = false; mode = won ? 'won' : 'over'
    save('run', won ? state : null)
    $('stitle').textContent = title; $('stext').textContent = text; $('how').hidden = true
    $('go').textContent = button; $('again').hidden = !won; $('levels').hidden = true; $('train').hidden = true; $('watch').hidden = true; $('flight').hidden = true; show('', ''); hint = null; $('best').textContent = bestText(); $('screen').hidden = false
  }
  function pause() {
    if (!running) return
    running = false; mode = 'paused'; if (state.train == null) save('run', state); record()
    $('stitle').textContent = 'Paused'; $('stext').textContent = state.train != null ? `Training, lesson ${state.train + 1} of ${C.STEPS.length}.` : `Level ${state.level}, ${S.lv(state).name}. Sol ${S.sol(state)}, ${state.pop} crew.`; $('how').hidden = false
    $('go').textContent = 'Resume'; $('again').textContent = 'Restart level'; $('again').hidden = state.train != null; $('levels').hidden = true; $('train').hidden = true; $('watch').hidden = true; $('flight').hidden = true; $('best').textContent = bestText(); $('screen').hidden = false
  }
  function fresh(n = 1) { state = S.create(undefined, n); state.ease = n === 1 || n === 4; view.setup(state); dock(); save('run', null); told = '' }
  // The title screen: pick a level, read what is new, then start or continue it.
  function title(n) {
    const saved = savedRun(), rookie = !saved && !load('trained') && !load('best'), done = load('done') || []
    pick = n || (saved ? saved.level : Math.min(load('progress') || 1, 6))
    const L = S.LEVELS[pick], mine = saved && saved.level === pick
    mode = 'title'; running = false
    $('stitle').textContent = 'Moonstead'; $('stext').textContent = `Level ${pick}: ${L.name}. ${L.brief}${saved && !mine ? ` Starting it replaces your saved level ${saved.level} colony.` : ''}`
    $('levels').hidden = unlocked() < 2
    $('levels').innerHTML = [['Moon', 1], ['Mars', 4]].map(([name, first]) => `<div class="levels-planet"><em>${name}</em>${[0, 1, 2].map(i => { const k = first + i; return `<button data-n="${k}" class="${k === pick ? 'sel' : ''}${done.includes(k) ? ' done' : ''}" aria-label="Level ${k}" aria-pressed="${k === pick}" ${k > unlocked() ? 'disabled' : ''}>${k}</button>` }).join('')}</div>`).join('')
    for (const b of $('levels').querySelectorAll('button')) b.onclick = () => title(+b.dataset.n)
    $('how').hidden = pick !== 1 || (load('progress') || 1) > 1
    delete $('go').dataset.train
    $('go').textContent = mine ? `Continue level ${pick}` : rookie && pick === 1 ? 'Start training' : `Start level ${pick}`
    if (rookie && pick === 1) $('go').dataset.train = '1'
    $('again').textContent = 'Restart level'; $('again').hidden = !mine
    $('train').hidden = pick !== 1; $('train').textContent = rookie ? 'Skip training' : 'Training'
    $('watch').hidden = false; $('watch').textContent = pick >= 4 ? 'Mars intro' : 'Watch intro'; $('flight').hidden = unlocked() < 4
    $('best').textContent = bestText(); $('screen').hidden = false
  }
  function play() {
    picking = { type: null, tile: null }; cardKey = ''; $('card').hidden = true
    $('screen').hidden = true; $('hud').hidden = false; $('bottom').hidden = false
    running = true; mode = 'play'; view.view.x = view.view.z = 0; view.place()
    $('hud').classList.toggle('training', state.train != null); if (state.train == null) { hint = null; show('', ''); tips() }
    hud()
  }
  const unlockAudio = () => { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A() } if (ctx && ctx.state !== 'running') ctx.resume() }

  /* one finger pans, two pinch, a short press is a tap */
  const pts = new Map(); let moved = 0, pinch = 0
  function tap(x, y) {
    const m = view.pickMeteor(state, x, y)
    if (m) { S.zap(state, m); drain(); return }
    const t = view.pickTile(x, y)
    if (!t) { picking.tile = null; card(); return }
    const pod = state.pods.find(p => p.q === t.q && p.r === t.r)
    if (pod) { state.pods.splice(state.pods.indexOf(pod), 1); S.collect(state, pod); drain(); hud(); return }
    if (state.train != null && !picking.type) return
    if (picking.type) {
      const why = S.build(state, picking.type, t)
      if (!why) { hintUntil = 0; if (state.train != null || state.res.metal < S.B[picking.type].cost) picking.type = null }
      else if (t.b) picking = { type: null, tile: t }
      else { SFX.no(); toast(why, 'bad') }
    } else { picking.tile = picking.tile === t ? null : t; tone(500, .06, 'triangle') }
    drain(); hud()
  }
  const cv = $('cv')
  cv.addEventListener('pointerdown', e => {
    unlockAudio(); try { cv.setPointerCapture(e.pointerId) } catch (err) { /* synthetic event */ }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) moved = 0; else moved = 99
    // Meteors are moving targets, so they fire on touch down.
    if (running && pts.size === 1) { const m = view.pickMeteor(state, e.clientX, e.clientY); if (m) { S.zap(state, m); drain(); moved = 99 } }
  })
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !running) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    if (pts.size === 1 && moved > 8) view.pan(dx, dy)
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.zoom(d / pinch); pinch = d }
  })
  const up = e => { if (pts.delete(e.pointerId) && e.type === 'pointerup' && moved <= 12 && running && !pts.size) tap(e.clientX, e.clientY); if (pts.size < 2) pinch = 0 }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
  cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom(e.deltaY < 0 ? 1.1 : .9) }, { passive: false })
  document.addEventListener('gesturestart', e => e.preventDefault())
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  window.addEventListener('resize', () => view && view.resize())

  $('pause').onclick = pause
  $('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('speed').textContent = speed + '×' }
  const sound = () => { $('snd').textContent = muted ? 'Sound off' : 'Sound on' }
  $('snd').onclick = () => { muted = !muted; save('mute', muted); unlockAudio(); sound() }
  $('go').onclick = () => {
    unlockAudio()
    if (mode === 'title' && $('go').dataset.train) return load('seen') ? train() : watch(train)
    if (mode === 'over') fresh(state.level)
    if (mode === 'won') { if (state.level < 6) return title(state.level + 1) }
    if (mode === 'title') {
      const saved = savedRun()
      if (saved && saved.level === pick) { state = saved; view.setup(state); dock() }
      // The first landing on Mars gets its own lead-in.
      else if (pick === 4 && !load('seenMars')) return watch(() => { fresh(4); play() }, 'mars')
      else fresh(pick)
    }
    const step = state.train
    play(); if (step != null) show(`${step + 1} of ${C.STEPS.length}: ${C.STEPS[step].title}`, C.STEPS[step].text, C.STEPS[step].next, 'Skip training')
  }
  $('train').onclick = () => { unlockAudio(); if (mode === 'title' && $('go').dataset.train) { const start = () => { fresh(); play() }; return load('seen') ? start() : watch(start) } train() }
  $('launch').onclick = () => { if (S.launch(state)) { tone(70, 3, 'sawtooth', .16, 2.5); $('launch').hidden = true } }
  $('cnext').onclick = () => { if (state.train != null) { if (C.STEPS[state.train].night) SFX.day(); advance(); drain() } }
  $('cskip').onclick = () => {
    if (state.train != null) return graduate()
    if ($('cskip').textContent === 'Tips off') { state.tipsOff = true; toast('Tips off. Hint still works.') }
    hintUntil = 0; hint = null; show('', ''); hud()
  }
  $('hint').onclick = () => {
    hintUntil = time + 12; picking = { type: null, tile: null }; tips()
    if (hint) { if (hint.tile) view.reveal(hint.tile); if (hint.build) scrollDock(hint.build) }
    tone(700, .08, 'triangle'); hud()
  }
  $('again').onclick = () => {
    unlockAudio()
    if (mode === 'won') return play()
    fresh(mode === 'title' ? pick : state.level); play()
  }
  sound()

  const pins = $('pins')
  /* the lead-in: plays once before a new player's first base, and again on request */
  let drone = null
  function hum(on) {
    if (drone) { const t = ctx.currentTime; drone.gain.gain.setTargetAtTime(.0001, t, .4); drone.osc.forEach(o => o.stop(t + 2)); drone = null }
    if (!on || muted || !ctx) return
    const gain = ctx.createGain(), low = ctx.createBiquadFilter()
    low.type = 'lowpass'; low.frequency.value = 420
    gain.gain.setValueAtTime(.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.09, ctx.currentTime + 3)
    low.connect(gain).connect(ctx.destination)
    drone = { gain, osc: [55, 82.4, 110.3, 164.8].map((f, i) => { const o = ctx.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = i * 3; o.connect(low); o.start(); return o }) }
  }
  let afterFilm = null, heard = -1, filmKind = 'intro'
  function watch(then, kind = 'intro') {
    $('toast').textContent = ''
    afterFilm = then; running = false; heard = -1; filmKind = kind
    film = window.INTRO.create(view, kind)
    $('screen').hidden = true; $('hud').hidden = true; $('bottom').hidden = true; $('cine').hidden = false; $('veil').style.opacity = 1
    hum(true)
  }
  function endFilm() {
    if (!film) return
    film.end(); film = null; hum(false); $('cine').hidden = true; if (filmKind === 'intro') save('seen', true)
    if (filmKind === 'mars') save('seenMars', true)
    view.setup(state); view.resize(); afterFilm()
  }
  function roll(dt) {
    const f = film.step(dt)
    if (f.shot !== heard) {
      heard = f.shot
      if (filmKind === 'launch') { if (f.shot === 1) tone(55, 6, 'sawtooth', .18, 3); if (f.shot === 3) SFX.goal() }
      else if (filmKind === 'mars') { if (f.shot === 2) tone(90, 5, 'sawtooth', .1, 2); if (f.shot === 4) SFX.goal() }
      else { if (f.shot === 3) SFX.shower(); if (f.shot === 4) SFX.goal() }
    }
    $('caption').textContent = f.text; $('caption').style.opacity = f.alpha; $('veil').style.opacity = f.dark
    view.frame(f.state, dt, time, { type: null, tile: null })
    if (f.done) endFilm()
  }
  $('cineskip').onclick = endFilm
  const back = () => title(pick)
  $('watch').onclick = () => { unlockAudio(); watch(back, pick >= 4 ? 'mars' : 'intro') }
  $('flight').onclick = () => { unlockAudio(); watch(back, 'launch') }

  function loop(now) {
    requestAnimationFrame(loop)
    const real = (now - last) / 1000 || .016, dt = Math.min(.05, real); last = now; time += dt
    // The lead-in keeps to real time on slower devices.
    if (film) { pins.textContent = ''; return roll(Math.min(.12, real)) }
    if (running) {
      for (let i = 0; i < (state.train != null ? 1 : speed) && running; i++) { S.step(state, dt); drain() }
      if (state.train != null) teach()
      hudT -= dt; if (hudT <= 0) { hudT = .2; tips(); hud() }
      saveT -= dt; if (saveT <= 0) { saveT = 4; if (running && state.train == null) save('run', state) }
    }
    picking.hint = hint && hint.tile
    view.frame(state, running ? dt * (state.train != null ? 1 : speed) : dt * .5, time, picking)
    const off = running ? state.meteors.map(m => view.pin(m)).filter(p => p.off) : []
    while (pins.children.length > off.length) pins.lastChild.remove()
    while (pins.children.length < off.length) pins.append(document.createElement('i'))
    off.forEach((p, i) => { pins.children[i].style.transform = `translate(${p.x}px,${p.y}px)` })
  }

  setTimeout(() => {
    try { view = window.SCENE.make(cv) } catch (e) { $('go').textContent = 'No 3D on this device'; $('stext').textContent = 'Moonstead needs WebGL. Close other tabs and reload.'; return }
    thumbs = view.thumbs(Object.keys(S.B).filter(k => k !== 'lander'))
    const old = savedRun()
    // Anyone who already won the first colony starts with level 2 open.
    if ((load('best') || {}).win) { unlock(2); if (!(load('done') || []).includes(1)) save('done', [1, ...(load('done') || [])]) }
    state = old || S.create()
    if (!old) state.ease = true
    view.setup(state); dock()
    $('go').disabled = false; title()
    requestAnimationFrame(loop)
    window.MOONSTEAD = { get state() { return state }, view, hud, get film() { return film } }
  }, 30)
})()
