// The Blood kernel computes the orbits. The two renderers share the same
// world coordinates and particle buffer, including when WebGL is unavailable.
const vertex = `
attribute vec2 corner;
void main(){gl_Position=vec4(corner,0.,1.);}
`
const field = `
precision highp float;
uniform vec3 origin, weights, cold, warm;
uniform vec4 extra;
uniform vec4 fft;
uniform vec2 axis;
uniform float time, strength;
uniform sampler2D grain;
float noise(vec2 p){return texture2D(grain,p).r;}
float glow(float d,float size){float q=d/size;return 1./(1.+q*q);}
vec3 eclipse(vec2 p,float t){
  float r=length(p), d=r-.73;
  vec2 n=p/max(.01,r);
  float a=atan(p.y,p.x+.00001);
  float x=p.x, y=p.y;
  vec3 col=mix(cold,warm,smoothstep(-.88,.9,-x-.55*y));
  vec3 core=mix(col,vec3(1.),.66);
  float f=.53+.47*sin(3.*a-1.8*t+sin(5.*a+t));
  float ripple=.011*sin(5.*a-2.1*t+64.*d)+.009*cos(3.*a+t);
  float rim=glow(d,.009)+.32*glow(d,.044)+.12*glow(d,.15);
  float shell=glow(d-.059+ripple,.012)*(.09+.14*f)+glow(d-.16+ripple*2.,.003)*.15;
  float lens=smoothstep(-.024,.006,d);
  vec2 band=vec2(d*0.78-t*.035,n.y*.033+t*.018);
  float thread=noise(band)*.56+noise(band*2.42+n*.027)*.44;
  float dust=glow(d,.28)*thread*thread*.72;
  vec3 light=col*(shell+dust+.16*glow(d,.42))*lens;
  light+=mix(col,core,glow(d,.008))*rim*(.6+.68*f)*smoothstep(-.058,-.003,d);
  // A thin inclined disc in front of the shadow and a fainter, occluded far edge.
  float arc=exp(-x*x*.55);
  float front=y+.135*arc+.022*sin(4.*x-t);
  float back=y-.165*arc;
  float depth=min(abs(front),abs(back)+(1.-lens)*1.6);
  float fade=1.-smoothstep(.92,2.54,abs(x));
  float w=.015+.032*abs(x);
  float strand=noise(vec2(x*.017+t*.012,front*1.15+.004*sin(5.*x+t)));
  float film=noise(vec2(x*.044,front*2.9+t*.015));
  float filaments=.14+.66*strand*strand+.62*film*film;
  vec3 flare=mix(col,vec3(1.,.91,.76),.47*glow(front,.046));
  light+=fade*flare*(glow(front,w*.2)*.7+filaments*(glow(depth,w)*1.14+.33*glow(depth,.16)));
  light+=col*fade*glow(y,.24)*.22;
  float edge=length(vec2(abs(x)-.76,front));
  light+=mix(col,core,.4)*glow(edge,.072)*.77;
  return light;
}
vec3 fiber(float r,float depth,float braid,float t){
  float d=r-.86-.39*sin(depth);
  float e=.092*sin(braid)+.025*cos(2.*depth-t);
  float shine=.58+.42*cos(depth);
  vec3 color=mix(cold,warm,shine);
  float wires=glow(d-e,.006)+.68*glow(d+.077*cos(braid),.004);
  float silk=noise(vec2(d*.83+t*.009,cos(depth)*.018));
  return color*(.37+.63*shine)*(.33*wires+.43*glow(d-e,.044)*silk+.17*glow(d,.19));
}
vec3 nebula(vec2 p,float t){
  float r=length(p),a=atan(p.y,p.x+.00001);
  vec2 q=vec2(cos(a+r*2.2-t),sin(a+r*2.2-t))*r;
  float layer=noise(q*.023+vec2(t*.001,.2))*.53+noise(q*.06)*.31+noise(.145*q)*.16;
  vec3 color=mix(cold,warm,.5+.5*sin(a*2.+r*3.));
  return color*max(0.,layer-.34)*(.13+.11*glow(r-1.,.9));
}
vec3 aurora(vec2 p,float t){
  // Tall striations follow the folded lower edge of the curtain.
  vec3 result=vec3(0.);
  for(int i=0;i<3;i++){
    float j=float(i),x=p.x-.18*(p.y+.27)+.43*j;
    float fold=.26*sin(x*2.702+t)+.13*sin(x*5.466-1.42*t);
    float base= -.38+fold+.09*sin(x*11.435+t)+.22*j;
    float y=p.y-base;
    float grain=.53*noise(vec2(x*.068+t*.011,j*.14))+.47*noise(vec2(x*.58-t*.025,y*.004));
    float silk=exp(-max(0.,y)*(2.65+.6*sin(x*3.+t)))*smoothstep(-.06,.14,y);
    vec3 tint=mix(cold,warm,smoothstep(-.06,.94,y+fold*.64+.13*j));
    float rays=silk*(.22+1.56*grain*grain)+glow(y,.036)*.27*grain;
    result+=tint*rays*(1.-j*.32);
  }
  return result*(1.-smoothstep(.7,2.18,abs(p.x)))*.85;
}
vec3 ocean(vec2 p,float t){
  // Low rolling swells catch the reflection in broken horizontal bands.
  vec2 moon=p-vec2(0.,.52);
  float r=length(moon);
  vec3 gold=mix(warm,vec3(1.,.93,.82),.48);
  vec3 result=warm*(glow(r,.44)*.37+glow(r-.318,.035)*.22);
  result+=gold*(1.-smoothstep(.30,.32,r))*(.79+.13*sin(p.y*8.));
  result+=warm*glow(p.y-.17,.105)*glow(p.x,.66)*.36;
  for(int i=0;i<12;i++){
    float row=float(i)/12.;
    float phase=3.519*p.x-t*1.46+row*4.147;
    float swell=.17*sin(phase)+.085*sin(phase*1.86+.92*t-row*6.283);
    float h=p.y+.05+row*row*1.17-swell-.035*sin(p.x*12.566+row*18.85+t);
    float ripple=noise(vec2(p.x*.08-t*.012,h*.98+row));
    float reflection=glow(p.x+ripple*.20-.10,.1+.18*row);
    vec3 tint=mix(cold,gold,reflection);
    result+=tint*(glow(h,.006)*.5+glow(h,.062)*.16)*(.32+ripple)*(.88-row*.56);
  }
  float mask=glow(p.x,.24)*glow(p.y+.32,.56)*(1.-smoothstep(-.17,.04,p.y));
  result+=gold*mask*pow(noise(vec2(p.x*.12,p.y*.87+t*.036)),3.)*1.9;
  return result*(1.-smoothstep(1.1,2.35,abs(p.x)));
}
vec3 blossom(vec2 p,float t){
  float r=length(p),a=atan(p.y,p.x+.00001);
  vec3 result=vec3(0.);
  for(int i=0;i<3;i++){
    float j=float(i), size=1.-.245*j;
    float phase=a*8.-t*2.3+j*2.702;
    float wave=.51+.46*sin(phase);
    float radius=size*(.28+wave*(1.02+.11*sin(t*1.32)));
    float d=r-radius;
    float lines=.5+.5*cos(116.*d+2.7*sin(phase+.7*t));
    float silk=glow(d,.144)*(.28+.38*lines);
    vec3 tint=mix(cold,warm,clamp(1.18-r,0.,1.));
    result+=tint*(glow(d,.011)*.8+silk*.53+glow(d+.061,.007)*.23);
  }
  float streak=pow(abs(cos(a*8.+t)),16.)*.28;
  return result+warm*glow(r,.19)*(.73+streak)+vec3(1.,.91,.73)*glow(r,.055);
}
vec3 nova(vec2 p,float t){
  float r=length(p),a=atan(p.y,p.x+.00001);
  vec2 n=p/max(.001,r);
  float rays=.26*sin(a*17.+1.83*t)+.18*sin(a*6.-t);
  float plasma=noise(p*.12+vec2(t*.012,.1));
  float cells=noise(p*.032+plasma*.008-t*.004);
  float flicker=noise(n*.13+vec2(t*.005,r*.011));
  float d=r-.68;
  vec3 body=mix(cold,warm,smoothstep(.22,.94,cells+.3*plasma));
  vec3 surface=body*(.35+.6*cells+.35*plasma)*(.6+.4*r);
  vec3 corona=mix(cold,warm,flicker)*(.45+flicker)*glow(d,.32+rays*.47);
  vec3 result=mix(surface,corona,smoothstep(-.016,.016,d));
  return result+warm*(.44*glow(d,.06)+.43*glow(d-.03*plasma,.012))+
    vec3(1.,.94,.76)*(.63*glow(d,.014)+.26*glow(p.y,.008)*glow(abs(p.x)-.65,.44));
}
vec3 frequency(vec2 p,float t){
  p.y/=.82;
  float r=length(p),a=atan(p.y,p.x+.00001);
  float depth=.5+.5*sin(a+1.696+t*.3);
  float base=.88+fft.y*.19+(.11+.1*fft.z)*sin(3.*a-2.*t);
  float phase=5.*a+t*1.4;
  vec3 col=vec3(0.);
  for(int i=0;i<6;i++){
    float v=float(i)/6.;
    float d=r-base-(.085+.12*v)*sin(phase+v*2.325);
    float strands=.44+.56*cos(260.*d+sin(phase*2.+v)*2.);
    float silk=glow(d,.05)*(.13+.24*strands)+glow(d,.006)*.7;
    vec3 ink=mix(cold,warm,clamp(.86*depth+.24*v,0.,1.));
    col+=ink*(silk+glow(d,.23)*.079)*(.5+.5*depth);
  }
  float arc=glow(r-.59-fft.y*.18,.004);
  float spokes=pow(.5+.5*cos(104.*a+.5*t),14.);
  float rays=glow(r-base-.35,.22)*spokes*(.05+fft.w*.39);
  col+=mix(warm,cold,depth)*(rays+.21*arc+.13*glow(r-.45,.4));
  return col+mix(warm,vec3(1.),.52)*glow(r,.085+.08*fft.y)*.69;
}
void main(){
  vec2 p=(gl_FragCoord.xy-origin.xy)/origin.z;
  p=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
  float r=length(p);
  float t=time*.19;
  vec3 col=nebula(p,t)*(.16+.84*smoothstep(.71,.91,r)*weights.x+weights.y+weights.z);
  if(weights.x>.001) col+=weights.x*eclipse(p,t);
  if(weights.y>.001){
    vec2 q=p/vec2(1.,.81);
    float s=length(q),a=atan(q.y,q.x+.00001);
    float phase=a*3.+s*5.55-.53-2.10*t;
    float g=cos(phase);
    float mist=noise(vec2(s*.24,a*.012+t*.01));
    float ray=glow(1.-g,.14+.46*s)*glow(s,.79);
    float lace=glow(1.-cos(phase+.23*sin(11.*s-t)),.008)*glow(s,.76);
    col+=weights.y*(cold*lace*.31+mix(warm,cold,smoothstep(.07,1.45,s))*(.18+mist*.33)*ray+
       warm*glow(s,.25)*.31+vec3(1.,.89,.8)*glow(s,.059)+cold*glow(q.y,.004)*glow(q.x,.39)*.52);
  }
  if(weights.z>.001){
    float a=atan(p.y,p.x+.00001);
    float k=1.5*a-1.2097*t;
    float twist=4.5*a-2.153*t;
    col+=weights.z*(fiber(r,k,twist,t)+fiber(r,k+3.141593,twist+3.141593,t));
  }
  float phase=time*.194779;
  if(extra.x>.001) col+=aurora(p,phase)*extra.x;
  if(extra.y>.001) col+=ocean(p,phase)*extra.y;
  if(extra.z>.001) col+=blossom(p,phase)*extra.z;
  if(extra.w>.001) col+=nova(p,phase)*extra.w;
  if(fft.x>.001) col+=frequency(p,phase)*fft.x;
  col*=strength*(1.-smoothstep(2.2,3.6,r));
  gl_FragColor=vec4(col,1.);
}
`
const dots = `
precision highp float;
attribute vec4 point;
attribute float seed;
uniform vec3 origin,cold,warm;
uniform vec2 screen;
uniform float ratio, brightness;
varying vec3 hue;
varying float intensity;
void main(){
 vec2 pos=origin.xy+point.xy*origin.z;
 gl_Position=vec4(pos/screen*2.-1.,0.,1.);
 float shine=seed*seed*seed*seed;
 gl_PointSize=ratio*(3.1+shine*5.8);
 hue=mix(cold,warm,point.w);
 intensity=point.z*brightness*(1.-smoothstep(1.58,2.34,length(point.xy)));
}
`
const light = `
precision mediump float;
uniform float style;
varying vec3 hue;
varying float intensity;
void main(){
 vec2 v=gl_PointCoord*2.-1.;
 float r=dot(v,v);
 if(style>3.5) r=v.x*v.x*1.6+v.y*v.y*.2;
 else if(style>2.5) r=pow(abs(v.x)+abs(v.y),2.)*.7;
 else if(style>1.5) r*=.72;
 else if(style>.5) r=min(r, min(v.x*v.x,v.y*v.y)*3.+.16*r);
 float core=exp(-20.*r);
 vec3 c=mix(hue,vec3(.97,.99,1.),.26*core);
 gl_FragColor=vec4(c*intensity*(core+.12*exp(-4.6*r)),1.);
}
`

function gpu(canvas, random) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    preserveDrawingBuffer: false,
  })
  if (!gl) return null
  function shader(type, src) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    return s
  }
  function program(v, f) {
    const p = gl.createProgram()
    gl.attachShader(p, shader(gl.VERTEX_SHADER, v))
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    const attributes = {},
      uniforms = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
      const name = gl.getActiveAttrib(p, i).name
      attributes[name] = gl.getAttribLocation(p, name)
    }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name
      uniforms[name] = gl.getUniformLocation(p, name)
    }
    return { p, attributes, uniforms }
  }
  const sky = program(vertex, field),
    stars = program(dots, light)
  const quad = gl.createBuffer(),
    cloud = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  const pixels = Uint8Array.from({ length: 256 * 256 }, () => Math.floor(random() * 256))
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  function attr(index, n, stride = 0, offset = 0) {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, n, gl.FLOAT, false, stride, offset)
  }
  return (data, s) => {
    const w = canvas.width,
      h = canvas.height
    const ox = s.x * s.dpr,
      oy = h - s.y * s.dpr,
      r = s.scale * s.dpr
    function use(prog) {
      gl.useProgram(prog.p)
      const u = prog.uniforms
      gl.uniform3f(u.origin, ox, oy, r)
      gl.uniform3fv(u.cold, s.cold)
      gl.uniform3fv(u.warm, s.warm)
      return u
    }
    gl.viewport(0, 0, w, h)
    gl.disable(gl.BLEND)
    const a = use(sky)
    gl.uniform1f(a.time, s.time)
    gl.uniform3fv(a.weights, s.weights.slice(0, 3))
    gl.uniform4f(a.extra, s.weights[3], s.weights[4], s.weights[5], s.weights[7])
    gl.uniform4f(a.fft, s.weights[6], ...s.bands)
    gl.uniform2f(a.axis, Math.cos(s.angle), Math.sin(s.angle))
    gl.uniform1f(a.strength, s.strength)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    attr(sky.attributes.corner, 2)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disableVertexAttribArray(sky.attributes.corner)
    const u = use(stars)
    gl.uniform2f(u.screen, w, h)
    gl.uniform1f(u.ratio, s.dpr * Math.min(1.45, Math.max(0.72, s.scale / 260)))
    gl.uniform1f(u.brightness, s.brightness * [1, 0.66, 0.78, 1, 0.69][s.style])
    gl.uniform1f(u.style, s.style)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
    attr(stars.attributes.point, 4, 40)
    attr(stars.attributes.seed, 1, 40, 28)
    gl.drawArrays(gl.POINTS, 0, data.length / 10)
    gl.disableVertexAttribArray(stars.attributes.point)
    gl.disableVertexAttribArray(stars.attributes.seed)
  }
}
const rgb = (c) => 'rgb(' + c.map((x) => Math.round(x * 255)).join(',') + ')'
function flat(canvas) {
  const c = canvas.getContext('2d')
  return (data, s) => {
    const r = s.scale
    c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.fillStyle = 'black'
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.translate(s.x, s.y)
    c.globalCompositeOperation = 'lighter'
    c.save()
    c.rotate(-s.angle)
    const gradient = c.createLinearGradient(-r, 0, r, 0)
    gradient.addColorStop(0, rgb(s.warm))
    gradient.addColorStop(1, rgb(s.cold))
    c.strokeStyle = gradient
    for (const [width, alpha] of [
      [0.29, 0.065],
      [0.095, 0.14],
      [0.024, 0.28],
      [0.006, 0.85],
    ]) {
      c.globalAlpha = alpha * s.weights[0] * s.strength
      c.lineWidth = width * r
      c.beginPath()
      c.arc(0, 0, 0.737 * r, 0, Math.PI * 2)
      c.stroke()
      c.beginPath()
      c.ellipse(0, 0, r * 1.62, 0.144 * r, 0, 0, Math.PI)
      c.stroke()
    }
    c.restore()
    for (const [idx, x, y, radius] of [
      [4, 0.0, -0.52, 0.31],
      [5, 0, 0, 0.16],
      [7, 0, 0, 0.67],
    ]) {
      if (s.weights[idx] < 0.001) continue
      c.globalAlpha = s.weights[idx] * s.strength
      const disk = c.createRadialGradient(r * x, r * y, 0, r * x, r * y, r * radius * 1.6)
      disk.addColorStop(0, rgb(s.warm))
      disk.addColorStop(0.6, idx === 7 ? rgb(s.cold) : rgb(s.warm))
      disk.addColorStop(1, 'transparent')
      c.fillStyle = disk
      c.fillRect(-r, -1.65 * r, 2 * r, 3 * r)
    }
    const palette = Array.from({ length: 12 }, (_, i) =>
      rgb(s.cold.map((x, j) => x + ((s.warm[j] - x) * i) / 11)),
    )
    for (let i = 0; i < data.length; i += 10) {
      const size = 0.75 + data[i + 7] ** 5 * 1.9
      c.globalAlpha = Math.min(1, data[i + 2] * s.brightness * 1.42)
      c.fillStyle = palette[Math.round(data[i + 3] * 11)]
      c.fillRect(r * data[i], -r * data[i + 1], size, size * (s.style === 4 ? 2.4 : 1))
    }
  }
}

export function createCosmos(canvas, lab) {
  let seed = 4271
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let render
  try {
    render = gpu(canvas, random)
  } catch {}
  const hardware = !!render
  if (!render) {
    const panel = canvas.cloneNode()
    canvas.replaceWith(panel)
    canvas = panel
    render = flat(canvas)
  }
  canvas.dataset.renderer = hardware ? 'gl' : '2d'
  const count = hardware ? (innerWidth < 750 ? 13600 : 25500) : 6800
  const ptr = lab.blood_alloc(count * 40, 16) >>> 0
  const points = new Float32Array(lab.memory.buffer, ptr, count * 10)
  const pen = document.createElement('canvas').getContext('2d')
  const logo = new Path2D(document.querySelector('.mark path').getAttribute('d'))
  logo.rect(80, 17, 23, 6)
  logo.rect(88.5, 8.5, 6, 23)
  for (let i = 0; i < points.length; i += 10) {
    for (let j = 4; j < 8; j++) points[i + j] = random()
    let x, y
    do {
      x = random() * 103
      y = random() * 40
    } while (!pen.isPointInPath(logo, x, y, 'evenodd') && !(x > 88.5 && x < 94.5 && y > 17 && y < 23))
    points[i + 8] = (x - 51.5) * 0.023
    points[i + 9] = (20 - y) * 0.023
  }
  const dust = Array.from({ length: Math.min(1500, innerWidth) }, () => [
    random(),
    random(),
    random(),
    random(),
  ])
  return {
    resize(w, h, dpr) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    },
    draw(s, c) {
      const [a] = s.weights
      lab.resonance(
        ptr,
        points.length,
        s.time,
        ...s.weights.slice(0, 6),
        s.weights[7],
        s.stamp,
        s.mx,
        s.my,
        s.push,
        s.recoil,
        s.angle / (Math.PI * 2),
        s.weights[6],
        ...s.bands,
      )
      render(points, s)
      c.save()
      c.globalCompositeOperation = 'lighter'
      for (const [u, v, k, z] of dust) {
        const x = u * s.w + (k - 0.5) * 18 * Math.sin(z * 7 + s.time * 0.22)
        const y = v * s.h + Math.cos(k * 4 + s.time * 0.2) * 13
        const r2 = ((x - s.x) ** 2 + (y - s.y) ** 2) / (s.scale * s.scale)
        if (r2 < 0.53 && a > 0.5) continue
        const spark = z ** 10
        c.globalAlpha = (0.12 + 0.66 * spark) * (0.72 + 0.28 * Math.cos(6 * u + s.time * (0.25 + v * 0.54)))
        c.fillStyle = z > 0.72 ? '#bbecff' : '#b2c9de'
        c.fillRect(x, y, 0.85 + spark, 0.85 + spark)
        if (spark > 0.95) {
          c.globalAlpha *= 0.32
          c.fillRect(x - 3, y, 8, 1)
          c.fillRect(x, y - 3, 1, 8)
        }
      }
      c.restore()
    },
  }
}
