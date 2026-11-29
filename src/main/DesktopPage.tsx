import { useState } from 'react'
import { PET_STATE_LABEL, STATE_TO_EMOTION, type PetSettings, type PetState } from '../lib/types'
import { petImage } from '../lib/pets'
import { shrinkImage } from '../lib/image'
import { Wizard, previewLabel } from './Wizard'

interface DesktopPageProps {
  settings: PetSettings
  onPatch: (partial: Partial<PetSettings>) => void
  notify: (message: string) => void
}

const STATES: PetState[] = ['idle', 'pet', 'happy', 'sleep']

const STATE_HINT: Record<PetState, string> = {
  idle: '安静',
  pet: '舒服',
  happy: '兴奋',
  sleep: '困了',
}

export function DesktopPage({ settings, onPatch, notify }: DesktopPageProps) {
  const [wizardOpen, setWizardOpen] = useState(false)
  const [preview, setPreview] = useState<PetState>('idle')

  const active = settings.activePet
  const custom = active === 'custom' ? settings.customPet : null
  const previewSrc = custom ? custom.states[preview] : petImage(active, STATE_TO_EMOTION[preview])

  const uploadCustom = async (): Promise<boolean> => {
    if (!window.petApi) {
      notify('请在桌面应用里上传图片')
      return false
    }
    const res = await window.petApi.pickImages(4)
    if (res.canceled) return false
    if (!res.images || res.images.length < 4) {
      notify('需要选择 4 张图片')
      return false
    }
    try {
      const shrunk = await Promise.all(res.images.map((image) => shrinkImage(image)))
      onPatch({
        customPet: {
          name: '我的宠物',
          states: { idle: shrunk[0], pet: shrunk[1], happy: shrunk[2], sleep: shrunk[3] },
        },
        activePet: 'custom',
      })
      notify('自定义宠物已保存')
      return true
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err))
      return false
    }
  }

  const applySize = (value: number) => {
    onPatch({ desktop: { ...settings.desktop, size: value } })
    window.petApi?.setPetSize(value).catch(() => {})
  }

  return (
    <main className="g-page">
      <span className="g-kicker">
        <i />
        Desktop / 02
      </span>
      <h1 className="g-page-title">桌面宠物</h1>
      <p className="g-lead">调整桌宠的大小与反馈，也可以把手势映射成你自己的模板。</p>

      <section className="g-group">
        <h2>尺寸</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>桌宠大小</b>
            <em>窗口按比例缩放，最大 1.4 倍</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={settings.desktop.size}
              style={{
                background: `linear-gradient(to right, rgba(28,27,24,0.72) ${
                  Math.round(((settings.desktop.size - 0.7) / 0.7) * 100)
                }%, rgba(28,27,24,0.12) ${Math.round(((settings.desktop.size - 0.7) / 0.7) * 100)}%)`,
              }}
              onChange={(event) => applySize(Number(event.target.value))}
            />
            <span>{Math.round(settings.desktop.size * 100)}%</span>
          </div>
        </div>
      </section>

      <section className="g-group">
        <h2>反馈</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>音效</b>
            <em>互动时播放一声轻响</em>
          </div>
          <div className="g-row-control">
            <button
              className="g-switch"
              data-on={settings.desktop.sound}
              onClick={() => onPatch({ desktop: { ...settings.desktop, sound: !settings.desktop.sound } })}
            >
              <i />
            </button>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>震动</b>
            <em>互动时桌宠轻轻抖一下</em>
          </div>
          <div className="g-row-control">
            <button
              className="g-switch"
              data-on={settings.desktop.vibration}
              onClick={() => onPatch({ desktop: { ...settings.desktop, vibration: !settings.desktop.vibration } })}
            >
              <i />
            </button>
          </div>
        </div>
      </section>

      <section className="g-group">
        <h2>宠物状态</h2>
        <div className="g-state">
          <div className="g-state-list">
            {STATES.map((state) => (
              <button key={state} data-active={preview === state} onClick={() => setPreview(state)}>
                <b>{PET_STATE_LABEL[state]}</b>
                <em>{STATE_HINT[state]}</em>
              </button>
            ))}
            <p className="wz-tip">{previewLabel(preview)}</p>
          </div>
          <img className="g-state-img" src={previewSrc} alt={PET_STATE_LABEL[preview]} />
        </div>
      </section>

      <section className="g-group">
        <h2>手势配置</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>配置流程</b>
            <em>选择宠物 → 选择手势 → 选择反馈 → 预览 → 保存</em>
          </div>
          <div className="g-row-control">
            <button className="g-link g-link--strong" onClick={() => setWizardOpen(true)}>
              开始配置
            </button>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>自定义宠物</b>
            <em>上传 4 张图：待机、被抚摸、开心、睡觉</em>
          </div>
          <div className="g-row-control">
            <button className="g-link" onClick={uploadCustom}>
              上传图片
            </button>
          </div>
        </div>
      </section>

      {wizardOpen && (
        <Wizard
          settings={settings}
          onClose={() => setWizardOpen(false)}
          onSave={(activePet, mapping) => {
            onPatch({ activePet, mapping })
            setWizardOpen(false)
            notify('配置已保存')
          }}
          onUploadCustom={uploadCustom}
          notify={notify}
        />
      )}
    </main>
  )
}
