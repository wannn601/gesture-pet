import { useCallback, useEffect, useRef, useState } from 'react'
import { Pet } from '../pet/Pet'
import { levelFromExp } from '../pet/machine'
import type { AppInfo, PetSettings, PetSummary } from '../lib/types'
import './main.css'

type Section = 'pets' | 'discover' | 'settings' | 'about'

const NAV: Array<{ id: Section; label: string; icon: string }> = [
  { id: 'pets', label: '我的宠物', icon: '🐾' },
  { id: 'discover', label: '发现', icon: '✨' },
  { id: 'settings', label: '设置', icon: '⚙' },
  { id: 'about', label: '关于', icon: 'ℹ' },
]

const FALLBACK_SETTINGS: PetSettings = {
  port: 47821,
  features: { emotion: true, memory: true, growth: false },
  gesture: { minConfidence: 0.6, stableFrames: 5, cooldownMs: 3000 },
  pet: { name: '麻薯', affection: 50, energy: 80, exp: 0 },
}

export default function MainApp() {
  const [section, setSection] = useState<Section>('pets')
  const [settings, setSettings] = useState<PetSettings>(FALLBACK_SETTINGS)
  const [pets, setPets] = useState<PetSummary[]>([])
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const toastTimer = useRef<number | null>(null)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2400)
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
    }
  }, [notify])

  const patch = useCallback(
    async (partial: Partial<PetSettings>) => {
      if (!window.petApi) {
        notify('请在桌面应用里修改设置')
        return
      }
      try {
        const next = await window.petApi.setSettings(partial)
        setSettings(next)
        notify('已保存')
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
      notify(`已安装 ${res.installed?.name ?? '宠物'}`)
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
        notify('已卸载')
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err))
      }
    },
    [notify],
  )

  const backToPet = useCallback(() => {
    window.petApi?.openPet()
  }, [])

  const level = levelFromExp(settings.pet.exp).level

  if (!ready) {
    return (
      <div className="shell shell--loading">
        <div className="spinner" />
        <span>正在唤醒…</span>
      </div>
    )
  }

  return (
    <div className="shell">
      <TitleBar />
      <div className="shell-body">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-mark">🐾</span>
            <span className="brand-text">
              <b>手势宠物</b>
              <em>Gesture Pet</em>
            </span>
          </div>

          <nav className="nav">
            {NAV.map((item) => (
              <button
                key={item.id}
                className="nav-item"
                data-active={section === item.id}
                onClick={() => setSection(item.id)}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          <div className="side-card">
            <div className="side-card-title">当前宠物</div>
            <div className="side-pet">
              <div className="side-pet-art">
                <Pet emotion="idle" overlay="none" />
              </div>
            </div>
            <div className="side-pet-name">
              {settings.pet.name}
              <span>Lv.{level}</span>
            </div>
            <button className="btn btn--block" onClick={backToPet}>
              回到桌面
            </button>
          </div>

          <div className="side-foot">
            <span>v{info?.version ?? '0.1.0'}</span>
            <button className="link" onClick={() => info && window.petApi?.openPath(info.userData)}>
              数据目录
            </button>
          </div>
        </aside>

        <main className="content">
          {section === 'pets' && (
            <PetsSection
              settings={settings}
              pets={pets}
              onImport={importPet}
              onRemove={removePet}
              onOpenDir={(dir) => info && window.petApi?.openPath(`${info.petsDir}\\${dir}`)}
              notify={notify}
            />
          )}
          {section === 'settings' && <SettingsSection settings={settings} info={info} onPatch={patch} />}
          {section === 'discover' && <DiscoverSection info={info} />}
          {section === 'about' && <AboutSection info={info} />}
        </main>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function TitleBar() {
  return (
    <header className="titlebar">
      <div className="titlebar-brand">
        <span className="status-dot" />
        Gesture Pet
      </div>
      <div className="titlebar-actions">
        <button title="最小化" onClick={() => window.petApi?.minimize()}>
          —
        </button>
        <button title="最大化" onClick={() => window.petApi?.toggleMaximize()}>
          ▢
        </button>
        <button className="close" title="关闭" onClick={() => window.petApi?.close()}>
          ✕
        </button>
      </div>
    </header>
  )
}

function SectionHead({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="section-head">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  )
}

function PetsSection({
  settings,
  pets,
  onImport,
  onRemove,
  onOpenDir,
  notify,
}: {
  settings: PetSettings
  pets: PetSummary[]
  onImport: () => void
  onRemove: (id: string) => void
  onOpenDir: (dir: string) => void
  notify: (message: string) => void
}) {
  return (
    <>
      <SectionHead
        title="我的宠物"
        subtitle="点击卡片切换宠物，右键菜单或按钮管理"
        action={
          <button className="btn btn--primary" onClick={onImport}>
            ＋ 导入宠物
          </button>
        }
      />

      <div className="pet-grid">
        <div className="pet-card" data-active>
          <div className="pet-card-art">
            <Pet emotion="idle" overlay="none" />
            <span className="badge badge--builtin">内置</span>
            <span className="badge badge--active">使用中</span>
          </div>
          <div className="pet-card-body">
            <div className="pet-card-name">{settings.pet.name}</div>
            <div className="pet-card-meta">2D 占位 · 随应用内置</div>
          </div>
          <div className="pet-card-actions">
            <button className="mini-btn" onClick={() => notify('已设为当前宠物')}>
              设为当前
            </button>
          </div>
        </div>

        {pets.map((pet) => (
          <div className="pet-card" key={pet.id}>
            <div className="pet-card-art pet-card-art--pack">
              <span className="pack-initial">{pet.name.slice(0, 1)}</span>
              <span className="badge">{pet.engine}</span>
            </div>
            <div className="pet-card-body">
              <div className="pet-card-name">{pet.name}</div>
              <div className="pet-card-meta">
                v{pet.version} · {pet.engine}
              </div>
            </div>
            <div className="pet-card-actions">
              <button className="mini-btn" onClick={() => notify('切换功能将在 M2 接入')}>
                设为当前
              </button>
              <button className="mini-btn mini-btn--ghost" onClick={() => onOpenDir(pet.dir)}>
                目录
              </button>
              <button className="mini-btn mini-btn--danger" onClick={() => onRemove(pet.id)}>
                卸载
              </button>
            </div>
          </div>
        ))}

        <button className="pet-card pet-card--add" onClick={onImport}>
          <span className="add-plus">＋</span>
          <span>导入宠物包</span>
          <em>选择包含 manifest.json 的文件夹</em>
        </button>
      </div>

      {pets.length === 0 && (
        <div className="empty-note">
          还没有导入过宠物包。宠物包格式见 <code>docs/petpack-spec.md</code>，导入后会自动出现在这里。
        </div>
      )}
    </>
  )
}

function SliderRow({
  label,
  hint,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  hint: string
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  const pct = Math.round(((value - min) / (max - min)) * 100)
  return (
    <div className="row">
      <div className="row-label">
        <b>{label}</b>
        <em>{hint}</em>
      </div>
      <div className="row-control">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          style={{
            background: `linear-gradient(to right, #d99a63 ${pct}%, rgba(150,130,115,0.18) ${pct}%)`,
          }}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="row-value">{format(value)}</span>
      </div>
    </div>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="row row--toggle">
      <div className="row-label">
        <b>{label}</b>
        <em>{hint}</em>
      </div>
      <span className="switch" data-on={checked}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <i />
      </span>
    </label>
  )
}

function SettingsSection({
  settings,
  info,
  onPatch,
}: {
  settings: PetSettings
  info: AppInfo | null
  onPatch: (partial: Partial<PetSettings>) => void
}) {
  return (
    <>
      <SectionHead title="设置" subtitle="修改即时生效，保存在本地" />

      <section className="card">
        <h2>手势</h2>
        <SliderRow
          label="识别灵敏度"
          hint="越高越容易触发，也更容易误触"
          value={settings.gesture.minConfidence}
          min={0.4}
          max={0.9}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onPatch({ gesture: { ...settings.gesture, minConfidence: v } })}
        />
        <SliderRow
          label="连续帧确认"
          hint="需要连续多少帧识别为同一手势"
          value={settings.gesture.stableFrames}
          min={2}
          max={10}
          step={1}
          format={(v) => `${v} 帧`}
          onChange={(v) => onPatch({ gesture: { ...settings.gesture, stableFrames: v } })}
        />
        <SliderRow
          label="手势冷却"
          hint="同一个手势两次反应之间的最短间隔"
          value={settings.gesture.cooldownMs}
          min={1000}
          max={10000}
          step={500}
          format={(v) => `${(v / 1000).toFixed(1)} 秒`}
          onChange={(v) => onPatch({ gesture: { ...settings.gesture, cooldownMs: v } })}
        />
      </section>

      <section className="card">
        <h2>功能</h2>
        <ToggleRow
          label="情绪与好感"
          hint="手势会改变宠物的心情和好感度"
          checked={settings.features.emotion}
          onChange={(v) => onPatch({ features: { ...settings.features, emotion: v } })}
        />
        <ToggleRow
          label="记忆"
          hint="记录互动历史，关闭后停止写入"
          checked={settings.features.memory}
          onChange={(v) => onPatch({ features: { ...settings.features, memory: v } })}
        />
        <ToggleRow
          label="成长"
          hint="互动积累经验、提升等级"
          checked={settings.features.growth}
          onChange={(v) => onPatch({ features: { ...settings.features, growth: v } })}
        />
      </section>

      <section className="card">
        <h2>系统</h2>
        <div className="row">
          <div className="row-label">
            <b>本地 API</b>
            <em>供插件与外部工具调用</em>
          </div>
          <div className="row-control">
            <code className="mono">http://127.0.0.1:{info?.port ?? settings.port}</code>
          </div>
        </div>
        <div className="row">
          <div className="row-label">
            <b>数据目录</b>
            <em>设置、记忆、宠物包都在这里</em>
          </div>
          <div className="row-control">
            <button className="btn" onClick={() => info && window.petApi?.openPath(info.userData)}>
              打开
            </button>
          </div>
        </div>
        <div className="row">
          <div className="row-label">
            <b>快捷键</b>
            <em>Ctrl+Alt+P 穿透 · Ctrl+Alt+Q 退出</em>
          </div>
        </div>
      </section>
    </>
  )
}

function DiscoverSection({ info }: { info: AppInfo | null }) {
  return (
    <>
      <SectionHead title="发现" subtitle="社区宠物与功能建议" />
      <div className="hero-card">
        <div className="hero-icon">✨</div>
        <h2>社区即将开放</h2>
        <p>这里会展示大家分享的宠物。现在可以先在 GitHub 上提功能建议或投稿宠物。</p>
        <div className="hero-actions">
          <button className="btn btn--primary" onClick={() => info && window.petApi?.openExternal(`${info.repo}/issues/new/choose`)}>
            提功能建议
          </button>
          <button className="btn" onClick={() => info && window.petApi?.openExternal(info.repo)}>
            打开仓库
          </button>
        </div>
      </div>

      <div className="steps">
        <div className="step">
          <span>1</span>
          <b>投稿</b>
          <p>按 PetPack 规范打包，通过 Issue 提交。</p>
        </div>
        <div className="step">
          <span>2</span>
          <b>审核</b>
          <p>校验许可证、哈希与内容，合并进索引。</p>
        </div>
        <div className="step">
          <span>3</span>
          <b>一键安装</b>
          <p>在这里浏览、预览、安装到本地。</p>
        </div>
      </div>
    </>
  )
}

function AboutSection({ info }: { info: AppInfo | null }) {
  return (
    <>
      <SectionHead title="关于" subtitle="一个会看你手势的桌面宠物" />
      <div className="about-card">
        <div className="about-mark">🐾</div>
        <div>
          <h2>Gesture Pet</h2>
          <p>版本 {info?.version ?? '0.1.0'} · {info?.platform ?? 'win32'}</p>
          <p className="muted">
            手势由 MediaPipe 在本地推理，摄像头画面不会离开这台设备。
          </p>
        </div>
      </div>

      <section className="card">
        <h2>链接</h2>
        <div className="link-list">
          <button onClick={() => info && window.petApi?.openExternal(info.repo)}>
            <span>GitHub 仓库</span>
            <em>{info?.repo ?? 'https://github.com/wannn601/gesture-pet'}</em>
          </button>
          <button onClick={() => info && window.petApi?.openExternal(`${info.repo}/issues`)}>
            <span>问题与建议</span>
            <em>Issues</em>
          </button>
          <button onClick={() => info && window.petApi?.openPath(info.userData)}>
            <span>数据目录</span>
            <em>{info?.userData ?? '—'}</em>
          </button>
        </div>
      </section>

      <section className="card">
        <h2>许可</h2>
        <p className="muted">
          代码以 MIT 许可发布。宠物素材与模型遵循各自的许可，详见仓库中的 ASSETS-LICENSE.md。
        </p>
      </section>
    </>
  )
}
