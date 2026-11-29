import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { PetMachine, levelFromExp, type MachineView } from './pet/machine'
import { useGesture } from './gesture/useGesture'
import { DebugPanel } from './components/DebugPanel'
import { Calibration } from './components/Calibration'
import { CrossfadeImage } from './components/CrossfadeImage'
import { CrossfadeVideo } from './components/CrossfadeVideo'
import { BUILTIN_VOICE_PACKS, playSoundFile, playSynth, soundFor } from './lib/audio'
import { EMOTION_TO_STATE, GESTURE_LABELS, MOOD_LABEL, REACTIONS, STATE_TO_EMOTION, type Emotion, type GestureId, type PetSettings, type PetStats, type VoicePack } from './lib/types'
import { artSources, clipFor, clipsOf, getBuiltinPet, isVideoPet, petImage, petPoster, petVideo } from './lib/pets'
import './styles.css'
import './pet-window.css'

const FALLBACK_SETTINGS: PetSettings = {
  port: 47821,
  activePet: 'mochi',
  features: { emotion: true, memory: true, growth: false },
  desktop: { size: 1, sound: true, vibration: false, autoPlay: true, autoPlayMs: 6500 },
  voice: { enabled: true, volume: 0.6, packId: 'chime' },
  mapping: {},
  customPet: null,
  gesture: { minConfidence: 0.6, stableFrames: 5, cooldownMs: 3000 },
  pet: { name: '麻薯', affection: 50, energy: 80, exp: 0 },
}

interface LogEntry {
  id: number
  time: string
  gesture: string
  label: string
}

export default function App() {
  const [settings, setSettings] = useState<PetSettings | null>(null)
  const [port, setPort] = useState<number | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        if (window.petApi) {
          const [s, info] = await Promise.all([window.petApi.getSettings(), window.petApi.getApiInfo()])
          if (cancelled) return
          setSettings(s)
          setPort(info.port)
        } else {
          if (cancelled) return
          const preview = new URLSearchParams(window.location.search).get('pet')
          setSettings({ ...FALLBACK_SETTINGS, activePet: preview ?? 'mochi' })
        }
      } catch (err) {
        if (!cancelled) setBootError(err instanceof Error ? err.message : String(err))
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!window.petApi) return
    return window.petApi.onSettingsChange((next) => setSettings(next))
  }, [])

  if (bootError) return <div className="pw-error">启动失败：{bootError}</div>
  if (!settings) return <div className="pw-boot">正在唤醒…</div>

  return <PetApp settings={settings} port={port} onSettings={setSettings} />
}

function PetApp({
  settings,
  port,
  onSettings,
}: {
  settings: PetSettings
  port: number | null
  onSettings: (next: PetSettings) => void
}) {
  const machineRef = useRef<PetMachine>(new PetMachine(settings))
  const [view, setView] = useState<MachineView>(() => machineRef.current.current())
  const [ambient, setAmbient] = useState<Emotion>('idle')
  const [stats, setStats] = useState<PetStats>(settings.pet)
  const [log, setLog] = useState<LogEntry[]>([])
  const [panelOpen, setPanelOpen] = useState(false)
  const [clickThrough, setClickThrough] = useState(false)
  const [shake, setShake] = useState(false)
  const [calibrating, setCalibrating] = useState(false)
  const [voicePacks, setVoicePacks] = useState<VoicePack[]>(BUILTIN_VOICE_PACKS)
  const timerRef = useRef<number | null>(null)
  const ambientTimer = useRef<number | null>(null)
  const idRef = useRef(0)
  const activePet = settings.activePet ?? 'mochi'

  useEffect(() => {
    machineRef.current.updateSettings(settings)
  }, [settings])

  useEffect(() => {
    if (!window.petApi) return
    window.petApi
      .listVoicePacks()
      .then((result) => setVoicePacks([...BUILTIN_VOICE_PACKS, ...result.packs]))
      .catch(() => {})
  }, [settings.voice.packId])

  const onGesture = useCallback(
    (gesture: GestureId, confidence: number) => {
      const applied = machineRef.current.react(gesture, performance.now())
      if (!applied) return

      const mapped = settings.mapping?.[gesture]
      const nextView = mapped ? { ...applied.view, emotion: STATE_TO_EMOTION[mapped] } : applied.view
      setView(nextView)
      setLog((prev) =>
        [
          {
            id: (idRef.current += 1),
            time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
            gesture: GESTURE_LABELS[gesture],
            label: applied.view.label,
          },
          ...prev,
        ].slice(0, 30),
      )

      const feedbackState = mapped ?? EMOTION_TO_STATE[nextView.emotion]
      if (settings.desktop?.sound && settings.voice?.enabled) {
        const pack = voicePacks.find((p) => p.id === settings.voice.packId)
        const url = soundFor(pack, feedbackState)
        if (url) playSoundFile(url, settings.voice.volume)
        else playSynth(feedbackState, settings.voice.packId, settings.voice.volume)
      }
      if (settings.desktop?.vibration) {
        setShake(true)
        window.setTimeout(() => setShake(false), 420)
      }

      if (timerRef.current) window.clearTimeout(timerRef.current)
      const reaction = REACTIONS[gesture]
      const holdMs = Math.max(reaction.durationMs, 4200)
      timerRef.current = window.setTimeout(() => {
        setView(machineRef.current.tick(performance.now()))
      }, holdMs + 80)

      const event = {
        type: 'gesture' as const,
        gesture,
        reaction: reaction.label,
        confidence,
        affectionDelta: reaction.affectionDelta,
        countsForGrowth: reaction.countsForGrowth,
      }

      if (window.petApi) {
        window.petApi
          .sendEvent(event)
          .then((res) => setStats(res.pet))
          .catch(() => {})
      } else {
        setStats((prev) => ({
          ...prev,
          affection: Math.min(100, Math.max(0, prev.affection + reaction.affectionDelta)),
          exp: prev.exp + (reaction.countsForGrowth && settings.features.growth ? 1 : 0),
        }))
      }
    },
    [settings.features.growth, settings.mapping, settings.desktop.sound, settings.desktop.vibration, settings.voice, voicePacks],
  )

  const gesture = useGesture(settings, onGesture)
  const { videoRef, status, error, current, hands, fps, openness, features, start, stop } = gesture

  useEffect(() => {
    start()
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      if (ambientTimer.current) window.clearInterval(ambientTimer.current)
    }
  }, [start])

  // Gentle auto-play: keep the poses flowing like a looped animation when idle.
  useEffect(() => {
    if (!settings.desktop?.autoPlay) {
      setAmbient('idle')
      return
    }
    const clips = clipsOf(activePet)
    const sequence: Emotion[] =
      activePet === 'custom'
        ? ['idle', 'curious', 'greet', 'sleepy']
        : isVideoPet(activePet) && clips.length > 1
          ? clips
          : ['idle', 'curious', 'greet', 'play', 'happy', 'love', 'sleepy', 'eat', 'hide']
    let index = 0
    ambientTimer.current = window.setInterval(() => {
      if (machineRef.current.current().gesture) return
      index = (index + 1) % sequence.length
      setAmbient(sequence[index])
    }, settings.desktop.autoPlayMs ?? 6500)
    return () => {
      if (ambientTimer.current) window.clearInterval(ambientTimer.current)
    }
  }, [activePet, settings.desktop.autoPlay, settings.desktop.autoPlayMs])

  useEffect(() => {
    if (!window.petApi) return
    return window.petApi.onClickThroughChange(setClickThrough)
  }, [])

  useEffect(() => {
    if (!window.petApi) return
    return window.petApi.onCalibrationStart(() => setCalibrating(true))
  }, [])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanelOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panelOpen])

  const patchFeatures = (key: keyof PetSettings['features'], value: boolean) => {
    const next: PetSettings = { ...settings, features: { ...settings.features, [key]: value } }
    onSettings(next)
    window.petApi?.setSettings({ features: next.features }).catch(() => {})
  }

  const { level, into, need } = levelFromExp(stats.exp)
  const emotion: Emotion = view.gesture ? view.emotion : ambient
  const moodText = MOOD_LABEL[emotion]
  const isCustom = activePet === 'custom' && !!settings.customPet
  const custom = isCustom ? settings.customPet : null
  const builtin = getBuiltinPet(activePet)
  const videoPet = !isCustom && isVideoPet(activePet)
  const customState = EMOTION_TO_STATE[emotion]
  const displayName = custom?.name || builtin.name

  const hint =
    view.label ||
    (status === 'error'
      ? '摄像头未连接'
      : status === 'loading'
        ? '正在加载…'
        : hands > 0
          ? `看到你的手 · ${fps}fps`
          : '比心 · 张开手掌 · 握拳')

  return (
    <div className="pw">
      <video ref={videoRef} className="video-source" muted playsInline />

      <div className="pw-preload" aria-hidden>
        {videoPet &&
          clipsOf(activePet)
            .filter((clip) => clip !== emotion)
            .map((clip) => (
              <video key={clip} src={petVideo(activePet, clip)} preload="auto" muted playsInline />
            ))}
      </div>

      <div className="pw-card" data-panel={panelOpen} data-shake={shake} onClick={() => onGesture('Thumb_Up', 1)}>
        <header className="pw-head">
          <span className="pw-name">{displayName}</span>
          <span className="pw-mood">{moodText}</span>
        </header>

        <figure className="pw-figure">
          <div className="pw-scale" style={{ '--open': openness } as CSSProperties}>
            <div className="pw-drift">
              {custom ? (
                <CrossfadeImage
                  src={custom.states[customState]}
                  alt={moodText}
                  sources={Object.values(custom.states)}
                />
              ) : videoPet ? (
                <CrossfadeVideo
                  src={petVideo(activePet, emotion)}
                  poster={petPoster(activePet, emotion)}
                  loop={clipFor(activePet, emotion) === 'idle'}
                />
              ) : (
                <CrossfadeImage src={petImage(activePet, emotion)} alt={moodText} sources={artSources(activePet)} />
              )}
            </div>
          </div>
        </figure>

        <footer className="pw-foot">
          <span className="pw-hint">{hint}</span>
          <div className="pw-actions" onClick={(e) => e.stopPropagation()}>
            <button title="管理界面" onClick={() => window.petApi?.openMain()}>
              ▤
            </button>
            <button title="调试面板" data-active={panelOpen} onClick={() => setPanelOpen((v) => !v)}>
              ⚙
            </button>
            <button title="隐藏到托盘" onClick={() => window.petApi?.close()}>
              ✕
            </button>
          </div>
        </footer>
      </div>

      {panelOpen && !calibrating && (
        <div className="pw-sheet" onClick={(e) => e.stopPropagation()}>
          <button className="pw-sheet-close" title="收起控制台（Esc）" onClick={() => setPanelOpen(false)}>
            ✕
          </button>
          <DebugPanel
            settings={settings}
            port={port}
            stats={stats}
            level={level}
            into={into}
            need={need}
            videoRef={videoRef}
            status={status}
            error={error}
            current={current}
            hands={hands}
            features={features}
            clickThrough={clickThrough}
            log={log}
            onStart={start}
            onStop={stop}
            onToggleFeature={patchFeatures}
            onTest={(g) => onGesture(g, 1)}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}

      {calibrating && (
        <Calibration
          features={features}
          onCancel={() => setCalibrating(false)}
          onSave={(calibration) => {
            const next = { ...settings, gesture: { ...settings.gesture, calibration } }
            onSettings(next)
            window.petApi?.setSettings({ gesture: next.gesture }).catch(() => {})
            setCalibrating(false)
          }}
        />
      )}

      {clickThrough && <div className="pw-toast">穿透模式 · Ctrl+Alt+P 退出</div>}
    </div>
  )
}
