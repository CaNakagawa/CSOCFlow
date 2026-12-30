import { describe, expect, it } from 'vitest'
import { inferRelationships } from './inferRelationships'
import type { InvestigationNode } from '../../../shared/types/investigation'
import type { RelationshipRule } from '../../../shared/types/knowledge'
import { isHandleId } from '../../../shared/types/handles'

const L = (text: string) => ({ en: text, pt: text, de: text })

const sourceIpRule: RelationshipRule = {
  id: 'rel.authentication_source_ip',
  type: 'authenticated_from',
  label: L('authenticated from'),
  from: 'authentication_event',
  to: 'ip_address',
  match: { sourceField: 'source_ip', targetField: 'value' },
  explanation: L('The authentication event records this IP address as the source.'),
  automatic: true,
}

const targetedUserRule: RelationshipRule = {
  id: 'rel.authentication_targeted_user',
  type: 'targeted',
  label: L('targeted'),
  from: 'authentication_event',
  to: 'user',
  match: { sourceField: 'target_users', targetField: 'username' },
  explanation: L('The user appears as a target of the authentication event.'),
  automatic: true,
}

function node(
  partial: Partial<InvestigationNode> & Pick<InvestigationNode, 'id' | 'type' | 'fields'>,
): InvestigationNode {
  return {
    label: partial.id,
    state: 'unknown',
    position: { x: 0, y: 0 },
    notes: '',
    createdAt: '2026-07-29T00:00:00.000Z',
    updatedAt: '2026-07-29T00:00:00.000Z',
    definitionId: partial.type,
    ...partial,
  }
}

describe('inferRelationships', () => {
  it('links an authentication event to the IP address it came from', () => {
    const nodes: InvestigationNode[] = [
      node({
        id: 'evt',
        type: 'authentication_event',
        fields: { source_ip: '198.51.100.23' },
      }),
      node({ id: 'ip', type: 'ip_address', fields: { value: '198.51.100.23' } }),
    ]

    const edges = inferRelationships(nodes, [sourceIpRule], 'en')

    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({
      id: 'auto-rel.authentication_source_ip-evt-ip',
      source: 'evt',
      target: 'ip',
      type: 'authenticated_from',
      label: 'authenticated from',
      explanation: 'The authentication event records this IP address as the source.',
      automatic: true,
      confidence: 90,
    })
    expect(isHandleId(edges[0].sourceHandle)).toBe(true)
    expect(isHandleId(edges[0].targetHandle)).toBe(true)
  })

  it('matches an array field when any element equals the scalar field, ignoring case', () => {
    const nodes: InvestigationNode[] = [
      node({
        id: 'evt',
        type: 'authentication_event',
        fields: { target_users: ['root', 'Admin'] },
      }),
      node({ id: 'user', type: 'user', fields: { username: 'admin' } }),
    ]

    const edges = inferRelationships(nodes, [targetedUserRule], 'en')

    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({ source: 'evt', target: 'user', type: 'targeted' })
  })

  it('matches a scalar source field against an array target field, ignoring case', () => {
    const rule: RelationshipRule = {
      ...sourceIpRule,
      from: 'ip_address',
      to: 'authentication_event',
      match: { sourceField: 'value', targetField: 'target_users' },
    }
    const nodes: InvestigationNode[] = [
      node({ id: 'ip', type: 'ip_address', fields: { value: 'Root' } }),
      node({
        id: 'evt',
        type: 'authentication_event',
        fields: { target_users: ['admin', 'root'] },
      }),
    ]

    const edges = inferRelationships(nodes, [rule], 'en')

    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({ source: 'ip', target: 'evt' })
  })

  it('links two array fields when they share an element', () => {
    const rule: RelationshipRule = {
      ...targetedUserRule,
      from: 'authentication_event',
      to: 'authentication_event',
      match: { sourceField: 'target_users', targetField: 'target_users' },
    }
    const nodes: InvestigationNode[] = [
      node({ id: 'a', type: 'authentication_event', fields: { target_users: ['root', 'admin'] } }),
      node({ id: 'b', type: 'authentication_event', fields: { target_users: ['ADMIN'] } }),
      node({ id: 'c', type: 'authentication_event', fields: { target_users: ['deploy'] } }),
    ]

    const edges = inferRelationships(nodes, [rule], 'en')

    expect(edges.map((e) => `${e.source}->${e.target}`)).toEqual(['a->b', 'b->a'])
  })

  it('does not link nodes whose fields are still at their empty defaults', () => {
    // addNode() seeds string fields with '' and string_array fields with [], so a
    // freshly added authentication event and IP address would otherwise both have
    // '' on the matched fields and be connected before the analyst typed anything.
    const nodes: InvestigationNode[] = [
      node({ id: 'evt', type: 'authentication_event', fields: { source_ip: '' } }),
      node({ id: 'ip', type: 'ip_address', fields: { value: '' } }),
      node({ id: 'evt2', type: 'authentication_event', fields: { target_users: [] } }),
      node({ id: 'user', type: 'user', fields: { username: '' } }),
    ]

    expect(inferRelationships(nodes, [sourceIpRule, targetedUserRule], 'en')).toEqual([])
  })

  it('does not link on blank-only values or missing fields', () => {
    const nodes: InvestigationNode[] = [
      node({ id: 'evt', type: 'authentication_event', fields: { source_ip: '   ' } }),
      node({ id: 'ip', type: 'ip_address', fields: { value: ' ' } }),
      node({ id: 'ip-missing', type: 'ip_address', fields: {} }),
      node({ id: 'evt-null', type: 'authentication_event', fields: { source_ip: null } }),
    ]

    expect(inferRelationships(nodes, [sourceIpRule], 'en')).toEqual([])
  })

  it('trims surrounding whitespace before comparing', () => {
    const nodes: InvestigationNode[] = [
      node({ id: 'evt', type: 'authentication_event', fields: { source_ip: ' 198.51.100.23 ' } }),
      node({ id: 'ip', type: 'ip_address', fields: { value: '198.51.100.23' } }),
    ]

    const edges = inferRelationships(nodes, [sourceIpRule], 'en')

    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({ source: 'evt', target: 'ip' })
  })

  it('produces no edge when the values differ and localizes the label and explanation', () => {
    const nodes: InvestigationNode[] = [
      node({ id: 'evt', type: 'authentication_event', fields: { source_ip: '198.51.100.23' } }),
      node({ id: 'ip', type: 'ip_address', fields: { value: '203.0.113.9' } }),
    ]

    expect(inferRelationships(nodes, [sourceIpRule], 'en')).toEqual([])

    const localizedRule: RelationshipRule = {
      ...sourceIpRule,
      label: { en: 'authenticated from', pt: 'autenticou a partir de' },
      explanation: { en: 'Source IP.', pt: 'IP de origem.' },
    }
    const ptNodes: InvestigationNode[] = [
      node({ id: 'evt', type: 'authentication_event', fields: { source_ip: '198.51.100.23' } }),
      node({ id: 'ip', type: 'ip_address', fields: { value: '198.51.100.23' } }),
    ]

    const edges = inferRelationships(ptNodes, [localizedRule], 'pt')

    expect(edges[0].label).toBe('autenticou a partir de')
    expect(edges[0].explanation).toBe('IP de origem.')
  })
})
