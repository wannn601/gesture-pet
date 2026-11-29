import { useEffect, useRef } from 'react'
import { GESTURE_LABELS, type FeatureToggles, type GestureId, type PetSettings, type PetStats } from '../lib/types'
import type { DetectedGesture, GestureStatus } from '../gesture/useGesture'
import type { HandFeatures } from '../gesture/features'

interface LogEntry {
  id: number
  time: string
  gesture: string
  label: string
}

interface DebugPanelProps {
  settings: PetSettings
  port: number | null
  stats: PetStats
  level: number
  into: number
  need: number
  videoRef: React.RefObject<HTMLVideoElement | null>
  status: GestureStatus
  error: string | null
  current: DetectedGesture | null
  hands: number
  features: HandFeatures | null
  clickThrough: boolean
  log: LogEntry[]
  onStart: () => void
  onStop: () => void
  onToggleFeature: (key: keyof FeatureToggles, value: boolean) => void
  onClose: () => void
  onTest: (gesture: GestureId) => void
}

const TEST_GESTURES: GestureId[] = [
  'Open_Palm',
  'ILoveYou',
  'Closed_Fist',
  'One',
  'Two',
  'Three',
  'Pinch',
  'OK',
  'Rock',
]

function CameraMirror({ source }: { source: React.RefObject<HTMLVideoElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let raf = 0
    const draw = () => {
      const video = source.current
      const canvas = canvasRef.current
      if (video && canvas && video.readyState >= 2) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.save()
          ctx.scale(-1, 1)
          ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height)
          ctx.restore()
        }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [source])

  return <canvas ref={canvasRef} width={320} height={240} className="cam" />
}

export function DebugPanel(props: DebugPanelProps) {
  const { settings, port, stats, level, into, need, videoRef, status, error, current, hands, features, log } = props

  return (
    <section className="panel">
      <div className="panel-head">
        <span>控制台</span>
        <button className="link-btn" onClick={props.onClose}>
          收起
        </button>
      </div>

      <div className="panel-camera">
        <CameraMirror source={videoRef} />
        <div className="panel-camera-meta">
          <span>状态：{status}</span>
          <span>手：{hands}</span>
          <span>
            {current ? `${GESTURE_LABELS[current.gesture]} ${Math.round(current.confidence * 100)}%` : '未识别'}
          </span>
          {features && (
            <div className="finger-row">
              {(['thumb', 'index', 'middle', 'ring', 'pinky'] as const).map((finger, index) => (
                <span key={finger} className="finger" data-on={features.extended[finger]}>
                  {['拇', '食', '中', '无', '小'][index]}
                </span>
              ))}
              <span className="pinch-value">捏合 {features.pinchRatio.toFixed(2)}</span>
            </div>
          )}
          {error && <span className="error-text">{error}</span>}
          <div className="row-btns">
            <button className="btn" onClick={props.onStart} disabled={status === 'running' || status === 'loading'}>
              开启摄像头
            </button>
            <button className="btn btn--ghost" onClick={props.onStop} disabled={status !== 'running'}>
              停止
            </button>
          </div>
        </div>
      </div>

      <div className="panel-stats">
        <div className="stat">
          <span>好感 {stats.affection}</span>
          <div className="bar">
            <i style={{ width: `${stats.affection}%` }} />
          </div>
        </div>
        <div className="stat">
          <span>精力 {stats.energy}</span>
          <div className="bar bar--energy">
            <i style={{ width: `${stats.energy}%` }} />
          </div>
        </div>
        <div className="stat">
          <span>
            Lv.{level} · {into}/{need}
          </span>
          <div className="bar bar--exp">
            <i style={{ width: `${Math.min(100, (into / need) * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="panel-section">
        <div className="section-title">功能开关</div>
        {(
          [
            ['emotion', '情绪与好感', '手势会改变心情和好感值'],
            ['memory', '记忆', '记录互动，写入本地 events.jsonl'],
            ['growth', '成长', '互动积累经验与等级'],
          ] as const
        ).map(([key, label, hint]) => (
          <label className="toggle" key={key}>
            <input
              type="checkbox"
              checked={settings.features[key]}
              onChange={(e) => props.onToggleFeature(key, e.target.checked)}
            />
            <span>
              <b>{label}</b>
              <em>{hint}</em>
            </span>
          </label>
        ))}
      </div>

      <div className="panel-section">
        <div className="section-title">无手势时手动测试</div>
        <div className="test-row">
          {TEST_GESTURES.map((g) => (
            <button key={g} className="btn btn--chip" onClick={() => props.onTest(g)}>
              {GESTURE_LABELS[g]}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <div className="section-title">最近互动</div>
        <ul className="log">
          {log.length === 0 && <li className="log-empty">还没有互动记录</li>}
          {log.slice(0, 6).map((entry) => (
            <li key={entry.id}>
              <time>{entry.time}</time>
              <span>{entry.gesture}</span>
              <em>{entry.label}</em>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel-foot">
        <span>API 端口 {port ?? '—'}</span>
        <code>http://127.0.0.1:{port ?? 47821}/api/health</code>
      </div>
    </section>
  )
}
