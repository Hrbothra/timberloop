import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const COLORS = {
  canvas: '#0d1713',
  edge: '#3c745e',
  edgeDone: '#69c79a',
  edgeDep: '#6f8f82',
  rootBg: '#1f5a45',
  rootBorder: '#7fd0aa',
  phaseBg: '#173b30',
  phaseBorder: '#4e9478',
  stepBg: '#162420',
  stepBorder: '#35594b',
  completedBg: '#1d4a3a',
  completedBorder: '#5ab78d',
  text: '#e9f5ef',
  muted: '#9cb8ab',
  selected: '#9ce6c3',
}

const STATUS_COLOR = {
  not_started: '#7e978b',
  in_progress: '#f0b85a',
  completed: '#63d29b',
  blocked: '#ef7d7d',
}

const GEOMETRY = {
  rootX: 0,
  rootW: 180,
  rootH: 54,
  phaseX: 250,
  phaseW: 220,
  phaseH: 48,
  stepX: 514,
  stepW: 300,
  stepH: 48,
  rowGap: 58,
  phaseGap: 24,
  width: 814,
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function sortByOrder(list) {
  return [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
}

function buildLayout(nodes, rootLabel) {
  const byId = new Map(nodes.map((n) => [n.id, { ...n, children: [] }]))
  const roots = []
  for (const node of byId.values()) {
    if (node.parent_id && byId.has(node.parent_id)) byId.get(node.parent_id).children.push(node)
    else roots.push(node)
  }
  const sortedRoots = sortByOrder(roots)
  sortedRoots.forEach((r) => r.children.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)))

  const items = []
  const edges = []
  let y = 0
  const rootPhases = []

  for (const phase of sortedRoots) {
    const kids = phase.children
    let phaseCenter
    if (kids.length === 0) {
      phaseCenter = y + GEOMETRY.phaseH / 2
      items.push({
        id: phase.id,
        kind: 'phase',
        node: phase,
        x: GEOMETRY.phaseX,
        y: phaseCenter - GEOMETRY.phaseH / 2,
        w: GEOMETRY.phaseW,
        h: GEOMETRY.phaseH,
        cy: phaseCenter,
      })
      y += GEOMETRY.phaseH + GEOMETRY.phaseGap
    } else {
      const firstCenter = y + GEOMETRY.stepH / 2
      const stepItems = kids.map((step) => {
        const cy = y + GEOMETRY.stepH / 2
        y += GEOMETRY.rowGap
        return {
          id: step.id,
          kind: 'step',
          node: step,
          x: GEOMETRY.stepX,
          y: cy - GEOMETRY.stepH / 2,
          w: GEOMETRY.stepW,
          h: GEOMETRY.stepH,
          cy,
        }
      })
      const lastCenter = y - GEOMETRY.rowGap + GEOMETRY.stepH / 2
      phaseCenter = (firstCenter + lastCenter) / 2
      const phaseItem = {
        id: phase.id,
        kind: 'phase',
        node: phase,
        x: GEOMETRY.phaseX,
        y: phaseCenter - GEOMETRY.phaseH / 2,
        w: GEOMETRY.phaseW,
        h: GEOMETRY.phaseH,
        cy: phaseCenter,
      }
      items.push(phaseItem, ...stepItems)
      for (const step of stepItems) {
        edges.push({
          key: `${phase.id}-${step.id}`,
          fromX: GEOMETRY.phaseX + GEOMETRY.phaseW,
          fromY: phaseCenter,
          toX: GEOMETRY.stepX,
          toY: step.cy,
          done: step.node.status === 'completed' && phase.status === 'completed',
        })
      }
      y += GEOMETRY.phaseGap
    }
    rootPhases.push(phaseCenter)
  }

  const graphHeight = Math.max(y - GEOMETRY.phaseGap, 140)
  const rootCenter = rootPhases.length
    ? rootPhases.reduce((sum, v) => sum + v, 0) / rootPhases.length
    : graphHeight / 2
  const rootItem = {
    id: '__goal__',
    kind: 'root',
    label: rootLabel || 'Goal',
    x: GEOMETRY.rootX,
    y: rootCenter - GEOMETRY.rootH / 2,
    w: GEOMETRY.rootW,
    h: GEOMETRY.rootH,
    cy: rootCenter,
  }

  for (const phase of sortedRoots) {
    const target = items.find((it) => it.id === phase.id)
    if (!target) continue
    edges.push({
      key: `root-${phase.id}`,
      fromX: GEOMETRY.rootX + GEOMETRY.rootW,
      fromY: rootCenter,
      toX: GEOMETRY.phaseX,
      toY: target.cy,
      done: false,
    })
  }

  return {
    items: [rootItem, ...items],
    edges,
    width: GEOMETRY.width,
    height: graphHeight,
  }
}

function curve(fromX, fromY, toX, toY) {
  const dx = Math.max(40, (toX - fromX) * 0.5)
  return `M ${fromX} ${fromY} C ${fromX + dx} ${fromY}, ${toX - dx} ${toY}, ${toX} ${toY}`
}

function StatusDot({ status }) {
  const color = STATUS_COLOR[status] || STATUS_COLOR.not_started
  if (status === 'completed') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ flexShrink: 0 }}>
        <circle cx="7" cy="7" r="6" fill={color} />
        <path d="M4.2 7.2l1.9 1.9 3.6-3.8" fill="none" stroke="#0b1a14" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="7" cy="7" r="5.2" fill="none" stroke={color} strokeWidth="2" />
      {status === 'in_progress' && <circle cx="7" cy="7" r="2" fill={color} />}
      {status === 'blocked' && <path d="M4.8 4.8l4.4 4.4" stroke={color} strokeWidth="1.7" strokeLinecap="round" />}
    </svg>
  )
}

function formatEffort(minutes) {
  if (!minutes) return ''
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export default function RoadmapGraph({
  nodes,
  dependencies = [],
  rootLabel = 'Goal',
  selectedNodeId,
  onSelect,
  height = 560,
}) {
  const wrapRef = useRef(null)
  const dragRef = useRef(null)
  const [size, setSize] = useState({ w: 800, h: height })
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 })
  const [dragging, setDragging] = useState(false)

  const layout = useMemo(() => buildLayout(nodes, rootLabel), [nodes, rootLabel])
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const sizeRef = useRef(size)
  sizeRef.current = size

  const fit = useCallback(() => {
    const { w, h } = sizeRef.current
    const lay = layoutRef.current
    if (!w || !h) return
    const pad = 34
    const scale = clamp(Math.min((w - pad * 2) / lay.width, (h - pad * 2) / lay.height), 0.35, 1.15)
    setView({
      scale,
      x: (w - lay.width * scale) / 2,
      y: (h - lay.height * scale) / 2,
    })
  }, [])

  const nodeKey = useMemo(() => nodes.map((n) => n.id).join(','), [nodes])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width && rect.height) setSize({ w: rect.width, h: rect.height })
    }
    update()
    const ro = new window.ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    fit()
  }, [nodeKey, rootLabel, size.w, size.h, fit])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (event) => {
      event.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = event.clientX - rect.left
      const my = event.clientY - rect.top
      setView((v) => {
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12
        const next = clamp(v.scale * factor, 0.3, 2.6)
        const k = next / v.scale
        return { scale: next, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function zoomBy(factor) {
    const { w, h } = sizeRef.current
    setView((v) => {
      const next = clamp(v.scale * factor, 0.3, 2.6)
      const k = next / v.scale
      return { scale: next, x: w / 2 - (w / 2 - v.x) * k, y: h / 2 - (h / 2 - v.y) * k }
    })
  }

  function handlePointerDown(event) {
    if (event.target.closest('button')) return
    if (event.button !== undefined && event.button !== 0) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { sx: event.clientX, sy: event.clientY, ox: view.x, oy: view.y, moved: false }
    setDragging(true)
  }

  function handlePointerMove(event) {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.sx
    const dy = event.clientY - drag.sy
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true
    setView((v) => ({ ...v, x: drag.ox + dx, y: drag.oy + dy }))
  }

  function handlePointerUp(event) {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  const positionByKey = useMemo(() => {
    const map = new Map()
    map.set('__goal__', layout.items[0])
    for (const item of layout.items) map.set(item.id, item)
    return map
  }, [layout])

  const dependencyEdges = useMemo(() => {
    const out = []
    for (const dep of dependencies || []) {
      const from = positionByKey.get(dep.depends_on_node_id)
      const to = positionByKey.get(dep.node_id)
      if (!from || !to || from.kind === 'root' || to.kind === 'root') continue
      const fromNode = nodes.find((n) => n.id === dep.depends_on_node_id)
      const toNode = nodes.find((n) => n.id === dep.node_id)
      if (!fromNode || !toNode || fromNode.parent_id !== toNode.parent_id) continue
      out.push({ key: `dep-${dep.id || dep.node_id + dep.depends_on_node_id}`, from, to })
    }
    return out
  }, [dependencies, positionByKey, nodes])

  if (!nodes || nodes.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state__icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-muted" aria-hidden="true">
            <path d="M12 4v16m-8-8h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <p className="empty-state__title">No steps in this roadmap yet</p>
        <p className="empty-state__body">Add your first actionable node below to map out your progress.</p>
      </div>
    )
  }

  return (
    <div
      ref={wrapRef}
      role="tree"
      aria-label="Roadmap map"
      className="relative w-full overflow-hidden rounded-xl border border-line select-none"
      style={{
        height,
        background:
          'radial-gradient(circle at 18% 12%, rgba(68, 138, 108, 0.16), transparent 42%), radial-gradient(circle at 82% 88%, rgba(56, 110, 90, 0.14), transparent 45%), #0d1713',
        cursor: dragging ? 'grabbing' : 'grab',
        touchAction: 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          transition: dragging ? 'none' : 'transform 180ms ease-out',
          willChange: 'transform',
        }}
      >
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          aria-hidden="true"
          style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}
        >
          {dependencyEdges.map(({ key, from, to }) => (
            <path
              key={key}
              d={curve(from.x + from.w, from.cy, to.x, to.cy)}
              fill="none"
              stroke={COLORS.edgeDep}
              strokeWidth="1.2"
              strokeDasharray="4 5"
              opacity="0.45"
            />
          ))}
          {layout.edges.map((edge) => (
            <path
              key={edge.key}
              d={curve(edge.fromX, edge.fromY, edge.toX, edge.toY)}
              fill="none"
              stroke={edge.done ? COLORS.edgeDone : COLORS.edge}
              strokeWidth={edge.done ? 2 : 1.6}
              strokeLinecap="round"
            />
          ))}
        </svg>

        {layout.items.map((item) => {
          if (item.kind === 'root') {
            return (
              <div
                key="__goal__"
                title={item.label}
                style={{
                  position: 'absolute',
                  left: item.x,
                  top: item.y,
                  width: item.w,
                  height: item.h,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0 14px',
                  borderRadius: 14,
                  background: COLORS.rootBg,
                  border: `1.5px solid ${COLORS.rootBorder}`,
                  color: COLORS.text,
                  fontWeight: 700,
                  fontSize: 13,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
                  <path d="M12 21c4-2 7-5.5 7-10a7 7 0 10-14 0c0 4.5 3 8 7 10z" stroke="#c7f0dc" strokeWidth="1.8" />
                  <circle cx="12" cy="10" r="2.4" fill="#c7f0dc" />
                </svg>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
              </div>
            )
          }

          const node = item.node
          const isSelected = node.id === selectedNodeId
          const isCompleted = node.status === 'completed'
          const isPhase = item.kind === 'phase'
          const baseBg = isPhase
            ? COLORS.phaseBg
            : isCompleted
              ? COLORS.completedBg
              : COLORS.stepBg
          const baseBorder = isPhase
            ? COLORS.phaseBorder
            : isCompleted
              ? COLORS.completedBorder
              : COLORS.stepBorder

          return (
            <button
              key={node.id}
              type="button"
              role="treeitem"
              aria-selected={isSelected}
              aria-label={`${node.title} — ${String(node.status || 'not_started').replace('_', ' ')}`}
              title={node.title}
              onClick={(event) => {
                event.stopPropagation()
                onSelect?.(node.id)
              }}
              style={{
                position: 'absolute',
                left: item.x,
                top: item.y,
                width: item.w,
                height: item.h,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: isPhase ? '0 12px' : '0 10px',
                borderRadius: isPhase ? 11 : 9,
                background: baseBg,
                border: `1.5px solid ${isSelected ? COLORS.selected : baseBorder}`,
                boxShadow: isSelected
                  ? '0 0 0 3px rgba(156, 230, 195, 0.22), 0 8px 20px rgba(0,0,0,0.3)'
                  : '0 4px 14px rgba(0,0,0,0.22)',
                color: COLORS.text,
                fontWeight: isPhase ? 650 : 500,
                fontSize: isPhase ? 12.5 : 12,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <StatusDot status={node.status} />
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  lineHeight: 1.2,
                  textDecoration: isCompleted && !isPhase ? 'line-through' : 'none',
                  color: isCompleted && !isPhase ? COLORS.muted : COLORS.text,
                }}
              >
                {node.title}
              </span>
              {!isPhase && node.estimated_effort_minutes ? (
                <span
                  style={{
                    flexShrink: 0,
                    fontSize: 10,
                    lineHeight: 1,
                    padding: '3px 5px',
                    borderRadius: 5,
                    background: 'rgba(255,255,255,0.07)',
                    color: COLORS.muted,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}
                >
                  {formatEffort(node.estimated_effort_minutes)}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* Legend */}
      <div
        className="pointer-events-none absolute left-3 top-3 hidden sm:flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-[11px]"
        style={{ background: 'rgba(10, 20, 16, 0.78)', color: COLORS.muted, border: '1px solid rgba(110, 160, 136, 0.25)' }}
      >
        {[
          ['not_started', 'To do'],
          ['in_progress', 'Doing'],
          ['completed', 'Done'],
          ['blocked', 'Blocked'],
        ].map(([status, label]) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span style={{ width: 8, height: 8, borderRadius: 99, background: STATUS_COLOR[status], display: 'inline-block' }} />
            {label}
          </span>
        ))}
      </div>

      <div
        className="absolute right-3 top-3 rounded-lg px-2.5 py-1 text-[11px] pointer-events-none hidden md:block"
        style={{ background: 'rgba(10, 20, 16, 0.7)', color: COLORS.muted, border: '1px solid rgba(110, 160, 136, 0.2)' }}
      >
        Drag to move · Scroll to zoom · Click a node
      </div>

      {/* Map controls */}
      <div
        className="absolute bottom-3 left-3 flex flex-col overflow-hidden rounded-lg shadow-lg"
        style={{ background: 'rgba(12, 24, 19, 0.92)', border: '1px solid rgba(110, 160, 136, 0.3)' }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomBy(1.22)}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex h-9 w-9 items-center justify-center text-lg font-semibold transition-colors hover:bg-white/10"
          style={{ color: COLORS.text }}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.22)}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex h-9 w-9 items-center justify-center border-t border-b text-lg font-semibold transition-colors hover:bg-white/10"
          style={{ color: COLORS.text, borderColor: 'rgba(110, 160, 136, 0.22)' }}
        >
          −
        </button>
        <button
          type="button"
          onClick={fit}
          aria-label="Fit map"
          title="Fit map"
          className="flex h-9 w-9 items-center justify-center transition-colors hover:bg-white/10"
          style={{ color: COLORS.text }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  )
}
