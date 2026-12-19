import { BACKGROUND_OPTIONS } from '../../State/appearanceStore.js'

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

export default function BackgroundPicker({ background, onSelect, onCustom, dark, faintClass }) {
  const isCustom = HEX_RE.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background)

  return (
    <div className="w-full max-w-sm pt-5 border-t border-line/60">
      <p className={`text-center text-xs font-medium ${faintClass} mb-3`}>Environment tone</p>
      <div className="flex justify-center gap-2.5">
        {BACKGROUND_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            aria-pressed={background === opt.id}
            aria-label={`${opt.label} background`}
            title={opt.label}
            className={`h-10 w-10 rounded-full border border-control-border transition-transform ${
              background === opt.id ? 'ring-2 ring-primary-500 ring-offset-2 scale-110' : 'hover:scale-105'
            } ${dark ? 'ring-offset-[#232a24]' : 'ring-offset-white'}`}
            style={{ background: opt.bg }}
          />
        ))}
        <label
          className={`relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-105 ${
            isCustom ? 'ring-2 ring-primary-500 ring-offset-2' : ''
          } ${dark ? 'border-white/40 ring-offset-[#232a24]' : 'border-control-border ring-offset-white'}`}
          title="Custom background colour"
          aria-label="Custom background colour"
          style={{ background: isCustom ? background : '#ffffff' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-ink/60" aria-hidden="true">
            <path d="M12 3a7 7 0 0 1 7 7c0 2.5-1.2 4-2.5 4H13v3l-3 3v-2.5A7 7 0 0 1 12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          <input
            type="color"
            value={isCustom ? background : '#f7f2e3'}
            onChange={(e) => onCustom(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Choose a custom background colour"
          />
        </label>
      </div>
    </div>
  )
}
