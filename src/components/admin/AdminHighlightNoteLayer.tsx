'use client'

import { CheckCircle2, MessageSquare, MessageSquarePlus, Pencil, Quote, Save, Send, Trash2, X } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { CommentKind } from './AdminCommentsPanel'
import type { AdminTab } from './types'

function CommentIdWatcher({ onChange }: { onChange: (commentId: string) => void }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const commentId = searchParams.get('commentId')?.trim() || ''

  useEffect(() => {
    onChange(commentId)
  }, [pathname, commentId, onChange])

  return null
}

interface FocusedComment {
  id: string
  languageId: string
  targetType: string
  targetId: string
  commentType: CommentKind
  content: string
  highlightedText?: string | null
  sourceUrl?: string | null
  status: 'open' | 'resolved'
  createdAt: string
  author: { id: string; name: string; email: string }
  resolver?: { id: string; name: string } | null
  canResolve?: boolean
  canEdit?: boolean
  canReply?: boolean
  replies?: Array<{
    id: string
    content: string
    createdAt: string
    author: { id: string; name: string; email: string; role: string }
    canEdit?: boolean
    canDelete?: boolean
  }>
}

function cleanCurrentSourceUrl(activeTab?: AdminTab, selectedLang?: string): string {
  if (typeof window === 'undefined') return '/admin'
  const url = new URL(window.location.href)
  url.searchParams.delete('commentId')
  if (url.pathname === '/admin') {
    if (activeTab && !url.searchParams.get('tab')) {
      url.searchParams.set('tab', activeTab)
    }
    if (selectedLang && !url.searchParams.get('lang')) {
      url.searchParams.set('lang', selectedLang)
    }
  }
  const qs = url.searchParams.toString()
  return qs ? `${url.pathname}?${qs}` : url.pathname
}

function doesSourceUrlMatchCurrentPage(
  sourceUrl: string | null | undefined,
  pathname: string,
  activeTab?: AdminTab,
): boolean {
  if (!sourceUrl) return false
  try {
    const parsed = new URL(sourceUrl, 'http://localhost')
    if (parsed.pathname !== pathname) return false
    if (pathname === '/admin') {
      const noteTab = parsed.searchParams.get('tab') || ''
      if (!noteTab) return true
      return noteTab === activeTab
    }
    return true
  } catch {
    return false
  }
}

function clearHighlightMarks() {
  const pins = document.querySelectorAll('button[data-awan-note-pin="true"]')
  pins.forEach((pin) => pin.remove())

  const existing = document.querySelectorAll('mark[data-awan-note-mark="true"]')
  existing.forEach((mark) => {
    const parent = mark.parentNode
    if (!parent) return
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark)
    parent.normalize()
  })
}

interface TextCharPos {
  node: Text
  offset: number
}

function collectNormalizedTextMap(container: Element): {
  normalized: string
  map: TextCharPos[]
} {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let rawNode: Node | null = walker.nextNode()
  let normalized = ''
  const map: TextCharPos[] = []
  let lastWasSpace = true

  while (rawNode) {
    const textNode = rawNode as Text
    const parentEl = textNode.parentElement
    if (
      parentEl &&
      !parentEl.closest('[data-awan-note-ui="true"]') &&
      !parentEl.closest('mark[data-awan-note-mark="true"]') &&
      !parentEl.closest('button[data-awan-note-pin="true"]') &&
      !['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(parentEl.tagName)
    ) {
      const val = textNode.textContent ?? ''
      if (val.trim().length > 0) {
        if (normalized.length > 0 && !lastWasSpace) {
          normalized += ' '
          map.push({ node: textNode, offset: 0 })
          lastWasSpace = true
        }
        for (let i = 0; i < val.length; i++) {
          const ch = val[i]
          if (/\s/.test(ch)) {
            if (!lastWasSpace) {
              normalized += ' '
              map.push({ node: textNode, offset: i })
              lastWasSpace = true
            }
          } else {
            normalized += ch
            map.push({ node: textNode, offset: i })
            lastWasSpace = false
          }
        }
      }
    }
    rawNode = walker.nextNode()
  }

  return { normalized, map }
}

function applyHighlightForNote(
  note: FocusedComment,
  isFocused: boolean,
  onSelectNote: (comment: FocusedComment) => void,
): HTMLElement | null {
  const snippet = note.highlightedText?.trim()
  if (!snippet) return null
  const container = document.querySelector('main')
  if (!container) return null

  const normalizedSnippet = snippet.trim().replace(/\s+/g, ' ')
  if (normalizedSnippet.length < 2) return null

  const { normalized, map } = collectNormalizedTextMap(container)
  if (!normalized) return null

  const lowerFull = normalized.toLowerCase()
  const candidates: string[] = [normalizedSnippet]
  const lines = snippet
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length >= 3)
  for (const line of lines) {
    if (!candidates.includes(line)) candidates.push(line)
  }
  if (normalizedSnippet.length > 28) {
    const prefix = normalizedSnippet.slice(0, 28).trim()
    if (!candidates.includes(prefix)) candidates.push(prefix)
  }

  let matchStart = -1
  let matchLen = 0
  for (const needle of candidates) {
    const idx = lowerFull.indexOf(needle.toLowerCase())
    if (idx !== -1) {
      matchStart = idx
      matchLen = needle.length
      break
    }
  }
  if (matchStart === -1 || matchLen === 0) return null

  const slicesByNode = new Map<Text, { start: number; end: number }>()
  for (let i = matchStart; i < matchStart + matchLen && i < map.length; i++) {
    const pos = map[i]
    const existing = slicesByNode.get(pos.node)
    if (!existing) {
      slicesByNode.set(pos.node, { start: pos.offset, end: pos.offset + 1 })
    } else {
      existing.start = Math.min(existing.start, pos.offset)
      existing.end = Math.max(existing.end, pos.offset + 1)
    }
  }

  const createdMarks: HTMLElement[] = []
  const entries = Array.from(slicesByNode.entries()).reverse()
  for (const [textNode, slice] of entries) {
    const maxLen = textNode.textContent?.length ?? 0
    const start = Math.max(0, Math.min(slice.start, maxLen))
    const end = Math.max(start, Math.min(slice.end, maxLen))
    if (end <= start) continue
    try {
      const range = document.createRange()
      range.setStart(textNode, start)
      range.setEnd(textNode, end)
      const mark = document.createElement('mark')
      mark.setAttribute('data-awan-note-mark', 'true')
      mark.setAttribute('data-awan-note-id', note.id)
      mark.title = `Catatan dari ${note.author.name}: "${note.content}" (klik untuk buka)`
      mark.className = isFocused
        ? 'rounded bg-amber-200 px-0.5 text-[#251818] ring-2 ring-amber-500/90 cursor-pointer transition'
        : 'rounded bg-amber-100/90 px-0.5 text-[#251818] border-b-2 border-amber-400 hover:bg-amber-200 cursor-pointer transition'
      mark.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        onSelectNote(note)
      })
      range.surroundContents(mark)
      createdMarks.push(mark)
    } catch {
      // ignore unwrappable edge node
    }
  }

  const firstMark = createdMarks[createdMarks.length - 1] ?? null
  const lastMark = createdMarks[0] ?? null

  // Insert an unmistakable inline comment pin right beside the highlighted text
  if (lastMark && lastMark.parentNode) {
    const pin = document.createElement('button')
    pin.type = 'button'
    pin.setAttribute('data-awan-note-pin', 'true')
    pin.setAttribute('data-awan-note-id', note.id)
    pin.setAttribute('aria-label', `Buka catatan dari ${note.author.name}`)
    pin.title = `Catatan dari ${note.author.name} — klik untuk lihat`
    pin.className = isFocused
      ? 'inline-flex items-center gap-1 ml-1.5 align-middle rounded-full bg-[#7d061d] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm hover:bg-[#9e2431] cursor-pointer transition'
      : 'inline-flex items-center gap-1 ml-1.5 align-middle rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs hover:bg-[#7d061d] cursor-pointer transition'
    pin.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Catatan</span>'
    pin.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      onSelectNote(note)
    })
    lastMark.insertAdjacentElement('afterend', pin)
  }

  return firstMark
}

function getMarksUnionRect(noteId?: string): DOMRect | null {
  const selector = noteId
    ? `mark[data-awan-note-mark="true"][data-awan-note-id="${noteId}"]`
    : 'mark[data-awan-note-mark="true"]'
  const marks = Array.from(document.querySelectorAll(selector)) as HTMLElement[]
  if (marks.length === 0) return null
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const m of marks) {
    const r = m.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    left = Math.min(left, r.left)
    top = Math.min(top, r.top)
    right = Math.max(right, r.right)
    bottom = Math.max(bottom, r.bottom)
  }
  if (!Number.isFinite(left)) return null
  return new DOMRect(left, top, right - left, bottom - top)
}

export default function AdminHighlightNoteLayer({
  activeTab,
  selectedLang = 'ja',
}: {
  activeTab?: AdminTab
  selectedLang?: string
}) {
  const pathname = usePathname()
  const [selectionBtn, setSelectionBtn] = useState<{
    text: string
    x: number
    y: number
    targetType: string
    targetId: string
  } | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [quoteText, setQuoteText] = useState('')
  const [detectedTarget, setDetectedTarget] = useState<{ type: string; id: string }>({
    type: 'language',
    id: '',
  })
  const [commentType, setCommentType] = useState<CommentKind>('koreksi')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null)

  // Persistent open notes belonging to the current page + currently focused note
  const [pageNotes, setPageNotes] = useState<FocusedComment[]>([])
  const [focusedComment, setFocusedComment] = useState<FocusedComment | null>(null)
  const [anchorPos, setAnchorPos] = useState<{
    left: number
    top: number
    arrowLeft: number
    placement: 'bottom' | 'top'
  } | null>(null)
  const [resolving, setResolving] = useState(false)
  const [editingFocused, setEditingFocused] = useState(false)
  const [editType, setEditType] = useState<CommentKind>('koreksi')
  const [editContent, setEditContent] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [savingReply, setSavingReply] = useState(false)
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null)
  const [editReplyText, setEditReplyText] = useState('')
  const [replyMutationBusy, setReplyMutationBusy] = useState(false)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const noteCardRef = useRef<HTMLDivElement | null>(null)
  const mutatingDomRef = useRef(false)

  const showFeedback = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.msg === msg ? null : prev))
    }, 3600)
  }, [])

  const recalcAnchorPosition = useCallback((noteId?: string) => {
    const id = noteId || focusedComment?.id
    if (!id) {
      setAnchorPos(null)
      return
    }
    const rect = getMarksUnionRect(id)
    if (!rect) {
      setAnchorPos(null)
      return
    }
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cardW = Math.min(368, vw - 24)
    const cardH = noteCardRef.current?.offsetHeight || 220
    const gap = 14

    const desiredLeft = rect.left + rect.width / 2 - cardW / 2
    const left = Math.max(12, Math.min(vw - cardW - 12, desiredLeft))
    const arrowLeft = Math.max(24, Math.min(cardW - 24, rect.left + rect.width / 2 - left))

    const fitsBelow = rect.bottom + gap + cardH <= vh - 12
    const fitsAbove = rect.top - gap - cardH >= 72
    let placement: 'bottom' | 'top' = 'bottom'
    let top = rect.bottom + gap

    if (!fitsBelow && fitsAbove) {
      placement = 'top'
      top = rect.top - gap - cardH
    } else if (!fitsBelow && !fitsAbove) {
      top = Math.max(76, Math.min(vh - cardH - 12, rect.bottom + gap))
    }

    setAnchorPos({ left, top, arrowLeft, placement })
  }, [focusedComment?.id])

  const selectAndFocusNote = useCallback((note: FocusedComment) => {
    setFocusedComment(note)
    setEditingFocused(false)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('commentId', note.id)
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  // Load all open notes that have highlightedText for the current page
  const loadPageNotes = useCallback(async () => {
    if (typeof window === 'undefined') return
    try {
      const qs = new URLSearchParams({ status: 'open' })
      if (selectedLang) qs.set('lang', selectedLang)
      const res = await fetch(`/api/admin/comments?${qs.toString()}`)
      const json = await res.json()
      if (!res.ok || !json.ok) return
      const all: FocusedComment[] = json.data ?? []
      const matching = all.filter(
        (c) =>
          Boolean(c.highlightedText?.trim()) &&
          doesSourceUrlMatchCurrentPage(c.sourceUrl, pathname, activeTab),
      )
      setPageNotes(matching)
    } catch {
      // ignore
    }
  }, [pathname, activeTab, selectedLang])

  useEffect(() => {
    void loadPageNotes()
  }, [loadPageNotes])

  // Detect text highlight inside <main>
  useEffect(() => {
    const handleMouseUp = () => {
      if (composerOpen) return
      window.setTimeout(() => {
        const sel = window.getSelection()
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
          setSelectionBtn(null)
          return
        }
        const text = sel.toString().trim()
        if (text.length < 3 || text.length > 400) {
          setSelectionBtn(null)
          return
        }
        const anchorNode = sel.anchorNode
        const anchorEl =
          anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement ?? null
        if (!anchorEl) return
        if (
          !anchorEl.closest('main') ||
          anchorEl.closest('[data-awan-note-ui="true"]') ||
          anchorEl.closest('button[data-awan-note-pin="true"]') ||
          anchorEl.closest('input, textarea, select')
        ) {
          setSelectionBtn(null)
          return
        }

        const rect = sel.getRangeAt(0).getBoundingClientRect()
        if (rect.width === 0 && rect.height === 0) {
          setSelectionBtn(null)
          return
        }

        const targetHost = anchorEl.closest('[data-comment-target-type]')
        const targetType = targetHost?.getAttribute('data-comment-target-type') || 'language'
        const targetId = targetHost?.getAttribute('data-comment-target-id') || ''

        const clampedX = Math.max(80, Math.min(window.innerWidth - 100, rect.left + rect.width / 2))
        const clampedY = Math.max(76, rect.top - 10)
        setSelectionBtn({ text, x: clampedX, y: clampedY, targetType, targetId })
      }, 10)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectionBtn(null)
        setComposerOpen(false)
      }
    }

    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [composerOpen])

  // Load focused comment when ?commentId= is present in URL
  const loadFocusedCommentById = useCallback(async (commentId: string) => {
    if (!commentId) {
      setFocusedComment(null)
      setAnchorPos(null)
      return
    }
    try {
      const res = await fetch(`/api/admin/comments?id=${encodeURIComponent(commentId)}`)
      const json = await res.json()
      if (res.ok && json.ok && json.data) {
        setFocusedComment(json.data as FocusedComment)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    const onPop = () => {
      if (typeof window === 'undefined') return
      const id = new URLSearchParams(window.location.search).get('commentId')?.trim() || ''
      void loadFocusedCommentById(id)
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      clearHighlightMarks()
    }
  }, [loadFocusedCommentById])

  // Render inline marks & pins for ALL open notes on this page + focusedComment (retries while async page content loads)
  useEffect(() => {
    const notesToRender: FocusedComment[] = []
    if (focusedComment?.highlightedText?.trim()) {
      notesToRender.push(focusedComment)
    }
    for (const n of pageNotes) {
      if (!notesToRender.some((x) => x.id === n.id)) {
        notesToRender.push(n)
      }
    }

    if (notesToRender.length === 0) {
      clearHighlightMarks()
      setAnchorPos(null)
      return
    }

    let tries = 0
    const renderAll = () => {
      if (mutatingDomRef.current) return false
      mutatingDomRef.current = true
      let focusedMark: HTMLElement | null = null
      let matchedAny = false
      try {
        clearHighlightMarks()
        for (const note of notesToRender) {
          const isFocused = focusedComment?.id === note.id
          const mark = applyHighlightForNote(note, isFocused, selectAndFocusNote)
          if (mark) {
            matchedAny = true
            if (isFocused) focusedMark = mark
          }
        }
      } finally {
        mutatingDomRef.current = false
      }
      if (focusedMark) {
        if (tries === 0) {
          focusedMark.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
        window.setTimeout(() => recalcAnchorPosition(focusedComment?.id), 60)
        window.setTimeout(() => recalcAnchorPosition(focusedComment?.id), 360)
      } else if (focusedComment) {
        setAnchorPos(null)
      }
      return focusedComment ? Boolean(focusedMark) : matchedAny
    }

    let retryTimer: number | null = null
    if (!renderAll()) {
      retryTimer = window.setInterval(() => {
        tries += 1
        if (renderAll() || tries >= 12) {
          if (retryTimer !== null) {
            window.clearInterval(retryTimer)
            retryTimer = null
          }
        }
      }, 350)
    }

    // Re-apply marks & pins when async tab or sub-tab DOM updates finish inside <main>
    const mainEl = document.querySelector('main')
    let debounceTimer: number | null = null
    const observer = mainEl
      ? new MutationObserver(() => {
          if (mutatingDomRef.current) return
          if (debounceTimer !== null) window.clearTimeout(debounceTimer)
          debounceTimer = window.setTimeout(() => {
            if (!mutatingDomRef.current) {
              tries = 1 // skip redundant scrollIntoView on background DOM refreshes
              renderAll()
            }
          }, 250)
        })
      : null
    if (mainEl && observer) {
      observer.observe(mainEl, { childList: true, subtree: true })
    }

    return () => {
      if (retryTimer !== null) window.clearInterval(retryTimer)
      if (debounceTimer !== null) window.clearTimeout(debounceTimer)
      observer?.disconnect()
      mutatingDomRef.current = true
      try {
        clearHighlightMarks()
      } finally {
        mutatingDomRef.current = false
      }
    }
  }, [pageNotes, focusedComment, pathname, activeTab, selectAndFocusNote, recalcAnchorPosition])

  // Keep anchored Note Card glued to the highlighted text on scroll & resize
  useEffect(() => {
    if (!focusedComment) return
    const onUpdate = () => recalcAnchorPosition(focusedComment.id)
    window.addEventListener('scroll', onUpdate, true)
    window.addEventListener('resize', onUpdate)
    return () => {
      window.removeEventListener('scroll', onUpdate, true)
      window.removeEventListener('resize', onUpdate)
    }
  }, [focusedComment, recalcAnchorPosition])

  const openComposerFromSelection = () => {
    if (!selectionBtn) return
    setQuoteText(selectionBtn.text)
    setDetectedTarget({ type: selectionBtn.targetType, id: selectionBtn.targetId })
    setCommentType('koreksi')
    setContent('')
    setSelectionBtn(null)
    setComposerOpen(true)
    window.getSelection()?.removeAllRanges()
  }

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (content.trim().length < 3) {
      showFeedback('Isi catatan minimal 3 karakter.', true)
      return
    }
    setSubmitting(true)
    try {
      const sourceUrl = cleanCurrentSourceUrl(activeTab, selectedLang)
      const res = await fetch('/api/admin/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: selectedLang,
          targetType: detectedTarget.type || 'language',
          targetId: detectedTarget.id || '',
          commentType,
          content: content.trim(),
          highlightedText: quoteText,
          sourceUrl,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showFeedback(json.message || 'Gagal mengirim catatan.', true)
        return
      }
      setComposerOpen(false)
      setContent('')
      setQuoteText('')
      showFeedback('Catatan terpasang di teks ini & pemilik materi mendapat notifikasi.')

      // Immediately persist highlight & open the newly created note right at the text
      if (json.data?.id) {
        const detailRes = await fetch(`/api/admin/comments?id=${encodeURIComponent(json.data.id)}`)
        const detailJson = await detailRes.json().catch(() => null)
        const createdNote: FocusedComment = detailJson?.ok && detailJson.data
          ? (detailJson.data as FocusedComment)
          : (json.data as FocusedComment)
        setPageNotes((prev) => [createdNote, ...prev.filter((n) => n.id !== createdNote.id)])
        selectAndFocusNote(createdNote)
      } else {
        await loadPageNotes()
      }
    } catch {
      showFeedback('Gagal terhubung ke server.', true)
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleResolve = async () => {
    if (!focusedComment) return
    const nextStatus = focusedComment.status === 'resolved' ? 'open' : 'resolved'
    setResolving(true)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: focusedComment.id, status: nextStatus }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showFeedback(json.message || 'Gagal memperbarui status catatan.', true)
        return
      }
      const updated: FocusedComment = { ...focusedComment, status: nextStatus }
      setFocusedComment(updated)
      if (nextStatus === 'resolved') {
        setPageNotes((prev) => prev.filter((n) => n.id !== updated.id))
      } else {
        setPageNotes((prev) => [updated, ...prev.filter((n) => n.id !== updated.id)])
      }
      showFeedback(
        nextStatus === 'resolved'
          ? 'Ditandai sudah diperbaiki! Pengirim catatan otomatis mendapat notifikasi.'
          : 'Catatan dibuka kembali.',
      )
    } finally {
      setResolving(false)
    }
  }

  const startEditFocused = () => {
    if (!focusedComment) return
    setEditType(focusedComment.commentType)
    setEditContent(focusedComment.content)
    setEditingFocused(true)
  }

  const handleSaveFocusedEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!focusedComment) return
    const trimmed = editContent.trim()
    if (trimmed.length < 3) {
      showFeedback('Isi catatan minimal 3 karakter.', true)
      return
    }
    setSavingEdit(true)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: focusedComment.id,
          commentType: editType,
          content: trimmed,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showFeedback(json.message || 'Gagal memperbarui catatan.', true)
        return
      }
      const updated: FocusedComment = {
        ...focusedComment,
        commentType: editType,
        content: trimmed,
      }
      setFocusedComment(updated)
      setPageNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
      setEditingFocused(false)
      showFeedback('Catatan berhasil diperbarui.')
    } catch {
      showFeedback('Gagal terhubung ke server.', true)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleFocusedReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!focusedComment) return
    const text = replyText.trim()
    if (text.length < 3) {
      showFeedback('Balasan minimal 3 karakter.', true)
      return
    }
    setSavingReply(true)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentCommentId: focusedComment.id, content: text }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        showFeedback(json.message || 'Gagal mengirim balasan.', true)
        return
      }
      const updated = {
        ...focusedComment,
        replies: [...(focusedComment.replies ?? []), json.data],
      }
      setFocusedComment(updated)
      setPageNotes((prev) => prev.map((note) => note.id === updated.id ? updated : note))
      setReplyText('')
      showFeedback('Balasan berhasil dikirim.')
    } catch {
      showFeedback('Gagal terhubung ke server.', true)
    } finally {
      setSavingReply(false)
    }
  }

  const dismissFocusedComment = () => {
    setFocusedComment(null)
    setEditingFocused(false)
    setAnchorPos(null)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete('commentId')
      window.history.replaceState({}, '', url.toString())
    }
  }

  const handleSaveReplyEdit = async (replyId: string) => {
    if (!focusedComment) return
    const text = editReplyText.trim()
    if (text.length < 3) {
      showFeedback('Balasan minimal 3 karakter.', true)
      return
    }
    setReplyMutationBusy(true)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ replyId, content: text }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        showFeedback(json.message || 'Gagal memperbarui balasan.', true)
        return
      }
      const updated = {
        ...focusedComment,
        replies: (focusedComment.replies ?? []).map((reply) =>
          reply.id === replyId ? json.data : reply,
        ),
      }
      setFocusedComment(updated)
      setPageNotes((prev) => prev.map((note) => note.id === updated.id ? updated : note))
      setEditingReplyId(null)
      setEditReplyText('')
      showFeedback('Balasan berhasil diperbarui.')
    } catch {
      showFeedback('Gagal terhubung ke server.', true)
    } finally {
      setReplyMutationBusy(false)
    }
  }

  const handleDeleteFocusedReply = async (replyId: string) => {
    if (!focusedComment) return
    if (!window.confirm('Hapus balasan ini secara permanen?')) return
    setReplyMutationBusy(true)
    try {
      const res = await fetch(`/api/admin/comments?replyId=${encodeURIComponent(replyId)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showFeedback(json.message || 'Gagal menghapus balasan.', true)
        return
      }
      const updated = {
        ...focusedComment,
        replies: (focusedComment.replies ?? []).filter((reply) => reply.id !== replyId),
      }
      setFocusedComment(updated)
      setPageNotes((prev) => prev.map((note) => note.id === updated.id ? updated : note))
      setEditingReplyId(null)
      setEditReplyText('')
      showFeedback('Balasan berhasil dihapus.')
    } catch {
      showFeedback('Gagal terhubung ke server.', true)
    } finally {
      setReplyMutationBusy(false)
    }
  }

  return (
    <div data-awan-note-ui="true">
      <Suspense fallback={null}>
        <CommentIdWatcher onChange={loadFocusedCommentById} />
      </Suspense>

      {/* Feedback Toast */}
      {feedback && (
        <div
          role={feedback.isError ? 'alert' : 'status'}
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold shadow-lg ${
            feedback.isError ? 'bg-red-700 text-white' : 'bg-[#004441] text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Floating "+ Beri Catatan" Button above Highlighted Text */}
      {selectionBtn && !composerOpen && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={openComposerFromSelection}
          style={{ left: `${selectionBtn.x}px`, top: `${selectionBtn.y}px` }}
          className="fixed -translate-x-1/2 -translate-y-full z-[65] inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3.5 py-2 text-xs font-bold text-white shadow-[0_10px_28px_-6px_rgba(125,6,29,0.55)] hover:bg-[#9e2431] transition cursor-pointer whitespace-nowrap"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          Beri Catatan
        </button>
      )}

      {/* Quick Page Notes Indicator Pill when there are open notes on this page */}
      {!focusedComment && !composerOpen && pageNotes.length > 0 && (
        <button
          type="button"
          onClick={() => selectAndFocusNote(pageNotes[0])}
          className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 rounded-full bg-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-[0_12px_30px_-6px_rgba(180,83,9,0.5)] hover:bg-[#7d061d] transition cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{pageNotes.length} Catatan di Halaman Ini</span>
        </button>
      )}

      {/* Quick Note Composer Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-[70] bg-black/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            ref={popoverRef}
            className="w-full max-w-md rounded-3xl bg-white border border-[#f0dce0] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#251818]">Buat Catatan pada Teks</h3>
                <p className="text-[11px] text-[#584141]">
                  Catatan akan tertempel langsung di teks ini dan pemilik materi mendapat notifikasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-full p-1 text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2">
              <Quote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-amber-950 line-clamp-3">{quoteText}</p>
            </div>

            <form onSubmit={handleSubmitNote} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Kategori Catatan</label>
                <select
                  value={commentType}
                  onChange={(e) => setCommentType(e.target.value as CommentKind)}
                  className="mt-1 w-full rounded-xl bg-[#faf3f4] px-3 py-2 text-xs font-semibold text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                >
                  <option value="koreksi">Koreksi Materi / Teks</option>
                  <option value="saran">Saran Perbaikan</option>
                  <option value="kesalahan">Laporan Kesalahan</option>
                  <option value="umum">Catatan Umum</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Isi Catatan *</label>
                <textarea
                  required
                  autoFocus
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Tulis koreksi atau saran untuk bagian teks yang diblok..."
                  className="mt-1 w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setComposerOpen(false)}
                  className="rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe4e2] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Mengirim...' : 'Post Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Anchored Deep-Link Focused Note Card (?commentId=...) */}
      {focusedComment && (
        <div
          ref={noteCardRef}
          style={
            anchorPos
              ? {
                  left: `${anchorPos.left}px`,
                  top: `${anchorPos.top}px`,
                  width: 'min(368px, calc(100vw - 24px))',
                }
              : undefined
          }
          className={`fixed z-[65] rounded-3xl bg-white border-2 border-[#7d061d]/30 shadow-[0_20px_50px_-12px_rgba(74,18,25,0.34)] p-4 space-y-3 ${
            anchorPos ? '' : 'bottom-5 right-5 w-96 max-w-[92vw]'
          }`}
        >
          {anchorPos && (
            <span
              aria-hidden="true"
              style={{ left: `${anchorPos.arrowLeft - 7}px` }}
              className={`absolute w-3.5 h-3.5 rotate-45 bg-white border-[#7d061d]/30 ${
                anchorPos.placement === 'bottom'
                  ? '-top-[8px] border-l-2 border-t-2'
                  : '-bottom-[8px] border-r-2 border-b-2'
              }`}
            />
          )}
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#251818]">
                  Catatan dari {focusedComment.author.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    focusedComment.status === 'resolved'
                      ? 'bg-[#004441]/15 text-[#004441]'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {focusedComment.status === 'resolved' ? '✓ Sudah Diperbaiki' : 'Perlu Perbaikan'}
                </span>
              </div>
              <p className="text-[10px] text-[#8c7170]">{focusedComment.author.email}</p>
              <p className="text-[10px] text-[#8c7170]">
                Dibuat {new Date(focusedComment.createdAt).toLocaleString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {focusedComment.canEdit && !editingFocused && (
                <button
                  type="button"
                  onClick={startEditFocused}
                  title="Edit catatan"
                  aria-label="Edit catatan"
                  className="rounded-full p-1 text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={dismissFocusedComment}
                aria-label="Tutup kartu catatan"
                className="rounded-full p-1 text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {focusedComment.highlightedText && (
            <button
              type="button"
              onClick={() => {
                const first = document.querySelector(
                  `mark[data-awan-note-mark="true"][data-awan-note-id="${focusedComment.id}"]`,
                ) as HTMLElement | null
                first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                window.setTimeout(() => recalcAnchorPosition(focusedComment.id), 120)
              }}
              className="w-full text-left rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-medium text-amber-950 hover:bg-amber-100/70 transition cursor-pointer"
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-0.5">
                Teks yang ditandai (klik untuk fokus):
              </span>
              &ldquo;{focusedComment.highlightedText}&rdquo;
            </button>
          )}

          {editingFocused ? (
            <form onSubmit={handleSaveFocusedEdit} className="space-y-2.5">
              <select
                aria-label="Kategori catatan"
                value={editType}
                onChange={(e) => setEditType(e.target.value as CommentKind)}
                className="w-full rounded-xl bg-[#faf3f4] px-3 py-1.5 text-xs font-semibold text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
              >
                <option value="koreksi">Koreksi Materi / Teks</option>
                <option value="saran">Saran Perbaikan</option>
                <option value="kesalahan">Laporan Kesalahan</option>
                <option value="umum">Catatan Umum</option>
              </select>
              <textarea
                rows={3}
                autoFocus
                required
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Perbarui isi catatan Anda..."
                className="w-full rounded-xl bg-[#faf3f4] px-3 py-2 text-xs text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingFocused(false)}
                  className="rounded-full bg-[#fff0ef] px-3 py-1.5 text-[11px] font-semibold text-[#251818] hover:bg-[#ffe4e2] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1 rounded-full bg-[#7d061d] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  {savingEdit ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          ) : (
            <p className="text-xs text-[#251818] whitespace-pre-wrap leading-relaxed">
              {focusedComment.content}
            </p>
          )}

          {((focusedComment.replies?.length ?? 0) > 0 || focusedComment.canReply) && (
            <div className="space-y-2 border-t border-[#ead6d8] pt-2">
              {(focusedComment.replies?.length ?? 0) > 0 && (
                <div className="max-h-36 space-y-2 overflow-y-auto">
                  {focusedComment.replies?.map((reply) => (
                    <div key={reply.id} className="rounded-xl bg-[#faf7f7] px-2.5 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-bold text-[#584141]">
                          {reply.author.name} · {new Date(reply.createdAt).toLocaleString('id-ID', {
                            day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                        {reply.canEdit && editingReplyId !== reply.id && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              title="Edit balasan"
                              aria-label="Edit balasan"
                              className="rounded-full p-1 text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d]"
                              onClick={() => {
                                setEditingReplyId(reply.id)
                                setEditReplyText(reply.content)
                              }}
                            ><Pencil className="h-3 w-3" /></button>
                            {reply.canDelete && (
                              <button
                                type="button"
                                title="Hapus balasan"
                                aria-label="Hapus balasan"
                                disabled={replyMutationBusy}
                                className="rounded-full p-1 text-red-700 hover:bg-red-50 disabled:opacity-40"
                                onClick={() => void handleDeleteFocusedReply(reply.id)}
                              ><Trash2 className="h-3 w-3" /></button>
                            )}
                          </div>
                        )}
                      </div>
                      {editingReplyId === reply.id ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            maxLength={1500}
                            autoFocus
                            value={editReplyText}
                            onChange={(e) => setEditReplyText(e.target.value)}
                            className="w-full rounded-lg bg-white px-2.5 py-2 text-xs text-[#251818] outline-none focus:ring-2 focus:ring-[#7d061d]/20"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#584141] hover:bg-[#fff0ef]"
                              onClick={() => setEditingReplyId(null)}
                            >Batal</button>
                            <button
                              type="button"
                              disabled={replyMutationBusy || editReplyText.trim().length < 3}
                              className="inline-flex items-center gap-1 rounded-full bg-[#7d061d] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#9e2431] disabled:opacity-50"
                              onClick={() => void handleSaveReplyEdit(reply.id)}
                            ><Save className="h-3 w-3" />Simpan</button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-[#251818]">{reply.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {focusedComment.canReply && (
                <form onSubmit={handleFocusedReply} className="space-y-2">
                  <textarea
                    rows={2}
                    maxLength={1500}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Balas catatan ${focusedComment.author.name}...`}
                    className="w-full rounded-xl bg-[#faf3f4] px-3 py-2 text-xs text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingReply || replyText.trim().length < 3}
                      className="inline-flex items-center gap-1 rounded-full bg-[#7d061d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3 w-3" />
                      {savingReply ? 'Mengirim...' : 'Kirim Balasan'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {focusedComment.status === 'resolved' && (
            <p className="text-[11px] font-semibold text-[#004441]">
              ✓ Sudah diperbaiki{focusedComment.resolver?.name ? ` oleh ${focusedComment.resolver.name}` : ''}.
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {pageNotes.length > 1 ? (
              <div className="flex items-center gap-1.5">
                {pageNotes.map((n, idx) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectAndFocusNote(n)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                      n.id === focusedComment.id
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    #{idx + 1}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}

            {focusedComment.canResolve && (
              <button
                type="button"
                disabled={resolving}
                onClick={handleToggleResolve}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                  focusedComment.status === 'resolved'
                    ? 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    : 'bg-[#004441] text-white hover:bg-[#005e5a]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {focusedComment.status === 'resolved'
                  ? 'Buka Kembali'
                  : 'Ceklis Selesai (Sudah Diperbaiki)'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
