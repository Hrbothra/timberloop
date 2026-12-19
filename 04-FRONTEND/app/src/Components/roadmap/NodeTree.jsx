import { motion } from 'framer-motion'

const STATUS_ICONS = {
  not_started: (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" className="text-muted" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  ),
  in_progress: (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" className="text-brand-600" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 5v3l2.5 1.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  completed: (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" className="text-success" aria-hidden="true">
      <circle cx="8" cy="8" r="6" fill="currentColor" />
      <path d="M5.5 8l2 2 3-3" stroke="white" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  blocked: (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" className="text-warn" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 5v3.5M8 11v.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
}

function buildTree(nodes) {
  const byId = new Map(nodes.map((n) => [n.id, { ...n, children: [] }]))
  const roots = []
  for (const node of byId.values()) {
    if (node.parent_id && byId.has(node.parent_id)) {
      byId.get(node.parent_id).children.push(node)
    } else {
      roots.push(node)
    }
  }
  const sortChildren = (list) => {
    list.sort((a, b) => a.sort_order - b.sort_order)
    list.forEach((n) => sortChildren(n.children))
  }
  sortChildren(roots)
  return roots
}

function formatEffort(minutes) {
  if (!minutes) return ''
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export default function NodeTree({ nodes, dependencies, selectedNodeId, onSelect }) {
  const tree = buildTree(nodes)
  const depsByNode = new Map()
  for (const dep of dependencies) {
    if (!depsByNode.has(dep.node_id)) depsByNode.set(dep.node_id, [])
    depsByNode.get(dep.node_id).push(dep.depends_on_node_id)
  }

  if (nodes.length === 0) {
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
    <ul className="space-y-1.5" role="tree" aria-label="Roadmap steps">
      {tree.map((node) => (
        <NodeItem
          key={node.id}
          node={node}
          depth={0}
          selectedNodeId={selectedNodeId}
          depsByNode={depsByNode}
          onSelect={onSelect}
        />
      ))}
    </ul>
  )
}

function NodeItem({ node, depth, selectedNodeId, depsByNode, onSelect }) {
  const prereqs = depsByNode.get(node.id) ?? []
  const isSelected = node.id === selectedNodeId

  return (
    <li role="treeitem" aria-selected={isSelected} aria-expanded={node.children.length > 0 ? true : undefined}>
      <motion.button
        layout
        onClick={() => onSelect(node.id)}
        style={{ paddingLeft: `${depth * 20 + 12}px` }}
        className={`w-full flex items-center gap-3 rounded-lg2 border px-3.5 py-3 text-left transition-all ${
          isSelected
            ? 'border-brand-600 bg-brand-50/50 dark:bg-brand-900/30 ring-2 ring-brand-500/30 shadow-sm'
            : 'border-line bg-surface hover:border-brand-300 hover:bg-surface2'
        }`}
      >
        <span className="shrink-0">{STATUS_ICONS[node.status] || STATUS_ICONS.not_started}</span>

        <div className="min-w-0 flex-1">
          <span
            className={`block text-sm font-semibold truncate ${
              node.status === 'completed' ? 'line-through text-muted' : 'text-ink'
            }`}
          >
            {node.title}
          </span>
          {prereqs.length > 0 && (
            <span className="mt-0.5 inline-block text-[11px] text-muted">
              {prereqs.length} prerequisite{prereqs.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {node.estimated_effort_minutes ? (
          <span className="chip chip--muted text-[11px] font-mono shrink-0">
            {formatEffort(node.estimated_effort_minutes)}
          </span>
        ) : null}
      </motion.button>

      {node.children.length > 0 && (
        <ul className="mt-1.5 space-y-1.5">
          {node.children.map((child) => (
            <NodeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedNodeId={selectedNodeId}
              depsByNode={depsByNode}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
