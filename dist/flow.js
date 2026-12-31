// Fit a single circuit trace to the headings, including when a translation
// wraps. Layout offsets stay fixed while the headings animate into view.
function topOf(element) {
  let top = 0
  for (let el = element; el; el = el.offsetParent) top += el.offsetTop
  return top
}

export function connectSections() {
  const root = document.documentElement
  const cue = document.querySelector('.scroll')
  const intro = document.querySelector('#home')
  const footer = document.querySelector('#contact')
  const titles = [...document.querySelectorAll('.section-heading')]
  const create = (name, className, parent) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name)
    element.classList.add(className)
    parent.append(element)
    return element
  }
  const svg = create('svg', 'signal-path', document.body)
  svg.setAttribute('aria-hidden', 'true')
  const trace = create('path', 'trace', svg)
  const current = create('path', 'current', svg)
  const front = create('path', 'front', svg)
  const beam = create('circle', 'beam', svg)
  beam.setAttribute('r', 3)
  const nodes = titles.map(() => {
    const node = create('g', 'node', svg)
    create('circle', 'via', node)
    create('circle', 'lit', node)
    return node
  })
  let stops, length, frame
  function layout() {
    const edge = titles[0].getBoundingClientRect().left
    const narrow = edge < 40
    const x = Math.round(edge - Math.min(52, edge * 0.64)) + 0.5
    const bend = narrow ? 0 : Math.min(15, Math.round(edge * 0.2))
    const marker = cue.getBoundingClientRect()
    const start = marker.width ? topOf(cue) + cue.offsetHeight + 10 : topOf(intro) + intro.offsetHeight + 4
    const center = marker.left + marker.width / 2
    const row = topOf(intro) + intro.offsetHeight - start + 16
    let path = marker.width
      ? `M${center} 0 V${row - 16} l-16 16 H${x + 28} l-28 28`
      : `M${x + 58} 0 h-44 l-14 14`
    svg.style.top = start + 'px'
    svg.setAttribute('width', root.clientWidth)
    const bottom = Math.max(1, topOf(footer) + footer.offsetHeight - innerHeight)
    stops = [{ scroll: 0, distance: 0 }]
    titles.forEach((title, i) => {
      const y = topOf(title) + title.offsetHeight / 2 - start
      const last = i === titles.length - 1
      if (bend) path += ` V${y - 12 - bend} l${bend} ${bend}`
      path += ` V${y}`
      trace.setAttribute('d', path)
      const distance = trace.getTotalLength()
      const scroll = Math.min(bottom, Math.max(0, start + y - innerHeight * 0.55))
      stops.push({ scroll: last ? bottom : scroll, distance })
      nodes[i].setAttribute('transform', `translate(${x + bend} ${y})`)
      nodes[i].firstChild.setAttribute('r', narrow ? 3 : 5)
      nodes[i].lastChild.setAttribute('r', narrow ? 1.2 : 2.1)
      if (last) svg.setAttribute('height', y + 10)
      else if (bend) path += ` v12 l${-bend} ${bend}`
    })
    length = stops.at(-1).distance
    for (const line of [current, front]) line.setAttribute('d', path)
    paint()
  }

  function paint() {
    frame = 0
    const still = root.dataset.motion === 'off'
    const y = Math.max(0, scrollY)
    let distance = length
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1],
        b = stops[i]
      if (y >= b.scroll - 1) continue
      distance = a.distance + ((b.distance - a.distance) * (y - a.scroll)) / (b.scroll - a.scroll)
      break
    }
    current.setAttribute('stroke-dasharray', `${still ? length : distance} ${length + 1}`)
    const head = Math.min(distance, 64)
    front.setAttribute('stroke-dasharray', `${head} ${length + 1}`)
    front.setAttribute('stroke-dashoffset', head - distance)
    const point = trace.getPointAtLength(distance)
    beam.setAttribute('cx', point.x)
    beam.setAttribute('cy', point.y)
    nodes.forEach((node, i) => {
      const passed = still || distance >= stops[i + 1].distance - 1
      node.classList.toggle('passed', passed)
    })
  }
  const resize = new ResizeObserver(layout)
  for (const el of document.querySelectorAll('#home,#projects,#experience,#contact')) resize.observe(el)
  window.addEventListener('resize', layout)
  window.addEventListener('settings', layout)
  window.addEventListener(
    'scroll',
    () => {
      if (!frame && root.dataset.motion !== 'off') frame = requestAnimationFrame(paint)
    },
    { passive: true },
  )
  layout()
}
