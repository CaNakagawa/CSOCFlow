import { describe, expect, it } from 'vitest'
import { isSafeImageSrc } from './imageSrc'

describe('isSafeImageSrc', () => {
  it('accepts the base64 data URLs pasting produces', () => {
    expect(isSafeImageSrc('data:image/png;base64,AAAA')).toBe(true)
    expect(isSafeImageSrc('data:image/jpeg;base64,AAAA')).toBe(true)
    expect(isSafeImageSrc('data:image/gif;base64,AAAA')).toBe(true)
    expect(isSafeImageSrc('data:image/webp;base64,AAAA')).toBe(true)
  })

  it('rejects a remote URL that would leak the analyst when the case opens', () => {
    expect(isSafeImageSrc('https://example.com/pixel.gif')).toBe(false)
    expect(isSafeImageSrc('http://example.com/pixel.gif')).toBe(false)
    expect(isSafeImageSrc('//example.com/pixel.gif')).toBe(false)
  })

  it('rejects other data and script URLs', () => {
    expect(isSafeImageSrc('data:image/svg+xml;base64,AAAA')).toBe(false)
    expect(isSafeImageSrc('data:text/html;base64,AAAA')).toBe(false)
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false)
    expect(isSafeImageSrc('')).toBe(false)
    expect(isSafeImageSrc(undefined)).toBe(false)
  })
})
