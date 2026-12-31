;(() => {
  const root = document.documentElement
  try {
    root.dataset.theme = localStorage.theme || 'mint'
    root.dataset.motion = localStorage.motion || 'auto'
  } catch {}
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) root.dataset.motion = 'off'
})()
