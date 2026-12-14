import { useEffect, useRef, useState } from 'react'

/*
  Fondo de color que fluye despacio con grano fino.
  WebGL con un único fragment shader; si no hay WebGL se queda el degradado CSS
  del contenedor. Con «reducir movimiento» se dibuja un solo fotograma.
  Se pausa cuando no está en pantalla para no gastar batería.
*/

const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_t;
uniform vec3 u_c0, u_c1, u_c2, u_c3;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.6;
  float t = u_t * 0.05;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  float f = fbm(p + 2.0 * q + vec2(t * 0.7, -t * 0.4));
  vec3 col = mix(u_c0, u_c1, smoothstep(0.2, 0.7, f));
  col = mix(col, u_c2, smoothstep(0.45, 0.95, q.x) * 0.85);
  col = mix(col, u_c3, smoothstep(0.55, 1.0, q.y) * 0.7);
  col += (hash(gl_FragCoord.xy + fract(u_t)) - 0.5) * 0.045;
  gl_FragColor = vec4(col, 1.0);
}`

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

export const PALETTE_LIGHT = ['#eef2e8', '#bfd8bf', '#f4cfa6', '#dfe9f0']
export const PALETTE_DARK = ['#151a16', '#24402f', '#4a3424', '#1c2a2e']

function useDark() {
  const get = () => document.documentElement.classList.contains('dark')
  const [d, setD] = useState(get)
  useEffect(() => {
    const mo = new MutationObserver(() => setD(get()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return d
}

export default function Shader({ className = '' }: { className?: string }) {
  const colors = useDark() ? PALETTE_DARK : PALETTE_LIGHT
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false })
    if (!gl) return
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const uRes = gl.getUniformLocation(prog, 'u_res')
    const uT = gl.getUniformLocation(prog, 'u_t')
    colors.forEach((c, i) => gl.uniform3fv(gl.getUniformLocation(prog, 'u_c' + i), hex(c)))

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let visible = true
    const t0 = performance.now() - 20000 // empieza en un punto ya «mezclado»

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr * 0.6))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr * 0.6))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
    }
    const draw = (now: number) => {
      gl.uniform1f(uT, (now - t0) / 1000)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.dataset.ready = '1'
    }
    const loop = (now: number) => {
      draw(now)
      if (visible && !still) raf = requestAnimationFrame(loop)
    }
    const ro = new ResizeObserver(() => {
      resize()
      draw(performance.now())
    })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible && !still) raf = requestAnimationFrame(loop)
    })
    io.observe(canvas)
    resize()
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [colors])

  return (
    <div
      aria-hidden
      className={'overflow-hidden ' + className}
      style={{ background: `radial-gradient(80% 90% at 15% 20%, ${colors[1]} 0%, transparent 60%), radial-gradient(70% 80% at 90% 85%, ${colors[2]} 0%, transparent 60%), ${colors[0]}` }}
    >
      <canvas ref={ref} className="block size-full opacity-0 transition-opacity duration-700 data-[ready]:opacity-100" />
    </div>
  )
}
