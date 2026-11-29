import { useEffect, useMemo, useRef, useState } from 'react'
import type { GestureCalibration } from '../lib/types'
import type { HandFeatures } from '../gesture/features'

interface CalibrationProps {
  features: HandFeatures | null
  onCancel: () => void
  onSave: (calibration: GestureCalibration) => void
}

const STEPS = ['张开手掌', '握紧拳头', '拇指食指捏合']
const DURATION = 2600

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function Calibration({ features, onCancel, onSave }: CalibrationProps) {
  const [step, setStep] = useState(0)
  const [progress, setProgress] = useState(0)
  const samples = useRef<Record<number, HandFeatures[]>>({ 1: [], 2: [], 3: [] })
  const featuresRef = useRef(features)
  featuresRef.current = features

  useEffect(() => {
    if (step < 1 || step > 3) return
    const startedAt = performance.now()
    const timer = window.setInterval(() => {
      if (featuresRef.current) samples.current[step].push(featuresRef.current)
      const value = Math.min(1, (performance.now() - startedAt) / DURATION)
      setProgress(value)
      if (value >= 1) {
        window.clearInterval(timer)
        setProgress(0)
        setStep((current) => current + 1)
      }
    }, 140)
    return () => window.clearInterval(timer)
  }, [step])

  const result = useMemo<GestureCalibration>(() => {
    const open = samples.current[1]
    const fist = samples.current[2]
    const pinch = samples.current[3]
    const fingerAngle = (list: HandFeatures[]) =>
      avg(list.flatMap((item) => [item.angles.index, item.angles.middle, item.angles.ring, item.angles.pinky]))

    const openAngle = fingerAngle(open)
    const fistAngle = fingerAngle(fist)
    const straight = clamp(Math.round((openAngle + fistAngle) / 2), 105, 170)

    const fistReach = avg(fist.map((item) => item.indexReach))
    const openReach = avg(open.map((item) => item.indexReach))
    const pinchReach = avg(pinch.map((item) => item.indexReach))
    const reach = clamp((fistReach + Math.min(openReach || 1.6, pinchReach || 1.6)) / 2, 0.7, 1.8)

    const pinchRatio = avg(pinch.map((item) => item.pinchRatio))
    const openPinch = avg(open.map((item) => item.pinchRatio))
    const pinchThreshold = clamp((pinchRatio + (openPinch || 1)) / 2, 0.14, 0.5)

    return {
      straight,
      reach: Number(reach.toFixed(2)),
      pinch: Number(pinchThreshold.toFixed(2)),
    }
  }, [step])

  const current = features
  const dots = current ? current.extended : null

  return (
    <div className="cal">
      <header className="cal-head">
        <span>手势校准</span>
        <button onClick={onCancel}>✕</button>
      </header>

      {step === 0 && (
        <div className="cal-body">
          <p className="cal-title">把手放在镜头前</p>
          <p className="cal-hint">接下来按提示做 3 个动作，每个 2.6 秒。手离镜头 40–80cm，正面光。</p>
          <div className="cal-dots">
            {(['thumb', 'index', 'middle', 'ring', 'pinky'] as const).map((finger, index) => (
              <span key={finger} data-on={dots?.[finger]}>
                {['拇', '食', '中', '无', '小'][index]}
              </span>
            ))}
            {!dots && <em>未检测到手</em>}
          </div>
          <button className="cal-primary" onClick={() => setStep(1)} disabled={!dots}>
            开始
          </button>
        </div>
      )}

      {step >= 1 && step <= 3 && (
        <div className="cal-body">
          <p className="cal-step">第 {step} / 3 步</p>
          <p className="cal-title">{STEPS[step - 1]}</p>
          <p className="cal-hint">{step === 1 ? '五指张开，掌心朝向镜头' : step === 2 ? '握紧拳头，保持住' : '拇指和食指捏在一起'}</p>
          <div className="cal-bar">
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="cal-dots">
            {(['thumb', 'index', 'middle', 'ring', 'pinky'] as const).map((finger, index) => (
              <span key={finger} data-on={dots?.[finger]}>
                {['拇', '食', '中', '无', '小'][index]}
              </span>
            ))}
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="cal-body">
          <p className="cal-title">校准完成</p>
          <ul className="cal-result">
            <li>
              伸直角度 <b>{result.straight}°</b>
            </li>
            <li>
              捏合距离 <b>{result.pinch}</b>
            </li>
            <li>
              食指伸展 <b>{result.reach}</b>
            </li>
          </ul>
          <p className="cal-hint">保存后立即生效。如果手势变难触发，可以重新校准。</p>
          <div className="cal-actions">
            <button
              onClick={() => {
                samples.current = { 1: [], 2: [], 3: [] }
                setStep(1)
              }}
            >
              重新校准
            </button>
            <button className="cal-primary" onClick={() => onSave(result)}>
              保存
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
