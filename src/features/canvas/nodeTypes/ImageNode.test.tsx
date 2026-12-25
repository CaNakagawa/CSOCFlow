import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReactFlowProvider, type NodeProps } from '@xyflow/react'
import { I18nProvider } from '../../../shared/i18n'
import { ImageNode, type ImageNodeData } from './ImageNode'

function renderImage(src: string) {
  const data = { src, nodeId: 'img-1', width: 320, height: 200 } as ImageNodeData
  const props = {
    id: 'img-1',
    type: 'image',
    data,
    selected: false,
    isConnectable: true,
    dragging: false,
    zIndex: 0,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
    draggable: true,
    selectable: true,
    deletable: true,
    width: 320,
    height: 200,
  } as unknown as NodeProps

  render(
    <I18nProvider>
      <ReactFlowProvider>
        <ImageNode {...props} />
      </ReactFlowProvider>
    </I18nProvider>,
  )
}

describe('ImageNode', () => {
  it('shows a pasted picture', () => {
    renderImage('data:image/png;base64,AAAA')

    expect(screen.getByRole('img', { name: 'Image' })).toHaveAttribute(
      'src',
      'data:image/png;base64,AAAA',
    )
  })

  it('does not render an image for a remote URL (SEC-PRIV-001)', () => {
    renderImage('https://example.com/pixel.gif')

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
