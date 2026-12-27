import { useTilt } from './useTilt'

/** Contenitore che rende "viva" una carta disegnata altrove (figure francesi): si inclina sotto il dito. */
export function TiltBox({ on, children }: { on: boolean; children: React.ReactNode }) {
  const tilt = useTilt(on)
  return (
    <div className="relative" {...(on ? tilt.on : null)}>
      <div ref={tilt.body} className="card-tilt relative rounded-[10%/6.25%]">
        {children}
        <span ref={tilt.glare} aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 mix-blend-screen transition-opacity duration-200" />
      </div>
    </div>
  )
}
