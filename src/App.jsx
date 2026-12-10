import { useState } from 'react'
import { Activity, ArrowDownToLine, ArrowUpFromLine, ChevronDown, Globe2, ShieldCheck, Zap } from 'lucide-react'

const locations = [
  { name: 'Singapore', code: 'SG', ping: '24 ms', flag: '🇸🇬' },
  { name: 'Japan', code: 'JP', ping: '68 ms', flag: '🇯🇵' },
  { name: 'United States', code: 'US', ping: '182 ms', flag: '🇺🇸' },
]

export default function App() {
  const [connected, setConnected] = useState(false)
  const [selected, setSelected] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const server = locations[selected]

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><ShieldCheck size={21}/></span><span>RW <b>by Zello</b></span></a>
        <span className="secure-label"><span className="live-dot"/> PRIVATE NETWORK</span>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line"/> YOUR CONNECTION, YOUR CONTROL</div>
        <h1>Browse with<br/><span>more freedom.</span></h1>
        <p className="intro">A clean, simple connection dashboard. Choose a server and manage your session from one place.</p>
      </section>

      <section className="connection-card">
        <div className="card-top">
          <div><div className="section-kicker">CONNECTION STATUS</div><h2>{connected ? 'Ready to explore' : 'You are disconnected'}</h2></div>
          <span className={connected ? 'status-pill on' : 'status-pill'}><i/>{connected ? 'CONNECTED' : 'NOT CONNECTED'}</span>
        </div>
        <div className={connected ? 'orb-wrap active' : 'orb-wrap'}>
          <div className="orb-ring ring-one"/><div className="orb-ring ring-two"/>
          <button className="power-button" onClick={() => setConnected(v => !v)} aria-label={connected ? 'Disconnect' : 'Connect'}>
            <Zap size={30} fill={connected ? 'currentColor' : 'none'}/>
            <span>{connected ? 'DISCONNECT' : 'CONNECT'}</span>
          </button>
        </div>
        <p className="connection-hint">{connected ? 'Demo mode active. No VPN tunnel is established.' : 'Select a location, then tap connect to preview the interface.'}</p>
        <div className="server-picker">
          <div className="server-label"><Globe2 size={16}/> SERVER LOCATION</div>
          <button className="server-select" onClick={() => setMenuOpen(v => !v)}>
            <span className="flag">{server.flag}</span><span className="server-name">{server.name}<small>{server.code} · {server.ping}</small></span><ChevronDown size={18} className={menuOpen ? 'chevron rotate' : 'chevron'}/>
          </button>
          {menuOpen && <div className="server-menu">{locations.map((item, i) => <button key={item.code} onClick={() => {setSelected(i);setMenuOpen(false)}}><span>{item.flag}</span><span>{item.name}<small>{item.ping}</small></span></button>)}</div>}
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card"><div className="stat-icon"><ArrowDownToLine size={18}/></div><span>DOWNLOAD</span><strong>0.0 <small>Mbps</small></strong><div className="stat-foot">Session traffic</div></div>
        <div className="stat-card"><div className="stat-icon"><ArrowUpFromLine size={18}/></div><span>UPLOAD</span><strong>0.0 <small>Mbps</small></strong><div className="stat-foot">Session traffic</div></div>
      </section>

      <section className="info-strip"><div className="info-icon"><Activity size={18}/></div><div><b>Connection preview</b><p>Live speed, latency and traffic metrics will appear when a real VPN backend is connected.</p></div></section>
      <footer>RW BY ZELLO <span>·</span> BUILT FOR A BETTER CONNECTION</footer>
    </main>
  )
}