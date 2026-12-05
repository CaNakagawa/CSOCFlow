import type { InvestigationNode } from '../../../shared/types/investigation'
import type { TranslationKey } from '../../../shared/i18n'
import { nodeCategoryKey, nodeStateKey } from './nodeVisuals'

type Translate = (key: TranslationKey, params?: Record<string, string>) => string

/**
 * What a screen reader announces for a card.
 *
 * The card's visible text is spread across three lines (category, label, state)
 * and includes decorative glyphs, so reading it as-is gives a jumble. This
 * names the element in one sentence instead: what it is, what it says, and
 * where the investigation stands on it.
 */
export function nodeAccessibleName(
  node: Pick<InvestigationNode, 'type' | 'label' | 'state'>,
  t: Translate,
): string {
  const label = node.label.trim() || t('canvas.labelPlaceholder')
  return `${t(nodeCategoryKey(node.type))}: ${label} — ${t(nodeStateKey(node.state))}`
}

/**
 * The card that a keystroke is aimed at, if any.
 *
 * F2 belongs to the card being focused, not to the field or button inside it:
 * pressing it while editing a name or after tabbing onto "expand" must not
 * start a rename underneath.
 */
export function renameTargetId(target: EventTarget | null): string | null {
  if (!(target instanceof HTMLElement)) return null
  if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return null
  const node = target.closest<HTMLElement>('.react-flow__node[data-id]')
  return node?.dataset.id ?? null
}
