import { describe, expect, it } from 'vitest'
import { explainHypothesis } from './explainHypothesis'
import type { ConditionResult } from '../../../shared/types/correlation'
import type { ExplanationTemplates, HypothesisCondition } from '../../../shared/types/knowledge'
import type { LocalizedText } from '../../../shared/i18n/types'

function L(en: string, pt?: string, de?: string): LocalizedText {
  return { en, ...(pt === undefined ? {} : { pt }), ...(de === undefined ? {} : { de }) }
}

function conditionResult(
  id: string,
  description: LocalizedText,
  satisfied = true,
): ConditionResult {
  const condition: HypothesisCondition = {
    id,
    fact: `fact.${id}`,
    operator: 'equals',
    value: true,
    weight: 10,
    description,
  }
  return { condition, satisfied, actualValue: true, contributedWeight: satisfied ? 10 : 0 }
}

const templates: ExplanationTemplates = {
  summary: L(
    'The hypothesis was suggested because {{matched_summary}}.',
    'A hipótese foi sugerida porque {{matched_summary}}.',
    'Die Hypothese wurde vorgeschlagen, weil {{matched_summary}}.',
  ),
  missing: L(
    'It still needs to be verified whether {{missing_summary}}.',
    'Ainda é necessário verificar se {{missing_summary}}.',
    'Es muss noch geprüft werden, ob {{missing_summary}}.',
  ),
  counterpoints: L(
    'The hypothesis may be weakened because {{counterpoint_summary}}.',
    'A hipótese pode ser enfraquecida porque {{counterpoint_summary}}.',
    'Die Hypothese könnte geschwächt sein, weil {{counterpoint_summary}}.',
  ),
}

const matched = conditionResult(
  'cond.ssh',
  L('the protocol was SSH', 'o protocolo era SSH', 'das Protokoll SSH war'),
)
const missing = conditionResult(
  'cond.success',
  L(
    'there was a success after the failures',
    'houve um sucesso após as falhas',
    'ein Erfolg nach den Fehlschlägen auftrat',
  ),
  false,
)
const contradicted = conditionResult(
  'cond.scanner',
  L(
    'the source is an approved scanner',
    'a origem é um scanner autorizado',
    'die Quelle ein autorisierter Scanner ist',
  ),
)

describe('explainHypothesis', () => {
  it('explains a hypothesis only from the conditions that matched', () => {
    expect(explainHypothesis(templates, [matched], [], [], 'en')).toBe(
      'The hypothesis was suggested because the protocol was SSH.',
    )
  })

  it('lists the matched, the missing and the contradicting conditions in that order', () => {
    expect(explainHypothesis(templates, [matched], [missing], [contradicted], 'en')).toBe(
      'The hypothesis was suggested because the protocol was SSH. ' +
        'It still needs to be verified whether there was a success after the failures. ' +
        'The hypothesis may be weakened because the source is an approved scanner.',
    )
  })

  it('joins several conditions in the same section with a semicolon', () => {
    const second = conditionResult('cond.attempts', L('20 or more attempts failed'))

    expect(explainHypothesis(templates, [matched, second], [], [], 'en')).toBe(
      'The hypothesis was suggested because the protocol was SSH; 20 or more attempts failed.',
    )
  })

  it('leaves out a section that has no conditions instead of printing an empty sentence', () => {
    const explanation = explainHypothesis(templates, [matched], [], [], 'en')

    expect(explanation).not.toContain('still needs to be verified')
    expect(explanation).not.toContain('may be weakened')
  })

  it('returns an empty explanation when there is nothing to say', () => {
    expect(explainHypothesis(templates, [], [], [], 'en')).toBe('')
  })

  it('uses the Portuguese templates and condition descriptions', () => {
    expect(explainHypothesis(templates, [matched], [missing], [contradicted], 'pt')).toBe(
      'A hipótese foi sugerida porque o protocolo era SSH. ' +
        'Ainda é necessário verificar se houve um sucesso após as falhas. ' +
        'A hipótese pode ser enfraquecida porque a origem é um scanner autorizado.',
    )
  })

  it('uses the German templates and condition descriptions', () => {
    expect(explainHypothesis(templates, [matched], [missing], [], 'de')).toBe(
      'Die Hypothese wurde vorgeschlagen, weil das Protokoll SSH war. ' +
        'Es muss noch geprüft werden, ob ein Erfolg nach den Fehlschlägen auftrat.',
    )
  })

  it('falls back to English per description when a translation is missing', () => {
    const englishOnly = conditionResult(
      'cond.english_only',
      L('the failed attempts came from one IP'),
    )

    expect(explainHypothesis(templates, [matched, englishOnly], [], [], 'pt')).toBe(
      'A hipótese foi sugerida porque o protocolo era SSH; the failed attempts came from one IP.',
    )
  })

  it('falls back to the English template when the locale has no translation for it', () => {
    const partialTemplates: ExplanationTemplates = {
      summary: L('Suggested because {{matched_summary}}.'),
      missing: L('Still unverified: {{missing_summary}}.'),
      counterpoints: L('Weakened because {{counterpoint_summary}}.'),
    }

    expect(explainHypothesis(partialTemplates, [matched], [], [], 'pt')).toBe(
      'Suggested because o protocolo era SSH.',
    )
  })

  it('replaces every token in a template and drops ones it has no value for', () => {
    const custom: ExplanationTemplates = {
      summary: L('{{matched_summary}} ({{ matched_summary }}) — {{unknown_token}}'),
      missing: L('missing'),
      counterpoints: L('counterpoints'),
    }

    const explanation = explainHypothesis(custom, [matched], [], [], 'en')

    expect(explanation).toContain('the protocol was SSH (the protocol was SSH)')
    expect(explanation).not.toContain('{{')
  })
})
