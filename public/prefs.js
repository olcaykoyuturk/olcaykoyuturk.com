;(() => {
  const root = document.documentElement
  try {
    root.dataset.theme = localStorage.theme || 'mint'
    root.dataset.motion = localStorage.motion || 'auto'
  } catch {}
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) root.dataset.motion = 'off'

  // The compact menu must be ready before the robot and simulation imports settle.
  document.addEventListener(
    'readystatechange',
    () => {
      const menu = document.querySelector('#menu')
      if (!menu) return
      const header = menu.closest('header')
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
    },
    { once: true },
  )
})()
