import { useEffect, useState } from 'react'
import { Orbit, Globe2, ShieldCheck, Zap, ArrowUpRight, Code2, LogIn, LogOut, LoaderCircle, UserRound, Check, House, Power, Info } from 'lucide-react'
import { supabase } from './lib/supabase'
import { isNativeRwbz, RwbzUpdater, RwbzWireGuard } from './lib/nativeUpdater'
import { getNativeGoogleIdToken, initializeNativeGoogleLogin } from './lib/nativeGoogleLogin'
import { registerRwbzDevice, getRwbzPeerStatus } from './lib/rwbzApi'

const features = [
  { icon: Globe2, number: '01', title: 'Global locations', text: 'Move between public and global server locations from one simple place.' },
  { icon: Zap, number: '02', title: 'Fast experience', text: 'A lightweight experience designed to make server switching feel effortless.' },
  { icon: ShieldCheck, number: '03', title: 'Simple control', text: 'A clear space for your account and server preferences.' },
]

const cleanUrl = () => window.history.replaceState({}, '', window.location.pathname)


function NativeUpdatePrompt() {
  const [update, setUpdate] = useState(null)
  const [busy, setBusy] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(null)
  const [message, setMessage] = useState('')
  const [touchY, setTouchY] = useState(0)

  useEffect(() => {
    const previewMode = new URLSearchParams(window.location.search).get('previewUpdate') === '1'
    if (previewMode) {
      setUpdate({ version: '0.2.0', apkUrl: '' })
      return undefined
    }
    if (!isNativeRwbz) return undefined
    let active = true
    const check = async () => {
      try {
        const response = await fetch('https://zeroodevelopercode.github.io/KRW/version.json?check=' + Date.now(), { cache: 'no-store' })
        if (!response.ok) return
        const latest = await response.json()
        const currentParts = String(__APP_VERSION__).split('.').map(Number)
        const latestParts = String(latest.version || '0').split('.').map(Number)
        let newer = false
        for (let index = 0; index < Math.max(currentParts.length, latestParts.length); index += 1) {
          const current = currentParts[index] || 0
          const available = latestParts[index] || 0
          if (available !== current) {
            newer = available > current
            break
          }
        }
        if (active && newer && latest.apkUrl) setUpdate(latest)
      } catch {
        // Keep app usable when the update endpoint is temporarily unavailable.
      }
    }
    check()
    const interval = window.setInterval(check, 6 * 60 * 60 * 1000)
    return () => { active = false; window.clearInterval(interval) }
  }, [])

  const install = async () => {
    if (!update || busy) return
    if (new URLSearchParams(window.location.search).get('previewUpdate') === '1') {
      setMessage('Ini hanya pratinjau UI. Instalasi APK tidak dijalankan dari browser.')
      return
    }
    setBusy(true)
    setDownloadProgress({ phase: 'download', percent: 0, received: 0, total: 0 })
    setMessage('')
    try {
      const permission = await RwbzUpdater.checkInstallPermission()
      if (!permission.allowed) {
        await RwbzUpdater.openInstallSettings()
        setMessage('Izinkan RWBZ memasang aplikasi dari sumber ini, lalu kembali dan tekan Update here.')
        setDownloadProgress(null)
        setBusy(false)
        return
      }
      const progressListener = await RwbzUpdater.addListener('downloadProgress', (progress) => setDownloadProgress(progress))
      try {
        await RwbzUpdater.downloadAndInstall({ url: update.apkUrl })
      } finally {
        await progressListener.remove()
      }
      setDownloadProgress({ phase: 'install', percent: 100, received: 0, total: 0 })
    } catch (error) {
      setMessage(error?.message || 'Update belum bisa dimulai. Coba lagi nanti.')
      setDownloadProgress(null)
      setBusy(false)
    }
  }

  const previewMode = new URLSearchParams(window.location.search).get('previewUpdate') === '1'
  if ((!isNativeRwbz && !previewMode) || !update) return null
  return (
    <div className="native-update-layer" onTouchStart={(event) => setTouchY(event.touches[0].clientY)} onTouchEnd={(event) => {
      if (!busy && event.changedTouches[0].clientY - touchY > 65) setUpdate(null)
    }}>
      <section className="native-update-sheet" role="dialog" aria-modal="false" aria-label="RWBZ update available">
        <button className="update-sheet-handle" onClick={() => !busy && setUpdate(null)} aria-label="Hide update notice" disabled={busy}><span/></button>
        <div className="update-sheet-top"><span className="update-saturn-mark"><Orbit size={20}/></span><span className="update-available">UPDATE AVAILABLE</span><button className="update-dismiss" onClick={() => !busy && setUpdate(null)} aria-label="Dismiss update" disabled={busy}>×</button></div>
        <h2>Update v{update.version} telah tersedia</h2>
        <p>Versi terbaru RWBZ sudah siap. Click update here untuk update sekarang.</p>
        {message && <p className="update-help" role="status">{message}</p>}
        <button
          className={busy ? 'update-install-button is-downloading' : 'update-install-button'}
          onClick={install}
          disabled={busy}
          style={busy && downloadProgress?.phase === 'download' && downloadProgress.percent >= 0
            ? { background: `linear-gradient(90deg, #a9c9e4 ${downloadProgress.percent}%, #d9edff ${downloadProgress.percent}%)` }
            : undefined}
          aria-live="polite"
        >
          {busy
            ? downloadProgress?.phase === 'install'
              ? <><LoaderCircle className="spin" size={17}/> Opening installer...</>
              : downloadProgress?.percent >= 0
                ? <><LoaderCircle className="spin" size={17}/> Downloading update · {downloadProgress.percent}%</>
                : <><LoaderCircle className="spin" size={17}/> Downloading update...</>
            : <>Update here <ArrowUpRight size={17}/></>}
        </button>
        <span className="update-version-note">RWBZ • ANDROID UPDATE</span>
      </section>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState(new URLSearchParams(window.location.search).get('page') === 'login' ? 'login' : 'landing')
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [dashboardTab, setDashboardTab] = useState('home')
  const [dashboardContentMinHeight, setDashboardContentMinHeight] = useState(0)
  const [infoOpen, setInfoOpen] = useState(false)
  const [vpnIdentity, setVpnIdentity] = useState('')
  const [vpnActive, setVpnActive] = useState(false)
  const [vpnBusy, setVpnBusy] = useState(false)
  const [vpnError, setVpnError] = useState('')
  const [vpnNotice, setVpnNotice] = useState('')
  const [vpnKeyOpen, setVpnKeyOpen] = useState(false)
  const [ipLocation, setIpLocation] = useState(null)
  const [ipLocationLoading, setIpLocationLoading] = useState(false)
  const [ipLocationError, setIpLocationError] = useState('')

  useEffect(() => {
    if (!isNativeRwbz) return undefined
    initializeNativeGoogleLogin().catch((error) => {
      console.warn('Native Google sign-in initialization failed:', error)
    })
    return undefined
  }, [])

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
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const currentUser = session?.user ?? null
      setUser(currentUser)
      setAuthError('')
      if (currentUser) {
        setPage('dashboard')
        cleanUrl()
      } else if (event === 'SIGNED_OUT') {
        setPage('landing')
        cleanUrl()
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!isNativeRwbz || dashboardTab !== 'activate') return undefined
    let mounted = true
    setVpnError('')
    Promise.all([RwbzWireGuard.getIdentity(), RwbzWireGuard.getStatus()])
      .then(([identity, status]) => {
        if (!mounted) return
        setVpnIdentity(identity?.publicKey || '')
        setVpnActive(Boolean(status?.active))
      })
      .catch((error) => {
        if (mounted) setVpnError(error?.message || 'WireGuard belum siap di perangkat ini.')
      })
    return () => { mounted = false }
  }, [dashboardTab])

  const activateConnection = async () => {
    if (!isNativeRwbz || vpnBusy) return
    setVpnBusy(true)
    setVpnError('')
    setVpnNotice('')
    try {
      const [identity, device] = await Promise.all([
        RwbzWireGuard.getIdentity(),
        RwbzWireGuard.getDeviceInfo(),
      ])
      const publicKey = identity?.publicKey || ''
      const deviceId = device?.deviceId || ''
      if (!publicKey || !deviceId) throw new Error('Identitas perangkat belum siap.')

      setVpnIdentity(publicKey)
      setVpnNotice('Mendaftarkan perangkat ke server RWBZ...')
      await registerRwbzDevice({
        deviceId,
        deviceName: device?.deviceName || 'Android device',
        publicKey,
      })

      let provisioned = null
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const result = await getRwbzPeerStatus(deviceId)
        const request = result?.requests?.[0]
        if (request?.status === 'active') {
          provisioned = request
          break
        }
        if (request?.status === 'failed' || request?.status === 'revoked') {
          throw new Error('Pendaftaran perangkat gagal: ' + (request.error_code || request.status))
        }
        setVpnNotice('Menunggu VPS menyiapkan koneksi... (' + (attempt + 1) + '/40)')
        await new Promise((resolve) => window.setTimeout(resolve, 3000))
      }

      if (!provisioned) throw new Error('Server belum menyelesaikan provisioning. Coba lagi beberapa saat.')
      const config = {
        assignedIp: String(provisioned.assigned_ip || '').split('/')[0],
        serverPublicKey: provisioned.server_public_key || '',
        serverEndpoint: provisioned.server_endpoint || '',
      }
      const result = await RwbzWireGuard.start({ config })
      setVpnActive(Boolean(result?.active))
      setVpnIdentity(result?.publicKey || publicKey)
      setVpnNotice('Koneksi RWBZ berhasil diaktifkan.')
    } catch (error) {
      setVpnError(error?.message || 'RWBZ gagal mengaktifkan koneksi.')
      setVpnNotice('')
    } finally {
      setVpnBusy(false)
    }
  }

  const deactivateConnection = async () => {
    if (!isNativeRwbz || vpnBusy) return
    setVpnBusy(true)
    setVpnError('')
    setVpnNotice('')
    try {
      await RwbzWireGuard.stop()
      setVpnActive(false)
      setVpnNotice('Koneksi RWBZ telah dinonaktifkan.')
    } catch (error) {
      setVpnError(error?.message || 'RWBZ gagal menonaktifkan koneksi.')
    } finally {
      setVpnBusy(false)
    }
  }

  const copyVpnIdentity = async () => {
    if (!vpnIdentity) return
    try {
      await navigator.clipboard.writeText(vpnIdentity)
      setVpnNotice('Public key berhasil disalin. Key ini boleh dibagikan ke administrator server.')
    } catch {
      setVpnError('Tidak bisa menyalin public key. Tekan lama teks key untuk menyalinnya.')
    }
  }

  // Keep the dashboard's scrollable height stable across tab changes.
  // Without this, shorter tabs collapse the document and force scrollY back to zero,
  // which makes the floating header jump to its initial position.
  useEffect(() => {
    if (!user || dashboardTab !== 'home') return undefined
    const frame = requestAnimationFrame(() => {
      const content = document.querySelector('.dashboard-content')
      if (!content) return
      const height = Math.max(content.scrollHeight, content.getBoundingClientRect().height)
      setDashboardContentMinHeight((current) => Math.max(current, height))
    })
    return () => cancelAnimationFrame(frame)
  }, [dashboardTab, user])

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
      if (user) setPage('dashboard')
      else setPage(new URLSearchParams(window.location.search).get('page') === 'login' ? 'login' : 'landing')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [user])

  const openLogin = () => {
    setAuthError('')
    window.history.pushState({ page: 'login' }, '', window.location.pathname + '?page=login')
    setPage('login')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const closeLogin = () => {
    cleanUrl()
    setPage('landing')
    setAuthError('')
  }

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError('Supabase belum terhubung. Periksa Repository Variables di GitHub Actions.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    try {
      if (isNativeRwbz) {
        const idToken = await getNativeGoogleIdToken()
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: idToken,
        })
        if (error) throw error
        setAuthLoading(false)
        return
      }

      const redirectTo = window.location.origin + window.location.pathname
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: { prompt: 'select_account' },
        },
      })
      if (error) throw error
    } catch (error) {
      setAuthError(error?.message || 'Google sign-in gagal. Coba lagi.')
      setAuthLoading(false)
    }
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
            setPage(user ? 'dashboard' : 'landing')
            cleanUrl()
          }
        }}>
          <span className="brand-orbit"><Orbit size={17} strokeWidth={1.8} /></span>
          <span>RW<span className="brand-muted">BZ</span></span>
        </a>
        {user ? (
          <div className="nav-login dashboard-header-actions">
            <button className="header-icon-button" onClick={() => setInfoOpen(true)} aria-label="Information" title="Information"><Info size={17}/></button>
            <button className="header-icon-button logout-icon-button" onClick={signOut} disabled={authLoading} aria-label="Logout" title="Logout">
              {authLoading ? <LoaderCircle className="spin" size={16}/> : <LogOut size={16}/>}
            </button>
          </div>
        ) : (
          <button className="nav-login" onClick={openLogin}>Login <ArrowUpRight size={14}/></button>
        )}
      </nav>
    </header>
  )

  useEffect(() => {
    if (!user || dashboardTab !== 'home') return
    let cancelled = false
    const loadIpLocation = async () => {
      setIpLocationLoading(true)
      setIpLocationError('')
      try {
        const response = await fetch('https://ipapi.co/json/')
        if (!response.ok) throw new Error('IP location lookup unavailable')
        const data = await response.json()
        if (!data || data.error) throw new Error(data?.reason || 'IP location unavailable')
        if (!cancelled) setIpLocation({
          city: data.city || '',
          region: data.region || '',
          country: data.country_name || data.country || '',
          countryCode: data.country_code || '',
          ip: data.ip || ''
        })
      } catch (error) {
        if (!cancelled) setIpLocationError('Location from IP is temporarily unavailable.')
      } finally {
        if (!cancelled) setIpLocationLoading(false)
      }
    }
    loadIpLocation()
    return () => { cancelled = true }
  }, [user, dashboardTab, vpnActive])

  if (page === 'login' && !user) {
    return (
      <main className="auth-page page-transition">        <NativeUpdatePrompt />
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
      <main className="dashboard-page page-transition">        <NativeUpdatePrompt />
        <div className="ambient ambient-one" /><div className="ambient ambient-two" />
        {Header()}
        <section className="dashboard-content page-width" style={dashboardContentMinHeight ? { minHeight: `${dashboardContentMinHeight}px` } : undefined}>
          {dashboardTab === 'home' && <>
            <div className="dashboard-eyebrow"><span className="dashboard-pulse"/> RWBZ / PERSONAL SPACE</div>
            <div className="dashboard-welcome"><div><p className="section-index">ACCOUNT OVERVIEW</p><h1>Welcome back<span>.</span></h1><p className="dashboard-subtitle">Your RWBZ space is ready.</p></div><div className="dashboard-orbit"><div className="planet-ring"/><div className="planet-core"><Orbit size={38}/></div></div></div>
            <article className="where-ip-card"><div className="where-ip-top"><span className="where-ip-icon"><Globe2 size={18}/></span><span className="where-ip-label">WHERE I AM</span><span className="where-ip-source">IP LOCATION</span></div><div className="where-ip-place">{ipLocationLoading ? 'Locating…' : ipLocation ? [ipLocation.city, ipLocation.country].filter(Boolean).join(', ') || ipLocation.countryCode : 'Location unavailable'}</div><div className="where-ip-meta">{ipLocationLoading ? 'Checking public IP address' : ipLocationError || (ipLocation?.ip ? 'Public IP · ' + ipLocation.ip : 'Based on your current public IP')}</div></article>
            <article className="account-panel"><div className="account-panel-top"><span className="account-avatar"><UserRound size={21}/></span><span className="account-status"><Check size={13}/> SIGNED IN</span></div><p className="section-index">GOOGLE ACCOUNT</p><h2>{user.user_metadata?.full_name || user.user_metadata?.name || 'RWBZ Member'}</h2><p className="account-email">{user.email}</p></article>
            <div className="dashboard-section-label"><span>01 / YOUR SPACE</span><span>RWBZ</span></div>
            <div className="dashboard-feature-grid"><article><Globe2 size={20}/><h3>Global locations</h3><p>Server location controls will live here.</p></article><article><Zap size={20}/><h3>Quick access</h3><p>Your account area is ready to be configured.</p></article><article><ShieldCheck size={20}/><h3>Account</h3><p>Your Google sign-in is connected.</p></article></div>
            <p className="dashboard-disclaimer">RWBZ connection controls are available in the Activate tab.</p>
          </>}
          {dashboardTab === 'activate' && <section className="dashboard-placeholder-view vpn-control-view"><div className={vpnActive ? 'activate-visual vpn-active' : 'activate-visual'}><div className="activate-ring"><Power size={38}/></div></div>{isNativeRwbz ? <><button className="vpn-action-button" onClick={vpnActive ? deactivateConnection : activateConnection} disabled={vpnBusy}>{vpnBusy ? <><LoaderCircle className="spin" size={17}/> PLEASE WAIT...</> : vpnActive ? 'TURN OFF' : 'TURN ON'}</button><button className="vpn-key-toggle" onClick={() => setVpnKeyOpen((open) => !open)}>{vpnKeyOpen ? 'HIDE PUBLIC KEY' : 'PUBLIC KEY'} <span>{vpnKeyOpen ? '−' : '+'}</span></button>{vpnKeyOpen && <div className="vpn-key-panel"><div><span className="section-index">DEVICE PUBLIC KEY</span><p>{vpnIdentity || 'Preparing secure device identity...'}</p></div><button onClick={copyVpnIdentity} disabled={!vpnIdentity}>COPY</button></div>}</> : <p className="vpn-setup-note">VPN control is available in the RWBZ Android app.</p>}{vpnNotice && <p className="vpn-feedback" role="status">{vpnNotice}</p>}{vpnError && <p className="vpn-feedback vpn-feedback-error" role="alert">{vpnError}</p>}</section>}
          {dashboardTab === 'profile' && <section className="dashboard-profile-view"><div className="profile-google-avatar">{(user.user_metadata?.avatar_url || user.user_metadata?.picture) ? <img src={user.user_metadata?.avatar_url || user.user_metadata?.picture} alt="Google profile" referrerPolicy="no-referrer"/> : <UserRound size={54}/>}</div><h1 className="profile-google-name">{user.user_metadata?.full_name || user.user_metadata?.name || 'RWBZ Member'}</h1><div className="profile-actions"><button className="profile-signout" onClick={signOut} disabled={authLoading}>{authLoading ? <LoaderCircle className="spin" size={16}/> : <LogOut size={16}/>} Logout</button><button className="profile-report" type="button" disabled>Report</button></div></section>}
        </section>
        <nav className="dashboard-bubble-nav" aria-label="Dashboard navigation">
          <button className={dashboardTab === 'home' ? 'dashboard-nav-item active' : 'dashboard-nav-item'} onClick={() => setDashboardTab('home')} aria-label="Home" title="Home"><House size={19}/></button>
          <button className={dashboardTab === 'activate' ? 'dashboard-nav-item active' : 'dashboard-nav-item'} onClick={() => setDashboardTab('activate')} aria-label="Activate" title="Activate"><Power size={19}/></button>
          <button className={dashboardTab === 'profile' ? 'dashboard-nav-item active' : 'dashboard-nav-item'} onClick={() => setDashboardTab('profile')} aria-label="Profile" title="Profile"><UserRound size={19}/></button>
        </nav>
        {infoOpen && <div className="info-overlay" onClick={() => setInfoOpen(false)}><section className="info-dialog" role="dialog" aria-modal="true" aria-labelledby="info-title" onClick={(event) => event.stopPropagation()}><button className="info-close" onClick={() => setInfoOpen(false)} aria-label="Close information">×</button><span className="info-dialog-icon"><Info size={21}/></span><p className="section-index">RWBZ / INFORMATION</p><h2 id="info-title">A little about RWBZ.</h2><p>RWBZ is a space for managing your account and, in the future, accessing public and global server locations.</p><div className="info-note"><ShieldCheck size={16}/><span>RWBZ includes an embedded WireGuard connection service. Android will ask for VPN permission the first time you activate it.</span></div><span className="info-credit">DEVELOPED BY ZELLOO</span></section></div>}
      </main>
    )
  }

  return (
    <main className="landing page-transition">      <NativeUpdatePrompt />
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      {Header()}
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
    </main>
  )
}
