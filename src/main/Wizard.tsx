import { useState } from 'react'
import { GESTURE_LABELS, MOOD_LABEL, PET_STATE_LABEL, STATE_TO_EMOTION, type GestureId, type PetSettings, type PetState } from '../lib/types'
import { ALL_GESTURES, TEMPLATES, templateById } from '../lib/presets'
import { getBuiltinPet, petImage } from '../lib/pets'

interface WizardProps {
  settings: PetSettings
  onClose: () => void
  onSave: (activePet: string, mapping: Record<string, PetState>) => void
  onUploadCustom: () => Promise<boolean>
  notify: (message: string) => void
}

const STEPS = ['选择宠物', '选择手势', '选择反馈', '预览测试', '保存']
const STATES: PetState[] = ['idle', 'pet', 'happy', 'sleep']

export function Wizard({ settings, onClose, onSave, onUploadCustom, notify }: WizardProps) {
  const [step, setStep] = useState(1)
  const [petId, setPetId] = useState(settings.activePet)
  const [templateId, setTemplateId] = useState('default')
  const [selected, setSelected] = useState<GestureId[]>(ALL_GESTURES)
  const [mapping, setMapping] = useState<Record<string, PetState>>(templateById('default').mapping)
  const [preview, setPreview] = useState<PetState>('idle')

  const customAvailable = Boolean(settings.customPet)

  const applyTemplate = (id: string) => {
    setTemplateId(id)
    setMapping({ ...templateById(id).mapping })
  }

  const toggleGesture = (gesture: GestureId) => {
    setSelected((prev) => (prev.includes(gesture) ? prev.filter((g) => g !== gesture) : [...prev, gesture]))
  }

  const next = () => {
    if (step === 2 && selected.length === 0) {
      notify('至少选择一个手势')
      return
    }
    setStep((s) => Math.min(5, s + 1))
  }

  const save = () => {
    if (selected.length === 0) {
      notify('至少选择一个手势')
      return
    }
    const result: Record<string, PetState> = {}
    for (const gesture of ALL_GESTURES) {
      result[gesture] = selected.includes(gesture) ? mapping[gesture] ?? 'idle' : 'idle'
    }
    onSave(petId, result)
  }

  const previewSrc = (state: PetState): string => {
    if (petId === 'custom' && settings.customPet) return settings.customPet.states[state]
    return petImage(petId, STATE_TO_EMOTION[state])
  }

  return (
    <div className="g-modal" role="dialog" aria-modal="true">
      <div className="g-wizard">
        <header className="wz-head">
          <span>配置流程</span>
          <button onClick={onClose} title="关闭">
            ✕
          </button>
        </header>

        <ol className="wz-steps">
          {STEPS.map((label, index) => (
            <li key={label} data-active={step === index + 1} data-done={step > index + 1}>
              <i>{index + 1}</i>
              {label}
            </li>
          ))}
        </ol>

        <div className="wz-body">
          {step === 1 && (
            <div className="wz-pets">
              <button className="wz-pet" data-active={petId === 'mochi'} onClick={() => setPetId('mochi')}>
                <img src={petImage('mochi', 'idle')} alt="" />
                <b>麻薯</b>
                <em>内置 · 5 段视频</em>
              </button>
              <button className="wz-pet" data-active={petId === 'tangerine'} onClick={() => setPetId('tangerine')}>
                <img src={petImage('tangerine', 'idle')} alt="" />
                <b>橘子</b>
                <em>内置 · 循环视频</em>
              </button>
              <button
                className="wz-pet"
                data-active={petId === 'custom'}
                disabled={!customAvailable}
                onClick={() => setPetId('custom')}
              >
                {customAvailable ? (
                  <img src={settings.customPet?.states.idle} alt="" />
                ) : (
                  <span className="wz-pet-empty">＋</span>
                )}
                <b>我的宠物</b>
                <em>{customAvailable ? '已上传 4 张' : '先上传 4 张图片'}</em>
              </button>
              <button
                className="g-link"
                onClick={async () => {
                  const ok = await onUploadCustom()
                  if (ok) setPetId('custom')
                }}
              >
                上传图片（待机 / 被抚摸 / 开心 / 睡觉）
              </button>
            </div>
          )}

          {step === 2 && (
            <>
              <p className="wz-tip">选择需要响应手势（{selected.length}/21）</p>
              <div className="wz-gestures">
                {ALL_GESTURES.map((gesture) => (
                  <button
                    key={gesture}
                    className="wz-gesture"
                    data-active={selected.includes(gesture)}
                    onClick={() => toggleGesture(gesture)}
                  >
                    {GESTURE_LABELS[gesture]}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="wz-templates">
                {TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    className="wz-template"
                    data-active={templateId === template.id}
                    onClick={() => applyTemplate(template.id)}
                    title={template.hint}
                  >
                    {template.name}
                  </button>
                ))}
              </div>
              <div className="wz-map">
                {selected.map((gesture) => (
                  <div className="wz-map-row" key={gesture}>
                    <span>{GESTURE_LABELS[gesture]}</span>
                    <div>
                      {STATES.map((state) => (
                        <button
                          key={state}
                          data-active={mapping[gesture] === state}
                          onClick={() => setMapping((prev) => ({ ...prev, [gesture]: state }))}
                        >
                          {PET_STATE_LABEL[state]}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {step === 4 && (
            <div className="wz-preview">
              <img src={previewSrc(preview)} alt="" />
              <div>
                <p className="wz-tip">当前状态：{PET_STATE_LABEL[preview]}</p>
                <div className="wz-map-row">
                  <span>状态</span>
                  <div>
                    {STATES.map((state) => (
                      <button key={state} data-active={preview === state} onClick={() => setPreview(state)}>
                        {PET_STATE_LABEL[state]}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="wz-tip">点击手势看它切换到哪个状态</p>
                <div className="wz-gestures">
                  {selected.slice(0, 8).map((gesture) => (
                    <button
                      key={gesture}
                      className="wz-gesture"
                      onClick={() => setPreview(mapping[gesture] ?? 'idle')}
                    >
                      {GESTURE_LABELS[gesture]} → {PET_STATE_LABEL[mapping[gesture] ?? 'idle']}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="wz-summary">
              <p>
                宠物：<b>{petId === 'custom' ? settings.customPet?.name ?? '我的宠物' : getBuiltinPet(petId).name}</b>
              </p>
              <p>
                手势：<b>{selected.length}</b> 个
              </p>
              <p>
                模板：<b>{templateById(templateId).name}</b>
              </p>
              <p className="wz-tip">保存后会立即生效，桌宠同步更新。</p>
            </div>
          )}
        </div>

        <footer className="wz-foot">
          <button disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
            上一步
          </button>
          {step < 5 ? (
            <button className="wz-primary" onClick={next}>
              下一步
            </button>
          ) : (
            <button className="wz-primary" onClick={save}>
              保存
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}

export function previewLabel(state: PetState): string {
  return `${PET_STATE_LABEL[state]} · ${MOOD_LABEL[STATE_TO_EMOTION[state]]}`
}
