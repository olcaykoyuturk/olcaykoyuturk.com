// The simulation writes into the same interleaved span we upload to WebGL.
// No per-particle objects, per-point WASM calls or texture downloads.
export function createField(T, scene, renderer, accent, lab) {
  const count = matchMedia('(max-width: 740px)').matches ? 1200 : 2304
  const length = count * 12,
    bytes = length * 4
  const ptr = lab.blood_alloc(bytes, 16) >>> 0
  if (!ptr) return null
  let data = new Float32Array(lab.memory.buffer, ptr, length)
  data.fill(0)
  let seed = 421
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < length; i += 12) for (let j = 8; j < 12; j++) data[i + j] = random()
  const geometry = new T.BufferGeometry()
  const buffer = new T.InterleavedBuffer(data, 12).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 4, 0))
  const size = { value: 1 },
    reveal = { value: 0 }
  const shader = new T.RawShaderMaterial({
    uniforms: { size, reveal, tint: { value: accent } },
    depthTest: true,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    vertexShader: `
      precision highp float;
      attribute vec4 position;
      uniform float size, reveal;
      varying float energy;
      varying float hot;
      void main(){
        vec2 pos=position.xy*vec2(2.,-2.34);
        gl_Position=vec4(pos,.996,1.);
        gl_PointSize=position.z*size;
        float edge=1.-smoothstep(.80,1.,max(abs(pos.x),abs(pos.y)));
        // Keep a faint layer at foot level. The orbit only appears on input.
        float floorFade = smoothstep(.08,.22,position.y);
        energy=position.w*edge*(.31*floorFade+.72*reveal);
        hot=smoothstep(1.75,2.98,position.z);
      }`,
    fragmentShader: `
      precision mediump float;
      uniform vec3 tint;
      varying float energy;
      varying float hot;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        float core=exp(-39.*d);
        float aura=exp(-5.*d);
        float a=(core+.093*aura)*energy;
        vec3 color=mix(sqrt(tint),vec3(.86,.97,1.),hot*core*.84);
        gl_FragColor=vec4(color*a,a*.83);
      }`,
  })
  const cloud = new T.Points(geometry, shader)
  cloud.frustumCulled = false
  cloud.renderOrder = -4
  scene.add(cloud)
  return {
    draw(t, dt, index, path, other, r, mouseX, mouseY, shock) {
      const p = path ?? other?.motion
      const wind = p ? Math.max(-1, Math.min(1, (p.entering ? -1 : 1) * p.travel * 0.94)) : 0
      const gait = path?.phase
      const strike = gait != null ? Math.cos(gait) ** 6 : 0
      lab.plasma(
        ptr,
        length,
        t,
        Math.min(0.047, dt),
        mouseX,
        mouseY,
        index,
        (path?.travel ?? 0) / 4.48,
        other ? other.motion.travel / 4.48 : 3,
        wind,
        strike,
        r.hold,
        shock,
        r.combo * r.beat,
      )
      if (data.buffer !== lab.memory.buffer) {
        data = new Float32Array(lab.memory.buffer, ptr, length)
        buffer.array = data
      }
      const target = Math.max(r.hold, r.combo * r.beat, shock * 0.45)
      reveal.value += (target - reveal.value) * (dt > 0 ? 1 - Math.exp(-dt * 8) : 1)
      size.value = Math.max(2.25, renderer.domElement.width / 237)
      buffer.needsUpdate = true
    },
    dispose() {
      scene.remove(cloud)
      shader.dispose()
      geometry.dispose()
      lab.blood_free(ptr, bytes)
    },
  }
}
