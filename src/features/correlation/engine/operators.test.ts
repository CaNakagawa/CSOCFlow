import { describe, expect, it } from 'vitest'
import { evaluateCondition } from './operators'
import type { EngineContext } from './facts'
import type { HypothesisCondition } from '../../../shared/types/knowledge'
import type {
  InvestigationEdge,
  InvestigationNode,
  NodeState,
  RelationshipType,
} from '../../../shared/types/investigation'

function makeNode(
  id: string,
  type: InvestigationNode['type'],
  fields: Record<string, unknown>,
  state: NodeState = 'observed',
): InvestigationNode {
  return {
    id,
    definitionId: type,
    type,
    label: id,
    state,
    position: { x: 0, y: 0 },
    fields,
    createdAt: '2026-07-29T00:00:00.000Z',
    updatedAt: '2026-07-29T00:00:00.000Z',
  }
}

function makeEdge(id: string, type: RelationshipType): InvestigationEdge {
  return { id, source: 'a', target: 'b', type, automatic: true }
}

function context(nodes: InvestigationNode[], edges: InvestigationEdge[] = []): EngineContext {
  return { nodes, edges }
}

function condition(overrides: Partial<HypothesisCondition> = {}): HypothesisCondition {
  return {
    id: 'cond.test',
    fact: 'host.hostname',
    operator: 'equals',
    value: 'web-01',
    weight: 10,
    description: { en: 'the host name is web-01' },
    ...overrides,
  }
}

/** Is the condition met on this canvas? */
function satisfied(ctx: EngineContext, overrides: Partial<HypothesisCondition> = {}): boolean {
  return evaluateCondition(condition(overrides), ctx).satisfied
}

const hostCtx = context([makeNode('host-1', 'host', { hostname: 'web-01' })])

describe('evaluateCondition — facts', () => {
  it('satisfies equals only on an exact match', () => {
    expect(satisfied(hostCtx)).toBe(true)
    expect(satisfied(hostCtx, { value: 'db-01' })).toBe(false)
  })

  it('does not satisfy equals when the condition names no value at all', () => {
    // `value` is optional in hypothesis.schema.json; a condition without one
    // cannot be checked, so it must not add its weight.
    expect(satisfied(context([]), { value: undefined })).toBe(false)
  })

  it('satisfies not_equals only for a different, observed value', () => {
    expect(satisfied(hostCtx, { operator: 'not_equals', value: 'db-01' })).toBe(true)
    expect(satisfied(hostCtx, { operator: 'not_equals', value: 'web-01' })).toBe(false)
  })

  it('does not satisfy not_equals when the fact was never observed', () => {
    // Absence of evidence must not be scored as evidence of absence.
    expect(satisfied(context([]), { operator: 'not_equals', value: 'db-01' })).toBe(false)
  })

  it('matches a substring with contains and its negation', () => {
    const authCtx = context([
      makeNode('evt-1', 'authentication_event', { protocol: 'ssh', result: 'failed' }),
    ])
    const hits = (operator: 'contains' | 'not_contains', value: string) =>
      satisfied(authCtx, { fact: 'authentication.protocol', operator, value })

    expect(hits('contains', 'ssh')).toBe(true)
    expect(hits('contains', 'rdp')).toBe(false)
    expect(hits('not_contains', 'rdp')).toBe(true)
    expect(hits('not_contains', 'ssh')).toBe(false)
  })

  it('does not satisfy not_contains when the fact was never observed', () => {
    expect(
      satisfied(context([]), {
        fact: 'authentication.protocol',
        operator: 'not_contains',
        value: 'rdp',
      }),
    ).toBe(false)
  })

  it('does not satisfy not_contains when the fact is not text', () => {
    const authCtx = context([makeNode('evt-1', 'authentication_event', { failed_attempts: 25 })])
    expect(
      satisfied(authCtx, {
        fact: 'authentication.failed_attempts',
        operator: 'not_contains',
        value: 'ssh',
      }),
    ).toBe(false)
  })

  it('looks a value up in a list with in and not_in', () => {
    const ipCtx = context([makeNode('ip-1', 'ip_address', { reputation: 'malicious' })])
    const lookup = (operator: 'in' | 'not_in', value: unknown) =>
      satisfied(ipCtx, { fact: 'source.ip_reputation', operator, value })

    expect(lookup('in', ['suspicious', 'malicious'])).toBe(true)
    expect(lookup('in', ['good', 'unknown'])).toBe(false)
    expect(lookup('not_in', ['good', 'unknown'])).toBe(true)
    expect(lookup('not_in', ['suspicious', 'malicious'])).toBe(false)
  })

  it('does not satisfy not_in when the fact was never observed', () => {
    expect(
      satisfied(context([]), { fact: 'source.ip_reputation', operator: 'not_in', value: ['good'] }),
    ).toBe(false)
  })

  it('does not satisfy not_in when the condition does not give a list', () => {
    const ipCtx = context([makeNode('ip-1', 'ip_address', { reputation: 'malicious' })])
    expect(
      satisfied(ipCtx, { fact: 'source.ip_reputation', operator: 'not_in', value: 'good' }),
    ).toBe(false)
  })

  it('tells a present field from a missing one with exists and not_exists', () => {
    const ipCtx = context([makeNode('ip-1', 'ip_address', { reputation: 'malicious' })])
    const present = (ctx: EngineContext, operator: 'exists' | 'not_exists') =>
      satisfied(ctx, { fact: 'source.ip_reputation', operator })

    expect(present(ipCtx, 'exists')).toBe(true)
    expect(present(ipCtx, 'not_exists')).toBe(false)
    expect(present(context([]), 'exists')).toBe(false)
    expect(present(context([]), 'not_exists')).toBe(true)
  })

  it('compares numbers with the four ordering operators', () => {
    const authCtx = context([makeNode('evt-1', 'authentication_event', { failed_attempts: 25 })])
    const compare = (operator: HypothesisCondition['operator'], value: number) =>
      satisfied(authCtx, { fact: 'authentication.failed_attempts', operator, value })

    expect(compare('greater_than', 20)).toBe(true)
    expect(compare('greater_than', 25)).toBe(false)
    expect(compare('greater_than_or_equal', 25)).toBe(true)
    expect(compare('less_than', 30)).toBe(true)
    expect(compare('less_than', 25)).toBe(false)
    expect(compare('less_than_or_equal', 25)).toBe(true)
  })

  it('does not satisfy an ordering operator applied to text', () => {
    const authCtx = context([makeNode('evt-1', 'authentication_event', { protocol: 'ssh' })])
    expect(
      satisfied(authCtx, { fact: 'authentication.protocol', operator: 'greater_than', value: 5 }),
    ).toBe(false)
  })

  it('reports the value it resolved, for the explanation', () => {
    expect(evaluateCondition(condition(), hostCtx).actualValue).toBe('web-01')
  })

  it('does not satisfy an operator the engine does not implement', () => {
    const unknownOperator = 'between' as HypothesisCondition['operator']
    expect(satisfied(hostCtx, { operator: unknownOperator })).toBe(false)
  })
})

describe('evaluateCondition — graph conditions', () => {
  it('counts the nodes of a type with node_count_greater_than', () => {
    const ipCtx = context([
      makeNode('ip-1', 'ip_address', { value: '198.51.100.23' }),
      makeNode('ip-2', 'ip_address', { value: '203.0.113.7' }),
      makeNode('host-1', 'host', { hostname: 'web-01' }),
    ])
    const count = (value: unknown) =>
      evaluateCondition(
        condition({ fact: 'ip_address', operator: 'node_count_greater_than', value }),
        ipCtx,
      )

    expect(count(1).satisfied).toBe(true)
    expect(count(1).actualValue).toBe(2)
    expect(count(2).satisfied).toBe(false)
    // Without a value the condition means "at least one".
    expect(count(undefined).satisfied).toBe(true)
  })

  it('does not count discarded or false-positive nodes', () => {
    const ipCtx = context([
      makeNode('ip-1', 'ip_address', { value: '198.51.100.23' }),
      makeNode('ip-2', 'ip_address', { value: '203.0.113.7' }, 'discarded'),
      makeNode('ip-3', 'ip_address', { value: '192.0.2.10' }, 'false_positive'),
    ])
    const result = evaluateCondition(
      condition({ fact: 'ip_address', operator: 'node_count_greater_than', value: 1 }),
      ipCtx,
    )

    expect(result.actualValue).toBe(1)
    expect(result.satisfied).toBe(false)
  })

  it('satisfies state_equals when a node of that type carries the state', () => {
    const authCtx = context([
      makeNode('evt-1', 'authentication_event', { protocol: 'ssh' }, 'observed'),
      makeNode('evt-2', 'authentication_event', { protocol: 'ssh' }, 'confirmed_malicious'),
    ])
    const state = (ctx: EngineContext, value: NodeState) =>
      satisfied(ctx, { fact: 'authentication_event', operator: 'state_equals', value })

    expect(state(authCtx, 'confirmed_malicious')).toBe(true)
    expect(state(authCtx, 'suspicious')).toBe(false)
    expect(state(context([]), 'confirmed_malicious')).toBe(false)
  })

  it('never satisfies state_equals for a state the engine treats as non-evidence', () => {
    // facts.ts `nodesOfType` drops discarded and false-positive nodes for every
    // rule, so a graph condition cannot be met by an element the analyst threw away.
    const authCtx = context([
      makeNode('evt-1', 'authentication_event', { protocol: 'ssh' }, 'false_positive'),
      makeNode('evt-2', 'authentication_event', { protocol: 'ssh' }, 'discarded'),
    ])
    const state = (value: NodeState) =>
      satisfied(authCtx, { fact: 'authentication_event', operator: 'state_equals', value })

    expect(state('false_positive')).toBe(false)
    expect(state('discarded')).toBe(false)
  })

  it('satisfies has_relationship only when an edge of that type exists', () => {
    const withEdge = context([], [makeEdge('e-1', 'authenticated_from')])
    const relationship = (ctx: EngineContext, value: string) =>
      satisfied(ctx, { fact: 'authentication_event', operator: 'has_relationship', value })

    expect(relationship(withEdge, 'authenticated_from')).toBe(true)
    expect(relationship(withEdge, 'executed_on')).toBe(false)
    expect(relationship(context([]), 'authenticated_from')).toBe(false)
  })

  it('treats matches_any_selected_node as "a node of this type is on the canvas"', () => {
    // The engine context is only { nodes, edges }: there is no selection to read,
    // so this operator currently means "the canvas holds a node of this type".
    // Update this test if a selection is ever added to EngineContext.
    const selected = (fact: string) =>
      satisfied(hostCtx, { fact, operator: 'matches_any_selected_node' })

    expect(selected('host')).toBe(true)
    expect(selected('ip_address')).toBe(false)
  })
})
