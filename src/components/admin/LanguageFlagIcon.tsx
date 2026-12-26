import { Globe } from 'lucide-react'

export default function LanguageFlagIcon({
  code,
  className = 'w-5 h-3.5 rounded-[3px] shrink-0 overflow-hidden inline-block align-middle shadow-[0_0_0_1px_rgba(37,24,24,0.08)]',
}: {
  code?: string | null
  className?: string
}) {
  const c = (code || '').trim().toLowerCase()

  if (c === 'ja') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#ffffff" />
        <circle cx="12" cy="8" r="4.6" fill="#bc002d" />
      </svg>
    )
  }

  if (c === 'en') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#ffffff" />
        <rect y="0" width="24" height="2.3" fill="#b22234" />
        <rect y="4.5" width="24" height="2.3" fill="#b22234" />
        <rect y="9" width="24" height="2.3" fill="#b22234" />
        <rect y="13.5" width="24" height="2.5" fill="#b22234" />
        <rect width="11" height="9" fill="#3c3b6e" />
        <circle cx="3" cy="2.6" r="0.8" fill="#ffffff" />
        <circle cx="5.5" cy="2.6" r="0.8" fill="#ffffff" />
        <circle cx="8" cy="2.6" r="0.8" fill="#ffffff" />
        <circle cx="4.2" cy="4.6" r="0.8" fill="#ffffff" />
        <circle cx="6.8" cy="4.6" r="0.8" fill="#ffffff" />
        <circle cx="3" cy="6.6" r="0.8" fill="#ffffff" />
        <circle cx="5.5" cy="6.6" r="0.8" fill="#ffffff" />
        <circle cx="8" cy="6.6" r="0.8" fill="#ffffff" />
      </svg>
    )
  }

  if (c === 'ko') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#ffffff" />
        <circle cx="12" cy="8" r="4.2" fill="#0047a0" />
        <path d="M7.8,8 A4.2,4.2 0 0,1 16.2,8 A2.1,2.1 0 0,1 12,8 A2.1,2.1 0 0,0 7.8,8 Z" fill="#cd2e3a" />
        <rect x="4" y="3" width="3" height="1" rx="0.4" transform="rotate(-35 4 3)" fill="#1f2937" />
        <rect x="17.5" y="11.5" width="3" height="1" rx="0.4" transform="rotate(-35 17.5 11.5)" fill="#1f2937" />
      </svg>
    )
  }

  if (c === 'zh') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#de2910" />
        <circle cx="5.5" cy="5.2" r="2.1" fill="#ffde00" />
        <circle cx="9.6" cy="3" r="0.65" fill="#ffde00" />
        <circle cx="10.8" cy="4.8" r="0.65" fill="#ffde00" />
        <circle cx="10.4" cy="7" r="0.65" fill="#ffde00" />
        <circle cx="8.9" cy="8.3" r="0.65" fill="#ffde00" />
      </svg>
    )
  }

  if (c === 'de') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect y="0" width="24" height="5.34" fill="#18181b" />
        <rect y="5.33" width="24" height="5.34" fill="#dd0000" />
        <rect y="10.67" width="24" height="5.33" fill="#ffce00" />
      </svg>
    )
  }

  if (c === 'ar') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#006c35" />
        <rect x="6" y="10.5" width="12" height="1.4" rx="0.7" fill="#ffffff" />
        <rect x="7" y="6" width="10" height="2.4" rx="1" fill="#ffffff" opacity="0.9" />
      </svg>
    )
  }

  if (c === 'id') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect y="0" width="24" height="8" fill="#ce1126" />
        <rect y="8" width="24" height="8" fill="#ffffff" />
      </svg>
    )
  }

  if (c === 'fr') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect x="0" width="8" height="16" fill="#0055a4" />
        <rect x="8" width="8" height="16" fill="#ffffff" />
        <rect x="16" width="8" height="16" fill="#ef4135" />
      </svg>
    )
  }

  if (c === 'es') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect y="0" width="24" height="4" fill="#aa151b" />
        <rect y="4" width="24" height="8" fill="#f1bf00" />
        <rect y="12" width="24" height="4" fill="#aa151b" />
      </svg>
    )
  }

  return <Globe className="w-4 h-4 text-[#7d061d] shrink-0" aria-hidden="true" />
}
