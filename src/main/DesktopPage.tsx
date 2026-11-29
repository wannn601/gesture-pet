import { useEffect, useState } from 'react'
import { PET_STATE_LABEL, STATE_TO_EMOTION, type PetSettings, type PetState, type VoicePack } from '../lib/types'
import { BUILTIN_VOICE_PACKS, playSoundFile, playSynth, soundFor } from '../lib/audio'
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
  const [packs, setPacks] = useState<VoicePack[]>(BUILTIN_VOICE_PACKS)

  useEffect(() => {
    window.petApi
      ?.listVoicePacks()
      .then((result) => setPacks([...BUILTIN_VOICE_PACKS, ...result.packs]))
      .catch(() => {})
  }, [])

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

  const importVoice = async () => {
    if (!window.petApi) {
      notify('请在桌面应用里导入语音包')
      return
    }
    const result = await window.petApi.importVoicePack()
    if (result.canceled) return
    if (result.error) {
      notify(result.error)
      return
    }
    if (result.packs) {
      setPacks([...BUILTIN_VOICE_PACKS, ...result.packs])
      notify('语音包已导入')
    }
  }

  const previewSound = (state: PetState) => {
    const pack = packs.find((p) => p.id === settings.voice.packId)
    const url = soundFor(pack, state)
    if (url) playSoundFile(url, settings.voice.volume)
    else playSynth(state, settings.voice.packId, settings.voice.volume)
  }

  const resetDefaults = () => {
    onPatch({
      desktop: { size: 1, sound: true, vibration: false, autoPlay: true, autoPlayMs: 6500 },
      voice: { enabled: true, volume: 0.6, packId: 'chime' },
      gesture: { minConfidence: 0.6, stableFrames: 5, cooldownMs: 3000 },
    })
    window.petApi?.setPetSize(1).catch(() => {})
    notify('已恢复默认')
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
        <h2>声音</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>语音包</b>
            <em>内置合成音，或导入自己的音频包</em>
          </div>
          <div className="g-row-control">
            <button className="g-link" onClick={importVoice}>
              导入语音包
            </button>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>当前语音包</b>
            <em>{packs.find((p) => p.id === settings.voice.packId)?.name ?? '未选择'}</em>
          </div>
          <div className="g-row-control">
            <div className="g-pack-list">
              {packs.map((pack) => (
                <button
                  key={pack.id}
                  className="g-chip"
                  data-active={settings.voice.packId === pack.id}
                  onClick={() => onPatch({ voice: { ...settings.voice, packId: pack.id } })}
                >
                  {pack.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>音量</b>
            <em>互动音效的音量</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.voice.volume}
              style={fillPercent(settings.voice.volume, 0, 1)}
              onChange={(event) =>
                onPatch({ voice: { ...settings.voice, volume: Number(event.target.value) } })
              }
            />
            <span>{Math.round(settings.voice.volume * 100)}%</span>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>试听</b>
            <em>按状态播放当前语音包</em>
          </div>
          <div className="g-row-control">
            <div className="g-pack-list">
              {STATES.map((state) => (
                <button key={state} className="g-chip" onClick={() => previewSound(state)}>
                  {PET_STATE_LABEL[state]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="g-group">
        <h2>自动串演</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>空闲时自动换动作</b>
            <em>关闭后一直保持待机</em>
          </div>
          <div className="g-row-control">
            <button
              className="g-switch"
              data-on={settings.desktop.autoPlay}
              onClick={() =>
                onPatch({ desktop: { ...settings.desktop, autoPlay: !settings.desktop.autoPlay } })
              }
            >
              <i />
            </button>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>切换间隔</b>
            <em>每个动作停留多久</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={3000}
              max={15000}
              step={500}
              value={settings.desktop.autoPlayMs}
              style={fillPercent(settings.desktop.autoPlayMs, 3000, 15000)}
              onChange={(event) =>
                onPatch({ desktop: { ...settings.desktop, autoPlayMs: Number(event.target.value) } })
              }
            />
            <span>{(settings.desktop.autoPlayMs / 1000).toFixed(1)} 秒</span>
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
            <b>手势校准</b>
            <em>按提示做 3 个动作，适配你的手型和镜头</em>
          </div>
          <div className="g-row-control">
            <button
              className="g-link"
              onClick={() => {
                window.petApi?.startCalibration()
                notify('已发送到桌宠窗口')
              }}
            >
              开始校准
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

      <section className="g-group">
        <div className="g-row">
          <div className="g-row-label">
            <b>恢复默认</b>
            <em>尺寸、声音、手势阈值全部还原</em>
          </div>
          <div className="g-row-control">
            <button className="g-link" onClick={resetDefaults}>
              恢复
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

function fillPercent(value: number, min: number, max: number) {
  const pct = Math.round(((value - min) / (max - min)) * 100)
  return {
    background: `linear-gradient(to right, rgba(28,27,24,0.72) ${pct}%, rgba(28,27,24,0.12) ${pct}%)`,
  }
}
