import { illustrate } from './lesson.js'
illustrate(document.querySelector('.lesson'))
const bar = document.querySelector('#progress')
function measure() {
  const length = document.documentElement.scrollHeight - innerHeight
  bar.style.transform = 'scaleX(' + (length > 0 ? Math.min(1, Math.max(0, scrollY / length)) : 1) + ')'
}
window.addEventListener('scroll', measure, { passive: true })
window.addEventListener('resize', measure)
document.fonts.ready.then(measure)
measure()
