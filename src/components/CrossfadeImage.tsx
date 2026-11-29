import { useEffect, useRef, useState } from 'react'
import './crossfade.css'

interface CrossfadeImageProps {
  src: string
  alt?: string
  /** all images that may be shown here, preloaded to avoid a flash */
  sources?: string[]
}

/**
 * Soft "bloom" dissolve between two images: the incoming frame grows from the
 * centre with a feathered mask while the outgoing one blurs away. Modelled on
 * the FLORA flower reference, where the petals open continuously.
 */
export function CrossfadeImage({ src, alt = '', sources = [] }: CrossfadeImageProps) {
  const [back, setBack] = useState<string | null>(null)
  const previous = useRef(src)

  useEffect(() => {
    if (previous.current === src) return
    setBack(previous.current)
    previous.current = src
    const timer = window.setTimeout(() => setBack(null), 1000)
    return () => window.clearTimeout(timer)
  }, [src])

  useEffect(() => {
    for (const source of sources) {
      const img = new Image()
      img.src = source
    }
  }, [sources])

  return (
    <div className="xf">
      {back && <img className="xf-back" src={back} alt="" draggable={false} />}
      <img key={src} className="xf-front" src={src} alt={alt} draggable={false} />
    </div>
  )
}
