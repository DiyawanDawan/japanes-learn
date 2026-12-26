import { BookOpen, Headphones, Star } from 'lucide-react'
import type { LanguageLevelRow } from './types'

export const UNIT_THEME_PRESETS: Array<{ color: string; label: string }> = [
  { color: '#7d061d', label: 'Marun' },
  { color: '#004441', label: 'Teal' },
  { color: '#6d28d9', label: 'Ungu' },
  { color: '#0369a1', label: 'Biru' },
  { color: '#9e2431', label: 'Sakura' },
  { color: '#b45309', label: 'Hangat' },
]

export function formatShortLevelLabel(lv: Pick<LanguageLevelRow, 'code' | 'name'>) {
  const parts = lv.name.split(/\s*[-—]\s*/)
  const suffix = parts.length > 1 ? parts[parts.length - 1].trim() : ''
  if (!suffix || suffix.toLowerCase() === lv.code.toLowerCase()) return lv.code
  return `${lv.code} ${suffix}`
}

export function renderSectionNodeIcon(nodeType: string, className = 'w-4 h-4') {
  if (nodeType === 'book') return <BookOpen className={className} />
  if (nodeType === 'headphone') return <Headphones className={className} />
  return <Star className={className} />
}

export function stripUnitPrefix(title: string): string {
  return title.trim().replace(/^Unit\s*\d+\s*:\s*/i, '')
}

export function renumberUnitTitle(title: string, unitNumber: number): string {
  const trimmed = title.trim()
  if (/^Unit\s*\d+\s*:\s*/i.test(trimmed)) {
    return `Unit ${unitNumber}: ${stripUnitPrefix(trimmed)}`
  }
  return trimmed
}

export function formatUnitTitleForList(title: string, unitNumber: number): string {
  return `Unit ${unitNumber}: ${stripUnitPrefix(title)}`
}
