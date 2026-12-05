import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react'
import { useInvestigationStore } from '../../investigation/store/investigationStore'
import type { AnalyticStatus, CanvasNodeType, NodeState } from '../../../shared/types/investigation'
import type { DetectionAnalytic } from '../../../shared/types/knowledge'
import { NodeAnalytics } from './NodeAnalytics'
import {
  NODE_GLYPHS,
  NODE_STATE_MARKERS,
  nodeCategoryKey,
  nodeStateKey,
} from '../utils/nodeVisuals'
import { HANDLE_IDS, type HandleId } from '../../../shared/types/handles'
import { nodeSignal, signalTone } from '../utils/nodeSignal'
import { nodeColorStyle } from '../utils/nodePalette'
import { NODE_ICONS } from '../utils/nodeIcons'
import { useI18n } from '../../../shared/i18n'
import './GenericNode.css'

export interface GenericNodeData extends Record<string, unknown> {
  label: string
  nodeType: CanvasNodeType
  state: NodeState
  scaffold?: boolean
  nodeId: string
  analytics: DetectionAnalytic[]
  analyticsExpanded: boolean
  analyticStatuses: Record<string, AnalyticStatus>
  selectedAnalyticId: string | null
  /** Subtechniques of this technique that are not on the canvas yet. */
  missingSubtechniques: number
  /** Subtechniques of this technique that are on the canvas and can go back. */
  presentSubtechniques: number
  onExpandSubtechniques?: (nodeId: string) => void
  onCollapseSubtechniques?: (nodeId: string) => void
  /** The canvas asked, from the keyboard, to rename this element. */
  renaming?: boolean
  /** Tells the canvas the rename is over, so F2 can open it again later. */
  onRenameEnd?: () => void
  /** Set once the analyst has resized this element; zero means fit the content. */
  width: number
  height: number
  /** A colour picked by hand, overriding the one the state would give. */
  color?: string
  /** An icon picked by hand, shown in place of the category's short glyph. */
  icon?: string
  /** The score an imported Navigator layer gave this technique. */
  score?: number
  /**
   * How close together the canvas packs its cards. Packed cards stay narrow, so a long
   * name wraps instead of widening the card; `tight` also drops the state and analytics rows.
   */
  spacing?: 'normal' | 'compact' | 'tight' | 'exploded'
}

/** Small enough to still read the label, large enough to grab a corner. */
const MIN_SIZE = { width: 150, height: 70 }

const HANDLE_POSITIONS: Record<HandleId, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}

export function GenericNode({ data, selected }: NodeProps) {
  const {
    label,
    nodeType,
    state,
    scaffold,
    nodeId,
    analytics,
    analyticsExpanded,
    analyticStatuses,
    selectedAnalyticId,
    missingSubtechniques,
    presentSubtechniques,
    onExpandSubtechniques,
    onCollapseSubtechniques,
    renaming,
    onRenameEnd,
    width,
    height,
    color,
    icon,
    score,
    spacing,
  } = data as unknown as GenericNodeData
  const { t } = useI18n()
  const linkToNearest = useInvestigationStore((s) => s.linkToNearest)
  const updateNodeLabel = useInvestigationStore((s) => s.updateNodeLabel)
  const resizeNode = useInvestigationStore((s) => s.resizeNode)
  // Until it is resized the card sizes itself to what it holds.
  const sized = width > 0 && height > 0
  /*
   * The card is coloured by how much it is saying, so a board of a dozen can be
   * read at a glance rather than one by one.
   */
  const tone = signalTone(nodeSignal(state, analyticStatuses ?? {}))
  const stateLabel = t(nodeStateKey(state))
  // A node added blank from the canvas menu starts out waiting for its name.
  const [editingLabel, setEditingLabel] = useState(label.length === 0)
  // F2 asks the canvas to rename this card; that request opens the editor without
  // a second piece of state to keep in sync.
  const editorOpen = editingLabel || Boolean(renaming)
  const labelInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editorOpen) labelInputRef.current?.focus()
  }, [editorOpen])

  function endEditing() {
    setEditingLabel(false)
    if (renaming) onRenameEnd?.()
  }

  // Double-clicking a connection point reaches for whatever is nearest on that
  // side, so a chain can be wired without dragging each link.
  function handleDoubleClick(event: ReactMouseEvent, id: HandleId) {
    event.stopPropagation()
    linkToNearest(nodeId, id)
  }

  return (
    <div
      className={
        `generic-node generic-node--${state} generic-node--tone-${tone}` +
        (scaffold ? ' generic-node--scaffold' : '') +
        (spacing && spacing !== 'normal' ? ' generic-node--packed' : '') +
        (spacing === 'tight' ? ' generic-node--dense' : '') +
        (selected ? ' generic-node--selected' : '') +
        (sized ? ' generic-node--sized' : '')
      }
      style={nodeColorStyle(color)}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={MIN_SIZE.width}
        minHeight={MIN_SIZE.height}
        onResizeEnd={(_event, params) =>
          resizeNode(nodeId, { width: params.width, height: params.height })
        }
      />

      {/* Both handle types on every side, so a connection can be re-anchored anywhere. */}
      {HANDLE_IDS.map((id) => (
        <Handle
          key={`target-${id}`}
          type="target"
          position={HANDLE_POSITIONS[id]}
          id={id}
          onDoubleClick={(event) => handleDoubleClick(event, id)}
        />
      ))}

      <div className="generic-node__header">
        {/* An icon the analyst chose says more than the two letters of a category. */}
        {/*
          The size is set as attributes as well as in CSS: an export loses the
          stylesheet inside an SVG, and without them the icon would fall back
          to the 300x150 default and wreck the card.
        */}
        {icon && NODE_ICONS[icon] ? (
          <svg
            className="generic-node__icon"
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {NODE_ICONS[icon]}
          </svg>
        ) : (
          <span className="generic-node__glyph" aria-hidden="true">
            {NODE_GLYPHS[nodeType]}
          </span>
        )}
        <span className="generic-node__category">{t(nodeCategoryKey(nodeType))}</span>
        {score !== undefined && (
          <span
            className="generic-node__score"
            style={color ? { background: color } : undefined}
            title={t('navigator.scoreTitle', { score: String(score) })}
          >
            {score}
          </span>
        )}
      </div>
      {editorOpen ? (
        <input
          ref={labelInputRef}
          className="generic-node__label-input nodrag"
          value={label}
          placeholder={t('canvas.labelPlaceholder')}
          aria-label={t('canvas.labelPlaceholder')}
          onChange={(event) => updateNodeLabel(nodeId, event.target.value)}
          onBlur={endEditing}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === 'Escape') endEditing()
          }}
        />
      ) : (
        <div
          className="generic-node__label"
          onDoubleClick={() => setEditingLabel(true)}
          title={t('canvas.textEditHint')}
        >
          {label || t('canvas.labelPlaceholder')}
        </div>
      )}
      <div className="generic-node__state" title={stateLabel}>
        <span aria-hidden="true">{NODE_STATE_MARKERS[state]}</span> {stateLabel}
      </div>

      {/* Bring the subtechniques in, or send back the ones that came from here. */}
      {missingSubtechniques > 0 && (
        <button
          type="button"
          className="node-analytics__toggle nodrag canvas-export-hide"
          onClick={(event) => {
            event.stopPropagation()
            onExpandSubtechniques?.(nodeId)
          }}
        >
          <span className="node-analytics__caret" aria-hidden="true">
            ⤵
          </span>
          {t('canvas.expandSubtechniques', { count: String(missingSubtechniques) })}
        </button>
      )}
      {presentSubtechniques > 0 && (
        <button
          type="button"
          className="node-analytics__toggle nodrag canvas-export-hide"
          onClick={(event) => {
            event.stopPropagation()
            onCollapseSubtechniques?.(nodeId)
          }}
        >
          <span className="node-analytics__caret" aria-hidden="true">
            ⤴
          </span>
          {t('canvas.collapseSubtechniques', { count: String(presentSubtechniques) })}
        </button>
      )}

      <NodeAnalytics
        nodeId={nodeId}
        analytics={analytics ?? []}
        expanded={analyticsExpanded ?? false}
        statuses={analyticStatuses ?? {}}
        selectedAnalyticId={selectedAnalyticId ?? null}
      />

      {HANDLE_IDS.map((id) => (
        <Handle
          key={`source-${id}`}
          type="source"
          position={HANDLE_POSITIONS[id]}
          id={id}
          onDoubleClick={(event) => handleDoubleClick(event, id)}
        />
      ))}
    </div>
  )
}
