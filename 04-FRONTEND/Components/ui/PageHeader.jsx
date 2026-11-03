/**
 * PageHeader — standardized page heading block: eyebrow + title + subtitle.
 *
 * The eyebrow + h1 + optional subtitle pattern is repeated across 12 pages
 * (Dashboard, Settings, Forest, Shop, Stats, Ranked, FAQs, About, Privacy,
 * Home, Chatbot, Session). This consolidates it into one accessible,
 * token-styled component.
 *
 * // ui-ux-pro-max skill: page headings, §Typography
 */
export default function PageHeader({
  eyebrow,
  eyebrowVariant = 'default',
  title,
  subtitle,
  compact = false,
  className = '',
}) {
  return (
    <header className={`${compact ? 'mb-6 pt-2' : 'page-header'} ${className || ''}`}>
      {eyebrow && (
        <p className={`eyebrow${eyebrowVariant !== 'default' ? ` eyebrow--${eyebrowVariant}` : ''}`}>
          {eyebrow}
        </p>
      )}
      <h1 className={compact ? 'mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl' : 'page-header__title'}>
        {title}
      </h1>
      {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
    </header>
  )
}