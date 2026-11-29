import { useCallback, useEffect, useRef, useState } from 'react'
import { Pet } from './pet/Pet'
import { PetMachine, levelFromExp, type MachineView } from './pet/machine'
import { useGesture } from './gesture/useGesture'
import { DebugPanel } from './components/DebugPanel'
import { GESTURE_LABELS, REACTIONS, type GestureId, type PetSettings, type PetStats } from './lib/types'
import './styles.css'

const FALLBACK_SETTINGS: PetSettings = {
  port: 47821,
  features: { emotion: true, memory: true, growth: false },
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
          setSettings(FALLBACK_SETTINGS)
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

  if (bootError) return <div className="boot boot--error">启动失败：{bootError}</div>
  if (!settings) return <div className="boot">正在唤醒…</div>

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
  const [stats, setStats] = useState<PetStats>(settings.pet)
  const [log, setLog] = useState<LogEntry[]>([])
  const [panelOpen, setPanelOpen] = useState(true)
  const [clickThrough, setClickThrough] = useState(false)
  const timerRef = useRef<number | null>(null)
  const idRef = useRef(0)

  useEffect(() => {
    machineRef.current.updateSettings(settings)
  }, [settings])

  const onGesture = useCallback(
    (gesture: GestureId, confidence: number) => {
      const applied = machineRef.current.react(gesture, performance.now())
      if (!applied) return

      setView(applied.view)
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

      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        setView(machineRef.current.tick(performance.now()))
      }, REACTIONS[gesture].durationMs + 60)

      const reaction = REACTIONS[gesture]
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
    [settings.features.growth],
  )

  const gesture = useGesture(settings, onGesture)
  const { videoRef, status, error, current, hands, fps, start, stop } = gesture

  useEffect(() => {
    start()
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [start])

  useEffect(() => {
    if (!window.petApi) return
    return window.petApi.onClickThroughChange(setClickThrough)
  }, [])

  const patchFeatures = (key: keyof PetSettings['features'], value: boolean) => {
    const next: PetSettings = { ...settings, features: { ...settings.features, [key]: value } }
    onSettings(next)
    window.petApi?.setSettings({ features: next.features }).catch(() => {})
  }

  const { level, into, need } = levelFromExp(stats.exp)

  const statusText =
    status === 'running'
      ? hands > 0
        ? `检测到手 · ${fps}fps`
        : `等待手势 · ${fps}fps`
      : status === 'loading'
        ? '正在加载手势模型…'
        : status === 'error'
          ? (error ?? '摄像头异常')
          : '摄像头未启动'

  return (
    <div className="app">
      <video ref={videoRef} className="video-source" muted playsInline />
      <header className="drag-bar">
        <span className="pet-name">{stats.name}</span>
        <div className="win-actions">
          <button className="icon-btn" title="管理界面" onClick={() => window.petApi?.openMain()}>
            ▤
          </button>
          <button
            className="icon-btn"
            title={panelOpen ? '收起面板' : '打开面板'}
            onClick={() => setPanelOpen((v) => !v)}
          >
            ⚙
          </button>
          <button
            className="icon-btn"
            title="穿透模式（Ctrl+Alt+P 切换回来）"
            onClick={() => window.petApi?.setClickThrough(true)}
          >
            ◌
          </button>
          <button className="icon-btn" title="退出" onClick={() => window.petApi?.quit()}>
            ✕
          </button>
        </div>
      </header>

      <main className="stage">
        <Pet emotion={view.emotion} overlay={view.overlay} />
        <div className="bubble" data-visible={Boolean(view.label)}>
          {view.label || ' '}
        </div>
      </main>

      <div className="hud">
        <span className="chip">
          <i className="dot" data-state={status} />
          {statusText}
        </span>
        {current && (
          <span className="chip chip--gesture">
            {GESTURE_LABELS[current.gesture]} {Math.round(current.confidence * 100)}%
          </span>
        )}
        <span className="chip">Lv.{level}</span>
        <span className="chip">❤ {stats.affection}</span>
      </div>

      {!panelOpen && (
        <div className="exp-line" title={`${into}/${need} exp`}>
          <span style={{ width: `${Math.min(100, (into / need) * 100)}%` }} />
        </div>
      )}

      {panelOpen && (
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
          clickThrough={clickThrough}
          log={log}
          onStart={start}
          onStop={stop}
          onToggleFeature={patchFeatures}
          onTest={(g) => onGesture(g, 1)}
          onClose={() => setPanelOpen(false)}
        />
      )}

      {clickThrough && <div className="pass-through-hint">穿透模式已开启 · Ctrl+Alt+P 退出</div>}
    </div>
  )
}
