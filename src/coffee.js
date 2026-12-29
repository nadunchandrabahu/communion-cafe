// The two coffees in the opening photo can be stirred. A small WebGL layer sits over the photo and
// redraws only the inside of each cup, twisting and rippling the real latte art. No library needed.
import photo from './img/two-coffees.webp?inline'

const PHOTO = { w: 1200, h: 1600 }
// Where the coffee is in the photo: centre and radius, as a share of the photo's width and height.
const CUPS = [{ x: 0.66, y: 0.328, r: 0.143 }, { x: 0.3115, y: 0.673, r: 0.176 }]
const FOCUS = [0.5, 0.4] // same as object-position in style.css

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; v.y = 1.-v.y; gl_Position = vec4(p,0.,1.); }`
const FRAG = `precision highp float;
varying vec2 v; uniform sampler2D map; uniform vec2 size, off; uniform float t;
uniform vec3 cup[2]; uniform vec4 stir[2], drop[2]; // stir: touch x, touch y, twist, ripple. drop: where it landed, ring size, strength
void main(){
  vec4 c = vec4(0.);
  for (int i = 0; i < 2; i++) {
    vec2 px = v*size - off;                       // position on the photo, in its widths
    vec2 p = (px - cup[i].xy) / cup[i].z;
    float r = length(p);
    if (r < 1.) {
      float hold = 1. - smoothstep(.55, .97, r);  // the edge of the coffee stays put
      float a = stir[i].z * pow(1.-r, 1.2) ;
      vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
      q += .014 * hold * vec2(sin(p.y*6.+t*.9), cos(p.x*5.+t*.7));
      vec2 m = p - stir[i].xy; float d = length(m);
      float wave = sin(d*24. - t*9.) * exp(-d*2.6) * stir[i].w * hold;
      q += normalize(m + 1e-4) * wave * .05;
      vec2 n = p - drop[i].xy; float age = drop[i].z - length(n); // how long ago the ring passed this spot
      float ring = age > 0. ? sin(age*19.) * exp(-age*4.5) * drop[i].w * hold : 0.;
      q += normalize(n + 1e-4) * ring * .085;
      wave += ring * 1.5;
      vec2 uv = (q*cup[i].z + cup[i].xy) * vec2(1., ${(PHOTO.w / PHOTO.h).toFixed(5)});
      vec3 col = texture2D(map, uv).rgb + wave * .09;
      float alpha = 1. - smoothstep(.9, .99, r);
      c = vec4(col*alpha, alpha);
    }
  }
  gl_FragColor = c;
}`

export async function initCoffee(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' })
  if (!gl) return
  const img = new Image()
  img.src = photo
  await img.decode()

  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.warn('Coffee effect unavailable', gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.bindAttribLocation(prog, 0, 'p')
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  const u = (n) => gl.getUniformLocation(prog, n)
  const loc = { size: u('size'), off: u('off'), t: u('t'), stir: u('stir'), drop: u('drop') }

  // Everything is measured in photo widths, so the cups line up however the photo is cropped.
  const ratio = PHOTO.h / PHOTO.w
  const cups = CUPS.map((c) => ({ x: c.x, y: c.y * ratio, r: c.r, tx: 0, ty: 0, twist: 0, spin: 0, wave: 0, dx: 0, dy: 0, ring: 9 }))
  const drip = (c, x, y) => { c.dx = x; c.dy = y; c.ring = 0 } // a drop lands and one ring travels out from it
  gl.uniform3fv(u('cup'), cups.flatMap((c) => [c.x, c.y, c.r]))
  let size = [1, 1], off = [0, 0]
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio, 2), shown = Math.max(w, h / ratio) // width of the whole photo on screen
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    gl.viewport(0, 0, canvas.width, canvas.height)
    size = [w / shown, h / shown]
    off = [(size[0] - 1) * FOCUS[0], (size[1] - ratio) * FOCUS[1]]
    gl.uniform2fv(loc.size, size)
    gl.uniform2fv(loc.off, off)
  }
  new ResizeObserver(fit).observe(canvas)
  fit()

  let last
  canvas.parentElement.addEventListener('pointermove', touch, { passive: true })
  canvas.parentElement.addEventListener('pointerdown', (e) => { last = null; touch(e, 1) }, { passive: true })
  function touch(e, tap) {
    const b = canvas.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * size[0] - off[0], y = ((e.clientY - b.top) / b.height) * size[1] - off[1]
    for (const c of cups) {
      const px = (x - c.x) / c.r, py = (y - c.y) / c.r
      if (Math.hypot(px, py) > 1) continue
      c.tx = px
      c.ty = py
      if (tap === 1) { drip(c, px, py); c.spin += 2 }
      else if (last) {
        const dx = (x - last.x) / c.r, dy = (y - last.y) / c.r
        c.spin += (px * dy - py * dx) * -9 // going round the cup stirs it that way
        c.wave = Math.min(1, c.wave + Math.hypot(dx, dy) * 1.4)
      }
    }
    last = { x, y }
  }

  let on = false, raf = 0, then = 0
  const loop = (ms) => {
    if (!on) return
    raf = requestAnimationFrame(loop)
    if (document.documentElement.classList.contains('covered')) return // the next section is over it
    const dt = Math.min(0.05, (ms - then) / 1000)
    then = ms
    for (const c of cups) {
      c.twist += c.spin * dt
      c.spin += (-c.twist * 2.2 - c.spin * 1.5) * dt // milk slowly settles back into the pattern
      c.wave *= Math.exp(-1.5 * dt)
      if (c.ring < 9) c.ring += dt * 1.5
    }
    gl.uniform4fv(loc.stir, cups.flatMap((c) => [c.tx, c.ty, c.twist, c.wave]))
    gl.uniform4fv(loc.drop, cups.flatMap((c) => [c.dx, c.dy, c.ring, Math.max(0, 1 - c.ring / 2.6)]))
    gl.uniform1f(loc.t, (ms / 1000) % 1000)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === on) return
    on = e.isIntersecting
    cancelAnimationFrame(raf)
    if (on) { then = performance.now(); raf = requestAnimationFrame(loop) }
  }).observe(canvas)
  canvas.addEventListener('webglcontextlost', () => { on = false; canvas.remove() }) // the photo underneath stays

  /** Gives both cups a turn, used once when the page opens. */
  return { stir() { cups.forEach((c, i) => setTimeout(() => { c.spin += 5.5; drip(c, 0, 0) }, i * 260)) } }
}
