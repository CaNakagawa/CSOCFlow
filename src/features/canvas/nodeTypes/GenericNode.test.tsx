import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactFlowProvider, type NodeProps } from '@xyflow/react'
import { I18nProvider } from '../../../shared/i18n'
import { GenericNode, type GenericNodeData } from './GenericNode'

function renderNode(overrides: Partial<GenericNodeData> = {}) {
  const onRenameEnd = vi.fn()
  const data = {
    label: 'Brute Force',
    nodeType: 'mitre_technique',
    state: 'suspicious',
    nodeId: 'n1',
    analytics: [],
    analyticsExpanded: false,
    analyticStatuses: {},
    selectedAnalyticId: null,
    missingSubtechniques: 1,
    presentSubtechniques: 0,
    width: 0,
    height: 0,
    onRenameEnd,
    ...overrides,
  } as GenericNodeData

  const props = {
    id: 'n1',
    type: 'generic',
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
    width: 160,
    height: 80,
  } as unknown as NodeProps

  render(
    <I18nProvider>
      <ReactFlowProvider>
        <GenericNode {...props} />
      </ReactFlowProvider>
    </I18nProvider>,
  )

  return onRenameEnd
}

describe('GenericNode keyboard rename', () => {
  it('opens the name editor when the canvas asks for a rename', () => {
    renderNode({ renaming: true })
    const input = screen.getByRole('textbox', { name: 'Name this element' })
    expect(input).toHaveValue('Brute Force')
    expect(input).toHaveFocus()
  })

  it('shows the card name when no rename was asked for', () => {
    renderNode()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByText('Brute Force')).toBeInTheDocument()
  })

  it('tells the canvas the rename is over when Enter is pressed', async () => {
    const onRenameEnd = renderNode({ renaming: true })
    await userEvent.type(screen.getByRole('textbox'), '{Enter}')
    expect(onRenameEnd).toHaveBeenCalledTimes(1)
  })
})
