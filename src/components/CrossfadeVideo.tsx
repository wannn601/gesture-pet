import { useEffect, useRef, useState } from 'react'
import './crossfade.css'

interface CrossfadeVideoProps {
  src: string
  poster?: string
}

/**
 * Same bloom dissolve as CrossfadeImage, but for looping clips. The outgoing
 * clip keeps playing while the incoming one grows in from the centre.
 */
export function CrossfadeVideo({ src, poster }: CrossfadeVideoProps) {
  const [back, setBack] = useState<string | null>(null)
  const previous = useRef(src)

  useEffect(() => {
    if (previous.current === src) return
    setBack(previous.current)
    previous.current = src
    const timer = window.setTimeout(() => setBack(null), 1000)
    return () => window.clearTimeout(timer)
  }, [src])

  return (
    <div className="xf">
      {back && <video className="xf-back" src={back} autoPlay loop muted playsInline />}
      <video key={src} className="xf-front" src={src} poster={poster} autoPlay loop muted playsInline />
    </div>
  )
}
