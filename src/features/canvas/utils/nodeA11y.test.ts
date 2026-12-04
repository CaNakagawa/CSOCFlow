import { describe, expect, it } from 'vitest'
import { translate } from '../../../shared/i18n'
import { nodeAccessibleName, renameTargetId } from './nodeA11y'

const node = {
  type: 'mitre_technique' as const,
  label: 'Brute Force',
  state: 'suspicious' as const,
}

describe('nodeAccessibleName', () => {
  it('names the category, the label and the investigative state', () => {
    expect(nodeAccessibleName(node, (key, params) => translate('en', key, params))).toBe(
      'MITRE Technique: Brute Force — Suspicious',
    )
  })

  it('uses the UI language, not English, for the surrounding words', () => {
    expect(nodeAccessibleName(node, (key, params) => translate('pt', key, params))).toBe(
      'Técnica MITRE: Brute Force — Suspeito',
    )
  })

  it('names an unnamed element instead of announcing an empty label', () => {
    expect(
      nodeAccessibleName({ type: 'text', label: '   ', state: 'unknown' }, (key, params) =>
        translate('en', key, params),
      ),
    ).toBe('Text: Name this element — Unknown')
  })
})

describe('renameTargetId', () => {
  function canvas() {
    const area = document.createElement('div')
    area.innerHTML = `
      <div class="react-flow__node" data-id="node-1">
        <div class="generic-node">
          <div class="generic-node__label">Brute Force</div>
          <input class="generic-node__label-input" />
          <button type="button">Expand subtechniques</button>
          <div contenteditable="true">a note</div>
        </div>
      </div>`
    return area
  }

  it('finds the card that holds the focused element', () => {
    const area = canvas()
    expect(renameTargetId(area.querySelector('.react-flow__node'))).toBe('node-1')
    expect(renameTargetId(area.querySelector('.generic-node__label'))).toBe('node-1')
  })

  it('leaves the rename key to a field or control inside the card', () => {
    const area = canvas()
    for (const selector of ['.generic-node__label-input', 'button', '[contenteditable]']) {
      expect(renameTargetId(area.querySelector(selector))).toBeNull()
    }
  })

  it('ignores a keystroke that is not over a card', () => {
    expect(renameTargetId(document.body)).toBeNull()
    expect(renameTargetId(null)).toBeNull()
  })
})
