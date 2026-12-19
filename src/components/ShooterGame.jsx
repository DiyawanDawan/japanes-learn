import { ArrowLeft, Crosshair, Heart, Play, RotateCcw, ShieldAlert, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HIRAGANA_CHARS, shuffleArray } from '../data/hiraganaData'
import { playCorrectSound, playWrongSound, speakJapanese } from '../utils/sound'

const GROUP_FILTERS = [
  { id: 'Semua', label: 'Semua' },
  { id: 'Vokal', label: 'Vokal' },
  { id: 'K', label: 'K' },
  { id: 'S', label: 'S' },
  { id: 'T', label: 'T' },
  { id: 'N', label: 'N' },
  { id: 'R-W', label: 'R & W' },
]

const LANES = [14, 38, 62, 86]

function getPool(filterId) {
  if (filterId === 'Semua') return HIRAGANA_CHARS
  if (filterId === 'R-W') {
    return HIRAGANA_CHARS.filter((c) => ['R', 'W', 'N-'].includes(c.group))
  }
  return HIRAGANA_CHARS.filter((c) => c.group === filterId)
}

function ShooterGame({ onRecordMistake, onClearMistake, onAddScore, onBackHome }) {
  const [groupFilter, setGroupFilter] = useState('Semua')
  const [gameState, setGameState] = useState('ready') // 'ready' | 'playing' | 'gameover'
  const [targets, setTargets] = useState([])
  const [selectedWeapon, setSelectedWeapon] = useState(null)
  const [lives, setLives] = useState(3)
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [combo, setCombo] = useState(0)
  const [typedBuffer, setTypedBuffer] = useState('')
  const [laserShot, setLaserShot] = useState(null)
  const [hitBurst, setHitBurst] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)

  const nextIdRef = useRef(1)
  const targetsRef = useRef([])
  const livesRef = useRef(3)
  const scoreRef = useRef(0)

  const pool = useMemo(() => getPool(groupFilter), [groupFilter])

  const spawnTarget = useCallback(
    (currentTargets) => {
      const usedLanes = new Set(currentTargets.filter((t) => t.y < 30).map((t) => t.lane))
      const availableLanes = [0, 1, 2, 3].filter((l) => !usedLanes.has(l))
      const lane =
        availableLanes.length > 0
          ? availableLanes[Math.floor(Math.random() * availableLanes.length)]
          : Math.floor(Math.random() * 4)

      const charObj = pool[Math.floor(Math.random() * pool.length)]
      const id = nextIdRef.current
      nextIdRef.current += 1

      return {
        id,
        char: charObj.char,
        romaji: charObj.romaji,
        lane,
        x: LANES[lane],
        y: 4,
        speed: 0.42 + Math.min(0.45, scoreRef.current / 3500),
      }
    },
    [pool],
  )

  const startGame = () => {
    const initialFirst = spawnTarget([])
    const initialSecond = spawnTarget([initialFirst])
    const starter = [initialFirst, initialSecond]

    targetsRef.current = starter
    livesRef.current = 3
    scoreRef.current = 0

    setTargets(starter)
    setLives(3)
    setScore(0)
    setHits(0)
    setCombo(0)
    setTypedBuffer('')
    setSelectedWeapon(initialFirst.romaji)
    setLaserShot(null)
    setHitBurst(null)
    setStatusMessage({
      isError: false,
      text: 'Pilih mimis (cara baca) yang cocok lalu klik huruf yang turun!',
    })
    setGameState('playing')
  }

  // Main animation & falling loop
  useEffect(() => {
    if (gameState !== 'playing') return undefined

    const tick = window.setInterval(() => {
      let updated = targetsRef.current.map((t) => ({
        ...t,
        y: t.y + t.speed,
      }))

      const escaped = updated.filter((t) => t.y >= 88)
      if (escaped.length > 0) {
        updated = updated.filter((t) => t.y < 88)
        playWrongSound()
        escaped.forEach((e) => onRecordMistake(e.char))

        const nextLives = Math.max(0, livesRef.current - escaped.length)
        livesRef.current = nextLives
        setLives(nextLives)
        setCombo(0)
        setStatusMessage({
          isError: true,
          text: `Terlewat! "${escaped[0].char}" adalah "${escaped[0].romaji}"`,
        })

        if (nextLives <= 0) {
          targetsRef.current = []
          setTargets([])
          setGameState('gameover')
          return
        }
      }

      // Keep 2-4 targets active on screen
      const desiredCount = Math.min(4, 2 + Math.floor(scoreRef.current / 600))
      if (updated.length < desiredCount && (updated.length === 0 || Math.random() < 0.06)) {
        updated = [...updated, spawnTarget(updated)]
      }

      targetsRef.current = updated
      setTargets(updated)
    }, 50)

    return () => window.clearInterval(tick)
  }, [gameState, onRecordMistake, spawnTarget])

  // Build weapon ammo rack: always include active targets' romaji + distractors up to 6
  const weaponAmmo = useMemo(() => {
    const activeRomajis = Array.from(new Set(targets.map((t) => t.romaji)))
    const extras = shuffleArray(
      pool.map((c) => c.romaji).filter((r) => !activeRomajis.includes(r)),
    )
    const combined = [...activeRomajis, ...extras].slice(0, 6)
    return combined.sort()
  }, [pool, targets])

  const fireAtTarget = useCallback(
    (target, weaponRomaji) => {
      if (gameState !== 'playing') return
      if (!weaponRomaji) {
        setStatusMessage({
          isError: true,
          text: 'Pilih mimis (weapon) di bawah terlebih dahulu!',
        })
        return
      }

      const shotId = Date.now() + Math.random()
      const isMatch = weaponRomaji === target.romaji

      setLaserShot({
        id: shotId,
        targetX: target.x,
        targetY: target.y,
        romaji: weaponRomaji,
        isMatch,
      })
      window.setTimeout(() => {
        setLaserShot((prev) => (prev?.id === shotId ? null : prev))
      }, 240)

      if (isMatch) {
        playCorrectSound()
        speakJapanese(target.char)
        onClearMistake(target.char)

        const nextCombo = combo + 1
        const earned = 100 + nextCombo * 15
        scoreRef.current += earned
        setScore(scoreRef.current)
        onAddScore(earned)
        setHits((h) => h + 1)
        setCombo(nextCombo)

        setHitBurst({
          id: shotId,
          x: target.x,
          y: target.y,
          char: target.char,
          romaji: target.romaji.toUpperCase(),
        })
        window.setTimeout(() => {
          setHitBurst((prev) => (prev?.id === shotId ? null : prev))
        }, 600)

        const remaining = targetsRef.current.filter((t) => t.id !== target.id)
        targetsRef.current = remaining
        setTargets(remaining)
        setStatusMessage({
          isError: false,
          text: `Tepat! "${target.char}" (${target.romaji}) +${earned} poin`,
        })
      } else {
        playWrongSound()
        onRecordMistake(target.char)
        setCombo(0)

        const nextLives = Math.max(0, livesRef.current - 1)
        livesRef.current = nextLives
        setLives(nextLives)
        setStatusMessage({
          isError: true,
          text: `Mimis "${weaponRomaji}" salah untuk "${target.char}"! Harusnya "${target.romaji}".`,
        })

        if (nextLives <= 0) {
          targetsRef.current = []
          setTargets([])
          setGameState('gameover')
        }
      }
    },
    [combo, gameState, onAddScore, onClearMistake, onRecordMistake],
  )

  // Keyboard shortcut: typing romaji auto-equips matching ammo and shoots the lowest matching target
  useEffect(() => {
    if (gameState !== 'playing') return undefined

    const handleKeyDown = (e) => {
      if (e.key === 'Backspace') {
        setTypedBuffer((prev) => prev.slice(0, -1))
        return
      }
      if (!/^[a-zA-Z]$/.test(e.key)) return

      const nextBuf = (typedBuffer + e.key.toLowerCase()).slice(-3)
      setTypedBuffer(nextBuf)

      // Check if buffer matches any active target romaji (preferring lowest target on screen)
      const matchingTargets = targetsRef.current
        .filter((t) => t.romaji === nextBuf || t.romaji === e.key.toLowerCase())
        .sort((a, b) => b.y - a.y)

      if (matchingTargets.length > 0) {
        const chosen = matchingTargets[0]
        setSelectedWeapon(chosen.romaji)
        setTypedBuffer('')
        fireAtTarget(chosen, chosen.romaji)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [fireAtTarget, gameState, typedBuffer])

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-5">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-xs sm:text-sm font-semibold text-[#1f2430] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
          <span className="hidden sm:inline">ke Dojo</span>
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fffdf8] shadow-sm">
            {[1, 2, 3].map((n) => (
              <Heart
                key={n}
                className={`w-4 h-4 ${
                  n <= lives ? 'text-[#c83e37] fill-[#c83e37]' : 'text-[#d5ccb9]'
                }`}
              />
            ))}
          </div>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#1d3557] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      {/* Group Filter (only when ready or gameover) */}
      {gameState !== 'playing' && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {GROUP_FILTERS.map((grp) => (
            <button
              key={grp.id}
              type="button"
              onClick={() => setGroupFilter(grp.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                groupFilter === grp.id
                  ? 'bg-[#c83e37] text-white shadow-sm'
                  : 'bg-[#fffdf8] text-[#5d6473] hover:bg-[#e9e1d2]'
              }`}
            >
              {grp.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Arena Card */}
      <div className="bg-[#fffdf8] rounded-3xl p-4 sm:p-6 shadow-[0_20px_50px_-15px_rgba(29,53,87,0.18)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
              射撃道場 • Tembak Hiragana
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#1f2430]">
              Pilih Mimis Sesuai Huruf yang Turun
            </h2>
          </div>
          {gameState === 'playing' && (
            <span className="px-3 py-1 rounded-full bg-[#3f6a4f]/15 text-[#3f6a4f] text-xs font-bold">
              Combo ×{combo}
            </span>
          )}
        </div>

        {/* Night Dojo Sky Arena */}
        <div className="relative w-full h-80 sm:h-96 rounded-3xl bg-[#1d3557] overflow-hidden select-none shadow-[inset_0_4px_24px_rgba(0,0,0,0.3)]">
          {/* Decorative moon */}
          <div
            aria-hidden="true"
            className="absolute right-6 top-6 w-16 h-16 rounded-full bg-[#f6f1e7]/10 pointer-events-none"
          />

          {/* Ready State */}
          {gameState === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#c83e37] flex items-center justify-center shadow-lg">
                <Crosshair className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h3 className="text-xl font-bold">Siap Menembak Huruf?</h3>
                <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
                  Misalnya huruf <strong className="font-jp-serif text-base text-white">り</strong> dan{' '}
                  <strong className="font-jp-serif text-base text-white">う</strong> turun dari atas: pilih mimis{' '}
                  <strong className="text-[#e79ca8]">ri</strong> lalu klik <strong className="font-jp-serif text-white">り</strong>, atau pilih{' '}
                  <strong className="text-[#e79ca8]">u</strong> lalu klik <strong className="font-jp-serif text-white">う</strong>!
                </p>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Mulai Tembak</span>
              </button>
            </div>
          )}

          {/* Game Over State */}
          {gameState === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4 bg-[#14253d]/90">
              <div className="w-16 h-16 rounded-2xl bg-[#c83e37] flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-bold">Permainan Selesai!</h3>
                <p className="text-sm text-[#cbd5e1]">
                  Skor: <strong className="text-white">{score}</strong> • Huruf Tertembak:{' '}
                  <strong className="text-[#e79ca8]">{hits}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Main Lagi</span>
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="px-6 py-2.5 rounded-xl bg-[#fffdf8] hover:bg-[#f6f1e7] text-[#1d3557] font-semibold text-sm transition cursor-pointer"
                >
                  Kembali ke Dojo
                </button>
              </div>
            </div>
          )}

          {/* Falling Hiragana Targets */}
          {gameState === 'playing' &&
            targets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => fireAtTarget(t, selectedWeapon)}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#fffdf8] hover:bg-[#f6f1e7] text-[#1d3557] shadow-[0_10px_24px_rgba(0,0,0,0.28)] flex flex-col items-center justify-center transition-transform active:scale-95 cursor-crosshair"
              >
                <span className="font-jp-serif text-2xl sm:text-3xl font-bold leading-none">
                  {t.char}
                </span>
              </button>
            ))}

          {/* Laser / Projectile Visual */}
          {laserShot && (
            <div
              style={{ left: `${laserShot.targetX}%`, top: `${laserShot.targetY}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-xs font-extrabold shadow-lg pointer-events-none ${
                laserShot.isMatch ? 'bg-[#3f6a4f] text-white' : 'bg-[#c83e37] text-white'
              }`}
            >
              {laserShot.romaji}
            </div>
          )}

          {/* Hit Burst */}
          {hitBurst && (
            <div
              style={{ left: `${hitBurst.x}%`, top: `${hitBurst.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none animate-pop-shrink-fade"
            >
              <span className="font-jp-serif text-3xl font-black text-[#fffdf8]">
                {hitBurst.char}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#3f6a4f] text-white text-xs font-bold">
                {hitBurst.romaji}
              </span>
            </div>
          )}

          {/* Bottom Cannon / Weapon Launcher */}
          {gameState === 'playing' && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#c83e37] text-white text-xs font-bold shadow-lg pointer-events-none">
              <Zap className="w-3.5 h-3.5" />
              <span>Mimis Aktif: {selectedWeapon ? selectedWeapon.toUpperCase() : '—'}</span>
            </div>
          )}
        </div>

        {/* Weapon / Mimis Selector Rack */}
        {gameState === 'playing' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#5d6473]">
              <span className="font-semibold">
                Pilih Mimis (Weapon) lalu klik huruf di atas:
              </span>
              {typedBuffer && (
                <span className="font-mono font-bold text-[#1d3557]">
                  Ketik: {typedBuffer}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {weaponAmmo.map((romaji) => {
                const isSelected = selectedWeapon === romaji
                return (
                  <button
                    key={romaji}
                    type="button"
                    onClick={() => setSelectedWeapon(romaji)}
                    className={`py-2.5 px-3 rounded-xl font-bold text-sm tracking-wide transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#c83e37] text-white shadow-md scale-[1.03]'
                        : 'bg-[#f6f1e7] hover:bg-[#e9e1d2] text-[#1d3557]'
                    }`}
                  >
                    {romaji}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Status Message */}
        {statusMessage && (
          <div
            className={`rounded-2xl px-4 py-2.5 text-center text-xs sm:text-sm font-semibold ${
              statusMessage.isError
                ? 'bg-[#c83e37]/15 text-[#c83e37]'
                : 'bg-[#3f6a4f]/15 text-[#3f6a4f]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>
    </div>
  )
}

export default ShooterGame
