import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider } from '../../../shared/i18n'
import { useInvestigationStore } from '../../investigation/store/investigationStore'
import type { HypothesisResult } from '../../../shared/types/correlation'
import type { RecommendedCheckDefinition } from '../../../shared/types/knowledge'
import { HypothesisPanel } from './HypothesisPanel'

const L = (text: string) => ({ en: text })

/* What the analyst is told to check, and the answers the engine scores. */
const check: RecommendedCheckDefinition = {
  id: 'check.authentication_success',
  title: L('Check for a successful authentication'),
  description: L('Determine whether any account managed to authenticate.'),
  reason: L('A success after several failures may indicate compromised credentials.'),
  expected_evidence_types: [],
  priority: 'high',
  answers: [
    { value: 'yes', label: L('Yes, there was a success'), effects: [] },
    { value: 'no', label: L('No success occurred'), effects: [] },
    { value: 'unknown', label: L('Could not be determined'), effects: [] },
  ],
}

function hypothesisResults(): HypothesisResult[] {
  return [
    {
      hypothesisId: 'hypothesis.ssh_brute_force',
      score: 50,
      normalizedScore: 60,
      confidenceLevel: 'possible',
      matchedConditions: [],
      missingConditions: [],
      contradictedConditions: [],
      explanation: 'Suggested because the protocol was SSH.',
      recommendedChecks: [check],
    },
  ]
}

function renderPanel() {
  render(
    <I18nProvider>
      <HypothesisPanel knowledgeBase={null} />
    </I18nProvider>,
  )
}

const answerButton = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  useInvestigationStore.setState({ hypothesisResults: hypothesisResults(), checkAnswers: [] })
})

describe('HypothesisPanel check answers', () => {
  it('shows no answer as chosen until the analyst answers', () => {
    renderPanel()

    expect(answerButton('Yes, there was a success')).toHaveAttribute('aria-pressed', 'false')
    expect(answerButton('No success occurred')).toHaveAttribute('aria-pressed', 'false')
    expect(answerButton('Could not be determined')).toHaveAttribute('aria-pressed', 'false')
  })

  it('marks the answer the analyst gave, because the score follows it', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(answerButton('No success occurred'))

    expect(answerButton('No success occurred')).toHaveAttribute('aria-pressed', 'true')
    expect(answerButton('Yes, there was a success')).toHaveAttribute('aria-pressed', 'false')
    expect(useInvestigationStore.getState().checkAnswers).toEqual([
      expect.objectContaining({ checkId: 'check.authentication_success', value: 'no' }),
    ])
  })

  it('replaces the answer when another one is picked', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(answerButton('Yes, there was a success'))
    await user.click(answerButton('Could not be determined'))

    expect(answerButton('Yes, there was a success')).toHaveAttribute('aria-pressed', 'false')
    expect(answerButton('Could not be determined')).toHaveAttribute('aria-pressed', 'true')
    expect(useInvestigationStore.getState().checkAnswers).toHaveLength(1)
  })

  it('takes the answer back when the chosen answer is clicked again', async () => {
    const user = userEvent.setup()
    renderPanel()
    const yes = answerButton('Yes, there was a success')

    await user.click(yes)
    await user.click(yes)

    expect(yes).toHaveAttribute('aria-pressed', 'false')
    expect(useInvestigationStore.getState().checkAnswers).toEqual([])
  })

  it('shows an answer that was recorded before the panel opened', () => {
    useInvestigationStore.setState({
      checkAnswers: [
        {
          checkId: 'check.authentication_success',
          value: 'unknown',
          answeredAt: '2026-12-11T00:00:00.000Z',
        },
      ],
    })

    renderPanel()

    expect(answerButton('Could not be determined')).toHaveAttribute('aria-pressed', 'true')
    expect(answerButton('Yes, there was a success')).toHaveAttribute('aria-pressed', 'false')
  })
})
