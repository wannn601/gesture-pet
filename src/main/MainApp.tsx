import { useCallback, useEffect, useRef, useState } from 'react'
import { levelFromExp } from '../pet/machine'
import { EMOTION_TO_STATE, MOOD_LABEL, PET_STATE_LABEL, STATE_TO_EMOTION, type AppInfo, type Emotion, type PetSettings, type PetState, type PetSummary } from '../lib/types'
import { BUILTIN_PETS, EMOTIONS, artSources, clipFor, clipsOf, getBuiltinPet, isVideoPet, petImage, petPoster, petVideo } from '../lib/pets'
import { CrossfadeImage } from '../components/CrossfadeImage'
import { CrossfadeVideo } from '../components/CrossfadeVideo'
import { DesktopPage } from './DesktopPage'
import './main.css'

type Section = 'pet' | 'desktop' | 'discover' | 'settings' | 'about'

const TABS: Array<{ id: Section; label: string }> = [
  { id: 'pet', label: '宠物' },
  { id: 'desktop', label: '桌面' },
  { id: 'discover', label: '发现' },
  { id: 'settings', label: '设置' },
  { id: 'about', label: '关于' },
]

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

export default function MainApp() {
  const [section, setSection] = useState<Section>('pet')
  const [settings, setSettings] = useState<PetSettings>(FALLBACK_SETTINGS)
  const [pets, setPets] = useState<PetSummary[]>([])
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [mood, setMood] = useState<Emotion>('idle')
  const [toast, setToast] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const toastTimer = useRef<number | null>(null)
  const seqTimers = useRef<number[]>([])

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!window.petApi) {
        if (!cancelled) setReady(true)
        return
      }
      try {
        const [s, i, list] = await Promise.all([
          window.petApi.getSettings(),
          window.petApi.getAppInfo(),
          window.petApi.listPets(),
        ])
        if (cancelled) return
        setSettings(s)
        setInfo(i)
        setPets(list.pets)
      } catch (err) {
        if (!cancelled) notify(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setReady(true)
      }
    }
    load()
    return () => {
      cancelled = true
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      seqTimers.current.forEach((t) => window.clearTimeout(t))
    }
  }, [notify])

  useEffect(() => {
    if (!window.petApi) return
    return window.petApi.onSettingsChange((next) => setSettings(next))
  }, [])

  const patch = useCallback(
    async (partial: Partial<PetSettings>) => {
      if (!window.petApi) {
        notify('当前是界面预览，设置不会保存')
        return
      }
      try {
        const next = await window.petApi.setSettings(partial)
        setSettings(next)
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err))
      }
    },
    [notify],
  )

  const importPet = useCallback(async () => {
    if (!window.petApi) {
      notify('请在桌面应用里导入宠物')
      return
    }
    try {
      const res = await window.petApi.installPet()
      if (res.canceled) return
      if (res.pets) setPets(res.pets)
      notify(`已收下 ${res.installed?.name ?? '新宠物'}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err))
    }
  }, [notify])

  const removePet = useCallback(
    async (id: string) => {
      if (!window.petApi) return
      try {
        const res = await window.petApi.removePet(id)
        setPets(res.pets)
        notify('已经送走')
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err))
      }
    },
    [notify],
  )

  const playInteraction = useCallback(() => {
    seqTimers.current.forEach((t) => window.clearTimeout(t))
    seqTimers.current = []
    const seq: Emotion[] = isVideoPet(settings.activePet)
      ? clipsOf(settings.activePet)
      : ['happy', 'love', 'play', 'idle']
    seq.forEach((emotion, index) => {
      seqTimers.current.push(window.setTimeout(() => setMood(emotion), index * 1500))
    })
  }, [settings.activePet])

  const backToPet = useCallback(() => {
    window.petApi?.openPet()
  }, [])

  const activatePet = useCallback(
    async (id: string) => {
      if (!window.petApi) {
        setSettings((prev) => ({ ...prev, activePet: id }))
        notify(`预览：${getBuiltinPet(id).name}`)
        return
      }
      try {
        const next = await window.petApi.activatePet(id)
        setSettings(next)
        notify(`已换成 ${getBuiltinPet(id).name}`)
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err))
      }
    },
    [notify],
  )

  const level = levelFromExp(settings.pet.exp).level

  if (!ready) {
    return (
      <div className="g g--loading">
        <span className="g-mark g-mark--big">✳</span>
        <span>正在唤醒…</span>
      </div>
    )
  }

  return (
    <div className="g" data-preview={!window.petApi || undefined}>
      {!window.petApi && (
        <div className="g-preview-banner">
          预览模式 · 这里只用于看界面，设置不会保存。请在桌面应用窗口里操作（托盘图标 → 管理界面）。
        </div>
      )}
      <header className="g-top">
        <div className="g-brand">
          <span className="g-mark">✳</span>
          <span className="g-brand-name">MOCHI</span>
          <span className="g-brand-sub">Pet in Motion</span>
        </div>

        <nav className="g-tabs">
          {TABS.map((tab) => (
            <button key={tab.id} data-active={section === tab.id} onClick={() => setSection(tab.id)}>
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="g-window">
          <button title="回到桌面" onClick={backToPet}>
            ▣
          </button>
          <button title="最小化" onClick={() => window.petApi?.minimize()}>
            —
          </button>
          <button className="g-close" title="关闭" onClick={() => window.petApi?.close()}>
            ✕
          </button>
        </div>
      </header>

      {section === 'pet' && (
        <PetPage
          settings={settings}
          info={info}
          pets={pets}
          mood={mood}
          level={level}
          onMood={setMood}
          onPlay={playInteraction}
          onImport={importPet}
          onRemove={removePet}
          onActivate={activatePet}
          onBack={backToPet}
          notify={notify}
        />
      )}
      {section === 'desktop' && <DesktopPage settings={settings} onPatch={patch} notify={notify} />}
      {section === 'discover' && <DiscoverPage info={info} />}
      {section === 'settings' && <SettingsPage settings={settings} info={info} onPatch={patch} />}
      {section === 'about' && <AboutPage info={info} />}

      {toast && <div className="g-toast">{toast}</div>}
    </div>
  )
}

function PetPage({
  settings,
  info,
  pets,
  mood,
  level,
  onMood,
  onPlay,
  onImport,
  onRemove,
  onActivate,
  onBack,
  notify,
}: {
  settings: PetSettings
  info: AppInfo | null
  pets: PetSummary[]
  mood: Emotion
  level: number
  onMood: (m: Emotion) => void
  onPlay: () => void
  onImport: () => void
  onRemove: (id: string) => void
  onActivate: (id: string) => void
  onBack: () => void
  notify: (message: string) => void
}) {
  const activePet = settings.activePet ?? 'mochi'
  const builtin = getBuiltinPet(activePet)
  const custom = activePet === 'custom' ? settings.customPet : null
  const videoPet = !custom && isVideoPet(activePet)

  return (
    <>
      <main className="g-hero">
        <aside className="g-left">
          <span className="g-kicker">
            <i />
            Companion / 01
          </span>
          <h1 className="g-title">
            慢慢
            <br />
            陪着你<span className="g-dot">.</span>
          </h1>
          <p className="g-whisper">比个心，它会靠近你。</p>
        </aside>

        <div className="g-center">
          <figure className="g-figure">
            <div className="g-art">
              {custom ? (
                <CrossfadeImage
                  src={custom.states[EMOTION_TO_STATE[mood]]}
                  alt={MOOD_LABEL[mood]}
                  sources={Object.values(custom.states)}
                />
              ) : videoPet ? (
                <CrossfadeVideo
                  src={petVideo(activePet, mood)}
                  poster={petPoster(activePet, mood)}
                  loop={clipFor(activePet, mood) === 'idle'}
                />
              ) : (
                <CrossfadeImage src={petImage(activePet, mood)} alt={MOOD_LABEL[mood]} sources={artSources(activePet)} />
              )}
            </div>
          </figure>

          {custom ? (
            <div className="g-strip g-strip--chips">
              {(['idle', 'pet', 'happy', 'sleep'] as PetState[]).map((state) => (
                <button
                  key={state}
                  className="g-chip"
                  data-active={EMOTION_TO_STATE[mood] === state}
                  onClick={() => onMood(STATE_TO_EMOTION[state])}
                >
                  {PET_STATE_LABEL[state]}
                </button>
              ))}
            </div>
          ) : videoPet ? (
            <div className="g-strip g-strip--chips" role="tablist" aria-label="动作预览">
              {clipsOf(activePet).map((clip) => (
                <button
                  key={clip}
                  className="g-chip"
                  data-active={mood === clip}
                  onClick={() => onMood(clip)}
                >
                  {MOOD_LABEL[clip]}
                </button>
              ))}
            </div>
          ) : (
            <div className="g-strip" role="tablist" aria-label="表情预览">
              {EMOTIONS.map((emotion) => (
                <button
                  key={emotion}
                  className="g-thumb"
                  data-active={mood === emotion}
                  title={MOOD_LABEL[emotion]}
                  onClick={() => onMood(emotion)}
                >
                  <img src={petImage(activePet, emotion)} alt="" draggable={false} />
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="g-right">
          <span className="g-index">01</span>
          <h2>{custom ? custom.name : builtin.name}</h2>
          <p className="g-latin">
            {custom ? 'My Pet' : builtin.latin.split(' · ')[0]}
            <br />
            {custom ? 'Custom · 4 states' : builtin.latin.split(' · ')[1]}
          </p>

          <dl className="g-meta">
            <div>
              <dt>状态</dt>
              <dd>{MOOD_LABEL[mood]}</dd>
            </div>
            <div>
              <dt>性格</dt>
              <dd>粘人 · 贪吃</dd>
            </div>
            <div>
              <dt>等级</dt>
              <dd>Lv.{level}</dd>
            </div>
            <div>
              <dt>好感</dt>
              <dd>{settings.pet.affection}</dd>
            </div>
          </dl>

          <div className="g-petlist">
            <span className="g-kicker">
              <i />
              宠物
            </span>
            <button className="g-pet" data-active={activePet === 'mochi'} onClick={() => onActivate('mochi')}>
              <span>麻薯</span>
              <em>内置</em>
            </button>
            {settings.customPet && (
              <button className="g-pet" data-active={activePet === 'custom'} onClick={() => onActivate('custom')}>
                <span>{settings.customPet.name}</span>
                <em>自定义</em>
              </button>
            )}
            {BUILTIN_PETS.filter((pet) => pet.id !== 'mochi').map((pet) => (
              <button
                key={pet.id}
                className="g-pet"
                data-active={activePet === pet.id}
                onClick={() => onActivate(pet.id)}
              >
                <span>{pet.name}</span>
                <em>内置</em>
              </button>
            ))}
            {pets.map((pet) => (
              <div className="g-pet-row" key={pet.id}>
                <button className="g-pet" onClick={() => notify('切换功能在 M2 接入')}>
                  <span>{pet.name}</span>
                  <em>{pet.engine}</em>
                </button>
                <button className="g-pet-x" title="卸载" onClick={() => onRemove(pet.id)}>
                  ✕
                </button>
              </div>
            ))}
            <button className="g-pet g-pet--add" onClick={onImport}>
              ＋ 导入宠物包
            </button>
          </div>
        </aside>
      </main>

      <footer className="g-bottom">
        <span className="g-hint">比心 · 张开手掌 · 握拳</span>
        <span className="g-live">
          <i />
          本地推理 · 画面不会离开这台设备
        </span>
        <div className="g-bottom-actions">
          <button onClick={() => window.petApi?.startCalibration()}>校准手势</button>
          <button onClick={onPlay}>播放互动</button>
          <button onClick={onBack}>回到桌面</button>
          {info?.port ? <span className="g-port">:{info.port}</span> : null}
        </div>
      </footer>
    </>
  )
}

function SettingsPage({
  settings,
  info,
  onPatch,
}: {
  settings: PetSettings
  info: AppInfo | null
  onPatch: (partial: Partial<PetSettings>) => void
}) {
  return (
    <main className="g-page">
      <span className="g-kicker">
        <i />
        System / 04
      </span>
      <h1 className="g-page-title">设置</h1>

      <section className="g-group">
        <h2>手势</h2>

        <div className="g-row">
          <div className="g-row-label">
            <b>识别灵敏度</b>
            <em>越高越容易触发，也越容易误触</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={0.4}
              max={0.9}
              step={0.05}
              value={settings.gesture.minConfidence}
              style={fill(settings.gesture.minConfidence, 0.4, 0.9)}
              onChange={(e) => onPatch({ gesture: { ...settings.gesture, minConfidence: Number(e.target.value) } })}
            />
            <span>{Math.round(settings.gesture.minConfidence * 100)}%</span>
          </div>
        </div>

        <div className="g-row">
          <div className="g-row-label">
            <b>连续帧确认</b>
            <em>连续多少帧识别为同一手势才触发</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={settings.gesture.stableFrames}
              style={fill(settings.gesture.stableFrames, 2, 10)}
              onChange={(e) => onPatch({ gesture: { ...settings.gesture, stableFrames: Number(e.target.value) } })}
            />
            <span>{settings.gesture.stableFrames} 帧</span>
          </div>
        </div>

        <div className="g-row">
          <div className="g-row-label">
            <b>手势冷却</b>
            <em>同一个手势两次反应之间的最短间隔</em>
          </div>
          <div className="g-row-control">
            <input
              type="range"
              min={1000}
              max={10000}
              step={500}
              value={settings.gesture.cooldownMs}
              style={fill(settings.gesture.cooldownMs, 1000, 10000)}
              onChange={(e) => onPatch({ gesture: { ...settings.gesture, cooldownMs: Number(e.target.value) } })}
            />
            <span>{(settings.gesture.cooldownMs / 1000).toFixed(1)} 秒</span>
          </div>
        </div>
      </section>

      <section className="g-group">
        <h2>功能</h2>
        {(
          [
            ['emotion', '情绪与好感', '手势会改变它的心情和好感度'],
            ['memory', '记忆', '记录互动历史，关闭后停止写入'],
            ['growth', '成长', '互动积累经验，提升等级'],
          ] as const
        ).map(([key, label, hint]) => (
          <div className="g-row" key={key}>
            <div className="g-row-label">
              <b>{label}</b>
              <em>{hint}</em>
            </div>
            <div className="g-row-control">
              <button
                className="g-switch"
                data-on={settings.features[key]}
                onClick={() => onPatch({ features: { ...settings.features, [key]: !settings.features[key] } })}
              >
                <i />
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="g-group">
        <h2>系统</h2>
        <div className="g-row">
          <div className="g-row-label">
            <b>本地接口</b>
            <em>插件与外部工具调用</em>
          </div>
          <div className="g-row-control">
            <code>http://127.0.0.1:{info?.port ?? settings.port}</code>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>数据目录</b>
            <em>设置、记忆与宠物包</em>
          </div>
          <div className="g-row-control">
            <button className="g-link" onClick={() => info && window.petApi?.openPath(info.userData)}>
              打开
            </button>
          </div>
        </div>
        <div className="g-row">
          <div className="g-row-label">
            <b>快捷键</b>
            <em>Ctrl+Alt+P 穿透 · Ctrl+Alt+Q 退出</em>
          </div>
          <div className="g-row-control">
            <span className="g-quiet">{info?.version ? `v${info.version}` : ''}</span>
          </div>
        </div>
      </section>
    </main>
  )
}

function DiscoverPage({ info }: { info: AppInfo | null }) {
  return (
    <main className="g-page">
      <span className="g-kicker">
        <i />
        Community / 03
      </span>
      <h1 className="g-page-title">发现</h1>
      <p className="g-lead">这里会挂上大家做的宠物。现在先在 GitHub 上提建议、投稿。</p>

      <section className="g-columns">
        <article>
          <span>01</span>
          <h3>投稿</h3>
          <p>按 PetPack 规范打包，附预览与许可，通过 Issue 提交。</p>
        </article>
        <article>
          <span>02</span>
          <h3>审核</h3>
          <p>校验许可证、哈希与内容，合并进索引。</p>
        </article>
        <article>
          <span>03</span>
          <h3>安装</h3>
          <p>在客户端里浏览、预览、一键收下。</p>
        </article>
      </section>

      <div className="g-links">
        <button className="g-link g-link--strong" onClick={() => info && window.petApi?.openExternal(`${info.repo}/issues/new/choose`)}>
          提功能建议
        </button>
        <button className="g-link" onClick={() => info && window.petApi?.openExternal(info.repo)}>
          打开仓库
        </button>
      </div>
    </main>
  )
}

function AboutPage({ info }: { info: AppInfo | null }) {
  return (
    <main className="g-page">
      <span className="g-kicker">
        <i />
        Colophon / 05
      </span>
      <h1 className="g-page-title g-page-title--wide">
        一个会看你手势的
        <br />
        桌面宠物<span className="g-dot">.</span>
      </h1>

      <dl className="g-meta g-meta--about">
        <div>
          <dt>版本</dt>
          <dd>{info?.version ?? '0.1.0'}</dd>
        </div>
        <div>
          <dt>平台</dt>
          <dd>{info?.platform ?? 'win32'}</dd>
        </div>
        <div>
          <dt>仓库</dt>
          <dd>
            <button className="g-link" onClick={() => info && window.petApi?.openExternal(info.repo)}>
              {info?.repo ?? 'https://github.com/wannn601/gesture-pet'}
            </button>
          </dd>
        </div>
        <div>
          <dt>隐私</dt>
          <dd>手势在本地推理，画面不上传</dd>
        </div>
        <div>
          <dt>许可</dt>
          <dd>代码 MIT · 素材遵循各自许可</dd>
        </div>
      </dl>

      <p className="g-quote">“先让它陪着你，再让它记住你。”</p>

      <figure className="g-colophon">
        <img src={`${import.meta.env.BASE_URL}pets/mochi/colophon.jpg`} alt="" draggable={false} />
        <figcaption>早期手绘稿 · Colophon</figcaption>
      </figure>
    </main>
  )
}

function fill(value: number, min: number, max: number) {
  const pct = Math.round(((value - min) / (max - min)) * 100)
  return {
    background: `linear-gradient(to right, rgba(28,27,24,0.72) ${pct}%, rgba(28,27,24,0.12) ${pct}%)`,
  }
}
