import { describe, expect, it } from 'vitest'
import { riconosci } from './installa'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)'
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'

describe('da cosa si sta giocando', () => {
  it.each([
    [`${IPHONE} Version/18.6 Mobile/15E148 Safari/604.1`, 5, 'iphone-safari'],
    [`${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`, 5, 'iphone-safari-26'],
    [`${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, 5, 'iphone-altro'],
    [`${IPHONE} FxiOS/140.0 Mobile/15E148 Safari/605.1.15`, 5, 'iphone-altro'],
    [`${IPHONE} Mobile/15E148 Instagram 400.0`, 5, 'iphone-dentro'],
    // iPad: dice di essere un Mac, e Condividi resta in alto
    [`${MAC} Version/26.1 Safari/605.1.15`, 5, 'iphone-safari'],
    [`${MAC} Version/26.1 Safari/605.1.15`, 0, 'mac-safari'],
    [`${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`, 5, 'android-chrome'],
    [`${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, 'android-samsung'],
    ['Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 5, 'android-firefox'],
    [`${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36 EdgA/143.0`, 5, 'android-altro'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36', 5, 'android-dentro'],
    [`${WIN} Chrome/143.0.0.0 Safari/537.36`, 0, 'pc-chrome'],
    // portatile con lo schermo da toccare: resta un PC
    [`${WIN} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, 10, 'pc-edge'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', 0, 'pc-altro'],
  ])('%s', (ua, dita, cosa) => expect(riconosci(ua, dita)).toBe(cosa))
})
