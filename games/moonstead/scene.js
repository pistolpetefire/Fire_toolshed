/* Moonstead graphics: terrain, sky, buildings, crew and effects. */
(function () {
  const T = window.THREE, S = window.SIM
  const SQ = Math.sqrt(3)
  const hexPos = (q, r) => ({ x: SQ * (q + r / 2) * 1.04, z: 1.5 * r * 1.04 })
  let seed = 7
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h) }
  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = v => v * v * (3 - 2 * v), L = (a, b, t) => a + (b - a) * t
    const u = f(x - xi), v = f(y - yi), w = f(z - zi), h = (i, j, k) => hash(xi + i, yi + j, zi + k)
    return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w)
  }
  const fbm = (x, y, z, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5 } return s }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })

  const craters = []
  for (let i = 0; i < 260; i++) {
    const a = rnd() * 6.283, d = 10.5 + rnd() * 42, r = .4 + Math.pow(rnd(), 3) * 4.5
    if (d - r > 9.6) craters.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r })
  }
  const small = []
  for (let i = 0; i < 90; i++) small.push({ x: rnd() * 22 - 11, z: rnd() * 20 - 10, r: .15 + rnd() * .45 })
  function height(x, z) {
    const d = Math.hypot(x, z)
    let h = (fbm(x * .18, 0, z * .18) - .5) * (d > 9 ? Math.min(3, (d - 9) * .45) : 0)
    for (const c of craters) {
      const q = Math.hypot(x - c.x, z - c.z) / c.r
      if (q < 1.7) h += c.r * (q < 1 ? (q * q - 1) * .26 + .09 * q * q * q * q : .09 * Math.pow((1.7 - q) / .7, 2))
    }
    for (const c of small) { const q = Math.hypot(x - c.x, z - c.z) / c.r; if (q < 1.6) h += c.r * (q < 1 ? (q * q - 1) * .09 + .03 * q * q : .03 * Math.pow((1.6 - q) / .6, 2)) }
    if (d > 11) h -= (d - 11) * (d - 11) / 46
    return h
  }

  function terrain() {
    const N = 300, size = 110, g = new T.PlaneGeometry(size, size, N, N); g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i)
      // Finer mesh near the base, coarser far away.
      const k = v => Math.sign(v) * Math.pow(Math.abs(v) / (size / 2), 1.45) * (size / 2)
      x = k(x); z = k(z); const y = height(x, z); p.setXYZ(i, x, y - .02, z)
      let c = .36 + (fbm(x * .35, 3, z * .35) - .5) * .42 + (fbm(x * 2.4, 9, z * 2.4) - .5) * .16
      for (const cr of craters) { const q = Math.hypot(x - cr.x, z - cr.z) / cr.r; if (q < 1.8) c += q < .8 ? -.07 : .09 * Math.max(0, 1 - Math.abs(q - 1.05) / .7) }
      col.set([c * 1.01, c, c * .985], i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals()
    const b = canvas(512, 512), x = b.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 2600; i++) {
      const px = rnd() * 512, py = rnd() * 512, r = 1 + Math.pow(rnd(), 4) * 16
      const gr = x.createRadialGradient(px, py, 0, px, py, r)
      gr.addColorStop(0, 'rgba(40,40,40,.55)'); gr.addColorStop(.65, 'rgba(100,100,100,.3)'); gr.addColorStop(.82, 'rgba(215,215,215,.4)'); gr.addColorStop(1, 'rgba(128,128,128,0)')
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill()
    }
    const bump = new T.CanvasTexture(b); bump.wrapS = bump.wrapT = T.RepeatWrapping; bump.repeat.set(16, 16); bump.anisotropy = 4
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, bumpMap: bump, bumpScale: 2.2 }))
    m.receiveShadow = true
    return m
  }

  function rocks() {
    const g = new T.DodecahedronGeometry(1, 0), n = 700
    const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x6d6b69, roughness: .95, flatShading: true }), n)
    const o = new T.Object3D()
    for (let i = 0; i < n; i++) {
      const near = i < 160, a = rnd() * 6.283, d = near ? rnd() * 10 : 9.5 + rnd() * 30
      const s = near ? .02 + Math.pow(rnd(), 3) * .09 : .05 + Math.pow(rnd(), 4) * .75
      const x = Math.cos(a) * d, z = Math.sin(a) * d
      o.position.set(x, height(x, z) + s * .25, z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(s, s * (.5 + rnd() * .5), s * (.7 + rnd() * .6)); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.castShadow = true; m.receiveShadow = true
    return m
  }

  function stars() {
    const n = 2200, p = new Float32Array(n * 3), c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), r = 260
      p.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3)
      const b = .25 + Math.pow(rnd(), 5) * 1.5, w = rnd()
      c.set([b * (w > .8 ? 1 : .85), b * .9, b * (w < .2 ? .75 : 1)], i * 3)
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3))
    return new T.Points(g, new T.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true }))
  }

  function glowTex(inner = .0) {
    const c = canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, inner * 64, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(c)
  }
  const sprite = (tex, color, size, opacity = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s }

  function earth() {
    const W = 768, H = 384, c = canvas(W, H), x = c.getContext('2d'), img = x.createImageData(W, H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const lat = (j / H - .5) * Math.PI, lon = i / W * 6.2832, X = Math.cos(lat) * Math.cos(lon), Y = Math.sin(lat), Z = Math.cos(lat) * Math.sin(lon)
      const land = fbm(X * 2.1 + 4, Y * 2.1, Z * 2.1, 6), cloud = fbm(X * 3 + fbm(X * 4, Y * 9, Z * 4) * 1.7, Y * 7, Z * 3 + 9, 5), ice = Math.abs(Y) > .84 + (land - .5) * .2
      let col = land > .53 ? (land > .6 ? [128, 106, 70] : [52, 98, 54]) : [14, 52 + land * 70, 112 + land * 90]
      if (ice) col = [225, 235, 245]
      const k = Math.max(0, Math.min(1, (cloud - .5) * 5.5))
      img.data.set([col[0] + (245 - col[0]) * k, col[1] + (248 - col[1]) * k, col[2] + (252 - col[2]) * k, 255], (j * W + i) * 4)
    }
    x.putImageData(img, 0, 0)
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace
    const u = { map: { value: tex }, light: { value: new T.Vector3(-.65, .35, .65).normalize() } }
    const globe = new T.Mesh(new T.SphereGeometry(1, 64, 48), new T.ShaderMaterial({
      uniforms: u, fog: false,
      vertexShader: 'varying vec2 vU;varying vec3 vN;varying vec3 vV;void main(){vU=uv;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 light;varying vec2 vU;varying vec3 vN;varying vec3 vV;void main(){vec3 n=normalize(vN);float d=smoothstep(-.12,.45,dot(n,light));float rim=pow(1.-max(dot(n,normalize(vV)),0.),2.5);vec3 c=texture2D(map,vU).rgb*(d*1.05+.025)+vec3(.25,.55,1.)*rim*(d*1.1+.08);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
    }))
    const g = new T.Group(); g.add(globe)
    const halo = sprite(glowTex(.55), 0x3f7dff, 3.1, .32); halo.position.z = -1.05; g.add(halo)
    g.userData.globe = globe; globe.rotation.z = .4
    return g
  }

  /* ---------- buildings ---------- */
  const M = {}
  function mats() {
    const std = (o) => new T.MeshStandardMaterial(o)
    const panel = canvas(128, 128), x = panel.getContext('2d'); x.fillStyle = '#0d2350'; x.fillRect(0, 0, 128, 128)
    x.strokeStyle = '#7ea6e8'; x.lineWidth = 2; for (let i = 0; i <= 128; i += 21.3) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.moveTo(0, i); x.lineTo(128, i); x.stroke() }
    const pt = new T.CanvasTexture(panel); pt.colorSpace = T.SRGBColorSpace
    Object.assign(M, {
      white: std({ color: 0xe8e6e1, roughness: .5, metalness: .15 }),
      grey: std({ color: 0x70757d, roughness: .55, metalness: .6 }),
      dark: std({ color: 0x23262c, roughness: .7, metalness: .4 }),
      gold: std({ color: 0xd99a35, roughness: .32, metalness: .85, emissive: 0x2a1700 }),
      orange: std({ color: 0xe8672c, roughness: .5, metalness: .2 }),
      panel: std({ map: pt, roughness: .25, metalness: .65, emissive: 0x040b1c }),
      win: std({ color: 0x332a18, emissive: 0xffc46b, emissiveIntensity: 1.2 }),
      cyan: std({ color: 0x0b3040, emissive: 0x47d8ff, emissiveIntensity: 1.5 }),
      green: std({ color: 0x2f8a3c, emissive: 0x3cff6a, emissiveIntensity: .35, roughness: .8 }),
      grow: std({ color: 0x401030, emissive: 0xff4fd0, emissiveIntensity: 1.4 }),
      red: std({ color: 0x400808, emissive: 0xff3b30, emissiveIntensity: 2 }),
      glass: std({ color: 0xbfe9ff, roughness: .05, metalness: .3, transparent: true, opacity: .26, depthWrite: false })
    })
  }
  const cyl = (rt, rb, h, n = 20) => new T.CylinderGeometry(rt, rb, h, n)
  const box = (w, h, d) => new T.BoxGeometry(w, h, d)
  const ball = (r, half) => new T.SphereGeometry(r, 24, 14, 0, 6.2832, 0, half ? Math.PI / 2 : Math.PI)
  function compose(parts) {
    const by = {}
    for (const [geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
      let g = geo.index ? geo.toNonIndexed() : geo
      g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)))
      ;(by[mat] = by[mat] || []).push(g)
    }
    const group = new T.Group()
    for (const mat in by) {
      const mesh = new T.Mesh(T.mergeGeometries(by[mat]), M[mat])
      mesh.castShadow = mat !== 'glass'; mesh.receiveShadow = true; group.add(mesh)
    }
    return group
  }
  const pad = () => [[cyl(.9, .94, .07, 6), 'dark', 0, .035, 0]]
  const ring = (r, n, y, mat, w = .09) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [box(w, .08, .03), mat, Math.sin(a) * r, y, Math.cos(a) * r, 0, a] })
  function model(type) {
    const p = pad(); let spin
    if (type === 'lander') {
      p.push([cyl(.46, .52, .42, 8), 'gold', 0, .48], [cyl(.3, .4, .36, 16), 'white', 0, .87], [ball(.3, true), 'white', 0, 1.05], [cyl(.12, .2, .16), 'dark', 0, .22],
        [cyl(.015, .015, .5), 'grey', .14, 1.55], [ball(.05), 'red', .14, 1.82], ...ring(.34, 8, .9, 'win'))
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, c = Math.cos(a), s = Math.sin(a); p.push([cyl(.035, .035, .72, 8), 'grey', s * .56, .3, c * .56, c * -.65, 0, s * .65], [cyl(.12, .12, .05), 'grey', s * .76, .09, c * .76]) }
    }
    if (type === 'solar') {
      for (const z of [-.4, .36]) p.push([box(1.3, .035, .5), 'panel', 0, .5, z, .55], [box(1.34, .025, .03), 'white', 0, .64, z - .22], [cyl(.035, .035, .45, 8), 'grey', -.4, .28, z], [cyl(.035, .035, .45, 8), 'grey', .4, .28, z])
      p.push([box(.2, .14, .2), 'gold', 0, .14, 0])
    }
    if (type === 'habitat') {
      p.push([cyl(.64, .68, .26), 'white', 0, .2], [ball(.6, true), 'white', 0, .32], [new T.TorusGeometry(.6, .035, 8, 40), 'orange', 0, .34, 0, 1.5708], [ball(.13, true), 'glass', 0, .9],
        [box(.3, .28, .36), 'grey', 0, .2, .66], [box(.16, .18, .02), 'win', 0, .19, .85], ...ring(.665, 12, .22, 'win'))
    }
    if (type === 'farm') {
      p.push([cyl(.72, .75, .2), 'white', 0, .15], [ball(.69, true), 'glass', 0, .25], [cyl(.62, .62, .03), 'dark', 0, .27])
      for (let i = 0; i < 3; i++) p.push([box(.9 - Math.abs(i - 1) * .24, .09, .16), 'green', 0, .33, -.3 + i * .3], [box(.6, .02, .03), 'grow', 0, .55, -.3 + i * .3])
      for (let i = 0; i < 3; i++) p.push([new T.TorusGeometry(.695, .016, 6, 40, Math.PI), 'white', 0, .25, 0, 0, i * 1.047])
    }
    if (type === 'oxygen') {
      for (const [x, z, h] of [[-.3, -.15, .85], [.28, -.2, .66]]) p.push([cyl(.25, .25, h), 'white', x, h / 2 + .07, z], [ball(.25, true), 'white', x, h + .07, z], [new T.TorusGeometry(.255, .025, 6, 24), 'cyan', x, h * .72, z, 1.5708])
      p.push([box(.55, .24, .34), 'grey', 0, .19, .38], [box(.32, .06, .02), 'cyan', 0, .22, .56], [cyl(.04, .04, .6, 8), 'gold', 0, .5, -.18, 0, 0, 1.5708])
    }
    if (type === 'drill') {
      for (let i = 0; i < 3; i++) { const a = i * 2.094; p.push([cyl(.04, .04, 1.25, 8), 'orange', Math.sin(a) * .24, .62, Math.cos(a) * .24, -Math.cos(a) * .38, 0, Math.sin(a) * .38]) }
      p.push([box(.22, .18, .22), 'dark', 0, 1.18], [ball(.045), 'cyan', 0, 1.31], [cyl(.2, .2, .34), 'white', .52, .24, .3], [cyl(.24, .3, .1), 'grey', 0, .11])
      spin = compose([[cyl(.055, .055, .9, 8), 'grey', 0, .65], [box(.2, .04, .05), 'gold', 0, .45], [box(.05, .04, .2), 'gold', 0, .7], [new T.ConeGeometry(.1, .2, 8), 'gold', 0, .16, 0, Math.PI]])
    }
    if (type === 'mine') {
      p.push([box(.62, .36, .56), 'orange', -.2, .25, -.12], [box(.34, .2, .3), 'white', -.26, .53, -.16], [box(.24, .09, .02), 'win', -.26, .54, 0], [box(.9, .06, .2), 'dark', .2, .42, .22, 0, -.5, .35],
        [new T.ConeGeometry(.3, .28, 7), 'grey', .5, .2, .36], [cyl(.06, .08, .42, 8), 'grey', -.42, .62, -.3])
      spin = compose([[cyl(.27, .27, .12, 12), 'gold', 0, 0, 0, 1.5708], ...Array.from({ length: 8 }, (_, i) => [box(.08, .14, .15), 'dark', Math.cos(i * .785) * .3, Math.sin(i * .785) * .3, 0, 0, 0, i * .785])])
      spin.position.set(.44, .42, -.34); spin.userData.axis = 'z'
    }
    if (type === 'battery') {
      for (const x of [-.36, 0, .36]) p.push([box(.3, .5, .72), 'white', x, .33], [box(.31, .05, .73), 'dark', x, .6], [box(.06, .3, .02), 'cyan', x, .34, .37])
      p.push([box(1.05, .05, .08), 'gold', 0, .66])
    }
    if (type === 'turret') {
      p.push([cyl(.34, .48, .34, 6), 'grey', 0, .24], [cyl(.16, .2, .26), 'dark', 0, .53])
      spin = compose([[ball(.23), 'white', 0, 0], [cyl(.05, .07, .62, 10), 'dark', 0, .16, .3, 1.15], [ball(.055), 'red', 0, .28, .6], [box(.12, .08, .06), 'cyan', 0, .1, -.2]])
      spin.position.y = .75; spin.userData.aim = true
    }
    if (type === 'reactor') {
      p.push([cyl(.36, .46, .72), 'white', 0, .43], [cyl(.28, .36, .16), 'dark', 0, .87], [ball(.2, true), 'cyan', 0, .94], [new T.TorusGeometry(.46, .035, 8, 32), 'cyan', 0, .24, 0, 1.5708])
      for (let i = 0; i < 6; i++) { const a = i * 1.047; p.push([box(.03, .62, .42), 'panel', Math.sin(a) * .62, .46, Math.cos(a) * .62, 0, a]) }
    }
    if (type === 'turbine') {
      p.push([cyl(.05, .11, 1.35, 10), 'white', 0, .72], [box(.14, .14, .26), 'grey', 0, 1.42], [box(.34, .2, .3), 'orange', .36, .17, .3])
      spin = compose([[ball(.09), 'gold', 0, 0], ...[0, 1, 2].map(i => { const a = i * 2.094; return [box(.12, .68, .03), 'white', -Math.sin(a) * .36, Math.cos(a) * .36, 0, 0, 0, a] })])
      spin.position.set(0, 1.42, .18); spin.userData.axis = 'z'
    }
    if (type === 'fuel') {
      for (const [x, z] of [[-.34, -.2], [.34, -.2]]) p.push([ball(.3), 'orange', x, .5, z], [cyl(.05, .05, .3, 8), 'grey', x, .18, z], [new T.TorusGeometry(.305, .02, 6, 28), 'white', x, .5, z, 1.5708])
      p.push([box(.6, .22, .3), 'grey', 0, .18, .34], [cyl(.04, .04, .68, 8), 'gold', 0, .5, -.2, 0, 0, 1.5708], [cyl(.06, .08, .7, 10), 'white', .34, .42, .36], [ball(.06), 'cyan', .34, .8, .36])
    }
    if (type === 'pad') {
      p.push([cyl(.84, .9, .14, 24), 'grey', 0, .1], [new T.TorusGeometry(.62, .025, 6, 40), 'orange', 0, .18, 0, 1.5708],
        [box(.09, 1.7, .09), 'orange', -.62, .95], [box(.42, .05, .05), 'grey', -.42, 1.3], [box(.42, .05, .05), 'grey', -.42, .8], [ball(.05), 'red', -.62, 1.84], ...ring(.78, 10, .19, 'cyan', .07))
    }
    if (type === 'dome') {
      p.push([cyl(.9, .94, .16, 40), 'white', 0, .12], [ball(.86, true), 'glass', 0, .2], [cyl(.8, .8, .03), 'dark', 0, .21], [cyl(.16, .16, .04, 20), 'cyan', .1, .22, -.02])
      for (const [x, z, r] of [[0, 0, .24], [-.42, .2, .16], [.4, .26, .18], [.3, -.38, .15], [-.3, -.4, .2]]) p.push([cyl(.025, .035, r * 1.4, 6), 'gold', x, .2 + r * .6, z], [ball(r), 'green', x, .22 + r * 1.6, z])
      for (let i = 0; i < 4; i++) p.push([new T.TorusGeometry(.865, .014, 6, 48, Math.PI), 'white', 0, .2, 0, 0, i * .785])
      p.push(...ring(.9, 16, .13, 'win'))
    }
    const g = compose(p)
    if (spin) { g.add(spin); g.userData.spin = spin }
    if (type === 'pad') { const r = rocket(); r.position.y = .18; g.add(r); g.userData.rocket = r }
    return g
  }

  function rocket() {
    const p = [[cyl(.2, .2, .95, 20), 'white', 0, .72], [new T.ConeGeometry(.2, .42, 20), 'orange', 0, 1.4], [cyl(.11, .17, .16), 'dark', 0, .17],
      [new T.TorusGeometry(.203, .02, 6, 24), 'gold', 0, .95, 0, 1.5708], [ball(.055), 'cyan', 0, 1.03, .18]]
    for (let i = 0; i < 3; i++) { const a = i * 2.094; p.push([box(.03, .42, .24), 'orange', Math.sin(a) * .27, .38, Math.cos(a) * .27, 0, a]) }
    return compose(p)
  }

  function hexShape(r, inner) {
    const g = inner ? new T.RingGeometry(inner, r, 6, 1, Math.PI / 6) : new T.CircleGeometry(r, 6, Math.PI / 6)
    g.rotateX(-Math.PI / 2); return g
  }

  function make(el) {
    mats()
    const renderer = new T.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap
    const scene = new T.Scene(); scene.background = new T.Color(0x010207)
    const camera = new T.PerspectiveCamera(45, 1, .5, 600); scene.add(camera)
    const sun = new T.DirectionalLight(0xfff1dd, 3.2); sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03
    scene.add(sun, sun.target)
    const shine = new T.DirectionalLight(0x5b86d8, .3); shine.position.set(6, 9, -12); scene.add(shine)
    const amb = new T.HemisphereLight(0x8d9bb8, 0x3a332c, .35); scene.add(amb)
    const land = terrain(), stones = rocks(), sky = stars(), world = new T.Group()
    world.add(land, stones); scene.add(world, sky)
    const globe = earth(); camera.add(globe)
    const tex = glowTex()

    // Mars has a butterscotch sky, rust ground, a lumpy little moon and dust.
    const marsSky = (() => {
      const c = canvas(4, 512), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512)
      for (const [k, col] of [[0, '#2b1620'], [.14, '#6b3a34'], [.27, '#c47a52'], [.34, '#e3a878'], [1, '#b86c48']]) g.addColorStop(k, col)
      x.fillStyle = g; x.fillRect(0, 0, 4, 512)
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t
    })()
    const black = new T.Color(0x010207)
    scene.fog = new T.FogExp2(0xb8764f, 0)
    const phobos = new T.Mesh(new T.DodecahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xd9c3b0, transparent: true, opacity: .8, fog: false })); phobos.scale.set(1.5, 1.1, 1); camera.add(phobos)
    const dustGeo = new T.BufferGeometry(), motes = new Float32Array(900 * 3)
    for (let i = 0; i < motes.length; i += 3) motes.set([rnd() * 44 - 22, rnd() * 8, rnd() * 36 - 18], i)
    dustGeo.setAttribute('position', new T.BufferAttribute(motes, 3))
    const dust = new T.Points(dustGeo, new T.PointsMaterial({ map: tex, color: 0xffc08a, size: .34, transparent: true, opacity: 0, depthWrite: false })); world.add(dust)
    // A grey Moon and a red Mars for the flight between them.
    const planet = (base, dark, cap) => {
      const c = canvas(512, 256), x = c.getContext('2d'), img = x.createImageData(512, 256)
      for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) {
        const lat = (j / 256 - .5) * Math.PI, lon = i / 512 * 6.2832, X = Math.cos(lat) * Math.cos(lon), Y = Math.sin(lat), Z = Math.cos(lat) * Math.sin(lon)
        const n = fbm(X * 3 + 7, Y * 3, Z * 3, 6), k = Math.max(0, Math.min(1, (n - .42) * 3.2)), ice = cap && Math.abs(Y) > .86 + (n - .5) * .2
        img.data.set([...[0, 1, 2].map(q => ice ? 235 : dark[q] + (base[q] - dark[q]) * k), 255], (j * 512 + i) * 4)
      }
      x.putImageData(img, 0, 0)
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
      const m = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.MeshStandardMaterial({ map: t, roughness: 1, fog: false })); m.visible = false; scene.add(m); return m
    }
    const moonBall = planet([190, 188, 182], [88, 86, 84]), marsBall = planet([214, 112, 62], [120, 58, 40], true)
    let onMars = false, storm = 0, inSpace = false
    function theme(planetName) {
      onMars = planetName === 'mars'
      land.material.color.setRGB(...(onMars ? [1.45, .66, .4] : [1, 1, 1]))
      stones.material.color.setHex(onMars ? 0x8a4a34 : 0x6d6b69)
      scene.background = onMars ? marsSky : black
      shine.color.setHex(onMars ? 0xc9785a : 0x5b86d8)
      amb.color.setHex(onMars ? 0xf0b090 : 0x8d9bb8); amb.groundColor.setHex(onMars ? 0x6a3020 : 0x3a332c)
      globe.visible = !onMars; phobos.visible = onMars; storm = 0
    }
    // The ship used in the launch sequence.
    const ship = new T.Group(); ship.visible = false; scene.add(ship)
    const hull = rocket(); hull.position.y = -.75; ship.add(hull)
    const flames = [0xfff2c8, 0xffa040, 0xff5a1f].map((c, i) => { const f = sprite(tex, c, .7 + i * .45, .95 - i * .2); f.position.y = -.85 - i * .34; ship.add(f); return f })
    function fly(o) {
      ship.visible = !!o
      if (!o) return
      ship.position.set(o.x, o.y, o.z); ship.rotation.z = o.tilt || 0; ship.scale.setScalar(o.size || 1.2)
      flames.forEach((f, i) => { f.visible = !!o.burn; f.scale.setScalar((.7 + i * .45) * (.85 + Math.random() * .35)) })
    }
    // Leave the ground behind: only stars, ship, Moon and Mars. k runs 0 to 1 across the trip.
    function space(k) {
      inSpace = k !== null
      world.visible = !inSpace; moonBall.visible = marsBall.visible = inSpace
      if (inSpace) {
        const tall = window.innerWidth < window.innerHeight, w = tall ? 4 : 9
        scene.background = black; globe.visible = false; phobos.visible = false
        moonBall.position.set(-w * .7 - k * 2, -3 - k * 2, -6); moonBall.scale.setScalar(4.2 - k * 3); moonBall.rotation.y = k
        marsBall.position.set(w * .75 - k * w * .4, 5 - k * 2, -10); marsBall.scale.setScalar(1 + k * k * 5); marsBall.rotation.y = -k
      }
    }

    const grid = new T.Group(); world.add(grid)
    const lineGeo = hexShape(1.0, .955)
    const tiles = new Map()
    const iceMat = new T.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x1b6fa8, emissiveIntensity: .7, roughness: .15, metalness: .3, flatShading: true })
    const oreMat = new T.MeshStandardMaterial({ color: 0xc8793a, emissive: 0x3d1800, roughness: .4, metalness: .8, flatShading: true })
    const crystal = new T.OctahedronGeometry(1, 0), lump = new T.DodecahedronGeometry(1, 0)
    function setup(state) {
      theme(S.lv(state).planet)
      grid.clear(); tiles.clear(); crew.clear(); for (const c of [links, fx, podGroup, rockGroup]) c.clear(); meteorMap.clear(); podMap.clear(); parts.length = 0
      for (const t of state.tiles) {
        const { x, z } = hexPos(t.q, t.r)
        const line = new T.Mesh(lineGeo, new T.MeshBasicMaterial({ color: 0xaac8ff, transparent: true, opacity: .07, depthWrite: false })); line.position.set(x, .02, z); grid.add(line)
        const fill = new T.Mesh(hexShape(.93), new T.MeshBasicMaterial({ color: 0x55e6a5, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); fill.position.set(x, .03, z); grid.add(fill)
        let dep
        if (t.dep) {
          dep = new T.Group(); dep.position.set(x, 0, z)
          const n = t.dep === 'ice' ? 9 : 8
          for (let i = 0; i < n; i++) {
            const a = i / n * 6.283 + rnd(), d = .2 + rnd() * .5, s = .07 + rnd() * .11
            const m = new T.Mesh(t.dep === 'ice' ? crystal : lump, t.dep === 'ice' ? iceMat : oreMat)
            m.position.set(Math.cos(a) * d, s * .5, Math.sin(a) * d); m.scale.set(s * .8, s * (t.dep === 'ice' ? 2 : .9), s * .8); m.rotation.set(rnd() * .6, rnd() * 6, rnd() * .6); m.castShadow = true; dep.add(m)
          }
          grid.add(dep)
        }
        tiles.set(S.dist(t, { q: 0, r: 0 }) + ':' + t.q + ',' + t.r, { t, line, fill, dep, x, z, b: null, type: null })
      }
    }
    const links = new T.Group(), fx = new T.Group(), podGroup = new T.Group(), rockGroup = new T.Group(), crew = new T.Group()
    world.add(links, fx, podGroup, rockGroup, crew)
    const meteorMap = new Map(), podMap = new Map(), parts = []
    function relink() {
      links.clear()
      const built = [...tiles.values()].filter(v => v.b).sort((a, b) => S.dist(a.t, { q: 0, r: 0 }) - S.dist(b.t, { q: 0, r: 0 }))
      built.forEach((v, i) => {
        if (!i) return
        let best = built[0]
        for (const o of built.slice(0, i)) if (Math.hypot(o.x - v.x, o.z - v.z) < Math.hypot(best.x - v.x, best.z - v.z)) best = o
        const len = Math.hypot(best.x - v.x, best.z - v.z), a = Math.atan2(best.x - v.x, best.z - v.z)
        const tube = new T.Mesh(cyl(.075, .075, len, 10), M.grey); tube.rotation.set(Math.PI / 2, a, 0, 'YXZ'); tube.position.set((v.x + best.x) / 2, .13, (v.z + best.z) / 2); tube.castShadow = true; links.add(tube)
        for (let k = 1; k < len / .5; k++) { const f = k * .5 / len, l = new T.Mesh(box(.19, .05, .06), M.gold); l.position.set(v.x + (best.x - v.x) * f, .15, v.z + (best.z - v.z) * f); l.rotation.y = a; links.add(l) }
      })
    }

    const suit = [[new T.CapsuleGeometry(.055, .08, 4, 8), 'white', 0, .13], [ball(.055), 'white', 0, .26], [box(.06, .045, .03), 'gold', 0, .262, .045], [box(.08, .09, .05), 'orange', 0, .16, -.065]]
    function syncCrew(n) {
      const want = Math.min(16, Math.ceil(n * .7))
      while (crew.children.length > want) crew.remove(crew.children.at(-1))
      while (crew.children.length < want) { const a = compose(suit.map(p => [p[0].clone(), ...p.slice(1)])); a.position.set(1, 0, 1); a.userData = { tx: 1, tz: 1, wait: 0, ph: rnd() * 6 }; crew.add(a) }
    }
    function walk(dt, time) {
      const built = [...tiles.values()].filter(v => v.b)
      for (const a of crew.children) {
        const u = a.userData, dx = u.tx - a.position.x, dz = u.tz - a.position.z, d = Math.hypot(dx, dz)
        if (d < .08) { u.wait -= dt; if (u.wait <= 0 && built.length) { const v = built[Math.random() * built.length | 0], g = Math.random() * 6.28; u.tx = v.x + Math.cos(g) * .85; u.tz = v.z + Math.sin(g) * .85; u.wait = 1 + Math.random() * 3 } a.position.y *= .8 }
        else { const s = Math.min(d, dt * .55); a.position.x += dx / d * s; a.position.z += dz / d * s; a.rotation.y = Math.atan2(dx, dz); a.position.y = Math.abs(Math.sin(time * 4 + u.ph)) * .09 }
      }
    }

    function burst(pos, color, n, speed, size) {
      for (let i = 0; i < n; i++) {
        const s = sprite(tex, color, size * (.5 + Math.random())); s.position.copy(pos); fx.add(s)
        const a = Math.random() * 6.28, u = Math.random()
        parts.push({ s, v: new T.Vector3(Math.cos(a) * speed * u, speed * (.3 + Math.random()), Math.sin(a) * speed * u), life: .5 + Math.random() * .9, age: 0, g: 3 })
      }
    }
    function beam(from, to) {
      const d = to.clone().sub(from), m = new T.Mesh(cyl(.035, .035, d.length(), 6), new T.MeshBasicMaterial({ color: 0xff6a5a, transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
      m.position.copy(from).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); fx.add(m)
      parts.push({ s: m, v: new T.Vector3(), life: .28, age: 0, g: 0 })
    }
    const meteorPos = (m) => { const p = hexPos(m.q, m.r), k = m.left / m.fall; return new T.Vector3(p.x + m.dx * .6 * k, .3 + 7.5 * k, p.z - 3 * k) }
    function syncMeteors(state, time) {
      for (const m of state.meteors) {
        let o = meteorMap.get(m)
        if (!o) {
          const g = new T.Group(), p = hexPos(m.q, m.r)
          const stone = new T.Mesh(new T.IcosahedronGeometry(.27, 0), new T.MeshStandardMaterial({ color: 0x3a2a22, emissive: 0xff5a14, emissiveIntensity: .9, flatShading: true }))
          const head = sprite(tex, 0xff8a2a, 1.25, .85), tail = []
          for (let i = 1; i <= 7; i++) { const s = sprite(tex, i < 3 ? 0xffb050 : 0xff4416, .95 - i * .1, .7 - i * .085); tail.push(s); g.add(s) }
          g.add(stone, head)
          const mark = new T.Mesh(hexShape(.8, .68), new T.MeshBasicMaterial({ color: 0xff4a36, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); mark.position.set(p.x, .09, p.z); rockGroup.add(mark)
          rockGroup.add(g); o = { g, stone, head, tail, mark }; meteorMap.set(m, o)
        }
        const pos = meteorPos(m), dir = new T.Vector3(m.dx * .6, 7.5, -3).normalize()
        o.stone.position.copy(pos); o.head.position.copy(pos); o.stone.rotation.set(time * 4, time * 3, 0)
        o.tail.forEach((s, i) => s.position.copy(pos).addScaledVector(dir, (i + 1) * .33))
        o.mark.material.opacity = .35 + .4 * Math.abs(Math.sin(time * 6)); o.mark.scale.setScalar(.7 + .5 * m.left / m.fall)
      }
      for (const [m, o] of meteorMap) if (!state.meteors.includes(m)) { rockGroup.remove(o.g, o.mark); meteorMap.delete(m) }
    }
    const podColor = { metal: 0xffc14d, o2: 0x66e0ff, water: 0x4d8dff, food: 0x6dff7a }
    function syncPods(state, time) {
      for (const p of state.pods) {
        let o = podMap.get(p)
        if (!o) {
          const g = new T.Group(), h = hexPos(p.q, p.r)
          const c = compose([[box(.42, .34, .42), 'white', 0, .2], [box(.45, .07, .45), 'orange', 0, .2], [box(.2, .04, .2), 'gold', 0, .39]])
          const glow = sprite(tex, podColor[p.kind], 1.5, .7); glow.position.y = .5
          const col = new T.Mesh(cyl(.16, .32, 3.4, 16), new T.MeshBasicMaterial({ color: podColor[p.kind], transparent: true, opacity: .13, depthWrite: false, blending: T.AdditiveBlending })); col.position.y = 1.9
          g.add(c, glow, col); g.position.set(h.x, 0, h.z); podGroup.add(g); o = { g, c, glow }; podMap.set(p, o)
        }
        const age = state.t - p.born, drop = Math.max(0, 1 - age / 2.2)
        o.c.position.y = drop * drop * 9; o.c.rotation.y = time * .7; o.glow.scale.setScalar(1.3 + .25 * Math.sin(time * 4))
      }
      for (const [p, o] of podMap) if (!state.pods.includes(p)) { podGroup.remove(o.g); podMap.delete(p) }
    }

    /* camera: drag to pan, pinch to zoom */
    const view = { x: 0, z: 0, d: 17, shake: 0, top: 190 }
    let W = 1, H = 1, composer, bloom, cine = null, earthHome = null
    const PITCH = .66
    function place() {
      if (cine) { camera.position.set(cine[0], cine[1], cine[2]); camera.lookAt(cine[3], cine[4], cine[5]); return }
      view.d = Math.max(9, Math.min(36, view.d)); view.x = Math.max(-8, Math.min(8, view.x)); view.z = Math.max(-7, Math.min(7, view.z))
      const s = view.shake * (Math.random() - .5)
      camera.position.set(view.x + s, view.d * Math.sin(PITCH) + s, view.z + view.d * Math.cos(PITCH))
      camera.lookAt(view.x + s, 0, view.z)
    }
    function resize() {
      W = window.innerWidth; H = window.innerHeight
      const pr = Math.min(window.devicePixelRatio || 1, W * H > 700000 ? 1.6 : 2)
      renderer.setPixelRatio(pr); renderer.setSize(W, H, false)
      camera.aspect = W / H; camera.updateProjectionMatrix()
      view.d = W < H ? 17 : 15
      const rt = new T.WebGLRenderTarget(W * pr, H * pr, { type: T.HalfFloatType, samples: 4 })
      if (composer) composer.dispose()
      composer = new T.EffectComposer(renderer, rt)
      composer.addPass(new T.RenderPass(scene, camera))
      bloom = new T.UnrealBloomPass(new T.Vector2(W / 2, H / 2), .5, .5, .92); composer.addPass(bloom)
      composer.addPass(new T.OutputPass())
      composer.setPixelRatio(pr); composer.setSize(W, H)
      // Drop the view so there is sky above the base, and hang Earth in it.
      const tall = W < H, short = H < 500, off = short ? .06 : tall ? .14 : .11
      camera.setViewOffset(W, H, 0, -H * off, W, H)
      const k = Math.tan(camera.fov * Math.PI / 360) * 160, fx = tall ? .8 : .86, fy = tall ? .245 : .16
      globe.position.set(k * camera.aspect * (2 * fx - 1), k * (1 + 2 * off - 2 * fy), -160); globe.scale.setScalar(tall ? 4.8 : 6)
      earthHome = { p: globe.position.clone(), s: globe.scale.x }
      phobos.position.copy(globe.position).multiplyScalar(.99)
      place()
    }
    // Cinematic camera for the lead-in; big is how large and central the Earth hangs (0 to 1).
    function shot(c, big = 0) {
      cine = c
      globe.position.copy(earthHome.p).lerp(new T.Vector3(0, 9, -160), big); globe.scale.setScalar(earthHome.s * (1 + big * 2.6))
      place()
    }
    const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -.05)
    function ground(px, py) { ray.setFromCamera(new T.Vector2(px / W * 2 - 1, -py / H * 2 + 1), camera); const p = new T.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null }
    function pickTile(px, py) {
      const p = ground(px, py); if (!p) return null
      let best = null, bd = 1.05
      for (const v of tiles.values()) { const d = Math.hypot(p.x - v.x, p.z - v.z); if (d < bd) { bd = d; best = v.t } }
      return best
    }
    function screen(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H } }
    // Where a meteor shows on screen; ones outside the view are pinned to the edge so they can still be hit.
    function pin(m) {
      const s = screen(meteorPos(m)), top = Math.min(view.top, H * .45), bot = H < 500 ? 110 : 170
      const x = Math.max(28, Math.min(W - 28, s.x)), y = Math.max(top, Math.min(H - bot, s.y))
      return { x, y, off: Math.abs(x - s.x) > 1 || s.y > H - bot || s.y < 0 }
    }
    function pickMeteor(state, px, py) {
      let best = null, bd = 56
      for (const m of state.meteors) { const s = pin(m), d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = m } }
      return best
    }
    // Slide the camera so a suggested tile is comfortably on screen.
    function reveal(t) {
      const p = hexPos(t.q, t.r), s = screen(new T.Vector3(p.x, 0, p.z))
      if (s.x < W * .12 || s.x > W * .88 || s.y < H * .36 || s.y > H * .72) { view.x = p.x * .8; view.z = p.z * .8; place(); camera.updateMatrixWorld() }
    }
    function pan(dx, dy) { const k = 2 * view.d * Math.tan(camera.fov * Math.PI / 360) / H; view.x -= dx * k; view.z -= dy * k / Math.sin(PITCH); place() }
    function zoom(f) { view.d /= f; place() }

    function event(e) {
      const at = (q, r, y = .5) => { const p = hexPos(q, r); return new T.Vector3(p.x, y, p.z) }
      if (e.type === 'build') { burst(at(e.tile.q, e.tile.r, .15), 0xbfb6a8, 22, 1.8, .45); const v = find(e.tile); if (v) v.grow = 0 }
      if (e.type === 'remove' || e.type === 'destroyed') burst(at(e.tile.q, e.tile.r), 0x9a938a, 30, 2.4, .5)
      if (e.type === 'repair') burst(at(e.tile.q, e.tile.r), 0x66ffc0, 20, 1.6, .35)
      if (e.type === 'collect') burst(at(e.pod.q, e.pod.r), podColor[e.pod.kind], 24, 2.6, .35)
      if (e.type === 'zap') {
        const p = meteorPos(e.meteor); burst(p, 0xffa040, 30, 3.6, .55)
        const from = e.by ? at(e.by.q, e.by.r, .9) : at(0, 0, 1.6); beam(from, p)
        if (e.by) { const v = find(e.by); if (v && v.b.userData.spin) v.b.userData.spin.lookAt(p) }
      }
      if (e.type === 'impact') { burst(at(e.meteor.q, e.meteor.r, .2), 0xff7a2a, 40, 4, .7); view.shake = .5 }
    }
    const find = (t) => tiles.get(S.dist(t, { q: 0, r: 0 }) + ':' + t.q + ',' + t.r)

    let dayK = 1
    function frame(state, dt, time, picking) {
      let changed = false
      for (const v of tiles.values()) {
        const t = v.t
        if (v.type !== t.b) {
          if (v.b) grid.remove(v.b)
          v.b = null; v.type = t.b; changed = true
          if (t.b) { v.b = model(t.b); v.b.position.set(v.x, 0, v.z); grid.add(v.b) }
          if (v.dep) v.dep.visible = !t.b
        }
        if (v.b) {
          v.grow = Math.min(1, (v.grow ?? 1) + dt * 2.6)
          const g = v.grow, e = g < 1 ? 1 + 2.7 * Math.pow(g - 1, 3) + 1.7 * Math.pow(g - 1, 2) : 1
          v.b.scale.setScalar(Math.max(.01, e))
          if (t.b === 'lander') {
            const y = state.landerY || 0
            v.b.position.y = y; v.b.visible = y < 30
            if (y > .15 && y < 30) for (let n = 0; n < 2; n++) { const f = sprite(tex, n ? 0xffd9a0 : 0x8ab8ff, .5 + Math.random() * .5, .8); f.position.set(v.x + (Math.random() - .5) * .25, y + .1, v.z + (Math.random() - .5) * .25); fx.add(f); parts.push({ s: f, v: new T.Vector3((Math.random() - .5) * (y < 2 ? 4 : .4), -3.5, (Math.random() - .5) * (y < 2 ? 4 : .4)), life: .45, age: 0, g: 0 }) }
          }
          const rk = v.b.userData.rocket
          if (rk) rk.visible = !state.launched && !state.liftoff
          const sp = v.b.userData.spin
          if (sp && t.hp >= 1 && t.on) { if (sp.userData.aim) { if (!state.meteors.length) sp.rotation.set(0, time * .7, 0) } else sp.rotation[sp.userData.axis || 'y'] += dt * 3 }
          if (t.hp < 1 && Math.random() < dt * 7) { const s = sprite(tex, Math.random() < .5 ? 0xff6a20 : 0x554a44, .5, .8); s.position.set(v.x + Math.random() - .5, .6, v.z + Math.random() - .5); fx.add(s); parts.push({ s, v: new T.Vector3(0, .9, 0), life: 1, age: 0, g: 0 }) }
        }
        let op = 0
        if (picking.type) { const ok = !S.canBuild(state, picking.type, t) || (/metal/.test(S.canBuild(state, picking.type, t))); if (ok) { op = (.09 + .08 * dayK) + .05 * Math.sin(time * 4); v.fill.material.color.set(0x35c98a) } }
        if (picking.hint === t && !t.b) { op = .3 + .28 * Math.sin(time * 6); v.fill.material.color.set(0xffb347) }
        else if (picking.hint === t) { op = .35 + .25 * Math.sin(time * 6); v.fill.material.color.set(0xffb347) }
        if (picking.tile === t) { op = .4; v.fill.material.color.set(0x6cc8ff) }
        v.fill.material.opacity = op
        v.line.material.opacity = picking.type ? .24 : .07
      }
      if (changed) relink()
      syncCrew(state.pop); walk(dt, time); syncMeteors(state, time); syncPods(state, time)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt
        if (p.age >= p.life) { fx.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue }
        p.v.y -= p.g * dt; p.s.position.addScaledVector(p.v, dt); if (p.s.position.y < .03) p.s.position.y = .03
        p.s.material.opacity = 1 - p.age / p.life
      }
      // Light follows the lunar day: low warm sun at dawn and dusk, earthshine at night.
      const DAY = S.dayLen(state), phase = state.t % S.solLen(state), up = phase < DAY ? phase / DAY : 0
      const target = phase < DAY ? Math.min(1, phase / 6 + .15, (DAY - phase) / 8) : 0
      dayK += (Math.max(0, target) - dayK) * Math.min(1, dt * 1.5)
      const el = .28 + Math.sin(up * Math.PI) * .7, az = -1.25 + up * 2.5
      sun.position.set(Math.sin(az) * Math.cos(el) * 40, Math.sin(el) * 40, Math.cos(az) * Math.cos(el) * 22 + 6)
      sun.intensity = 3.3 * dayK; sun.color.setRGB(1, .72 + .24 * Math.sin(up * Math.PI), .5 + .42 * Math.sin(up * Math.PI))
      shine.intensity = .25 + (1 - dayK) * .75; amb.intensity = .2 + dayK * .25
      storm += ((state.storm > 0 ? 1 : 0) - storm) * Math.min(1, dt * .8)
      if (onMars && !inSpace) {
        sun.intensity *= .9 - storm * .65; sun.color.multiply(new T.Color(1, .86, .74)); amb.intensity += dayK * .2
        scene.backgroundIntensity = .12 + dayK * .88 - storm * .3 * dayK
        scene.fog.density = .006 + storm * .034; scene.fog.color.setRGB(.5, .2, .09).multiplyScalar(.15 + dayK * .85)
      } else { scene.backgroundIntensity = 1; scene.fog.density = 0 }
      sky.visible = !onMars || inSpace || dayK < .35
      dust.material.opacity = storm * .75; dust.visible = storm > .02
      if (dust.visible) { for (let i = 0; i < motes.length; i += 3) { motes[i] += dt * (7 + (i % 11)); if (motes[i] > 22) motes[i] -= 44 } dustGeo.attributes.position.needsUpdate = true }
      M.win.emissiveIntensity = .5 + (1 - dayK) * 2.6; M.cyan.emissiveIntensity = .9 + (1 - dayK) * 1.6
      M.red.emissiveIntensity = Math.sin(time * 5) > 0 ? 3 : .4
      bloom.strength = .32 + (1 - dayK) * .4; bloom.threshold = .92 - (1 - dayK) * .25
      globe.userData.globe.rotation.y += dt * .025
      if (view.shake > 0) { view.shake = Math.max(0, view.shake - dt * 1.4); if (!cine) place() }
      composer.render()
    }

    // Small portraits of each building for the build bar, drawn with the same models.
    function thumbs(types) {
      const out = {}, s = new T.Scene(), c = new T.PerspectiveCamera(32, 1, .1, 30)
      c.position.set(2.2, 2.3, 3); c.lookAt(0, .42, 0)
      const l = new T.DirectionalLight(0xfff1dd, 3); l.position.set(-3, 5, 4)
      s.add(l, new T.HemisphereLight(0xbcd0ff, 0x554838, 1.3))
      renderer.setPixelRatio(1); renderer.setSize(160, 160, false); renderer.setClearColor(0, 0)
      for (const type of types) { const m = model(type); if (type === 'pad' || type === 'turbine') m.scale.setScalar(.72); s.add(m); renderer.render(s, c); out[type] = el.toDataURL(); s.remove(m) }
      resize()
      return out
    }
    resize()
    return { setup, frame, event, resize, pickTile, pickMeteor, pin, reveal, shot, fly, space, pan, zoom, thumbs, screen, view, place, hexPos, meteorPos }
  }
  window.SCENE = { make }
})()
