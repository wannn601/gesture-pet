import type { Emotion, Overlay } from '../lib/types'
import './pet.css'

function Eyes({ emotion }: { emotion: Emotion }) {
  if (emotion === 'sleepy') {
    return (
      <g stroke="#3a3330" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M84 102 q12 8 24 0" />
        <path d="M132 102 q12 8 24 0" />
      </g>
    )
  }

  if (emotion === 'happy') {
    return (
      <g stroke="#3a3330" strokeWidth="4.5" strokeLinecap="round" fill="none">
        <path d="M83 104 q13 -13 26 0" />
        <path d="M131 104 q13 -13 26 0" />
      </g>
    )
  }

  if (emotion === 'love') {
    return (
      <g fill="#e86a8a">
        <path d="M96 96c-6-6-16-2-16 6 0 7 10 12 16 17 6-5 16-10 16-17 0-8-10-12-16-6z" />
        <path d="M144 96c-6-6-16-2-16 6 0 7 10 12 16 17 6-5 16-10 16-17 0-8-10-12-16-6z" />
      </g>
    )
  }

  if (emotion === 'scared') {
    return (
      <g>
        <ellipse cx="96" cy="101" rx="15" ry="18" fill="#fffdf9" />
        <ellipse cx="144" cy="101" rx="15" ry="18" fill="#fffdf9" />
        <circle cx="96" cy="103" r="6" fill="#2f2a28" />
        <circle cx="144" cy="103" r="6" fill="#2f2a28" />
      </g>
    )
  }

  if (emotion === 'play') {
    return (
      <g fill="#3a3330">
        <circle cx="96" cy="102" r="11" />
        <circle cx="144" cy="102" r="11" />
        <circle cx="100" cy="98" r="3.5" fill="#fffdf9" />
        <circle cx="148" cy="98" r="3.5" fill="#fffdf9" />
      </g>
    )
  }

  // idle / curious / sad
  return (
    <g>
      <ellipse cx="96" cy="102" rx="11" ry="13" fill="#332d2a" />
      <ellipse cx="144" cy="102" rx="11" ry="13" fill="#332d2a" />
      <circle cx="100" cy="97" r="4" fill="#fffdf9" />
      <circle cx="148" cy="97" r="4" fill="#fffdf9" />
    </g>
  )
}

function Mouth({ emotion }: { emotion: Emotion }) {
  if (emotion === 'happy' || emotion === 'play') {
    return <path d="M108 124 q12 12 24 0" stroke="#7a4a4a" strokeWidth="3" fill="none" strokeLinecap="round" />
  }
  if (emotion === 'sad') {
    return <path d="M108 132 q12 -10 24 0" stroke="#7a4a4a" strokeWidth="3" fill="none" strokeLinecap="round" />
  }
  if (emotion === 'scared') {
    return <ellipse cx="120" cy="130" rx="7" ry="9" fill="#8c5353" />
  }
  return (
    <path
      d="M112 124 q8 8 16 0"
      stroke="#8a5a5a"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
  )
}

const OVERLAY_TEXT: Record<Exclude<Overlay, 'none'>, string[]> = {
  hearts: ['💗', '💕', '💖'],
  sweat: ['💧'],
  sparkle: ['✨', '✨'],
  note: ['♪', '♫'],
  zzz: ['💤'],
  tear: ['💧'],
}

function OverlayFX({ overlay }: { overlay: Overlay }) {
  if (overlay === 'none') return null
  return (
    <div className="pet-fx" data-fx={overlay} aria-hidden>
      {OVERLAY_TEXT[overlay].map((char, i) => (
        <span key={i} style={{ animationDelay: `${i * 0.22}s`, left: `${18 + i * 26}%` }}>
          {char}
        </span>
      ))}
    </div>
  )
}

export function Pet({ emotion, overlay }: { emotion: Emotion; overlay: Overlay }) {
  return (
    <div className="pet" data-emotion={emotion}>
      <div className="pet-shadow" />
      <svg viewBox="0 0 240 262" className="pet-svg" role="img" aria-label="手势宠物">
        <defs>
          <radialGradient id="furGrey" cx="40%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#efeae4" />
            <stop offset="55%" stopColor="#d5cec7" />
            <stop offset="100%" stopColor="#b9b1a9" />
          </radialGradient>
          <radialGradient id="furWhite" cx="50%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#fffdfa" />
            <stop offset="100%" stopColor="#f3ebe1" />
          </radialGradient>
          <linearGradient id="earGrey" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cdc5bd" />
            <stop offset="100%" stopColor="#a89f97" />
          </linearGradient>
          <filter id="fluff" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" />
          </filter>
        </defs>

        <g className="pet-body">
          <path
            className="pet-tail"
            d="M178 214 q46 -6 40 -52 q-3 -20 -16 -26"
            stroke="#c7bfb7"
            strokeWidth="17"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx="120" cy="196" rx="72" ry="56" fill="url(#furGrey)" filter="url(#fluff)" />
          <ellipse cx="120" cy="202" rx="48" ry="42" fill="url(#furWhite)" />
          <ellipse cx="92" cy="240" rx="20" ry="12" fill="#f7efe4" />
          <ellipse cx="148" cy="240" rx="20" ry="12" fill="#f7efe4" />
          <path d="M76 240 h32 M132 240 h32" stroke="#d8c9b8" strokeWidth="2" strokeLinecap="round" />
        </g>

        <g className="pet-head">
          <path d="M68 78 C63 52 66 38 77 35 C89 43 99 51 107 59 Z" fill="url(#earGrey)" />
          <path d="M172 78 C177 52 174 38 163 35 C151 43 141 51 133 59 Z" fill="url(#earGrey)" />
          <path d="M74 71 C72 56 74 48 80 46 C88 51 94 56 99 61 Z" fill="#e8a3a8" />
          <path d="M166 71 C168 56 166 48 160 46 C152 51 146 56 141 61 Z" fill="#e8a3a8" />

          <ellipse cx="120" cy="108" rx="68" ry="61" fill="url(#furGrey)" filter="url(#fluff)" />
          <ellipse cx="93" cy="120" rx="26" ry="22" fill="#fffaf4" opacity="0.95" />
          <ellipse cx="147" cy="120" rx="26" ry="22" fill="#fffaf4" opacity="0.95" />
          <ellipse cx="120" cy="140" rx="22" ry="16" fill="#fffaf4" opacity="0.9" />

          <g className="pet-eyes">
            <Eyes emotion={emotion} />
          </g>

          <path d="M120 116 l-6 5 h12 z" fill="#e58c9a" />
          <Mouth emotion={emotion} />

          <g stroke="#c9bfb5" strokeWidth="2" strokeLinecap="round" opacity="0.9">
            <path d="M96 128 l-34 -6" />
            <path d="M96 134 l-36 4" />
            <path d="M96 140 l-30 12" />
            <path d="M144 128 l34 -6" />
            <path d="M144 134 l36 4" />
            <path d="M144 140 l30 12" />
          </g>

          <ellipse cx="78" cy="126" rx="12" ry="7" fill="#efa7ad" opacity="0.55" />
          <ellipse cx="162" cy="126" rx="12" ry="7" fill="#efa7ad" opacity="0.55" />
        </g>
      </svg>
      <OverlayFX overlay={overlay} />
    </div>
  )
}
