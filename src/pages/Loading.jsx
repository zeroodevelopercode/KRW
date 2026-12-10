import { useEffect, useRef, useState } from 'react'
import RocketSvg from '../components/RocketSvg'
import { COVER_MS, LEAVE_MS } from '../hooks/usePageLoader'
import '../styles/loading.css'

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const rand = seeded(42)
const STARS = Array.from({ length: 26 }, (_, id) => ({ id, top: rand() * 100, size: 1 + Math.round(rand() * 2), dur: 2.4 + rand() * 4.2, delay: -rand() * 6, opacity: 0.3 + rand() * 0.5 }))
const METEORS = Array.from({ length: 5 }, (_, id) => ({ id, top: rand() * 55, len: 70 + rand() * 70, dur: 1.8 + rand() * 1.6, delay: -rand() * 3 - id * 0.4 }))

export default function Loading({ active, label = 'Halaman', instant = false }) {
  const [phase, setPhase] = useState(active ? (instant ? 'shown' : 'in') : 'idle')
  const phaseRef = useRef(phase)
  const changePhase = (next) => { phaseRef.current = next; setPhase(next) }
  useEffect(() => {
    let timer
    if (active) {
      if (phaseRef.current !== 'shown') changePhase('in')
      timer = setTimeout(() => changePhase('shown'), COVER_MS)
    } else if (phaseRef.current !== 'idle') {
      changePhase('leave')
      timer = setTimeout(() => changePhase('idle'), LEAVE_MS)
    }
    return () => clearTimeout(timer)
  }, [active])
  useEffect(() => {
    document.documentElement.classList.toggle('rk-lock', phase !== 'idle')
    return () => document.documentElement.classList.remove('rk-lock')
  }, [phase])
  if (phase === 'idle') return null
  return (
    <div className="rk-screen" data-phase={phase} data-instant={instant && phase === 'shown'} role="status" aria-live="polite">
      <div className="rk-space" aria-hidden="true">
        {STARS.map((s) => <i key={s.id} className="rk-star" style={{ top: `${s.top}%`, width: s.size, height: s.size, opacity: s.opacity, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }} />)}
        {METEORS.map((m) => <i key={m.id} className="rk-meteor" style={{ top: `${m.top}%`, width: m.len, animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s` }} />)}
      </div>
      <div className="rk-stage"><div className="rk-move"><div className="rk-float"><RocketSvg /><span className="rk-speed rk-speed-a" /><span className="rk-speed rk-speed-b" /></div></div>
        <p className="rk-label">Memuat <b>{label}</b><span className="rk-dots"><i /><i /><i /></span></p>
      </div>
    </div>
  )
}
