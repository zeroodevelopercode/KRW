import { useEffect, useState } from 'react'
import Loading from './pages/Loading'
import { usePageLoader, KEEP_LOADER } from './hooks/usePageLoader'
import { Orbit, Globe2, ShieldCheck, Zap, ArrowUpRight, Code2, LogIn, LogOut, LoaderCircle, UserRound, Check } from 'lucide-react'
import { supabase } from './lib/supabase'

const features = [
  { icon: Globe2, number: '01', title: 'Global locations', text: 'Move between public and global server locations from one simple place.' },
  { icon: Zap, number: '02', title: 'Fast experience', text: 'A lightweight experience designed to make server switching feel effortless.' },
  { icon: ShieldCheck, number: '03', title: 'Simple control', text: 'A clear space for your account and server preferences.' },
]

const cleanUrl = () => window.history.replaceState({}, '', window.location.pathname)
const PAGE_LABELS = { landing: 'Beranda', login: 'Login', dashboard: 'Dashboard' }

export default function App() {
  const [page, setPage] = useState(new URLSearchParams(window.location.search).get('page') === 'login' ? 'login' : 'landing')
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authChecked, setAuthChecked] = useState(!supabase)
  const { loaderProps, run, release } = usePageLoader('RWBZ')

  useEffect(() => {
    if (!supabase) return undefined

    let mounted = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setAuthError(error.message)
      const currentUser = data?.session?.user ?? null
      setUser(currentUser)
      if (currentUser) {
        setPage('dashboard')
        cleanUrl()
      }
    }).finally(() => { if (mounted) setAuthChecked(true) })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const currentUser = session?.user ?? null
      setUser(currentUser)
      setAuthError('')
      if (currentUser) {
        setPage('dashboard')
        cleanUrl()
      } else if (event === 'SIGNED_OUT') {
        run(PAGE_LABELS.landing, () => { setPage('landing'); cleanUrl() })
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authChecked) return undefined
    let cancelled = false
    const pageLoaded = new Promise((resolve) => {
      if (document.readyState === 'complete') resolve()
      else window.addEventListener('load', resolve, { once: true })
    })
    const fontsReady = document.fonts?.ready ?? Promise.resolve()
    const safety = new Promise((resolve) => setTimeout(resolve, 8000))
    Promise.race([Promise.all([pageLoaded, fontsReady]), safety]).then(() => { if (!cancelled) release() })
    return () => { cancelled = true }
  }, [authChecked, release])

  useEffect(() => {
    if (page !== 'landing' && page !== 'dashboard') return undefined

    const header = document.querySelector('.site-header')
    const shell = header?.querySelector('.nav-shell')
    const brand = header?.querySelector('.nav-brand')
    const orbit = header?.querySelector('.brand-orbit')
    const navLinks = header?.querySelector('.nav-links')
    const loginButton = header?.querySelector('.nav-login')
    if (!header || !shell) return undefined

    let frame = 0
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
    const lerp = (from, to, progress) => from + (to - from) * progress

    const renderMorph = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const raw = clamp(window.scrollY / 104, 0, 1)
        // Smoothstep makes the morph ease in and out while following the scroll.
        const p = raw * raw * (3 - 2 * raw)
        const compactRaw = clamp((window.scrollY - 170) / 150, 0, 1)
        const compact = compactRaw * compactRaw * (3 - 2 * compactRaw)
        const mobile = window.innerWidth <= 760
        const outerPadding = lerp(mobile ? 19 : 32, mobile ? 10 : 16, p)
        const fullWidth = window.innerWidth - outerPadding * 2
        const targetWidth = mobile
          ? window.innerWidth - 28
          : Math.min(650, window.innerWidth - 56)
        const pillWidth = lerp(fullWidth, targetWidth, p)
        const compactWidth = mobile ? 126 : 138
        const width = lerp(pillWidth, compactWidth, compact)
        const height = lerp(mobile ? 70 : 82, mobile ? 57 : 60, p)
        const radius = lerp(10, 999, p)
        const top = lerp(0, mobile ? 10 : 14, p)

        header.style.paddingLeft = `${outerPadding}px`
        header.style.paddingRight = `${outerPadding}px`
        header.style.top = `${top}px`
        header.style.transition = 'none'

        shell.style.width = `${width}px`
        shell.style.maxWidth = 'none'
        shell.style.height = `${height}px`
        shell.style.justifyContent = compact > .92 ? 'center' : 'space-between'
        shell.style.paddingLeft = `${lerp(lerp(0, mobile ? 13 : 18, p), 12, compact)}px`
        shell.style.paddingRight = `${lerp(lerp(0, mobile ? 13 : 18, p), 12, compact)}px`
        shell.style.borderRadius = `${radius}px`
        shell.style.border = `1px solid rgba(190,220,247,${p * .19})`
        shell.style.borderBottomColor = p < .02 ? 'rgba(255,255,255,.075)' : `rgba(190,220,247,${p * .19})`
        shell.style.background = `rgba(18,31,47,${p * .97})`
        shell.style.boxShadow = `0 12px 34px rgba(0,0,0,${p * .25}), 0 1px 0 rgba(255,255,255,${p * .055}) inset`
        shell.style.backdropFilter = `blur(${p * 18}px)`
        shell.style.webkitBackdropFilter = `blur(${p * 18}px)`
        shell.style.transition = 'none'

        if (brand) {
          const isCompact = compact > .92
          brand.style.fontSize = `${lerp(17, 15, p)}px`
          brand.style.margin = '0'
          brand.style.position = isCompact ? 'absolute' : 'relative'
          brand.style.left = isCompact ? '50%' : 'auto'
          brand.style.top = isCompact ? '50%' : 'auto'
          brand.style.transform = isCompact ? 'translate(-50%, -50%)' : 'none'
          brand.style.flexShrink = '0'
          brand.style.whiteSpace = 'nowrap'
          brand.style.gap = '8px'
        }
        ;[navLinks, loginButton].forEach((item) => {
          if (!item) return
          item.style.opacity = String(1 - compact)
          item.style.transform = `translateY(${compact * -5}px) scale(${1 - compact * .08})`
          item.style.pointerEvents = compact > .85 ? 'none' : 'auto'
          item.style.visibility = compact > .98 ? 'hidden' : 'visible'
          item.style.transition = 'none'
        })
        if (orbit) {
          const size = lerp(31, 27, p)
          orbit.style.width = `${size}px`
          orbit.style.height = `${size}px`
        }
      })
    }

    renderMorph()
    window.addEventListener('scroll', renderMorph, { passive: true })
    window.addEventListener('resize', renderMorph)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', renderMorph)
      window.removeEventListener('resize', renderMorph)
    }
  }, [page])

  useEffect(() => {
    if (page !== 'landing') return undefined
    const targets = document.querySelectorAll('.page-reveal, .feature-card')
    if (!('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return undefined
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
  }, [page])

  useEffect(() => {
    const onPopState = () => {
      const wantsLogin = new URLSearchParams(window.location.search).get('page') === 'login'
      const next = user ? 'dashboard' : (wantsLogin ? 'login' : 'landing')
      run(PAGE_LABELS[next], () => setPage(next))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [user, run])

  const openLogin = () => run(PAGE_LABELS.login, () => {
    setAuthError('')
    window.history.pushState({ page: 'login' }, '', window.location.pathname + '?page=login')
    setPage('login')
    window.scrollTo({ top: 0, behavior: 'auto' })
  })

  const closeLogin = () => run(PAGE_LABELS.landing, () => {
    cleanUrl()
    setPage('landing')
    setAuthError('')
  })

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError('Supabase belum terhubung. Periksa Repository Variables di GitHub Actions.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    const redirectTo = window.location.origin + window.location.pathname
    await run('Google', async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, queryParams: { prompt: 'select_account' } },
      })
      if (error) {
        setAuthError(error.message)
        setAuthLoading(false)
        return undefined
      }
      return KEEP_LOADER
    })
  }

  const signOut = async () => {
    if (!supabase) return
    setAuthLoading(true)
    const { error } = await supabase.auth.signOut()
    if (error) setAuthError(error.message)
    setAuthLoading(false)
  }

  const Header = () => (
    <header className="site-header">
      <nav className="nav-shell">
        <a className="nav-brand" href="#home" onClick={(event) => {
          if (page !== 'landing') {
            event.preventDefault()
            const next = user ? 'dashboard' : 'landing'
            run(PAGE_LABELS[next], () => { setPage(next); cleanUrl() })
          }
        }}>
          <span className="brand-orbit"><Orbit size={17} strokeWidth={1.8} /></span>
          <span>RW<span className="brand-muted">BZ</span></span>
        </a>
        {user ? (
          <button className="nav-login" onClick={signOut} disabled={authLoading}>
            {authLoading ? <LoaderCircle className="spin" size={14}/> : <LogOut size={14}/>} Sign out
          </button>
        ) : (
          <button className="nav-login" onClick={openLogin}>Login <ArrowUpRight size={14}/></button>
        )}
      </nav>
    </header>
  )

  if (page === 'login' && !user) {
    return (
      <main className="auth-page">
        <Loading {...loaderProps} />
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <button className="auth-back" onClick={closeLogin} aria-label="Back to landing">
          <ArrowUpRight size={16} className="back-arrow"/> Back
        </button>
        <section className="auth-content">
          <div className="auth-saturn" aria-label="RWBZ Saturn illustration">
            <div className="visual-glow"/>
            <div className="planet planet-back"/>
            <div className="planet-ring"/>
            <div className="planet-core"><Orbit size={47} strokeWidth={1.1}/></div>
            <div className="orbit-path path-a"/><div className="orbit-path path-b"/>
          </div>
          <div className="auth-brand">RW<span>BZ</span></div>
          <p className="auth-caption">YOUR SPACE. YOUR CONNECTION.</p>
          <button className="google-login-button" disabled={authLoading} onClick={signInWithGoogle}>
            {authLoading ? <LoaderCircle className="spin" size={18}/> : <i className="fa-brands fa-google" aria-hidden="true"/>}
            <span>{authLoading ? 'Connecting...' : 'Login with Google'}</span>
            {!authLoading && <ArrowUpRight size={16}/>}
          </button>
          {authError && <p className="auth-error" role="alert">{authError}</p>}
          <p className="auth-terms">Continue to RWBZ with your Google account.</p>
        </section>
      </main>
    )
  }

  if (user) {
    return (
      <main className="dashboard-page">
        <Loading {...loaderProps} />
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <Header />
        <section className="dashboard-content page-width">
          <div className="dashboard-eyebrow"><span className="dashboard-pulse"/> RWBZ / PERSONAL SPACE</div>
          <div className="dashboard-welcome">
            <div>
              <p className="section-index">ACCOUNT OVERVIEW</p>
              <h1>Welcome back<span>.</span></h1>
              <p className="dashboard-subtitle">Your RWBZ space is ready.</p>
            </div>
            <div className="dashboard-orbit"><div className="planet-ring"/><div className="planet-core"><Orbit size={38}/></div></div>
          </div>
          <article className="account-panel">
            <div className="account-panel-top"><span className="account-avatar"><UserRound size={21}/></span><span className="account-status"><Check size={13}/> SIGNED IN</span></div>
            <p className="section-index">GOOGLE ACCOUNT</p>
            <h2>{user.user_metadata?.full_name || user.user_metadata?.name || 'RWBZ Member'}</h2>
            <p className="account-email">{user.email}</p>
          </article>
          <div className="dashboard-section-label"><span>01 / YOUR SPACE</span><span>RWBZ</span></div>
          <div className="dashboard-feature-grid">
            <article><Globe2 size={20}/><h3>Global locations</h3><p>Server location controls will live here.</p></article>
            <article><Zap size={20}/><h3>Quick access</h3><p>Your account area is ready to be configured.</p></article>
            <article><ShieldCheck size={20}/><h3>Account</h3><p>Your Google sign-in is connected.</p></article>
          </div>
          <p className="dashboard-disclaimer">Network connection features are not active yet.</p>
        </section>
        <footer className="site-footer page-width"><a className="footer-brand" href="#home"><span className="brand-orbit"><Orbit size={15}/></span> RWBZ</a><span>Developed by ZELLOO</span><span>PERSONAL SPACE</span></footer>
      </main>
    )
  }

  return (
    <main className="landing">
      <Loading {...loaderProps} />
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <Header />
      <section className="hero-section page-width" id="home">
        <div className="hero-copy">
          <div className="status-label">PRIVATE NETWORK EXPERIENCE</div>
          <h1>Welcome to<br/><span>rwbz.Co</span></h1>
          <p className="hero-description">Tempat perpindahan server publik ke server global. Satu ruang untuk koneksi yang lebih fleksibel, simpel, dan mudah dikendalikan.</p>
          <div className="hero-actions">
            <button className="primary-action" onClick={openLogin}>Enter RWBZ <ArrowUpRight size={17}/></button>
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
          <div className="price-details"><div><Check size={16}/> Akses landing dan informasi server</div><div><Check size={16}/> Pengalaman interface RWBZ</div><div><Check size={16}/> Login akun Google</div><span className="price-footnote">Server availability and paid plans may be added later.</span></div>
        </article>
      </section>

      <section className="developers-section page-width page-reveal">
        <div className="dev-card">
          <div className="dev-symbol"><Code2 size={25}/></div>
          <div className="dev-copy"><div className="section-index">03 — THE PEOPLE BEHIND IT</div><h2>Built by curious minds.</h2><p>RWBZ is a growing project by its development team. More about the people and the project will be shared here.</p></div>
        </div>
      </section>

      <section className="login-section page-width page-reveal" id="login">
        <div className="login-panel">
          <div className="login-copy"><div className="section-index">YOUR NEXT CONNECTION STARTS HERE</div><h2>Ready to enter<br/><span>the global side?</span></h2><p>Login to RWBZ and keep your experience in one place.</p></div>
          <button className="login-wide" onClick={openLogin}><span><LogIn size={18}/> Login Here</span><ArrowUpRight size={20}/></button>
        </div>
      </section>
      <footer className="site-footer page-width"><a className="footer-brand" href="#home"><span className="brand-orbit"><Orbit size={15}/></span> RWBZ</a><span>Developed by ZELLOO</span><a href="#home">BACK TO TOP ↑</a></footer>
    </main>
  )
}
