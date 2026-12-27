import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { Anchor, Club, Crown, Diamond, Dice5, Flame, Gamepad2, Gem, Ghost, Headphones, Heart, ImagePlus, Rocket, Shield, Skull, Spade, Star, Swords, Target, Trophy, Zap, type LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'

/**
 * Emblema sul medaglione della coppa. È una stringa:
 * "icon:crown" (simbolo), "txt:NEG" (sigla), "logo" (logo Negletti), "data:image/…" (foto caricata),
 * oppure l'id di un gioco (vecchie coppe).
 */
export const EMBLEM_ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  trophy: Trophy,
  star: Star,
  flame: Flame,
  zap: Zap,
  swords: Swords,
  dice: Dice5,
  spade: Spade,
  heart: Heart,
  club: Club,
  diamond: Diamond,
  skull: Skull,
  headphones: Headphones,
  gamepad: Gamepad2,
  rocket: Rocket,
  ghost: Ghost,
  gem: Gem,
  shield: Shield,
  anchor: Anchor,
  target: Target,
}

/** colori del fondo del medaglione */
export const EMBLEM_BGS = ['#4b3022', '#1d120b', '#c43d2c', '#4f9a94', '#8a5236', ORO, '#5b8f3a', '#f0deb4']

export const DEFAULT_EMBLEM = 'logo'

/** l'emblema disegnato dentro un cerchio (cx, cy, r) di un SVG; il ritaglio circolare lo fa chi lo usa */
export function EmblemSvg({ emblem = DEFAULT_EMBLEM, bg = EMBLEM_BGS[0], cx, cy, r }: { emblem?: string; bg?: string; cx: number; cy: number; r: number }) {
  const base = import.meta.env.BASE_URL
  if (emblem.startsWith('data:image')) return <image href={emblem} x={cx - r} y={cy - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" />
  if (emblem === 'logo') return <image href={`${base}${BRAND.logo}`} x={cx - r} y={cy - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" />
  if ((GAME_IDS as readonly string[]).includes(emblem)) return <image href={coverUrl(emblem as GameId)} x={cx - r * 1.35} y={cy - r} width={r * 2.7} height={r * 2} preserveAspectRatio="xMidYMid slice" />
  const light = [ORO, '#f0deb4'].includes(bg)
  const fg = light ? '#1a110b' : '#ffffff'
  if (emblem.startsWith('txt:')) {
    const t = emblem.slice(4).slice(0, 3).toUpperCase()
    return (
      <>
        <circle cx={cx} cy={cy} r={r} fill={bg} />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fill={fg} fontFamily="Lilita One, system-ui, sans-serif" fontWeight={800} fontSize={r * (t.length > 2 ? 0.72 : t.length === 2 ? 0.95 : 1.25)}>
          {t}
        </text>
      </>
    )
  }
  const Icon = EMBLEM_ICONS[emblem.replace('icon:', '')] ?? Crown
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={bg} />
      <Icon x={cx - r * 0.62} y={cy - r * 0.62} width={r * 1.24} height={r * 1.24} color={fg} strokeWidth={2.2} />
    </>
  )
}

/** ritaglia al centro una foto, la rimpicciolisce e la restituisce come data URL leggera (~10 KB) */
export async function photoToEmblem(file: File, size = 160): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => ko(new Error('Immagine non valida'))
      i.src = url
    })
    const s = Math.min(img.naturalWidth, img.naturalHeight)
    const c = document.createElement('canvas')
    c.width = c.height = size
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Tab = 'simboli' | 'sigla' | 'foto' | 'giochi'

/** Scelta dell'emblema della coppa: simbolo, sigla, foto propria o copertina di un gioco; più il colore del fondo. */
export function EmblemPicker({ value, bg, onChange }: { value: string; bg: string; onChange: (emblem: string, bg: string) => void }) {
  const [tab, setTab] = useState<Tab>(value.startsWith('txt:') ? 'sigla' : value.startsWith('data:') ? 'foto' : (GAME_IDS as readonly string[]).includes(value) ? 'giochi' : 'simboli')
  const [text, setText] = useState(value.startsWith('txt:') ? value.slice(4) : '')
  const [err, setErr] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const tabs: [Tab, string][] = [['simboli', 'Simboli'], ['sigla', 'Sigla'], ['foto', 'Foto'], ['giochi', 'Giochi']]
  const showBg = tab === 'simboli' || tab === 'sigla'
  return (
    <div>
      <div className="mb-3 flex gap-1 rounded-2xl bg-fondo-950/70 p-1">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={clsx('flex-1 rounded-xl py-1.5 text-xs font-semibold transition', tab === k ? 'bg-mio/20 text-mio' : 'text-muted')}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'simboli' && (
        <div className="grid grid-cols-7 gap-1.5">
          <button type="button" onClick={() => onChange('logo', bg)} aria-pressed={value === 'logo'} aria-label={`Logo ${BRAND.gruppo}`} className={clsx('aspect-square overflow-hidden rounded-xl border-2', value === 'logo' ? 'border-mio' : 'border-transparent')}>
            <img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="h-full w-full object-cover" />
          </button>
          {Object.entries(EMBLEM_ICONS).map(([k, Icon]) => (
            <button key={k} type="button" onClick={() => onChange(`icon:${k}`, bg)} aria-pressed={value === `icon:${k}`} aria-label={k} className={clsx('flex aspect-square items-center justify-center rounded-xl border-2 transition', value === `icon:${k}` ? 'border-mio bg-mio/15 text-mio' : 'border-white/10 text-muted')}>
              <Icon size={18} />
            </button>
          ))}
        </div>
      )}

      {tab === 'sigla' && (
        <input
          value={text}
          maxLength={3}
          onChange={(e) => {
            const t = e.target.value.toUpperCase().replace(/[^A-Z0-9À-Ü!?#&]/g, '')
            setText(t)
            if (t) onChange(`txt:${t}`, bg)
          }}
          placeholder="NEG"
          className="h-12 w-32 rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-center font-display text-xl tracking-widest text-text placeholder:text-muted/40 focus:border-mio focus:outline-none"
        />
      )}

      {tab === 'foto' && (
        <div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              setErr(null)
              const f = e.target.files?.[0]
              if (!f) return
              try {
                onChange(await photoToEmblem(f), bg)
              } catch (x) {
                setErr((x as Error).message)
              }
              e.target.value = ''
            }}
          />
          <button type="button" onClick={() => file.current?.click()} className="flex items-center gap-2 rounded-xl border border-suo/60 bg-suo/10 px-4 py-2.5 text-sm font-semibold text-suo">
            <ImagePlus size={18} /> {value.startsWith('data:') ? 'Cambia foto' : 'Carica una foto'}
          </button>
          <p className="mt-2 text-xs text-muted">Viene ritagliata al centro e rimpicciolita: va bene una foto, un logo o un disegno.</p>
          {err && <p className="mt-1 text-xs text-suo">{err}</p>}
        </div>
      )}

      {tab === 'giochi' && (
        <div className="flex flex-wrap gap-1.5">
          {GAME_IDS.map((g) => (
            <button key={g} type="button" onClick={() => onChange(g, bg)} aria-pressed={value === g} aria-label={GAME_NAMES[g].classic} className={clsx('overflow-hidden rounded-lg border-2 transition', value === g ? 'border-mio' : 'border-transparent opacity-60')}>
              <img src={coverUrl(g)} alt="" className="h-8 w-11 object-cover" />
            </button>
          ))}
        </div>
      )}

      {showBg && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Fondo</span>
          {EMBLEM_BGS.map((c) => (
            <button key={c} type="button" onClick={() => onChange(value, c)} aria-pressed={bg === c} aria-label={`Fondo ${c}`} className={clsx('h-7 w-7 rounded-full border-2 transition', bg === c ? 'scale-110 border-white' : 'border-white/20')} style={{ background: c }} />
          ))}
        </div>
      )}
    </div>
  )
}
