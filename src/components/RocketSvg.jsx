export default function RocketSvg() {
  return (
    <svg className="rk-svg" viewBox="0 0 170 64" aria-hidden="true">
      <polygon className="rk-flame-outer" points="130,24 168,32 130,40" />
      <polygon className="rk-flame-inner" points="130,28 154,32 130,36" />
      <polygon className="rk-fin" points="92,18 116,2 130,4 122,20" />
      <polygon className="rk-fin" points="92,46 116,62 130,60 122,44" />
      <rect className="rk-nozzle" x="122" y="23" width="9" height="18" rx="2" />
      <path className="rk-body" d="M6 32 C28 9 82 8 124 17 L124 47 C82 56 28 55 6 32 Z" />
      <rect className="rk-band" x="92" y="14" width="9" height="36" />
      <circle className="rk-window-ring" cx="52" cy="32" r="11" />
      <circle className="rk-window" cx="52" cy="32" r="7.5" />
    </svg>
  )
}
