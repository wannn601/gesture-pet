import { useCallback, useEffect, useRef, useState } from 'react'
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision'
import type { GestureId, PetSettings } from '../lib/types'

export type GestureStatus = 'idle' | 'loading' | 'running' | 'error'

export interface DetectedGesture {
  gesture: GestureId
  confidence: number
}

const KNOWN: GestureId[] = [
  'Open_Palm',
  'Closed_Fist',
  'ILoveYou',
  'Victory',
  'Thumb_Up',
  'Thumb_Down',
  'Pointing_Up',
]

const DETECT_INTERVAL_MS = 66 // ~15 fps is plenty for gestures
const NONE = 'None'

function isGestureId(name: string): name is GestureId {
  return (KNOWN as string[]).includes(name)
}

/** 0 = closed fist, 1 = fingers fully spread. Drives the continuous "push in". */
function handOpenness(landmarks: Array<{ x: number; y: number }>): number {
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
  const palm = dist(landmarks[0], landmarks[9]) || 1e-6
  const tips = [4, 8, 12, 16, 20]
  const avg = tips.reduce((sum, i) => sum + dist(landmarks[0], landmarks[i]), 0) / tips.length
  return Math.min(1, Math.max(0, (avg / palm - 1.25) / 0.75))
}

export function useGesture(settings: PetSettings, onGesture: (gesture: GestureId, confidence: number) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const recognizerRef = useRef<GestureRecognizer | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const lastDetectRef = useRef(0)
  const lastVideoTimeRef = useRef(-1)
  const bufferRef = useRef<string[]>([])
  const lastEmitRef = useRef(0)
  const genRef = useRef(0)

  const settingsRef = useRef(settings)
  const callbackRef = useRef(onGesture)
  settingsRef.current = settings
  callbackRef.current = onGesture

  const [status, setStatus] = useState<GestureStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<DetectedGesture | null>(null)
  const [hands, setHands] = useState(0)
  const [fps, setFps] = useState(0)
  const [openness, setOpenness] = useState(0)

  const stop = useCallback(() => {
    genRef.current += 1
    runningRef.current = false
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    recognizerRef.current?.close()
    recognizerRef.current = null
    bufferRef.current = []
    setStatus('idle')
    setCurrent(null)
    setHands(0)
    setFps(0)
    setOpenness(0)
  }, [])

  const start = useCallback(async () => {
    if (runningRef.current) return
    const gen = (genRef.current += 1)
    setStatus('loading')
    setError(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      })
      if (gen !== genRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      const video = videoRef.current
      if (!video) throw new Error('video element missing')
      video.srcObject = stream
      await video.play()
      if (gen !== genRef.current) return

      const vision = await FilesetResolver.forVisionTasks('./wasm')
      const base = import.meta.env.BASE_URL

      const create = async (delegate: 'GPU' | 'CPU') =>
        GestureRecognizer.createFromOptions(vision, {
          baseOptions: { modelAssetPath: `${base}models/gesture_recognizer.task`, delegate },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        })

      let recognizer: GestureRecognizer
      try {
        recognizer = await create('GPU')
      } catch {
        recognizer = await create('CPU')
      }
      if (gen !== genRef.current) {
        recognizer.close()
        return
      }
      recognizerRef.current = recognizer
      runningRef.current = true
      setStatus('running')

      const startedAt = performance.now()
      let frames = 0

      const loop = () => {
        if (!runningRef.current) return
        rafRef.current = requestAnimationFrame(loop)

        const video = videoRef.current
        if (!video || video.readyState < 2) return

        const now = performance.now()
        if (now - lastDetectRef.current < DETECT_INTERVAL_MS) return
        if (video.currentTime === lastVideoTimeRef.current) return
        lastDetectRef.current = now
        lastVideoTimeRef.current = video.currentTime

        const result = recognizer.recognizeForVideo(video, now)
        const handCount = result.landmarks?.length ?? 0
        setHands(handCount)

        const landmarks = result.landmarks?.[0]
        if (landmarks && landmarks.length >= 21) {
          const next = handOpenness(landmarks)
          setOpenness((prev) => (Math.abs(prev - next) > 0.04 ? next : prev))
        } else {
          setOpenness(0)
        }

        const category = result.gestures?.[0]?.[0]
        const name = category?.categoryName ?? NONE
        const score = category?.score ?? 0

        if (isGestureId(name) && score >= settingsRef.current.gesture.minConfidence) {
          setCurrent({ gesture: name, confidence: score })
        } else {
          setCurrent(null)
        }

        // Debounce: require N consecutive identical detections.
        const buffer = bufferRef.current
        buffer.push(isGestureId(name) && score >= settingsRef.current.gesture.minConfidence ? name : NONE)
        if (buffer.length > settingsRef.current.gesture.stableFrames) buffer.shift()

        const stable = settingsRef.current.gesture.stableFrames
        if (buffer.length === stable) {
          const first = buffer[0]
          const allSame = first !== NONE && buffer.every((g) => g === first)
          if (allSame && now - lastEmitRef.current > 600 && isGestureId(first)) {
            lastEmitRef.current = now
            bufferRef.current = []
            callbackRef.current(first, score)
          }
        }

        frames += 1
        if (now - startedAt > 1000) {
          setFps(Math.round((frames * 1000) / (now - startedAt)))
          frames = 0
        }
      }

      rafRef.current = requestAnimationFrame(loop)
    } catch (err) {
      if (gen !== genRef.current) return
      const message = err instanceof Error ? err.message : String(err)
      console.error('[gesture]', err)
      setError(
        message.includes('Permission') || message.includes('NotAllowed')
          ? '摄像头权限被拒绝，请在 Windows 设置里允许桌面应用使用摄像头'
          : message,
      )
      setStatus('error')
      runningRef.current = false
    }
  }, [])

  useEffect(() => {
    return () => stop()
  }, [stop])

  return { videoRef, status, error, current, hands, fps, openness, start, stop }
}
