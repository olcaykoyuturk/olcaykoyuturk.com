;(() => {
  const root = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function restore() {
    try {
      root.dataset.theme = localStorage.theme || 'mint'
      root.dataset.motion = localStorage.motion || 'auto'
    } catch {}
    if (reduced.matches) root.dataset.motion = 'off'
  }
  restore()
  function sync() {
    const { theme, motion } = root.dataset
    restore()
    if (root.dataset.theme !== theme || root.dataset.motion !== motion)
      window.dispatchEvent(new Event('settings'))
  }
  reduced.addEventListener('change', sync)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) sync()
  })
  window.addEventListener('storage', (e) => {
    if (['motion', 'theme'].includes(e.key)) sync()
  })
  // Name only the diagram being opened. Other previews remain part of the page.
  // Register before the first paint, even if the lesson module is still loading.
  const path = (url) => new URL(url).pathname.replace(/\.html$/, '')
  function bridge(event, canvas) {
    if (!event.viewTransition || !canvas) return
    canvas.style.viewTransitionName = 'lesson-diagram'
    event.viewTransition.finished.finally(() => canvas.style.removeProperty('view-transition-name'))
  }
  window.addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return
    if (root.dataset.motion === 'off') return e.viewTransition.skipTransition()
    const to = e.activation?.entry?.url
    if (!to || !document.body.classList.contains('journal')) return
    const card = [...document.querySelectorAll('.post-link')].find((a) => path(a.href) === path(to))
    bridge(e, card?.querySelector('canvas'))
  })
  window.addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return
    if (root.dataset.motion === 'off') return e.viewTransition.skipTransition()
    const from = window.navigation?.activation?.from?.url
    const index = document.querySelector('.all-posts')
    if (from && index && path(from) === path(index.href)) bridge(e, document.querySelector('.lesson canvas'))
  })

  // The compact menu must be ready before the robot and simulation imports settle.
  document.addEventListener(
    'readystatechange',
    () => {
      const $ = (s) => document.querySelector(s)
      const all = (s) => [...document.querySelectorAll(s)]
      const menu = $('#menu')
      if (!menu) return
      const header = menu.closest('header')
      const settings = $('#settings')
      const motion = $('#motion')
      const stick = () => header.classList.toggle('stuck', scrollY > 32)
      stick()
      window.addEventListener('scroll', stick, { passive: true })
      window.addEventListener('pageshow', stick)
      function toggleMenu(open) {
        header.classList.toggle('open', open)
        menu.setAttribute('aria-expanded', open)
      }
      menu.onclick = (e) => {
        const open = !header.classList.contains('open')
        toggleMenu(open)
        if (open && !e.detail) header.querySelector('nav a').focus()
      }
      header.addEventListener('focusout', (e) => {
        if (e.relatedTarget && !header.contains(e.relatedTarget)) toggleMenu(false)
      })
      document.addEventListener('click', (event) => {
        if (!menu.contains(event.target)) toggleMenu(false)
      })
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && header.classList.contains('open')) {
          toggleMenu(false)
          menu.focus()
        }
      })
      matchMedia('(max-width:920px)').addEventListener('change', () => toggleMenu(false))
      window.addEventListener('pagehide', () => toggleMenu(false))
      // The console and its styles are only loaded after the secret gesture.
      const logo = header.querySelector('.logo')
      let timer,
        blockTap = 0,
        pending = false
      async function terminal() {
        const opened = $('dialog[open]')
        if (opened?.id === 'dev-console') return opened.close()
        if (opened || pending) return
        toggleMenu(false)
        pending = true
        try {
          const module = await import('/terminal.js')
          if (!$('dialog[open]')) module.openConsole()
        } finally {
          pending = false
        }
      }
      document.addEventListener('keydown', (e) => {
        if (!e.repeat && e.altKey && e.code === 'KeyK' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault()
          terminal()
        }
      })
      logo.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0) return
        blockTap = 0
        clearTimeout(timer)
        timer = setTimeout(() => {
          blockTap = performance.now() + 2400
          terminal()
        }, 820)
      })
      for (const name of ['pointerleave', 'pointercancel', 'pointerup', 'dragstart'])
        logo.addEventListener(name, () => clearTimeout(timer))
      logo.addEventListener('contextmenu', (e) => {
        if (e.pointerType === 'touch') e.preventDefault()
      })
      logo.addEventListener(
        'click',
        (e) => {
          if (e.detail && performance.now() < blockTap) {
            e.preventDefault()
            e.stopImmediatePropagation()
          }
        },
        true,
      )
      function save(key, value) {
        root.dataset[key] = value
        try {
          localStorage.setItem(key, value)
        } catch {}
        window.dispatchEvent(new Event('settings'))
      }
      function appearance() {
        motion.checked = root.dataset.motion !== 'off'
        const bonus = $('[data-color="aurora"]')
        try {
          if (localStorage.getItem('ok.aurora') === '1' || root.dataset.theme === 'aurora')
            bonus.hidden = false
        } catch {}
        for (const button of all('[data-color]')) {
          button.setAttribute('aria-pressed', button.dataset.color === (root.dataset.theme || 'mint'))
        }
      }
      appearance()
      window.addEventListener('settings', appearance)
      settings.addEventListener('click', (event) => {
        const button = event.target.closest('[data-color]')
        if (!button || button.getAttribute('aria-pressed') === 'true') return
        const change = () => {
          save('theme', button.dataset.color)
        }
        if (!document.startViewTransition || !motion.checked || !event.detail) return change()
        const { clientX: x, clientY: y } = event
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
        root.classList.add('change-color')
        const transition = document.startViewTransition(change)
        transition.finished.finally(() => root.classList.remove('change-color'))
        transition.ready
          .then(() => {
            root.animate(
              {
                clipPath: [
                  'circle(0px at ' + x + 'px ' + y + 'px)',
                  'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)',
                ],
              },
              {
                duration: 420,
                easing: 'cubic-bezier(.23,1,.32,1)',
                pseudoElement: '::view-transition-new(root)',
              },
            )
          })
          .catch(() => {}) // A subsequent switch may supersede this transition.
      })
      motion.onchange = () => save('motion', motion.checked ? 'on' : 'off')
    },
    { once: true },
  )
})()
