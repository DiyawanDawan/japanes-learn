import { Check, ChevronDown, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  getJapaneseVoices,
  getSoundSettings,
  playCorrectSound,
  playWrongSound,
  saveSoundSettings,
  speakJapanese,
  subscribeVoicesChanged,
} from '../utils/sound'

function SoundControl() {
  const [settings, setSettings] = useState(() => getSoundSettings())
  const [jpVoices, setJpVoices] = useState(() => getJapaneseVoices())
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    return subscribeVoicesChanged((voices) => {
      setJpVoices(voices)
    })
  }, [])

  const handleToggleEnabled = () => {
    const updated = saveSoundSettings({
      ...settings,
      enabled: !settings.enabled,
    })
    setSettings(updated)
    if (updated.enabled) {
      playCorrectSound()
    }
  }

  const handleVolumeChange = (e) => {
    const volume = Number(e.target.value) / 100
    const updated = saveSoundSettings({
      ...settings,
      enabled: volume > 0 ? true : settings.enabled,
      volume,
    })
    setSettings(updated)
  }

  const handleVoiceChange = (e) => {
    const updated = saveSoundSettings({
      ...settings,
      voiceURI: e.target.value,
    })
    setSettings(updated)
  }

  return (
    <div className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleToggleEnabled}
        className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
          settings.enabled
            ? 'bg-[#b83b4a] text-white hover:bg-[#9c2d3b]'
            : 'bg-[#f2d6dc] text-[#6f4e56] hover:bg-[#e8c2ca]'
        }`}
      >
        {settings.enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{settings.enabled ? 'Aktif' : 'Mati'}</span>
      </button>

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] text-[11px] sm:text-xs font-semibold transition cursor-pointer"
      >
        <span>Suara</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 z-40 w-[min(20rem,calc(100vw-1.5rem))] bg-[#fffafb] rounded-2xl p-4 shadow-[0_18px_45px_-10px_rgba(158,36,49,0.25)] space-y-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2b171b]">
            <span>Volume Efek &amp; Suara</span>
            <span className="text-[#9e2431]">{Math.round(settings.volume * 100)}%</span>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(settings.volume * 100)}
            onChange={handleVolumeChange}
            className="w-full accent-[#c83e37] cursor-pointer"
          />

          {/* Free Browser Japanese Voice Selector */}
          <div className="space-y-1.5">
            <label htmlFor="jp-voice-select" className="block text-xs font-semibold text-[#2b171b]">
              Suara Jepang (Gratis Bawaan Browser)
            </label>
            {jpVoices.length > 0 ? (
              <select
                id="jp-voice-select"
                value={settings.voiceURI || jpVoices[0].voiceURI}
                onChange={handleVoiceChange}
                className="w-full px-3 py-2 rounded-xl bg-[#f9eaed] text-xs text-[#2b171b] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30 cursor-pointer"
              >
                {jpVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-[11px] text-[#6f4e56] bg-[#f9eaed] rounded-xl p-2.5 leading-relaxed">
                Voice <code className="font-mono">ja-JP</code> belum terdeteksi di browser ini. Coba buka di Microsoft Edge atau pasang bahasa Jepang di OS.
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!settings.enabled}
              onClick={playCorrectSound}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#b83b4a]/15 hover:bg-[#b83b4a]/25 disabled:opacity-40 text-xs font-semibold text-[#b83b4a] transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Tes Benar</span>
            </button>
            <button
              type="button"
              disabled={!settings.enabled}
              onClick={playWrongSound}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#c83e37]/15 hover:bg-[#c83e37]/25 disabled:opacity-40 text-xs font-semibold text-[#c83e37] transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Tes Salah</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!settings.enabled}
            onClick={() => speakJapanese('あいうえお')}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] disabled:opacity-40 text-xs font-semibold text-white transition cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Tes Suara Jepang (あいうえお)</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default SoundControl
