/** Timberloop brand mark — circular tree emblem. Inherits `currentColor`. */
export default function BrandMark({ className = '', title }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : 'true'}>
      <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="32" cy="29" r="18.5" />
        <path d="M32 53V13" />
        <path d="M32 37 18.5 27" />
        <path d="M32 31 45.5 21" />
        <path d="M32 43 44 36" />
        <path d="M32 41 20 34" />
      </g>
      <g fill="currentColor">
        <path d="M35.5 24.5 43 18.5l1 8.5Z" />
        <path d="M28.5 27.5 21 23.5l2 7.5Z" />
        <path d="M28.5 46.5h7l1.6 7.5H26.9Z" />
        <path d="M35.5 39.5 41 35.5l.5 6.5Z" />
        <path d="M28.5 38 23 35l1 6Z" />
      </g>
    </svg>
  )
}
