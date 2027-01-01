import { afterEach, expect, it, vi } from 'vitest'
import { toJpeg } from 'html-to-image'
import { captureHtml, deliver } from './exportModels'

vi.mock('html-to-image', () => ({
  toJpeg: vi.fn().mockResolvedValue('data:image/jpeg;base64,/9j/'),
  toPng: vi.fn().mockResolvedValue('data:image/png;base64,iVBORw=='),
}))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('captures document HTML with the JPEG encoder over white', async () => {
  const result = await captureHtml('<section>Example</section>', '#ffffff', 'jpeg')
  expect(toJpeg).toHaveBeenCalledWith(
    expect.any(HTMLElement),
    expect.objectContaining({ backgroundColor: '#ffffff' }),
  )
  expect(result.dataUrl).toMatch(/^data:image\/jpeg;base64,/)
})

it('fills the composite sheet and downloads the JPEG data URL', async () => {
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    (type) => `data:${type};base64,`,
  )
  vi.stubGlobal(
    'Image',
    class {
      async decode() {}
    },
  )
  let href = ''
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    href = this.href
  })
  const image = { width: 80, height: 40, dataUrl: 'data:image/png;base64,iVBORw==' }
  await deliver([image, image], 'jpg', 'Example', '#ffffff')
  expect(context.fillStyle).toBe('#ffffff')
  expect(context.fillRect).toHaveBeenCalledWith(0, 0, 80, 104)
  expect(href).toMatch(/^data:image\/jpeg;base64,/)
})
