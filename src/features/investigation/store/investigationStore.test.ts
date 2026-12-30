import { beforeEach, describe, expect, it } from 'vitest'
import { combineEdges, useInvestigationStore } from './investigationStore'
import { investigationSchema } from '../repository/investigationZodSchema'
import type { KnowledgeBase, UseCaseDefinition } from '../../../shared/types/knowledge'
import type { Investigation } from '../../../shared/types/investigation'

const L = (text: string) => ({ en: text, pt: text, de: text })
const LL = (items: string[]) => ({ en: items, pt: items, de: items })

function makeKnowledgeBaseWithTechniques(): KnowledgeBase {
  return {
    version: '1.0.0',
    attackVersion: '19.1',
    tactics: [
      { id: 'TA0003', name: { en: 'Persistence' }, shortName: 'persistence' },
      { id: 'TA0005', name: { en: 'Stealth' }, shortName: 'stealth' },
    ],
    techniques: [
      {
        id: 'T1098',
        name: 'Account Manipulation',
        type: 'mitre_technique',
        tactics: ['TA0003', 'TA0005'],
        platforms: [],
        brief: L(''),
        investigation_context: {
          what_it_means: L(''),
          why_it_matters: L(''),
          suspicious_when: LL([]),
          legitimate_when: LL([]),
          common_mistakes: LL([]),
        },
        detection_analytics: [],
        expected_evidence: [],
        related_hypotheses: [],
        suggested_checks: [],
        references: [],
      },
      {
        id: 'T1078',
        name: 'Valid Accounts',
        type: 'mitre_technique',
        tactics: ['TA0003'],
        platforms: [],
        brief: L(''),
        investigation_context: {
          what_it_means: L(''),
          why_it_matters: L(''),
          suspicious_when: LL([]),
          legitimate_when: LL([]),
          common_mistakes: LL([]),
        },
        detection_analytics: [],
        expected_evidence: [],
        related_hypotheses: [],
        suggested_checks: [],
        references: [],
      },
    ],
    evidenceTypes: [],
    hypotheses: [],
    checks: [],
    useCases: [],
    relationshipRules: [],
  }
}

function makeKnowledgeBaseWithSubtechnique(): KnowledgeBase {
  const base = makeKnowledgeBaseWithTechniques()
  base.tactics.push({
    id: 'TA0006',
    name: { en: 'Credential Access' },
    shortName: 'credential-access',
  })
  const shared = {
    type: 'mitre_technique' as const,
    tactics: ['TA0006'],
    platforms: [],
    brief: L(''),
    detection_analytics: [],
    expected_evidence: [],
    related_hypotheses: [],
    suggested_checks: [],
    references: [],
  }
  base.techniques.push(
    { ...shared, id: 'T1110', name: 'Brute Force' },
    { ...shared, id: 'T1110.001', name: 'Password Guessing', type: 'mitre_subtechnique' },
  )
  return base
}

const userAccountUseCase: UseCaseDefinition = {
  id: 'use-case.user_account_created_deleted',
  name: L('User Account Created/Deleted'),
  description: L(''),
  tactics: ['TA0003', 'TA0004'],
  techniques: ['T1098', 'T1078'],
  investigationSteps: [],
  dataSources: LL([]),
  relatedHypotheses: [],
  sourceReference: null,
}

describe('investigationStore', () => {
  beforeEach(() => {
    useInvestigationStore.getState().newInvestigation()
  })

  it('adds a node with default field values derived from the field definitions', () => {
    const { addNode } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'ip_address',
      definitionId: 'evidence.network.ip_address',
      label: '198.51.100.23',
      position: { x: 10, y: 20 },
      fieldDefinitions: [
        { id: 'value', label: L('IP'), type: 'ip', required: true },
        { id: 'is_approved_scanner', label: L('Scanner?'), type: 'boolean', required: false },
        { id: 'tags', label: L('Tags'), type: 'string_array', required: false },
      ],
    })

    const node = useInvestigationStore.getState().nodes.find((n) => n.id === nodeId)
    expect(node).toBeDefined()
    expect(node!.state).toBe('unknown')
    expect(node!.fields).toEqual({ value: '', is_approved_scanner: false, tags: [] })
    expect(useInvestigationStore.getState().selectedNodeId).toBe(nodeId)
  })

  it('updates node fields, state and notes', () => {
    const { addNode, updateNodeFields, updateNodeState, updateNodeNotes } =
      useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'user',
      definitionId: 'evidence.identity.user',
      label: 'root',
      position: { x: 0, y: 0 },
      fieldDefinitions: [{ id: 'username', label: L('Username'), type: 'string', required: true }],
    })

    updateNodeFields(nodeId, { username: 'root' })
    updateNodeState(nodeId, 'suspicious')
    updateNodeNotes(nodeId, 'Conta privilegiada alvo do ataque.')

    const node = useInvestigationStore.getState().nodes.find((n) => n.id === nodeId)
    expect(node!.fields.username).toBe('root')
    expect(node!.state).toBe('suspicious')
    expect(node!.notes).toBe('Conta privilegiada alvo do ataque.')
  })

  it('removes a node and any edges referencing it', () => {
    const { addNode, addManualEdge, removeNode } = useInvestigationStore.getState()
    const a = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'host-a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const b = addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'ip-b',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    addManualEdge(a, b, 'connected_to')

    removeNode(a)

    const state = useInvestigationStore.getState()
    expect(state.nodes.find((n) => n.id === a)).toBeUndefined()
    expect(state.manualEdges).toHaveLength(0)
  })

  it('brings the tactics of the techniques on the canvas and connects them', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    const techniqueId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098 - Account Manipulation',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    const created = runAutoLink(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(
      state.nodes
        .filter((n) => n.type === 'mitre_tactic')
        .map((n) => n.definitionId)
        .sort(),
    ).toEqual(['TA0003', 'TA0005'])
    // two technique -> tactic links, plus the tactics chained to each other
    expect(created).toBe(3)
    expect(state.manualEdges.filter((e) => e.type === 'maps_to')).toHaveLength(2)
    expect(
      state.manualEdges
        .filter((e) => e.type === 'maps_to')
        .every((e) => e.source === techniqueId && e.sourceHandle === 'top'),
    ).toBe(true)

    const chain = state.manualEdges.filter((e) => e.type === 'occurred_before')
    expect(chain).toHaveLength(1)
    expect(chain[0].sourceHandle).toBe('right')
  })

  it('links a subtechnique to its parent technique', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()

    const parent = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1110',
      label: 'T1110 - Brute Force',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const sub = addNode({
      nodeType: 'mitre_subtechnique',
      definitionId: 'T1110.001',
      label: 'T1110.001 - Password Guessing',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    runAutoLink(knowledgeBase, 'en')

    const parentEdge = useInvestigationStore
      .getState()
      .manualEdges.find((e) => e.type === 'parent_of')
    expect(parentEdge).toBeDefined()
    expect(parentEdge!.source).toBe(parent)
    expect(parentEdge!.target).toBe(sub)
  })

  it('brings the parent technique when only the subtechnique is on the canvas', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()

    addNode({
      nodeType: 'mitre_subtechnique',
      definitionId: 'T1110.001',
      label: 'T1110.001 - Password Guessing',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    runAutoLink(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(state.nodes.some((n) => n.definitionId === 'T1110')).toBe(true)
    expect(state.manualEdges.some((e) => e.type === 'parent_of')).toBe(true)
    // the parent's own tactic came along too
    expect(state.nodes.some((n) => n.definitionId === 'TA0006')).toBe(true)
  })

  it('does not duplicate the parent link on a second run', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()

    addNode({
      nodeType: 'mitre_subtechnique',
      definitionId: 'T1110.001',
      label: 'T1110.001',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    runAutoLink(knowledgeBase, 'en')
    const afterFirst = useInvestigationStore.getState().manualEdges.length
    const second = runAutoLink(knowledgeBase, 'en')

    expect(second).toBe(0)
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(afterFirst)
  })

  it('creates connections the analyst can edit rather than derived ones', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1078',
      label: 'T1078 - Valid Accounts',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    runAutoLink(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(state.manualEdges.every((e) => e.automatic === false)).toBe(true)
    expect(state.inferredEdges).toHaveLength(0)
  })

  it('arranges the canvas but never removes existing work, and a second run adds nothing', () => {
    const { addNode, addManualEdge, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    const techniqueId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1078',
      label: 'T1078 - Valid Accounts',
      position: { x: 10, y: 20 },
      fieldDefinitions: [],
    })
    const hostId = addNode({
      nodeType: 'host',
      definitionId: 'evidence.identity.host',
      label: 'bastion-01',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    addManualEdge(techniqueId, hostId, 'associated_with')

    const first = runAutoLink(knowledgeBase, 'en')
    const second = runAutoLink(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    // T1078 only maps to TA0003 in this fixture.
    expect(first).toBe(1)
    expect(second).toBe(0)
    expect(state.nodes.filter((n) => n.definitionId === 'TA0003')).toHaveLength(1)
    expect(state.nodes.find((n) => n.id === hostId)).toBeDefined()
    // the analyst's own connection plus the single generated one
    expect(state.manualEdges).toHaveLength(2)

    // Auto link now arranges into the cascade, so the technique moved under its
    // tactic instead of staying where it was dropped.
    const technique = state.nodes.find((n) => n.id === techniqueId)!
    const tactic = state.nodes.find((n) => n.definitionId === 'TA0003')!
    expect(technique.position).not.toEqual({ x: 10, y: 20 })
    expect(technique.position.y).toBeGreaterThan(tactic.position.y)
    expect(technique.position.x).toBe(tactic.position.x)
  })

  it('does nothing when there is no technique on the canvas', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    addNode({
      nodeType: 'host',
      definitionId: 'evidence.identity.host',
      label: 'bastion-01',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    expect(runAutoLink(knowledgeBase, 'en')).toBe(0)
    expect(useInvestigationStore.getState().nodes).toHaveLength(1)
  })

  it('skips tactics that are missing from the knowledge base', () => {
    const { addNode, runAutoLink } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()
    knowledgeBase.techniques[0].tactics = ['TA9999']

    addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098 - Account Manipulation',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    runAutoLink(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(state.nodes.filter((n) => n.type === 'mitre_tactic')).toHaveLength(0)
    expect(state.nodes).toHaveLength(1)
  })

  it('organizes the canvas like the matrix, adding every tactic as scaffolding', () => {
    const { addNode, organizeLikeMitre } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    const techniqueId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098 - Account Manipulation',
      position: { x: 999, y: 999 },
      fieldDefinitions: [],
    })

    const added = organizeLikeMitre(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    const tacticNodes = state.nodes.filter((n) => n.type === 'mitre_tactic')
    expect(added).toBe(2)
    expect(tacticNodes.map((n) => n.definitionId).sort()).toEqual(['TA0003', 'TA0005'])
    expect(tacticNodes.every((n) => n.scaffold === true)).toBe(true)
    // tactics share one horizontal row, the technique sits below it
    expect(new Set(tacticNodes.map((n) => n.position.y)).size).toBe(1)
    const technique = state.nodes.find((n) => n.id === techniqueId)!
    expect(technique.position.y).toBeGreaterThan(tacticNodes[0].position.y)
    expect(state.manualEdges.filter((e) => e.type === 'maps_to')).toHaveLength(2)
    expect(
      state.manualEdges.filter((e) => e.type === 'maps_to').every((e) => e.sourceHandle === 'top'),
    ).toBe(true)
    // the two tactics also chain to each other, side by side
    expect(state.manualEdges.filter((e) => e.type === 'occurred_before')).toHaveLength(1)
  })

  it('only lays out techniques the analyst added, never the whole catalogue', () => {
    const { organizeLikeMitre } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    organizeLikeMitre(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    // two tactics as scaffolding, and none of the knowledge base's techniques
    expect(state.nodes).toHaveLength(2)
    expect(state.nodes.every((n) => n.type === 'mitre_tactic')).toBe(true)
    // no techniques to link, but the tactic scaffolds still chain to each other
    expect(state.manualEdges.every((e) => e.type === 'occurred_before')).toBe(true)
  })

  it('does not duplicate scaffolding or connections when organized twice', () => {
    const { addNode, organizeLikeMitre } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098 - Account Manipulation',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    organizeLikeMitre(knowledgeBase, 'en')
    const secondRun = organizeLikeMitre(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(secondRun).toBe(0)
    expect(state.nodes.filter((n) => n.type === 'mitre_tactic')).toHaveLength(2)
    expect(state.manualEdges).toHaveLength(3)
  })

  it('keeps a tactic the analyst placed themselves instead of shadowing it', () => {
    const { addNode, organizeLikeMitre } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    const ownTactic = addNode({
      nodeType: 'mitre_tactic',
      definitionId: 'TA0003',
      label: 'TA0003 - Persistence',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    organizeLikeMitre(knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(state.nodes.filter((n) => n.definitionId === 'TA0003')).toHaveLength(1)
    expect(state.nodes.find((n) => n.id === ownTactic)!.scaffold).toBeUndefined()
  })

  it('expands and collapses all analytics of a node at once', () => {
    const { addNode, toggleAnalyticsExpanded } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1005',
      label: 'T1005 - Data from Local System',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    expect(useInvestigationStore.getState().nodes[0].analyticsExpanded).toBeUndefined()
    toggleAnalyticsExpanded(nodeId)
    expect(useInvestigationStore.getState().nodes[0].analyticsExpanded).toBe(true)
    toggleAnalyticsExpanded(nodeId)
    expect(useInvestigationStore.getState().nodes[0].analyticsExpanded).toBe(false)
  })

  it('selects an analytic and toggles it off when clicked again', () => {
    const { addNode, selectAnalytic } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1005',
      label: 'T1005',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    selectAnalytic(nodeId, 'AN1070')
    expect(useInvestigationStore.getState().selectedAnalytic).toEqual({
      nodeId,
      analyticId: 'AN1070',
    })

    selectAnalytic(nodeId, 'AN1070')
    expect(useInvestigationStore.getState().selectedAnalytic).toBeNull()
  })

  it('drops the selected analytic when another node is selected', () => {
    const { addNode, selectAnalytic, selectNode } = useInvestigationStore.getState()
    const first = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1005',
      label: 'T1005',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const second = addNode({
      nodeType: 'host',
      definitionId: 'evidence.identity.host',
      label: 'bastion-01',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    selectAnalytic(first, 'AN1070')
    selectNode(second)

    expect(useInvestigationStore.getState().selectedAnalytic).toBeNull()
  })

  it('keeps the selected analytic when the same node is reselected', () => {
    const { addNode, selectAnalytic, selectNode } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1005',
      label: 'T1005',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    selectAnalytic(nodeId, 'AN1070')
    selectNode(nodeId)

    expect(useInvestigationStore.getState().selectedAnalytic?.analyticId).toBe('AN1070')
  })

  it('brings a deleted node back — the case the analyst hit', () => {
    const { addNode, removeNode, undo } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'host',
      definitionId: 'evidence.identity.host',
      label: 'bastion-01',
      position: { x: 10, y: 20 },
      fieldDefinitions: [],
    })

    removeNode(nodeId)
    expect(useInvestigationStore.getState().nodes).toHaveLength(0)

    undo()

    const restored = useInvestigationStore.getState().nodes
    expect(restored).toHaveLength(1)
    expect(restored[0].id).toBe(nodeId)
    expect(restored[0].position).toEqual({ x: 10, y: 20 })
  })

  it('restores the connections that went with a deleted node', () => {
    const { addNode, addManualEdge, removeNode, undo } = useInvestigationStore.getState()
    const a = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const b = addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'b',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    addManualEdge(a, b, 'connected_to')

    removeNode(a)
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(0)

    undo()
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(1)
  })

  it('redoes what was undone, and a new edit drops the redo trail', () => {
    const { addNode, undo, redo } = useInvestigationStore.getState()
    addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    undo()
    expect(useInvestigationStore.getState().nodes).toHaveLength(0)
    redo()
    expect(useInvestigationStore.getState().nodes).toHaveLength(1)

    undo()
    useInvestigationStore.getState().addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'b',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    expect(useInvestigationStore.getState().future).toHaveLength(0)
  })

  it('undoes a whole Organize like MITRE in one step', () => {
    const { addNode, organizeLikeMitre, undo } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()
    addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    organizeLikeMitre(knowledgeBase, 'en')
    expect(useInvestigationStore.getState().nodes).toHaveLength(3)

    undo()

    const state = useInvestigationStore.getState()
    expect(state.nodes).toHaveLength(1)
    expect(state.manualEdges).toHaveLength(0)
  })

  it('collapses a burst of keystrokes into a single undo step', () => {
    const { addNode, updateNodeNotes, undo } = useInvestigationStore.getState()
    const nodeId = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    updateNodeNotes(nodeId, 'S')
    updateNodeNotes(nodeId, 'SS')
    updateNodeNotes(nodeId, 'SSH')

    undo()

    // one step back lands before the whole burst, not one letter earlier
    expect(useInvestigationStore.getState().nodes[0].notes).toBe('')
  })

  it('does nothing when there is nothing to undo or redo', () => {
    const { undo, redo } = useInvestigationStore.getState()
    undo()
    redo()
    expect(useInvestigationStore.getState().nodes).toHaveLength(0)
  })

  it('starts a new investigation with an empty history', () => {
    const { addNode, newInvestigation } = useInvestigationStore.getState()
    addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    expect(useInvestigationStore.getState().past.length).toBeGreaterThan(0)

    newInvestigation()

    expect(useInvestigationStore.getState().past).toHaveLength(0)
    expect(useInvestigationStore.getState().future).toHaveLength(0)
  })

  it('links a connection point to the nearest node on that side', () => {
    const { addNode, linkToNearest } = useInvestigationStore.getState()
    const from = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const right = addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'b',
      position: { x: 300, y: 0 },
      fieldDefinitions: [],
    })

    expect(linkToNearest(from, 'right')).toBe(true)

    const edge = useInvestigationStore.getState().manualEdges[0]
    expect(edge.source).toBe(from)
    expect(edge.target).toBe(right)
    expect(edge.sourceHandle).toBe('right')
    expect(edge.targetHandle).toBe('left')
  })

  it('reports back when there is nothing on that side', () => {
    const { addNode, linkToNearest } = useInvestigationStore.getState()
    const from = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    expect(linkToNearest(from, 'right')).toBe(false)
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(0)
  })

  it('does not stack a second connection between the same pair', () => {
    const { addNode, linkToNearest } = useInvestigationStore.getState()
    const from = addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'b',
      position: { x: 300, y: 0 },
      fieldDefinitions: [],
    })

    expect(linkToNearest(from, 'right')).toBe(true)
    expect(linkToNearest(from, 'right')).toBe(false)
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(1)
  })

  it('restyles a connection without touching its other properties', () => {
    const { addManualEdge, updateEdgeStyle } = useInvestigationStore.getState()
    addManualEdge('node-a', 'node-b', 'associated_with', 'note', 'right', 'left')
    const edgeId = useInvestigationStore.getState().manualEdges[0].id

    updateEdgeStyle(edgeId, { color: '#22c55e', lineStyle: 'dashed' })

    const edge = useInvestigationStore.getState().manualEdges[0]
    expect(edge.color).toBe('#22c55e')
    expect(edge.lineStyle).toBe('dashed')
    expect(edge.label).toBe('note')
    expect(edge.sourceHandle).toBe('right')
    expect(edge.type).toBe('associated_with')
  })

  it('applies a use case by adding a hub node and its missing technique nodes', () => {
    const { applyUseCase } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    applyUseCase(userAccountUseCase, knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    const hub = state.nodes.find((n) => n.type === 'detection_use_case')
    const t1098 = state.nodes.find((n) => n.definitionId === 'T1098')
    const t1078 = state.nodes.find((n) => n.definitionId === 'T1078')

    expect(hub).toBeDefined()
    expect(hub!.definitionId).toBe(userAccountUseCase.id)
    expect(t1098).toBeDefined()
    expect(t1078).toBeDefined()
    expect(state.selectedNodeId).toBe(hub!.id)
  })

  it('does not duplicate nodes when a use case is applied twice or its techniques already exist', () => {
    const { applyUseCase, addNode } = useInvestigationStore.getState()
    const knowledgeBase = makeKnowledgeBaseWithTechniques()

    addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1098',
      label: 'T1098 - Account Manipulation',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    applyUseCase(userAccountUseCase, knowledgeBase, 'en')
    applyUseCase(userAccountUseCase, knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(state.nodes.filter((n) => n.type === 'detection_use_case')).toHaveLength(1)
    expect(state.nodes.filter((n) => n.definitionId === 'T1098')).toHaveLength(1)
    expect(state.nodes.filter((n) => n.definitionId === 'T1078')).toHaveLength(1)
  })

  it('stores the exact source/target handle used when a manual edge is created', () => {
    const { addManualEdge } = useInvestigationStore.getState()

    addManualEdge('node-a', 'node-b', 'associated_with', undefined, 'right', 'left')

    const edge = useInvestigationStore.getState().manualEdges[0]
    expect(edge.sourceHandle).toBe('right')
    expect(edge.targetHandle).toBe('left')
  })

  it('reconnects a manual edge to a new source/target and handle', () => {
    const { addManualEdge, updateManualEdgeConnection } = useInvestigationStore.getState()
    addManualEdge('node-a', 'node-b', 'associated_with', undefined, 'right', 'left')
    const edgeId = useInvestigationStore.getState().manualEdges[0].id

    updateManualEdgeConnection(edgeId, {
      source: 'node-a',
      target: 'node-c',
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })

    const edge = useInvestigationStore.getState().manualEdges[0]
    expect(edge.target).toBe('node-c')
    expect(edge.sourceHandle).toBe('bottom')
    expect(edge.targetHandle).toBe('top')
  })

  it('updates a manual edge label used as a connection comment', () => {
    const { addManualEdge, updateEdgeLabel } = useInvestigationStore.getState()
    addManualEdge('node-a', 'node-b', 'associated_with')
    const edgeId = useInvestigationStore.getState().manualEdges[0].id

    updateEdgeLabel(edgeId, 'Confirmado pelo analista')

    expect(useInvestigationStore.getState().manualEdges[0].label).toBe('Confirmado pelo analista')
  })

  it('updates a manual edge relationship type', () => {
    const { addManualEdge, updateManualEdgeType } = useInvestigationStore.getState()
    addManualEdge('node-a', 'node-b', 'associated_with')
    const edgeId = useInvestigationStore.getState().manualEdges[0].id

    updateManualEdgeType(edgeId, 'targeted')

    expect(useInvestigationStore.getState().manualEdges[0].type).toBe('targeted')
  })

  it('duplicates a node with a new id, offset position and copied fields', () => {
    const { addNode, duplicateNode } = useInvestigationStore.getState()
    const originalId = addNode({
      nodeType: 'user',
      definitionId: 'evidence.identity.user',
      label: 'root',
      position: { x: 10, y: 20 },
      fieldDefinitions: [{ id: 'username', label: L('Username'), type: 'string', required: true }],
    })
    const { updateNodeFields, updateNodeState } = useInvestigationStore.getState()
    updateNodeFields(originalId, { username: 'root' })
    updateNodeState(originalId, 'suspicious')

    const copyId = duplicateNode(originalId)

    const state = useInvestigationStore.getState()
    const copy = state.nodes.find((n) => n.id === copyId)
    expect(copyId).not.toBe(originalId)
    expect(copy).toBeDefined()
    // The suffix follows the interface language rather than being hard-coded.
    expect(copy!.label).toBe('root (copy)')
    expect(copy!.position).toEqual({ x: 40, y: 50 })
    expect(copy!.fields.username).toBe('root')
    expect(copy!.state).toBe('suspicious')
    expect(state.selectedNodeId).toBe(copyId)
    expect(state.nodes).toHaveLength(2)
  })

  it('returns undefined when duplicating a node id that does not exist', () => {
    const { duplicateNode } = useInvestigationStore.getState()
    expect(duplicateNode('does-not-exist')).toBeUndefined()
  })

  it('brings a technique subtechniques in and links them to their parent', () => {
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()
    const { addNode, expandSubtechniques } = useInvestigationStore.getState()
    const parentId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1110',
      label: 'T1110 - Brute Force',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    const added = expandSubtechniques(parentId, knowledgeBase, 'en')

    const state = useInvestigationStore.getState()
    expect(added).toBe(1)
    const child = state.nodes.find((n) => n.definitionId === 'T1110.001')
    expect(child).toBeDefined()
    expect(state.manualEdges).toHaveLength(1)
    expect(state.manualEdges[0]).toMatchObject({
      source: parentId,
      target: child!.id,
      type: 'parent_of',
    })
  })

  it('does not duplicate subtechniques that are already on the canvas', () => {
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()
    const { addNode, expandSubtechniques } = useInvestigationStore.getState()
    const parentId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1110',
      label: 'T1110 - Brute Force',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    expect(expandSubtechniques(parentId, knowledgeBase, 'en')).toBe(1)
    expect(expandSubtechniques(parentId, knowledgeBase, 'en')).toBe(0)
    expect(useInvestigationStore.getState().nodes).toHaveLength(2)
    expect(useInvestigationStore.getState().manualEdges).toHaveLength(1)
  })

  it('ignores nodes that are not techniques with subtechniques', () => {
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()
    const { addNode, expandSubtechniques } = useInvestigationStore.getState()
    const hostId = addNode({
      nodeType: 'host',
      definitionId: 'evidence.infrastructure.host',
      label: 'host-a',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const leafId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1078',
      label: 'T1078 - Valid Accounts',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })

    expect(expandSubtechniques(hostId, knowledgeBase, 'en')).toBe(0)
    expect(expandSubtechniques(leafId, knowledgeBase, 'en')).toBe(0)
    expect(useInvestigationStore.getState().nodes).toHaveLength(2)
  })

  it('sends the subtechniques of a technique back off the canvas', () => {
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()
    const { addNode, expandSubtechniques, collapseSubtechniques } = useInvestigationStore.getState()
    const parentId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1110',
      label: 'T1110 - Brute Force',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    expandSubtechniques(parentId, knowledgeBase, 'en')

    const removed = collapseSubtechniques(parentId)

    const state = useInvestigationStore.getState()
    expect(removed).toBe(1)
    expect(state.nodes).toHaveLength(1)
    expect(state.nodes[0].id).toBe(parentId)
    expect(state.manualEdges).toHaveLength(0)
  })

  it('keeps a subtechnique that was wired into the rest of the investigation', () => {
    const knowledgeBase = makeKnowledgeBaseWithSubtechnique()
    const { addNode, expandSubtechniques, collapseSubtechniques, addManualEdge } =
      useInvestigationStore.getState()
    const parentId = addNode({
      nodeType: 'mitre_technique',
      definitionId: 'T1110',
      label: 'T1110 - Brute Force',
      position: { x: 0, y: 0 },
      fieldDefinitions: [],
    })
    const hostId = addNode({
      nodeType: 'host',
      definitionId: 'evidence.infrastructure.host',
      label: 'host-a',
      position: { x: 400, y: 0 },
      fieldDefinitions: [],
    })
    expandSubtechniques(parentId, knowledgeBase, 'en')
    const child = useInvestigationStore
      .getState()
      .nodes.find((n) => n.definitionId === 'T1110.001')!
    addManualEdge(child.id, hostId, 'executed_on')

    expect(collapseSubtechniques(parentId)).toBe(0)
    expect(useInvestigationStore.getState().nodes.map((n) => n.id)).toContain(child.id)
  })

  it('selects everything, copies it and pastes it beside the originals', () => {
    const { addNode, selectAllNodes, copySelection, pasteClipboard } =
      useInvestigationStore.getState()
    addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'host-a',
      position: { x: 10, y: 10 },
      fieldDefinitions: [],
    })
    addNode({
      nodeType: 'ip_address',
      definitionId: 'd2',
      label: 'ip-b',
      position: { x: 60, y: 10 },
      fieldDefinitions: [],
    })

    selectAllNodes()
    expect(useInvestigationStore.getState().selectedNodeIds).toHaveLength(2)
    expect(copySelection()).toBe(2)
    expect(pasteClipboard()).toBe(2)

    const state = useInvestigationStore.getState()
    expect(state.nodes).toHaveLength(4)
    // The copies are offset, and they are what is selected now.
    expect(state.selectedNodeIds).toHaveLength(2)
    const copy = state.nodes.find((n) => n.id === state.selectedNodeIds[0])!
    expect(copy.position).not.toEqual({ x: 10, y: 10 })
  })

  it('turns a freehand stroke into an element that undoes like any other', () => {
    const { addStroke, undo } = useInvestigationStore.getState()
    addStroke({
      id: 'stroke-1',
      points: [
        { x: 10, y: 20 },
        { x: 40, y: 60 },
      ],
      color: '#fff',
      width: 3,
    })

    const drawing = useInvestigationStore.getState().nodes.find((n) => n.type === 'drawing')
    expect(drawing).toBeDefined()
    // The box is the stroke's own bounds, so the points are relative to it.
    expect(drawing!.position).toEqual({ x: 7, y: 17 })
    expect(drawing!.stroke!.points[0]).toEqual({ x: 3, y: 3 })

    undo()
    expect(useInvestigationStore.getState().nodes.filter((n) => n.type === 'drawing')).toHaveLength(
      0,
    )
  })

  it('adds a free node the analyst names themselves', () => {
    const { addFreeNode, updateNodeLabel } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'text', label: '', position: { x: 5, y: 5 } })
    updateNodeLabel(id, 'Working theory')

    const node = useInvestigationStore.getState().nodes.find((n) => n.id === id)
    expect(node!.type).toBe('text')
    expect(node!.label).toBe('Working theory')
  })

  it('groups the selection and carries its members with it', () => {
    const { addFreeNode, setSelectedNodes, groupSelection } = useInvestigationStore.getState()
    const a = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 100, y: 100 } })
    const b = addFreeNode({ nodeType: 'text', label: 'b', position: { x: 400, y: 260 } })
    setSelectedNodes([a, b])

    const groupId = groupSelection()

    const state = useInvestigationStore.getState()
    const group = state.nodes.find((n) => n.id === groupId)!
    const memberA = state.nodes.find((n) => n.id === a)!
    expect(group.type).toBe('group')
    // The group sits at the top-left of what it holds, and members go relative.
    expect(group.position.x).toBeLessThan(100)
    expect(memberA.parentId).toBe(groupId)
    expect(memberA.position).toEqual({
      x: 100 - group.position.x,
      y: 100 - group.position.y,
    })
  })

  it('refuses to group a single element', () => {
    const { addFreeNode, setSelectedNodes, groupSelection } = useInvestigationStore.getState()
    const only = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })
    setSelectedNodes([only])

    expect(groupSelection()).toBeUndefined()
  })

  it('ungroups back to absolute positions', () => {
    const { addFreeNode, setSelectedNodes, groupSelection, ungroupNode } =
      useInvestigationStore.getState()
    const a = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 100, y: 100 } })
    const b = addFreeNode({ nodeType: 'text', label: 'b', position: { x: 400, y: 260 } })
    setSelectedNodes([a, b])
    const groupId = groupSelection()!

    expect(ungroupNode(groupId)).toBe(2)

    const state = useInvestigationStore.getState()
    expect(state.nodes.find((n) => n.id === groupId)).toBeUndefined()
    expect(state.nodes.find((n) => n.id === a)!.position).toEqual({ x: 100, y: 100 })
    expect(state.nodes.find((n) => n.id === a)!.parentId).toBeUndefined()
  })

  it('adds a pasted picture as its own element', () => {
    const { addImageNode } = useInvestigationStore.getState()
    const id = addImageNode({
      src: 'data:image/png;base64,AAA',
      position: { x: 20, y: 30 },
      size: { width: 320, height: 200 },
    })

    const node = useInvestigationStore.getState().nodes.find((n) => n.id === id)!
    expect(node.type).toBe('image')
    expect(node.imageSrc).toBe('data:image/png;base64,AAA')
    expect(node.size).toEqual({ width: 320, height: 200 })
  })

  it('moves elements through the stack without disturbing the others', () => {
    const { addFreeNode, restack } = useInvestigationStore.getState()
    const back = addFreeNode({ nodeType: 'text', label: 'back', position: { x: 0, y: 0 } })
    const front = addFreeNode({ nodeType: 'text', label: 'front', position: { x: 10, y: 10 } })

    restack([back], 'front')
    let state = useInvestigationStore.getState()
    expect(state.nodes.find((n) => n.id === back)!.layer).toBeGreaterThan(
      state.nodes.find((n) => n.id === front)!.layer ?? 0,
    )

    restack([back], 'back')
    state = useInvestigationStore.getState()
    expect(state.nodes.find((n) => n.id === back)!.layer).toBeLessThan(
      state.nodes.find((n) => n.id === front)!.layer ?? 0,
    )
  })

  it('steps one layer at a time when asked to', () => {
    const { addFreeNode, restack } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })

    restack([id], 'forward')
    expect(useInvestigationStore.getState().nodes[0].layer).toBe(1)
    restack([id], 'backward')
    restack([id], 'backward')
    expect(useInvestigationStore.getState().nodes[0].layer).toBe(-1)
  })

  it('stretches a stroke along with the box it is drawn in', () => {
    const { addStroke, resizeNode } = useInvestigationStore.getState()
    addStroke({
      id: 'stroke-resize',
      points: [
        { x: 0, y: 0 },
        { x: 20, y: 10 },
      ],
      color: '#fff',
      width: 2,
    })
    const drawing = useInvestigationStore.getState().nodes.find((n) => n.type === 'drawing')!
    const original = drawing.size!

    resizeNode(drawing.id, { width: original.width * 2, height: original.height * 2 })

    const resized = useInvestigationStore.getState().nodes.find((n) => n.type === 'drawing')!
    expect(resized.stroke!.points[1]).toEqual({
      x: drawing.stroke!.points[1].x * 2,
      y: drawing.stroke!.points[1].y * 2,
    })
  })

  it('hands a resized element back to fitting its contents', () => {
    const { addFreeNode, resizeNode, clearNodeSize } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })
    resizeNode(id, { width: 300, height: 200 })
    expect(useInvestigationStore.getState().nodes[0].size).toEqual({ width: 300, height: 200 })

    clearNodeSize([id])
    expect(useInvestigationStore.getState().nodes[0].size).toBeUndefined()
  })

  it('leaves a drawing sized, since it has no contents to fit', () => {
    const { addStroke, clearNodeSize } = useInvestigationStore.getState()
    addStroke({ id: 's', points: [{ x: 0, y: 0 }], color: '#fff', width: 2 })
    const drawing = useInvestigationStore.getState().nodes[0]

    clearNodeSize([drawing.id])
    expect(useInvestigationStore.getState().nodes[0].size).toBeDefined()
  })

  it('paints every selected element at once', () => {
    const { addFreeNode, setNodeColor } = useInvestigationStore.getState()
    const a = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })
    const b = addFreeNode({ nodeType: 'text', label: 'b', position: { x: 50, y: 0 } })

    setNodeColor([a, b], '#ef4444')

    const nodes = useInvestigationStore.getState().nodes
    expect(nodes.map((n) => n.color)).toEqual(['#ef4444', '#ef4444'])
  })

  it('hands an element back to the automatic colour', () => {
    const { addFreeNode, setNodeColor } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })
    setNodeColor([id], '#22c55e')

    setNodeColor([id], null)
    expect(useInvestigationStore.getState().nodes[0].color).toBeUndefined()
  })

  it('recolours a drawing by recolouring its stroke', () => {
    const { addStroke, setNodeColor } = useInvestigationStore.getState()
    addStroke({ id: 's', points: [{ x: 0, y: 0 }], color: '#f59e0b', width: 3 })
    const drawing = useInvestigationStore.getState().nodes[0]

    setNodeColor([drawing.id], '#3b82f6')

    const painted = useInvestigationStore.getState().nodes[0]
    expect(painted.stroke!.color).toBe('#3b82f6')
    expect(painted.color).toBe('#3b82f6')
  })

  it('undoes a repaint in one step', () => {
    const { addFreeNode, setNodeColor, undo } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'text', label: 'a', position: { x: 0, y: 0 } })
    setNodeColor([id], '#a855f7')

    undo()
    expect(useInvestigationStore.getState().nodes[0].color).toBeUndefined()
  })

  it('puts an icon on every selected element at once', () => {
    const { addFreeNode, setNodeIcon } = useInvestigationStore.getState()
    const a = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    const b = addFreeNode({ nodeType: 'evidence', label: 'b', position: { x: 50, y: 0 } })

    setNodeIcon([a, b], 'bug')

    expect(useInvestigationStore.getState().nodes.map((n) => n.icon)).toEqual(['bug', 'bug'])
  })

  it('takes the icon back off', () => {
    const { addFreeNode, setNodeIcon } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    setNodeIcon([id], 'malware')

    setNodeIcon([id], null)
    expect(useInvestigationStore.getState().nodes[0].icon).toBeUndefined()
  })

  it('undoes an icon in one step', () => {
    const { addFreeNode, setNodeIcon, undo } = useInvestigationStore.getState()
    const id = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    setNodeIcon([id], 'search')

    undo()
    expect(useInvestigationStore.getState().nodes[0].icon).toBeUndefined()
  })

  it('thickens a drawing that is already on the canvas', () => {
    const { addStroke, setStrokeWidth } = useInvestigationStore.getState()
    addStroke({ id: 's', points: [{ x: 0, y: 0 }], color: '#f59e0b', width: 3 })
    const drawing = useInvestigationStore.getState().nodes[0]

    setStrokeWidth([drawing.id], 10)
    expect(useInvestigationStore.getState().nodes[0].stroke!.width).toBe(10)
  })

  it('leaves anything that is not a drawing alone when setting thickness', () => {
    const { addFreeNode, addStroke, setStrokeWidth } = useInvestigationStore.getState()
    const card = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    addStroke({ id: 's', points: [{ x: 0, y: 0 }], color: '#f59e0b', width: 3 })
    const drawing = useInvestigationStore.getState().nodes.find((n) => n.stroke)!

    setStrokeWidth([card, drawing.id], 6)

    const nodes = useInvestigationStore.getState().nodes
    expect(nodes.find((n) => n.id === card)!.stroke).toBeUndefined()
    expect(nodes.find((n) => n.id === drawing.id)!.stroke!.width).toBe(6)
  })

  it('opens a new step and pushes the later ones along', () => {
    const { addFreeNode, setNodeStep, insertNodeAtStep } = useInvestigationStore.getState()
    const a = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    const b = addFreeNode({ nodeType: 'evidence', label: 'b', position: { x: 0, y: 0 } })
    const c = addFreeNode({ nodeType: 'evidence', label: 'c', position: { x: 0, y: 0 } })
    setNodeStep([a], 1)
    setNodeStep([b], 2)

    insertNodeAtStep(c, 2)

    const byId = new Map(useInvestigationStore.getState().nodes.map((n) => [n.id, n.step]))
    expect(byId.get(a)).toBe(1)
    expect(byId.get(c)).toBe(2)
    expect(byId.get(b)).toBe(3)
  })

  it('leaves what is outside the story where it is when a step opens', () => {
    const { addFreeNode, setNodeStep, insertNodeAtStep } = useInvestigationStore.getState()
    const placed = addFreeNode({ nodeType: 'evidence', label: 'a', position: { x: 0, y: 0 } })
    const loose = addFreeNode({ nodeType: 'evidence', label: 'b', position: { x: 0, y: 0 } })
    setNodeStep([placed], 1)

    insertNodeAtStep(loose, 1)

    const byId = new Map(useInvestigationStore.getState().nodes.map((n) => [n.id, n.step]))
    expect(byId.get(loose)).toBe(1)
    expect(byId.get(placed)).toBe(2)
  })

  it('serializes the current state into an Investigation document', () => {
    const { addNode, toDocument } = useInvestigationStore.getState()
    addNode({
      nodeType: 'host',
      definitionId: 'd1',
      label: 'host-a',
      position: { x: 5, y: 5 },
      fieldDefinitions: [],
    })

    const doc = toDocument()
    expect(doc.canvas.nodes).toHaveLength(1)
    expect(doc.schemaVersion).toBe('1.0.0')
  })

  it('imports a case saved before strokes were nodes, turning its drawings into drawing nodes', () => {
    const { addFreeNode, toDocument, loadInvestigation, newInvestigation } =
      useInvestigationStore.getState()
    newInvestigation()
    addFreeNode({ nodeType: 'text', label: 'note', position: { x: 0, y: 0 } })
    const legacy = toDocument()
    legacy.canvas.drawings = [
      {
        id: 'old-stroke',
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
        ],
        color: '#f59e0b',
        width: 3,
      },
    ]

    const imported = investigationSchema.parse(JSON.parse(JSON.stringify(legacy))) as Investigation
    loadInvestigation(imported)

    const drawing = useInvestigationStore.getState().nodes.find((n) => n.id === 'old-stroke')
    expect(drawing?.type).toBe('drawing')
    expect(drawing?.stroke?.points).toHaveLength(2)
  })

  it('keeps one answer per recommended check', () => {
    const { recordCheckAnswer } = useInvestigationStore.getState()

    recordCheckAnswer('check.a', 'yes')
    recordCheckAnswer('check.b', 'malicious')
    recordCheckAnswer('check.a', 'no')

    const answers = useInvestigationStore.getState().checkAnswers
    expect(answers).toHaveLength(2)
    expect(answers.find((a) => a.checkId === 'check.a')?.value).toBe('no')
    expect(answers.find((a) => a.checkId === 'check.b')?.value).toBe('malicious')
  })

  it('takes back a recorded answer without touching the others', () => {
    const { recordCheckAnswer, clearCheckAnswer } = useInvestigationStore.getState()

    recordCheckAnswer('check.a', 'yes')
    recordCheckAnswer('check.b', 'unknown')
    clearCheckAnswer('check.a')

    expect(useInvestigationStore.getState().checkAnswers.map((a) => a.checkId)).toEqual(['check.b'])
  })
})

describe('combineEdges', () => {
  it('deduplicates by id, preferring manual edges to override inferred ones with the same id', () => {
    const inferred = [
      { id: 'e1', source: 'a', target: 'b', type: 'connected_to' as const, automatic: true },
    ]
    const manual = [
      { id: 'e2', source: 'a', target: 'c', type: 'connected_to' as const, automatic: false },
    ]

    const result = combineEdges(inferred, manual)
    expect(result.map((e) => e.id)).toEqual(['e1', 'e2'])
  })
})
