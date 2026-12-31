const $ = (q) => document.querySelector(q)
function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('ok.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function put(key, value) {
  try {
    localStorage.setItem('ok.' + key, JSON.stringify(value))
  } catch {}
}
function day() {
  const d = new Date()
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}
export function retreat({ titles, tr, choose, enter, leave, scene, count, paint }) {
  const dialog = $('#plus-panel'),
    body = $('#panel-body'),
    clock = $('#zen-clock'),
    done = $('#zen-done')
  const progress = get('progress', {})
  const favorites = new Set(
    get('favorites', []).filter((i) => Number.isInteger(i) && i >= 0 && i < titles.length),
  )
  const daily = [
    ['hits', 5, tr('5 isabet topla', 'Land 5 hits')],
    ['perfect', 2, tr('2 tam isabet yap', 'Get 2 perfect hits')],
    ['longest', 4, tr('4 kez üst üste tuttur', 'Land 4 in a row')],
    ['hits', 9, tr('9 isabet topla', 'Land 9 hits')],
  ]
  const looks = [
    [tr('Orijinal', 'Original'), '#50f3cf', '#ffad77', ''],
    [tr('Buz kristali', 'Frost'), '#94eeff', '#5765ff', 'daily'],
    [tr('Gün batımı', 'Afterglow'), '#ff6445', '#ffce85', 'sweep'],
    [tr('Prizma', 'Prism'), '#ff91fe', '#93fff5', 'flawless'],
    [tr('Fosfor izi', 'Afterimage'), '#b5ff57', '#3affac', 'signal'],
  ]
  const badges = [
    ['first', tr('İlk tur', 'First run'), tr('Sekiz atışı tamamla', 'Finish eight shots')],
    [
      'daily',
      tr('Günün görevi', 'Daily challenge'),
      tr('Bir günlük görevi tamamla', 'Complete one daily goal'),
    ],
    ['sweep', tr('Sekizde sekiz', 'Clean sweep'), tr('Aynı turda sekiz isabet', 'Eight hits in one run')],
    [
      'flawless',
      tr('Kusursuz', 'Flawless'),
      tr('Sekiz tam isabet · her biri ±30 ms', 'Eight perfect hits within ±30 ms each'),
    ],
    [
      'signal',
      tr('Gizli sinyal', 'Hidden signal'),
      tr(
        'Alt + K veya logoya basılı tut. Konsolda trace yaz.',
        'Alt + K or hold the logo. Type trace in the console.',
      ),
    ],
  ]
  let minutes = 10,
    session = null
  function today() {
    if (progress.day !== day()) {
      progress.day = day()
      progress.value = 0
      progress.complete = false
    }
    return daily[day() % daily.length]
  }
  function finish(round) {
    const [key, goal] = today()
    const unlocked = []
    const award = (id) => {
      if (!progress[id]) {
        progress[id] = true
        unlocked.push(id)
      }
    }
    award('first')
    progress.value = Math.min(
      goal,
      key === 'longest' ? Math.max(round.longest, progress.value) : progress.value + round[key],
    )
    if (!progress.complete && progress.value >= goal) {
      progress.complete = true
      progress.days = (progress.days || 0) + 1
      award('daily')
      if (!unlocked.includes('daily')) unlocked.push('daily')
    }
    if (round.hits === 8) award('sweep')
    if (round.perfect === 8) award('flawless')
    put('progress', progress)
    const reward = unlocked.at(-1)
    const caption = reward ? badges.find((b) => b[0] === reward)[1] + ' ✓' : null
    $('#goals-open').classList.toggle('won', !!reward)
    return caption
  }
  function show(title) {
    body.replaceChildren()
    $('#panel-title').textContent = title
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  $('#panel-close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    const r = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      dialog.close()
  }
  function add(parent, type, text, cls) {
    const el = document.createElement(type)
    el.className = cls || ''
    el.textContent = text || ''
    parent.append(el)
    return el
  }
  function press(el, state) {
    el.setAttribute('aria-pressed', String(state))
  }
  const available = () => [...favorites].filter((i) => i < count())
  function scenes(zen) {
    show(zen ? tr('Zen modu', 'Zen mode') : tr('Sahneler', 'Scenes'))
    if (zen) {
      const options = add(body, 'div', '', 'lengths')
      for (const value of [5, 10, 15, 30]) {
        const b = add(options, 'button', value + tr(' dk', ' min'))
        press(b, value === minutes)
        b.onclick = () => {
          minutes = value
          for (const item of options.children) press(item, item === b)
        }
      }
    }
    const note = add(body, 'p', '', 'menu-note')
    const explain = () =>
      (note.textContent = zen
        ? available().length
          ? tr('Yıldızlı sahneler sırayla oynar.', 'Starred scenes play in order.')
          : tr(
              'Tüm sahneler oynar. Seçim yapmak için yıldızla.',
              'All scenes play. Star a scene to narrow the selection.',
            )
        : tr('Bir sahne seç veya Zen için yıldızla.', 'Choose a scene or star it for Zen.'))
    explain()
    const list = add(body, 'div', '', 'scene-list')
    const hues = ['#4ff2d1', '#8bb1ff', '#938cff', '#63ffaf', '#ffb363', '#fa7cac', '#c89aff', '#ff8e33']
    titles.forEach((name, i) => {
      const row = add(list, 'div', '', 'scene-row')
      row.style.setProperty('--hue', hues[i])
      const select = add(row, 'button', name, 'scene-pick')
      select.disabled = i >= count()
      if (select.disabled) {
        select.textContent += ' · ' + tr('3’lü seri', '3 in a row')
        return
      }
      press(select, scene() === i)
      const star = add(row, 'button', '', 'star')
      star.setAttribute('aria-label', name + ' ' + tr('favori', 'favourite'))
      const sync = () => {
        press(star, favorites.has(i))
        star.textContent = favorites.has(i) ? '★' : '☆'
      }
      sync()
      star.onclick = () => {
        if (favorites.has(i)) favorites.delete(i)
        else favorites.add(i)
        put('favorites', [...favorites])
        sync()
        explain()
      }
      select.onclick = () => {
        if (zen) {
          star.click()
          return
        }
        dialog.close()
        choose(i - scene())
      }
    })
    if (zen) {
      add(
        body,
        'p',
        tr(
          '4 saniye genişler, 6 saniye daralır. Son 12 saniyede ses ve görüntü yavaşça söner.',
          'The scene expands for 4 seconds and contracts for 6. Sound and light fade over the last 12 seconds.',
        ),
        'menu-note',
      )
      add(body, 'button', tr('Seansı başlat', 'Begin session'), 'button solid begin').onclick = () => {
        dialog.close()
        const selected = available()
        const start = selected.length && !selected.includes(scene()) ? selected[0] : scene()
        session = { duration: minutes * 60, elapsed: 0, last: performance.now() }
        clock.hidden = false
        enter(start)
      }
    }
  }
  $('#zen-open').onclick = () => scenes(true)
  $('#scene-name').onclick = () => scenes(false)
  $('#goals-open').onclick = () => {
    const [, goal, title] = today()
    show(tr('Görevler', 'Goals'))
    $('#goals-open').classList.remove('won')
    const mission = add(body, 'div', '', 'mission')
    add(
      mission,
      'small',
      tr('BUGÜN', 'TODAY') + '   ·   ' + (progress.days || 0) + tr(' gün tamamlandı', ' days completed'),
    )
    add(mission, 'strong', title + '  ·  ' + progress.value + '/' + goal)
    const bar = add(mission, 'progress')
    bar.max = goal
    bar.value = progress.value
    bar.setAttribute('aria-label', title)
    add(body, 'h3', tr('Parçacık görünümleri', 'Particle styles'))
    const options = add(body, 'div', '', 'looks')
    looks.forEach(([name, a, b, id], i) => {
      const el = add(options, 'button', name)
      el.disabled = !!id && !progress[id]
      el.style.setProperty('--ink', 'linear-gradient(125deg,' + a + ',' + b + ')')
      press(el, (progress.look || 0) === i)
      el.onclick = () => {
        progress.look = i
        put('progress', progress)
        for (const item of options.children) press(item, item === el)
        paint(0)
      }
    })
    add(body, 'h3', tr('Başarımlar', 'Achievements'))
    for (const [id, name, tip] of badges) {
      const row = add(body, 'div', '', 'badge-line')
      const style = looks.find((k) => k[3] === id)
      add(row, 'b', (progress[id] ? '✓ ' : '○ ') + name + (style ? '  ·  ' + style[0] : ''))
      add(row, 'span', tip)
      if (progress[id]) row.classList.add('earned')
    }
  }
  window.addEventListener('signal', () => {
    progress.signal = true
    put('progress', progress)
  })
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) Object.assign(progress, get('progress', {}))
  })
  function reset() {
    session = null
    clock.hidden = done.hidden = true
    $('#sky').style.opacity = ''
    document.body.classList.remove('zen-ended')
  }
  done.querySelector('button').onclick = leave
  function update(paused, still) {
    if (!session) return { scale: 1, gain: 1 }
    const now = performance.now(),
      s = session
    if (!paused && !s.paused && !s.finished) s.elapsed += Math.max(0, (now - s.last) / 1000)
    s.last = now
    const left = Math.max(0, s.duration - s.elapsed),
      seconds = Math.ceil(left)
    const f = s.elapsed % 10
    const breath = (1 - Math.cos(Math.PI * (f < 4 ? f / 4 : (10 - f) / 6))) / 2
    const gain = Math.min(1, left / 12)
    if (!left && !s.finished) {
      s.finished = true
      clock.hidden = true
      done.hidden = false
      document.body.classList.add('zen-ended')
      $('#zen-exit').focus({ preventScroll: true })
    }
    if (s.secs !== seconds || s.paused !== paused) {
      clock.querySelector('span').textContent = paused
        ? tr('Duraklatıldı', 'Paused')
        : still
          ? 'Zen'
          : f < 4
            ? tr('Nefes al', 'Breathe in')
            : tr('Nefes ver', 'Breathe out')
      clock.querySelector('b').textContent =
        String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
      s.secs = seconds
      s.paused = paused
    }
    $('#sky').style.opacity = gain
    return { gain, scale: still ? 1 : 0.88 + breath * 0.2 }
  }
  function step(direction) {
    const list = session && available()
    if (!list?.length) return direction
    const pos = list.indexOf(scene())
    const next =
      pos < 0 ? (direction > 0 ? 0 : list.length - 1) : (pos + direction + list.length) % list.length
    return list[next] - scene()
  }
  return {
    finish,
    update,
    step,
    reset,
    get active() {
      return !!session
    },
    get ended() {
      return !!session?.finished
    },
    get look() {
      return looks[progress.look] || looks[0]
    },
    get style() {
      return looks[progress.look] ? progress.look : 0
    },
    get practice() {
      return !progress.practiced
    },
    practiced() {
      progress.practiced = true
      put('progress', progress)
    },
  }
}
