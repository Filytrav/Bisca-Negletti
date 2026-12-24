import { Fragment, type ReactNode } from 'react'
import { drawEmoji, hasEmoji, withoutEmoji } from './draw'

type Props = { children?: ReactNode } & Record<string, unknown>

const swap = (tag: unknown, child: ReactNode) => {
  if (typeof child !== 'string' || !hasEmoji(child)) return child
  return tag === 'option' ? withoutEmoji(child) : drawEmoji(child)
}

/** il segno che motion mette sui suoi tag animati (motion.span, motion.button…) */
const MOTION = Symbol.for('motionComponentSymbol')
/** solo i tag veri (span, p…), i gruppi <> e quelli animati: un altro componente potrebbe aver bisogno del testo com'è */
const isTag = (type: unknown) => typeof type === 'string' || type === Fragment || (typeof type === 'object' && type !== null && MOTION in type)
/** dentro un disegno SVG, un titolo o un campo di testo non si può mettere un elemento */
const PLAIN = new Set(['text', 'tspan', 'textPath', 'title', 'desc', 'textarea', 'style', 'script'])

export function drawChildren(type: unknown, props: Props): Props {
  const c = props?.children
  if (c === undefined || c === null || !isTag(type) || PLAIN.has(type as string)) return props
  if (typeof c === 'string') {
    const n = swap(type, c)
    return n === c ? props : { ...props, children: n }
  }
  if (!Array.isArray(c) || !c.some((x) => typeof x === 'string' && hasEmoji(x))) return props
  return { ...props, children: c.map((x) => swap(type, x)) }
}
