const SOUND_STORAGE_KEY = 'hiragana_dojo_sound_v1'

let audioCtx = null
let pendingSpeechTimer: number | null = null
let activeSpeechLocale = 'ja-JP'

export function setSpeechLocale(locale: string) {
  const next = String(locale || '').trim()
  if (next) activeSpeechLocale = next
}

export function getSoundSettings() {
  if (typeof window === 'undefined') return { enabled: true, volume: 0.7, voiceURI: '' }
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY)
    if (!raw) return { enabled: true, volume: 0.7, voiceURI: '' }
    const parsed = JSON.parse(raw)
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.7,
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
    }
  } catch {
    return { enabled: true, volume: 0.7, voiceURI: '' }
  }
}

export function saveSoundSettings(settings) {
  const normalized = {
    enabled: Boolean(settings.enabled),
    volume: Math.max(0, Math.min(1, Number(settings.volume) || 0)),
    voiceURI: typeof settings.voiceURI === 'string' ? settings.voiceURI : '',
  }
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // Ignore storage errors
  }
  return normalized
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) {
    audioCtx = new Ctx()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone(freq, startTime, duration, type = 'sine', baseVolume = 0.2) {
  const settings = getSoundSettings()
  if (!settings.enabled || settings.volume <= 0) return

  const ctx = getAudioContext()
  if (!ctx) return

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const finalVolume = Math.max(0.01, baseVolume * settings.volume)

  osc.type = type
  osc.frequency.setValueAtTime(freq, startTime)

  gain.gain.setValueAtTime(0.001, startTime)
  gain.gain.exponentialRampToValueAtTime(finalVolume, startTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(startTime)
  osc.stop(startTime + duration + 0.02)
}

export function playCorrectSound() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  // Ascending bright chime (C5 -> E5 -> G5)
  playTone(523.25, now, 0.16, 'triangle', 0.24)
  playTone(659.25, now + 0.1, 0.16, 'triangle', 0.24)
  playTone(783.99, now + 0.2, 0.28, 'sine', 0.26)
}

export function playWrongSound() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  // Gentle descending buzzer (A3 -> E3)
  playTone(220, now, 0.18, 'sawtooth', 0.14)
  playTone(164.81, now + 0.16, 0.26, 'sawtooth', 0.14)
}

export function playSlashSound(isFever = false) {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  // Crisp sword slash + taiko hit
  playTone(isFever ? 980 : 740, now, 0.06, 'triangle', 0.22)
  playTone(isFever ? 1320 : 1046.5, now + 0.04, 0.1, 'sine', 0.24)
  if (isFever) {
    playTone(1567.98, now + 0.08, 0.14, 'triangle', 0.2)
  }
}

export function playChestSound() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  // Variable reward fanfare (C5 -> E5 -> G5 -> C6)
  playTone(523.25, now, 0.12, 'triangle', 0.22)
  playTone(659.25, now + 0.09, 0.12, 'triangle', 0.22)
  playTone(783.99, now + 0.18, 0.14, 'triangle', 0.24)
  playTone(1046.5, now + 0.28, 0.34, 'sine', 0.28)
}

export function getJapaneseVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const prefix = activeSpeechLocale.split('-')[0].toLowerCase()
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith(prefix))
}

export function subscribeVoicesChanged(callback) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return () => {}
  const handler = () => callback(getJapaneseVoices())
  window.speechSynthesis.addEventListener('voiceschanged', handler)
  return () => window.speechSynthesis.removeEventListener('voiceschanged', handler)
}

export function speakJapanese(text, rate = 0.85) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const settings = getSoundSettings()
  if (!settings.enabled || settings.volume <= 0 || !text) return

  window.speechSynthesis.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = activeSpeechLocale
  utterance.rate = rate
  utterance.volume = settings.volume

  const voices = getJapaneseVoices()
  const chosenVoice =
    voices.find((v) => v.voiceURI === settings.voiceURI) || voices[0]
  if (chosenVoice) {
    utterance.voice = chosenVoice
  }

  window.speechSynthesis.speak(utterance)
}

/**
 * Plays the correct/wrong sound effect first, then speaks the Japanese reading
 * so learners always hear the pronunciation whether right or wrong.
 */
export function playFeedbackWithSpeech(isCorrect: boolean, text?: string | null, delayMs = 380) {
  if (isCorrect) {
    playCorrectSound()
  } else {
    playWrongSound()
  }

  if (typeof window === 'undefined' || !text) return
  if (pendingSpeechTimer !== null) {
    window.clearTimeout(pendingSpeechTimer)
  }
  pendingSpeechTimer = window.setTimeout(() => {
    pendingSpeechTimer = null
    speakJapanese(text)
  }, delayMs)
}
