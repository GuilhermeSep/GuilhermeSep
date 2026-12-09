/**
 * Fundo: faixas vermelhas diagonais, como o giro de um poste de barbeiro
 * visto de perto. Movimento lento e contínuo (ação secundária); desliga
 * com "reduzir movimento".
 */
export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <svg className="backdrop__sweeps" viewBox="0 0 400 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sw1" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#5e0a10" stopOpacity="0" />
            <stop offset=".45" stopColor="#9e121b" stopOpacity=".85" />
            <stop offset="1" stopColor="#5e0a10" stopOpacity="0" />
          </linearGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
        </defs>
        <g filter="url(#soft)">
          <path className="sweep sweep--a" d="M-120 760 C 60 640, 260 520, 560 300 L 560 380 C 260 600, 60 720, -120 860 Z" fill="url(#sw1)" />
          <path className="sweep sweep--b" d="M-120 330 C 80 250, 240 160, 560 -40 L 560 20 C 240 220, 80 300, -120 380 Z" fill="url(#sw1)" opacity=".55" />
        </g>
      </svg>
      <div className="backdrop__grain" />
    </div>
  )
}
