import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { BRAND } from '../core/brand'
import { stickerUrl } from '../core/art'
import { burst, sfx, vibrate, victoryConfetti } from '../core/fx'
import { giftWaiting, HAT, isXmas, isXmasDay, XMAS_ART, XMAS_CHALLENGES, XMAS_REWARDS, XMAS_STICKERS, xmasCount, xmasDone } from '../core/natale'
import { useGift, useSyncReady, useXmasNews } from '../core/nataleUi'
import { myAvatarId, useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { firebaseEnabled } from '../online/config'
import { Medal } from '../play/common'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Showcase } from '../ui/Showcase'
import { useScenaLibera } from '../ui/useScenaLibera'

/**
 * Natale dei Negletti, la parte che vive sopra a tutte le schermate:
 * cappello in regalo, pacco del 25 dicembre e avviso delle sfide vinte.
 */
export default function NataleGate() {
  const { pathname } = useLocation()
  const t = totalsOf(useStats())
  const markXmas = useStats((s) => s.markXmas)
  const synced = useSyncReady((s) => s.ready)
  const [late, setLate] = useState(!firebaseEnabled)
  const [hat, setHat] = useState(false)
  const gift = useGift((s) => s.open)
  /** pacco già proposto in questa sessione */
  const [offered, setOffered] = useState(false)
  const ready = synced || late

  // senza rete non si aspetta per sempre
  useEffect(() => {
    const x = setTimeout(() => setLate(true), 9000)
    return () => clearTimeout(x)
  }, [])

  // chi apre il gioco il 25 dicembre ha diritto al pacco, anche se lo scarta dopo.
  // L'app può restare aperta dalla sera prima: si ricontrolla quando si torna e ogni minuto.
  useEffect(() => {
    const check = () => {
      if (document.hidden) return
      const s = useStats.getState()
      const all = totalsOf(s)
      if (isXmasDay() && !xmasDone(all, 'visto')) s.markXmas(['visto'])
      // 12 sfide raggiunte sommando due dispositivi
      if (xmasCount(all) === XMAS_CHALLENGES.length && !all.unlocked['natale-albero']) s.markXmas([])
    }
    check()
    const i = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(i)
      document.removeEventListener('visibilitychange', check)
    }
  }, [synced])

  const wantHat = ready && pathname === '/' && isXmas() && !xmasDone(t, 'cappello')
  const wantGift = ready && pathname === '/' && !wantHat && !hat && !offered && giftWaiting(t)
  useEffect(() => {
    if (!wantHat && !wantGift) return
    // mai sopra a un'altra finestra (es. il benvenuto)
    const i = setInterval(() => {
      if (document.querySelector('[role="dialog"]')) return
      clearInterval(i)
      if (wantHat) {
        markXmas(['cappello'])
        // senza toccare updatedAt: le impostazioni più recenti di un altro dispositivo devono restare valide
        useSettings.setState({ hat: HAT })
        setHat(true)
        sfx('unlock')
      } else {
        setOffered(true)
        useGift.setState({ open: true })
      }
    }, 700)
    return () => clearInterval(i)
  }, [wantHat, wantGift, markXmas])

  return (
    <>
      <HatModal open={hat} onClose={() => setHat(false)} />
      <AnimatePresence>{gift && <GiftBox key="gift" onClose={() => useGift.setState({ open: false })} />}</AnimatePresence>
      <BallToast count={xmasCount(t)} />
    </>
  )
}

function HatModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSettings()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hai ricevuto un regalo!"
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              s.set({ hat: null })
              onClose()
            }}
          >
            Toglilo
          </Button>
          <Button onClick={onClose}>Lo tengo!</Button>
        </>
      }
    >
      <div className="flex flex-col items-center text-center">
        <Showcase color="#e0523a" size={150}>
          <div className="pt-6">
            <Avatar name={s.nickname || 'Ospite'} avatar={myAvatarId({ avatar: s.avatar, frame: s.frame, hat: HAT })} size={120} />
          </div>
        </Showcase>
        <p className="mt-2 font-display text-xl text-oro">Cappello Natale 2026</p>
        <p className="mt-1 text-sm text-muted">È tuo per sempre e lo vedono tutti, anche online. Lo metti e lo togli dall’Armadio.</p>
      </div>
    </Modal>
  )
}

/** Il pacco del 25 dicembre: tre tocchi e si apre. */
function GiftBox({ onClose }: { onClose: () => void }) {
  const markXmas = useStats((s) => s.markXmas)
  const [taps, setTaps] = useState(0)
  const open = taps >= 3
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const tap = () => {
    if (open) return
    const n = taps + 1
    setTaps(n)
    vibrate(n < 3 ? 40 : [60, 40, 120])
    if (n < 3) return sfx('cupSlam')
    markXmas(['aperto'])
    sfx('platinum')
    burst(0.5, 0.45, 90)
    victoryConfetti()
  }
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label="Regalo di Natale" className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-y-auto overflow-x-hidden bg-fondo-950/95 p-5 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button onClick={onClose} aria-label="Chiudi" className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full p-2 text-muted hover:text-text">
        <X size={22} />
      </button>
      {!open ? (
        <>
          <p className="font-cifre text-xs uppercase tracking-[0.3em] text-oro">25 dicembre 2026</p>
          <h2 className="mt-1 font-display text-3xl insegna">Buon Natale, {BRAND.uno}!</h2>
          <motion.button onClick={tap} aria-label="Apri il regalo" className="my-8 w-[min(64vw,300px)]" initial={{ y: '-70vh', rotate: -20 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 11 }}>
            <motion.img key={taps} src={XMAS_ART.gift} alt="" draggable={false} className="w-full" initial={false} animate={taps ? { rotate: [0, -9, 9, -7, 7, 0], scale: [1, 1.08 + taps * 0.05, 1 + taps * 0.05] } : { rotate: [0, -3, 3, 0] }} transition={taps ? { duration: 0.5 } : { repeat: Infinity, duration: 1.6, repeatDelay: 1 }} />
          </motion.button>
          <p className="text-muted">{taps === 0 ? 'Tocca il pacco per aprirlo' : taps === 1 ? 'Ancora…' : 'Ci sei quasi!'}</p>
        </>
      ) : (
        <>
          <motion.h2 className="font-display text-3xl insegna" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            È tutto tuo!
          </motion.h2>
          <motion.div className="mt-6 flex gap-3" initial="h" animate="s" transition={{ staggerChildren: 0.15 }}>
            {Object.entries(XMAS_STICKERS).map(([id, name]) => (
              <motion.div key={id} className="w-24" variants={{ h: { y: 120, scale: 0, rotate: -30 }, s: { y: 0, scale: 1, rotate: 0 } }} transition={{ type: 'spring', stiffness: 200, damping: 13 }}>
                <img src={stickerUrl(id)} alt={name} className="w-full" />
              </motion.div>
            ))}
          </motion.div>
          <p className="mt-1 text-sm text-muted">3 sticker per la chat</p>
          <motion.div className="mt-5" initial={{ rotateY: 720, scale: 0 }} animate={{ rotateY: 0, scale: 1 }} transition={{ delay: 0.6, duration: 0.9 }}>
            <Medal id="natale-2026" size={116} />
          </motion.div>
          <p className="mt-1 text-sm text-muted">Medaglia Natale 2026</p>
          <p className="mt-5 max-w-xs text-sm">
            ❄️ <b>Neve sul tavolo</b>: da adesso nevica durante le partite. <span className="text-muted">Si spegne dalle Impostazioni.</span>
          </p>
          <Button className="mt-6" onClick={onClose}>
            Grazie!
          </Button>
        </>
      )}
    </motion.div>,
    document.body,
  )
}

/** "Pallina appesa!": compare in alto quando vinci una sfida dell'albero, una alla volta. */
function BallToast({ count }: { count: number }) {
  const news = useXmasNews((s) => s.news)
  const navigate = useNavigate()
  const libera = useScenaLibera(news.length > 0)
  const c = libera ? XMAS_CHALLENGES.find((x) => x.id === news[0]) : undefined
  useEffect(() => {
    if (!news.length || !libera) return
    sfx('medal')
    const t = setTimeout(() => useXmasNews.setState((s) => ({ news: s.news.slice(1) })), 4500)
    return () => clearTimeout(t)
  }, [news, libera])
  const shown = count - (news.length - 1)
  const prize = XMAS_REWARDS.find((r) => r.at === shown)
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[75] flex justify-center px-3">
      <AnimatePresence mode="wait">
        {c && (
          <motion.button
            key={c.id}
            onClick={() => {
              useXmasNews.setState({ news: [] })
              navigate('/natale')
            }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-oro/70 bg-fondo-900/95 px-3 py-2.5 text-left shadow-[0_6px_16px_rgb(0_0_0/0.45)]"
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          >
            <span className="text-3xl" aria-hidden>{c.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-cifre text-[11px] uppercase tracking-widest text-oro">Pallina appesa · {shown}/12</span>
              <span className="block truncate font-display">{c.title}</span>
              {prize && <span className="block text-xs text-mio">Hai vinto: {prize.name}</span>}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
