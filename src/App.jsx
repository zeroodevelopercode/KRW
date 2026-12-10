import { useEffect, useState } from 'react'
import { Orbit, Globe2, ShieldCheck, Zap, ArrowUpRight, Code2, X, Check, LogIn, LogOut, LoaderCircle } from 'lucide-react'
import { supabase } from './lib/supabase'

const features = [
  { icon: Globe2, number: '01', title: 'Global locations', text: 'Move between public and global server locations from one simple place.' },
  { icon: Zap, number: '02', title: 'Fast connection', text: 'A lightweight experience designed to make server switching feel effortless.' },
  { icon: ShieldCheck, number: '03', title: 'Simple control', text: 'A clear dashboard for your connection, account and server preferences.' },
]

export default function App() {
  const [scrolled, setScrolled] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!supabase) return undefined

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message)
      setUser(data?.session?.user ?? null)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setAuthError('')
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled((current) => current ? window.scrollY > 18 : window.scrollY > 48)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const targets = document.querySelectorAll('.page-reveal, .feature-card')
    if (!('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  const openAccount = () => {
    setAuthError('')
    setLoginOpen(true)
  }

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError('Supabase belum terhubung. Periksa Repository Variables di GitHub Actions.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    const redirectTo = window.location.origin + window.location.pathname
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setAuthError(error.message)
      setAuthLoading(false)
    }
  }

  const signOut = async () => {
    if (!supabase) return
    setAuthLoading(true)
    const { error } = await supabase.auth.signOut()
    if (error) setAuthError(error.message)
    else setLoginOpen(false)
    setAuthLoading(false)
  }

  return (
    <main className="landing">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className={scrolled ? 'site-header is-floating' : 'site-header'}>
        <nav className="nav-shell">
          <a className="nav-brand" href="#home">
            <span className="brand-orbit"><Orbit size={17} strokeWidth={1.8} /></span>
            <span>RW<span className="brand-muted">BZ</span></span>
          </a>
          <div className="nav-links">
            <a href="#functions">Functions</a>
            <a href="#pricing">Pricing</a>
            <a href="#developers">Developers</a>
          </div>
          <button className="nav-login" onClick={openAccount}>{user ? 'Account' : 'Login'} <ArrowUpRight size={14}/></button>
        </nav>
      </header>

      <section className="hero-section page-width" id="home">
        <div className="hero-copy">
          <div className="status-label">PRIVATE NETWORK EXPERIENCE</div>
          <h1>Welcome to<br/><span>rwbz.Co</span></h1>
          <p className="hero-description">Tempat perpindahan server publik ke server global. Satu ruang untuk koneksi yang lebih fleksibel, simpel, dan mudah dikendalikan.</p>
          <div className="hero-actions">
            <a className="primary-action" href="#functions">Explore RWBZ <ArrowUpRight size={17}/></a>
            <span className="hero-note"><span className="note-line"/> Built for everywhere.</span>
          </div>
        </div>
        <div className="hero-visual" aria-label="Global network illustration">
          <div className="visual-glow"/>
          <div className="planet planet-back"/>
          <div className="planet-ring"/>
          <div className="planet-core"><Orbit size={47} strokeWidth={1.1}/></div>
          <div className="orbit-path path-a"/><div className="orbit-path path-b"/>
          <div className="node node-a">PUBLIC</div>
          <div className="node node-b">GLOBAL</div>
          <div className="visual-caption"><span>RWBZ / NETWORK</span><b>ONE WORLD. MORE ROUTES.</b></div>
        </div>
        <div className="hero-bottomline"><span>01 / INTRODUCTION</span></div>
      </section>

      <section className="content-section page-width page-reveal" id="functions">
        <div className="section-heading">
          <div><div className="section-index">01 — WHAT YOU CAN DO</div><h2>Made to move<br/><span>without friction.</span></h2></div>
          <p>Semua hal penting untuk pengalaman server global, disusun dalam satu interface yang bersih.</p>
        </div>
        <div className="feature-grid">
          {features.map(({ icon: Icon, number, title, text }) => <article className="feature-card" key={number}>
            <div className="feature-top"><span className="feature-icon"><Icon size={20}/></span><span>{number}</span></div>
            <h3>{title}</h3><p>{text}</p><div className="feature-line"/>
          </article>)}
        </div>
      </section>

      <section className="pricing-section page-width page-reveal" id="pricing">
        <div className="section-heading compact">
          <div><div className="section-index">02 — ACCESS & PRICING</div><h2>Simple access.<br/><span>Clear direction.</span></h2></div>
          <p>Mulai dari akses publik. Detail paket dan harga akan ditampilkan setelah sistem akun dan server siap.</p>
        </div>
        <article className="price-card">
          <div className="price-main"><span className="price-tag">STARTER ACCESS</span><h3>Public</h3><p>Untuk mulai mengenal pengalaman RWBZ.</p><div className="price-value">Free<span> / to start</span></div></div>
          <div className="price-details"><div><Check size={16}/> Akses landing dan informasi server</div><div><Check size={16}/> Pengalaman interface RWBZ</div><div><Check size={16}/> Login akun saat tersedia</div><span className="price-footnote">Server availability and paid plans may be added later.</span></div>
        </article>
      </section>

      <section className="developers-section page-width page-reveal" id="developers">
        <div className="dev-card">
          <div className="dev-symbol"><Code2 size={25}/></div>
          <div className="dev-copy"><div className="section-index">03 — THE PEOPLE BEHIND IT</div><h2>Built by curious minds.</h2><p>RWBZ is a growing project by its development team. More about the people and the project will be shared here.</p></div>
        </div>
      </section>

      <section className="login-section page-width page-reveal" id="login">
        <div className="login-panel">
          <div className="login-copy"><div className="section-index">YOUR NEXT CONNECTION STARTS HERE</div><h2>Ready to enter<br/><span>the global side?</span></h2><p>Login to RWBZ and keep your experience in one place.</p></div>
          <button className="login-wide" onClick={openAccount}><span><LogIn size={18}/> {user ? 'Open Account' : 'Login Here'}</span><ArrowUpRight size={20}/></button>
        </div>
      </section>

      <footer className="site-footer page-width"><a className="footer-brand" href="#home"><span className="brand-orbit"><Orbit size={15}/></span> RWBZ</a><span>Developed by ZELLOO</span><a href="#home">BACK TO TOP ↑</a></footer>

      {loginOpen && <div className="modal-backdrop" role="presentation" onClick={() => !authLoading && setLoginOpen(false)}>
        <section className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title" onClick={e => e.stopPropagation()}>
          <button className="modal-close" aria-label="Close" disabled={authLoading} onClick={() => setLoginOpen(false)}><X size={19}/></button>
          <span className="modal-icon"><Orbit size={23}/></span>
          <div className="section-index">RWBZ ACCOUNT</div>
          {user ? <>
            <h2 id="login-title">You're signed in.</h2>
            <p className="account-email">{user.email}</p>
            <button className="modal-action" disabled={authLoading} onClick={signOut}>{authLoading ? <LoaderCircle className="spin" size={16}/> : <LogOut size={16}/>} Sign out</button>
          </> : <>
            <h2 id="login-title">Welcome to RWBZ.</h2>
            <p>Continue securely with your Google account.</p>
            <button className="modal-action google-action" disabled={authLoading} onClick={signInWithGoogle}>
              {authLoading ? <LoaderCircle className="spin" size={17}/> : <span className="google-mark">G</span>}
              Continue with Google
            </button>
          </>}
          {authError && <p className="auth-error" role="alert">{authError}</p>}
        </section>
      </div>}
    </main>
  )
}
