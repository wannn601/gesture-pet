import { useEffect, useRef, useState } from 'react'
import './crossfade.css'

interface CrossfadeVideoProps {
  src: string
  poster?: string
  loop?: boolean
}

/**
 * A focus-pull dissolve between clips: the outgoing frame blurs back while the
 * incoming one eases into focus, with a soft highlight in the middle that hides
 * the pose mismatch. No circular wipe, so it reads as one continuous shot.
 */
export function CrossfadeVideo({ src, poster, loop = true }: CrossfadeVideoProps) {
  const [back, setBack] = useState<string | null>(null)
  const previous = useRef(src)

  useEffect(() => {
    if (previous.current === src) return
    setBack(previous.current)
    previous.current = src
    const timer = window.setTimeout(() => setBack(null), 1500)
    return () => window.clearTimeout(timer)
  }, [src])

  return (
    <div className="xv">
      {back && <video className="xv-back" src={back} autoPlay muted playsInline />}
      <video key={src} className="xv-front" src={src} poster={poster} autoPlay loop={loop} muted playsInline />
      <i className="xv-veil" aria-hidden />
    </div>
  )
}
