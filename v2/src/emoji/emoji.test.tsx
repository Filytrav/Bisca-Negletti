import { motion } from 'motion/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { hasEmoji, withoutEmoji } from './draw'

describe('emoji disegnate', () => {
  it('nei testi diventano disegni', () => {
    const html = renderToStaticMarkup(<p>Bel colpo! {'👏'} e {'🛡️'}</p>)
    expect(html.match(/class="emoji"/g)).toHaveLength(2)
    expect(html).not.toContain('\uFE0F')
  })
  it('anche nei tag animati e nei gruppi', () => {
    expect(renderToStaticMarkup(<motion.button>{'Rivincita? 🔁'}</motion.button>)).toContain('class="emoji"')
    expect(renderToStaticMarkup(<>{'😗'} <b>Asso</b></>)).toContain('class="emoji"')
  })
  it('gli altri testi restano uguali', () => {
    expect(renderToStaticMarkup(<p>{'Ciao ✓ 🦄'}</p>)).toBe('<p>Ciao ✓ 🦄</p>')
  })
  it('nei menu a tendina spariscono', () => {
    expect(withoutEmoji('🎲 A sorpresa')).toBe('A sorpresa')
    expect(renderToStaticMarkup(<select><option>{'🔥'} {'Spericolato'}</option></select>)).toContain('Spericolato')
  })
  it('ogni emoji scritta nel gioco ha il suo disegno', () => {
    const missing = new Set<string>()
    const files = import.meta.glob<string>(['../**/*.ts', '../**/*.tsx', '!../**/*.test.*'], { query: '?raw', import: 'default', eager: true })
    expect(Object.keys(files).length).toBeGreaterThan(50)
    for (const text of Object.values(files)) for (const e of text.match(/\p{Emoji_Presentation}|[\u{1F0A0}-\u{1F0FF}]|.\uFE0F/gu) ?? []) if (!hasEmoji(e)) missing.add(e)
    expect([...missing]).toEqual([])
  })
})
