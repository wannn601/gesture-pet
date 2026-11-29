import { useCallback, useEffect, useRef, useState } from 'react'
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision'
import type { GestureId, PetSettings } from '../lib/types'
import { extractFeatures, type HandFeatures } from './features'
import { classifyStatic } from './static'
import { classifyDynamic, type MotionSample } from './dynamic'

export type GestureStatus = 'idle' | 'loading' | 'running' | 'error'

export interface DetectedGesture {
  gesture: GestureId
  confidence: number
}

/** Categories MediaPipe's model can return; used as a fallback. */
const MP_GESTURES = [
  'Open_Palm',
  'Closed_Fist',
  'ILoveYou',
  'Victory',
  'Thumb_Up',
  'Thumb_Down',
  'Pointing_Up',
] as const

type MpGesture = (typeof MP_GESTURES)[number]

const DETECT_INTERVAL_MS = 66 // ~15 fps is plenty for gestures
const NONE = 'None'

function isMpGesture(name: string): name is MpGesture {
  return (MP_GESTURES as readonly string[]).includes(name)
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
  const lastFeaturesAtRef = useRef(0)
  const samplesRef = useRef<MotionSample[]>([])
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
  const [features, setFeatures] = useState<HandFeatures | null>(null)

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
    setFeatures(null)
    samplesRef.current = []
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
        let nextFeatures: HandFeatures | null = null
        let detected: GestureId | null = null
        let confidence = 0

        if (landmarks && landmarks.length >= 21) {
          const calibration = settingsRef.current.gesture.calibration
          nextFeatures = extractFeatures(landmarks, calibration?.straight ?? 150)
          const palm = landmarks[9]
          samplesRef.current.push({
            t: now,
            x: palm.x,
            y: palm.y,
            span: Math.hypot(landmarks[0].x - palm.x, landmarks[0].y - palm.y),
          })
          if (samplesRef.current.length > 48) samplesRef.current.shift()

          const custom = classifyStatic(
            nextFeatures,
            calibration ? { pinch: calibration.pinch, reach: calibration.reach } : undefined,
          )
          if (custom.gesture) {
            detected = custom.gesture
            confidence = custom.confidence
          }
          const nextOpenness = nextFeatures.openness
          setOpenness((prev) => (Math.abs(prev - nextOpenness) > 0.04 ? nextOpenness : prev))
        } else {
          samplesRef.current = []
          setOpenness(0)
        }

        // Motion gestures take priority while the hand is actually travelling.
        const motion = nextFeatures
          ? classifyDynamic(samplesRef.current, now)
          : { gesture: null as GestureId | null, confidence: 0 }
        if (motion.gesture) {
          detected = motion.gesture
          confidence = motion.confidence
        }

        if (!detected) {
          const category = result.gestures?.[0]?.[0]
          const name = category?.categoryName ?? NONE
          const score = category?.score ?? 0
          if (isMpGesture(name) && score >= settingsRef.current.gesture.minConfidence) {
            detected = name
            confidence = score
          }
        }

        if (now - lastFeaturesAtRef.current > 160) {
          lastFeaturesAtRef.current = now
          setFeatures(nextFeatures)
        }

        if (detected) {
          setCurrent({ gesture: detected, confidence })
        } else {
          setCurrent(null)
        }

        if (motion.gesture) {
          if (now - lastEmitRef.current > 800) {
            lastEmitRef.current = now
            bufferRef.current = []
            callbackRef.current(motion.gesture, motion.confidence)
          }
        } else {
          // Debounce: require N consecutive identical detections.
          const buffer = bufferRef.current
          buffer.push(detected ?? NONE)
          if (buffer.length > settingsRef.current.gesture.stableFrames) buffer.shift()

          const stable = settingsRef.current.gesture.stableFrames
          if (buffer.length === stable) {
            const first = buffer[0]
            const allSame = first !== NONE && buffer.every((g) => g === first)
            if (allSame && now - lastEmitRef.current > 600) {
              lastEmitRef.current = now
              bufferRef.current = []
              callbackRef.current(first as GestureId, confidence)
            }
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

  return { videoRef, status, error, current, hands, fps, openness, features, start, stop }
}
