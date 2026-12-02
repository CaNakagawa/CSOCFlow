import { describe, expect, it } from 'vitest'
import { resolveFact, type EngineContext } from './facts'
import type { InvestigationNode, NodeState } from '../../../shared/types/investigation'

function makeAuthEvent(
  id: string,
  result: 'success' | 'failed',
  timestamp?: string,
  extra: Record<string, unknown> = {},
): InvestigationNode {
  return {
    id,
    definitionId: 'evidence.authentication',
    type: 'authentication_event',
    label: id,
    state: 'observed',
    position: { x: 0, y: 0 },
    fields: { protocol: 'ssh', result, ...(timestamp ? { timestamp } : {}), ...extra },
    createdAt: '2026-07-29T00:00:00.000Z',
    updatedAt: '2026-07-29T00:00:00.000Z',
  }
}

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

function context(nodes: InvestigationNode[]): EngineContext {
  return { nodes, edges: [] }
}

describe('resolveFact', () => {
  it('reports a success that happened after the failed attempts', () => {
    const ctx = context([
      makeAuthEvent('failed', 'failed', '2026-07-29T10:00:00.000Z'),
      makeAuthEvent('success', 'success', '2026-07-29T10:30:00.000Z'),
    ])

    expect(resolveFact('authentication.success_after_failures', ctx)).toBe(true)
  })

  it('does not report a success that only happened before the failed attempts', () => {
    const ctx = context([
      makeAuthEvent('success', 'success', '2026-07-29T09:00:00.000Z'),
      makeAuthEvent('failed', 'failed', '2026-07-29T10:00:00.000Z'),
    ])

    expect(resolveFact('authentication.success_after_failures', ctx)).toBe(false)
  })

  it('still reports the success when an earlier unrelated login predates the failures', () => {
    // A normal session before the attack must not hide the successful login that
    // came after the burst of failures.
    const ctx = context([
      makeAuthEvent('earlier-login', 'success', '2026-07-29T09:00:00.000Z'),
      makeAuthEvent('failed', 'failed', '2026-07-29T10:00:00.000Z'),
      makeAuthEvent('attacker-login', 'success', '2026-07-29T10:30:00.000Z'),
    ])

    expect(resolveFact('authentication.success_after_failures', ctx)).toBe(true)
  })

  it('falls back to the presence of both event kinds when timestamps are missing', () => {
    const ctx = context([makeAuthEvent('failed', 'failed'), makeAuthEvent('success', 'success')])

    expect(resolveFact('authentication.success_after_failures', ctx)).toBe(true)
  })

  it('does not report a success when only one event kind is present', () => {
    const ctx = context([makeAuthEvent('failed', 'failed', '2026-07-29T10:00:00.000Z')])

    expect(resolveFact('authentication.success_after_failures', ctx)).toBe(false)
  })

  it('sums the failed attempts across the authentication events', () => {
    const ctx = context([
      makeAuthEvent('a', 'failed', '2026-07-29T10:00:00.000Z', { failed_attempts: 12 }),
      makeAuthEvent('b', 'failed', '2026-07-29T10:05:00.000Z', { failed_attempts: 31 }),
    ])

    expect(resolveFact('authentication.failed_attempts', ctx)).toBe(43)
  })

  it('counts only the distinct source addresses', () => {
    const ctx = context([
      makeAuthEvent('a', 'failed', '2026-07-29T10:00:00.000Z', { source_ip: '198.51.100.23' }),
      makeAuthEvent('b', 'failed', '2026-07-29T10:01:00.000Z', { source_ip: '198.51.100.23' }),
      makeAuthEvent('c', 'failed', '2026-07-29T10:02:00.000Z', { source_ip: '203.0.113.7' }),
    ])

    expect(resolveFact('source.unique_ip_count', ctx)).toBe(2)
  })

  it('ignores evidence marked as discarded or a false positive', () => {
    const ctx = context([
      makeAuthEvent('a', 'failed', '2026-07-29T10:00:00.000Z', { failed_attempts: 5 }),
      {
        ...makeAuthEvent('b', 'failed', '2026-07-29T10:01:00.000Z', { failed_attempts: 90 }),
        state: 'discarded',
      },
      {
        ...makeAuthEvent('c', 'failed', '2026-07-29T10:02:00.000Z', { failed_attempts: 70 }),
        state: 'false_positive',
      },
    ])

    expect(resolveFact('authentication.failed_attempts', ctx)).toBe(5)
  })

  it('resolves a field from the node type mapped to the fact scope', () => {
    const ctx = context([makeNode('host-1', 'host', { hostname: 'web-01' })])

    expect(resolveFact('host.hostname', ctx)).toBe('web-01')
  })

  it('returns undefined for an unknown fact', () => {
    expect(resolveFact('unknown.field', context([]))).toBeUndefined()
  })
})
