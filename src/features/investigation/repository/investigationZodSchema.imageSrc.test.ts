import { describe, expect, it } from 'vitest'
import { investigationSchema } from './investigationZodSchema'

/** A case with one pasted picture, whose src an importer might have tampered with. */
function documentWithImage(imageSrc: string) {
  return {
    schemaVersion: '1.0.0',
    applicationVersion: '0.1.0',
    investigation: {
      id: 'inv-1',
      title: 'Caso teste',
      caseId: 'CASE-1',
      createdAt: '2026-07-29T00:00:00.000Z',
      updatedAt: '2026-07-29T00:00:00.000Z',
      analyst: 'Analista',
      description: '',
      status: 'open',
      conclusion: null,
    },
    canvas: {
      viewport: { x: 0, y: 0, zoom: 1 },
      nodes: [
        {
          id: 'img-1',
          definitionId: 'free.image',
          type: 'image',
          label: '',
          state: 'unknown',
          position: { x: 0, y: 0 },
          fields: {},
          size: { width: 320, height: 200 },
          imageSrc,
          createdAt: '2026-07-29T00:00:00.000Z',
          updatedAt: '2026-07-29T00:00:00.000Z',
        },
      ],
      edges: [],
    },
    hypotheses: [],
    timeline: [],
    report: { analystNotes: '', recommendations: [] },
  }
}

describe('investigationSchema imageSrc', () => {
  it('strips a remote image URL instead of letting the canvas fetch it (SEC-PRIV-001)', () => {
    const parsed = investigationSchema.parse(documentWithImage('https://example.com/pixel.gif'))

    expect(parsed.canvas.nodes[0].imageSrc).toBeUndefined()
    // The element itself stays, so the rest of the case is not lost.
    expect(parsed.canvas.nodes[0].size).toEqual({ width: 320, height: 200 })
  })

  it('strips data URLs that are not a pasted raster image', () => {
    const parsed = investigationSchema.parse(documentWithImage('data:text/html;base64,AAAA'))

    expect(parsed.canvas.nodes[0].imageSrc).toBeUndefined()
  })

  it('keeps a pasted image', () => {
    const parsed = investigationSchema.parse(documentWithImage('data:image/png;base64,AAAA'))

    expect(parsed.canvas.nodes[0].imageSrc).toBe('data:image/png;base64,AAAA')
  })
})
