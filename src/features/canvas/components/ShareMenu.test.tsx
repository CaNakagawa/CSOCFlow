import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactFlowProvider } from '@xyflow/react'
import { afterEach, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../../shared/i18n'
import { useInvestigationStore } from '../../investigation/store/investigationStore'
import { ShareMenu } from './ShareMenu'

afterEach(() => {
  vi.unstubAllGlobals()
  useInvestigationStore.setState(useInvestigationStore.getInitialState())
})

it('opens outside the scroll container, accepts a choice and returns focus on Escape', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  useInvestigationStore.getState().addNode({
    nodeType: 'analyst_note',
    definitionId: 'test.note',
    fieldDefinitions: [],
    label: 'Example',
    position: { x: 0, y: 0 },
  })
  const user = userEvent.setup()
  const { container } = render(
    <I18nProvider>
      <ReactFlowProvider>
        <div style={{ overflowY: 'auto' }}>
          <ShareMenu onStatus={vi.fn()} knowledgeBase={null} />
        </div>
      </ReactFlowProvider>
    </I18nProvider>,
  )
  const trigger = screen.getByRole('button', { name: 'Share' })
  trigger.focus()
  await user.keyboard('{Enter}')
  expect(container).not.toContainElement(screen.getByRole('menu'))
  const timeline = screen.getByRole('button', { name: 'Timeline only' })
  await user.click(timeline)
  expect(timeline).toHaveAttribute('aria-pressed', 'true')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
  expect(trigger).toHaveFocus()
})
