import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Maximize2,
  Minimize2,
  Plane,
  Play,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react'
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

const SPEED_MODES = [
  { id: 'slow', label: 'Santai', baseSpeed: 0.12, maxBonus: 0.1 },
  { id: 'normal', label: 'Normal', baseSpeed: 0.2, maxBonus: 0.16 },
  { id: 'fast', label: 'Cepat', baseSpeed: 0.3, maxBonus: 0.22 },
]

const STARS = [
  { top: '8%', left: '12%', size: 'w-1 h-1' },
  { top: '16%', left: '46%', size: 'w-1.5 h-1.5' },
  { top: '12%', left: '78%', size: 'w-1 h-1' },
  { top: '30%', left: '26%', size: 'w-1 h-1' },
  { top: '40%', left: '68%', size: 'w-1.5 h-1.5' },
  { top: '56%', left: '15%', size: 'w-1.5 h-1.5' },
  { top: '64%', left: '84%', size: 'w-1 h-1' },
  { top: '26%', left: '90%', size: 'w-1 h-1' },
  { top: '48%', left: '42%', size: 'w-1 h-1' },
  { top: '72%', left: '58%', size: 'w-1 h-1' },
]

function getPool(filterId) {
  if (filterId === 'Semua') return HIRAGANA_CHARS
  if (filterId === 'R-W') {
    return HIRAGANA_CHARS.filter((c) => ['R', 'W', 'N-'].includes(c.group))
  }
  return HIRAGANA_CHARS.filter((c) => c.group === filterId)
}

function buildAmmoRack(activeEnemies, pool, previousRack = []) {
  const activeRomajis = Array.from(new Set(activeEnemies.map((e) => e.romaji)))
  const keptExtras = previousRack.filter(
    (r) => !activeRomajis.includes(r) && pool.some((c) => c.romaji === r),
  )
  const freshExtras = shuffleArray(
    pool
      .map((c) => c.romaji)
      .filter((r) => !activeRomajis.includes(r) && !keptExtras.includes(r)),
  )
  const combined = [...activeRomajis, ...keptExtras, ...freshExtras].slice(0, 8)
  return combined.sort()
}

function ShooterGame({
  onCompleteSection,
  onRecordMistake,
  onClearMistake,
  onAddScore,
  onBackHome,
}) {
  const rootRef = useRef(null)
  const arenaRef = useRef(null)
  const isDraggingJetRef = useRef(false)

  const [isFullscreen, setIsFullscreen] = useState(false)
  const [groupFilter, setGroupFilter] = useState('Semua')
  const [speedMode, setSpeedMode] = useState('slow')
  const [gameState, setGameState] = useState('ready') // 'ready' | 'playing' | 'gameover'
  const [enemies, setEnemies] = useState([])
  const [missiles, setMissiles] = useState([])
  const [ammoRack, setAmmoRack] = useState([])
  const [selectedWeapon, setSelectedWeapon] = useState(null)
  const [jetPos, setJetPos] = useState({ x: 50, y: 84 })
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [combo, setCombo] = useState(0)
  const [wave, setWave] = useState(1)
  const [typedBuffer, setTypedBuffer] = useState('')
  const [hitBursts, setHitBursts] = useState([])
  const [statusMessage, setStatusMessage] = useState(null)

  const nextIdRef = useRef(1)
  const enemiesRef = useRef([])
  const missilesRef = useRef([])
  const ammoRackRef = useRef([])
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const hitsRef = useRef(0)
  const jetPosRef = useRef({ x: 50, y: 84 })
  const keysPressedRef = useRef({ left: false, right: false, up: false, down: false })

  const pool = useMemo(() => getPool(groupFilter), [groupFilter])
  const activeSpeed = useMemo(
    () => SPEED_MODES.find((m) => m.id === speedMode) ?? SPEED_MODES[0],
    [speedMode],
  )

  const spawnEnemy = useCallback(
    (currentEnemies, forcedBaseX = null) => {
      const charObj = pool[Math.floor(Math.random() * pool.length)]
      const id = nextIdRef.current
      nextIdRef.current += 1

      // Pick a spread-out X position between 12% and 88%
      const baseX =
        forcedBaseX !== null
          ? forcedBaseX
          : 12 + Math.floor(Math.random() * 76)

      // Avoid overlapping closely at the top
      const tooClose = currentEnemies.some((e) => e.y < 24 && Math.abs(e.x - baseX) < 15)
      const safeBaseX = tooClose ? ((baseX + 36) % 72) + 14 : baseX

      return {
        id,
        char: charObj.char,
        romaji: charObj.romaji,
        baseX: safeBaseX,
        x: safeBaseX,
        y: 6 + Math.random() * 6,
        sway: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        speed: activeSpeed.baseSpeed + Math.min(activeSpeed.maxBonus, scoreRef.current / 6000),
      }
    },
    [activeSpeed.baseSpeed, activeSpeed.maxBonus, pool],
  )

  const syncAmmoRack = useCallback(
    (nextEnemies) => {
      const nextRack = buildAmmoRack(nextEnemies, pool, ammoRackRef.current)
      ammoRackRef.current = nextRack
      setAmmoRack(nextRack)
    },
    [pool],
  )

  const startGame = () => {
    // Spawn an opening attacking squadron of 4 enemies
    const starter = []
      ;[18, 40, 62, 82].forEach((bx) => {
        starter.push(spawnEnemy(starter, bx))
      })

    enemiesRef.current = starter
    missilesRef.current = []
    ammoRackRef.current = []
    scoreRef.current = 0
    comboRef.current = 0
    hitsRef.current = 0
    jetPosRef.current = { x: 50, y: 84 }

    setEnemies(starter)
    setMissiles([])
    syncAmmoRack(starter)
    setJetPos({ x: 50, y: 84 })
    setScore(0)
    setHits(0)
    setCombo(0)
    setWave(1)
    setTypedBuffer('')
    setSelectedWeapon(starter[0].romaji)
    setHitBursts([])
    setStatusMessage({
      isError: false,
      text: 'Geser pesawat maju/mundur/kiri/kanan! Hindari tabrakan dengan huruf musuh!',
    })
    setGameState('playing')
  }

  const launchMissile = useCallback(
    (fromPos, weaponRomaji) => {
      if (gameState !== 'playing') return
      if (!weaponRomaji) {
        setStatusMessage({
          isError: true,
          text: 'Pilih mimis (weapon) terlebih dahulu!',
        })
        return
      }
      const id = nextIdRef.current
      nextIdRef.current += 1
      const newMissile = {
        id,
        x: fromPos.x,
        y: Math.max(4, fromPos.y - 5),
        romaji: weaponRomaji,
      }
      const nextMissiles = [...missilesRef.current, newMissile]
      missilesRef.current = nextMissiles
      setMissiles(nextMissiles)
    },
    [gameState],
  )

  // Main Galaxy Game Loop: smooth jet glide, attacking enemies, flying missiles, collision check
  useEffect(() => {
    if (gameState !== 'playing') return undefined

    const tick = window.setInterval(() => {
      // 1. Smooth 2D keyboard steering for the jet (left, right, up, down)
      const k = keysPressedRef.current
      if (k.left || k.right || k.up || k.down) {
        const nextX = Math.max(
          8,
          Math.min(92, jetPosRef.current.x + (k.right ? 2.4 : 0) - (k.left ? 2.4 : 0)),
        )
        const nextY = Math.max(
          16,
          Math.min(90, jetPosRef.current.y + (k.down ? 2.2 : 0) - (k.up ? 2.2 : 0)),
        )
        jetPosRef.current = { x: nextX, y: nextY }
        setJetPos(jetPosRef.current)
      }

      // 2. Move attacking enemy squadron downward with sine-wave weave
      let nextEnemies = enemiesRef.current.map((e) => {
        const nextY = e.y + e.speed
        const weaveX = Math.max(
          10,
          Math.min(90, e.baseX + Math.sin(nextY * 0.09 + e.phase) * e.sway),
        )
        return { ...e, y: nextY, x: weaveX }
      })

      // 3. Move upward missiles
      let nextMissiles = missilesRef.current
        .map((m) => ({ ...m, y: m.y - 3.4 }))
        .filter((m) => m.y > 0)

      let enemyListChanged = false
      const destroyedEnemyIds = new Set()
      const consumedMissileIds = new Set()

      // 4. Collision detection between missiles and enemies
      nextMissiles.forEach((m) => {
        if (consumedMissileIds.has(m.id)) return
        const hitTarget = nextEnemies.find(
          (e) =>
            !destroyedEnemyIds.has(e.id) &&
            Math.abs(m.x - e.x) < 10.5 &&
            Math.abs(m.y - e.y) < 9.5,
        )
        if (!hitTarget) return

        consumedMissileIds.add(m.id)

        if (m.romaji === hitTarget.romaji) {
          destroyedEnemyIds.add(hitTarget.id)
          enemyListChanged = true
          playCorrectSound()
          speakJapanese(hitTarget.char)
          onClearMistake(hitTarget.char)

          comboRef.current += 1
          const earned = 100 + comboRef.current * 15
          scoreRef.current += earned
          hitsRef.current += 1

          setCombo(comboRef.current)
          setScore(scoreRef.current)
          setHits(hitsRef.current)
          setWave(1 + Math.floor(hitsRef.current / 6))
          onAddScore(earned)
          if (hitsRef.current >= 5) {
            onCompleteSection?.()
          }

          const burstId = Date.now() + Math.random()
          setHitBursts((prev) => [
            ...prev,
            {
              id: burstId,
              x: hitTarget.x,
              y: hitTarget.y,
              char: hitTarget.char,
              romaji: hitTarget.romaji.toUpperCase(),
            },
          ])
          window.setTimeout(() => {
            setHitBursts((prev) => prev.filter((b) => b.id !== burstId))
          }, 650)

          setStatusMessage({
            isError: false,
            text: `Tepat! "${hitTarget.char}" (${hitTarget.romaji}) hancur +${earned} poin`,
          })
        } else {
          playWrongSound()
          onRecordMistake(hitTarget.char)
          comboRef.current = 0
          setCombo(0)
          setStatusMessage({
            isError: true,
            text: `Mimis "${m.romaji}" memantul dari "${hitTarget.char}"! Pakai "${hitTarget.romaji}".`,
          })
        }
      })

      if (destroyedEnemyIds.size > 0) {
        nextEnemies = nextEnemies.filter((e) => !destroyedEnemyIds.has(e.id))
      }
      if (consumedMissileIds.size > 0) {
        nextMissiles = nextMissiles.filter((m) => !consumedMissileIds.has(m.id))
      }

      // 5. Direct collision between player's jet and any enemy ship -> Instant Game Over!
      const collidedEnemy = nextEnemies.find(
        (e) =>
          Math.abs(e.x - jetPosRef.current.x) < 8.5 &&
          Math.abs(e.y - jetPosRef.current.y) < 8.5,
      )
      if (collidedEnemy) {
        playWrongSound()
        onRecordMistake(collidedEnemy.char)
        enemiesRef.current = []
        missilesRef.current = []
        setEnemies([])
        setMissiles([])
        setStatusMessage({
          isError: true,
          text: `Pesawat tertabrak huruf "${collidedEnemy.char}" (${collidedEnemy.romaji})! Kamu kalah!`,
        })
        setGameState('gameover')
        return
      }

      // 6. Remove enemies that passed below the screen (no life penalty; only collision loses)
      const passedBottom = nextEnemies.some((e) => e.y >= 95)
      if (passedBottom) {
        nextEnemies = nextEnemies.filter((e) => e.y < 95)
        enemyListChanged = true
      }

      // 6. Spawn attacking waves (4 to 6 enemies simultaneously)
      const desiredCount = Math.min(6, 4 + Math.floor(hitsRef.current / 8))
      if (nextEnemies.length < desiredCount && (nextEnemies.length < 2 || Math.random() < 0.05)) {
        nextEnemies = [...nextEnemies, spawnEnemy(nextEnemies)]
        enemyListChanged = true
      }

      enemiesRef.current = nextEnemies
      missilesRef.current = nextMissiles
      setEnemies(nextEnemies)
      setMissiles(nextMissiles)

      if (enemyListChanged) {
        syncAmmoRack(nextEnemies)
      }
    }, 45)

    return () => window.clearInterval(tick)
  }, [gameState, onAddScore, onClearMistake, onCompleteSection, onRecordMistake, spawnEnemy, syncAmmoRack])

  // Keyboard controls:
  // - Arrow keys: steer jet in 2D
  // - Space / Enter: fire equipped mimis
  // - 1..8: instant equip mimis slot 1..8 (works even when all mimis share the same group like K)
  // - Letters (e.g. w -> wa, s -> se/su, k+i -> ki): smart equip/cycle without tiring typing
  useEffect(() => {
    if (gameState !== 'playing') return undefined

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        keysPressedRef.current.left = true
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        keysPressedRef.current.right = true
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        keysPressedRef.current.up = true
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        keysPressedRef.current.down = true
        return
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        launchMissile(jetPosRef.current, selectedWeapon)
        return
      }
      if (/^[1-8]$/.test(e.key)) {
        const idx = Number(e.key) - 1
        const rack = ammoRackRef.current
        if (rack[idx]) {
          setSelectedWeapon(rack[idx])
          setTypedBuffer('')
        }
        return
      }
      if (e.key === 'Backspace') {
        setTypedBuffer((prev) => prev.slice(0, -1))
        return
      }
      if (!/^[a-zA-Z]$/.test(e.key)) return

      const keyChar = e.key.toLowerCase()
      const rack = ammoRackRef.current
      const nextBuf = (typedBuffer + keyChar).slice(-3)

      // 1. Exact 2-3 char match in current ammo rack (e.g. "su", "ki", "tsu")
      const exactMulti = rack.find((r) => r === nextBuf)
      if (exactMulti) {
        setSelectedWeapon(exactMulti)
        setTypedBuffer('')
        return
      }

      // 2. Single-key match or cycle among mimis starting with keyChar (e.g. w -> wa, s -> se/su)
      const prefixMatches = rack.filter((r) => r.startsWith(keyChar))
      if (prefixMatches.length === 1) {
        setSelectedWeapon(prefixMatches[0])
        setTypedBuffer('')
        return
      }

      if (prefixMatches.length > 1) {
        const currentIdx = prefixMatches.indexOf(selectedWeapon)
        const nextMatch =
          currentIdx !== -1
            ? prefixMatches[(currentIdx + 1) % prefixMatches.length]
            : prefixMatches[0]
        setSelectedWeapon(nextMatch)
        setTypedBuffer(keyChar)
        return
      }

      setTypedBuffer(nextBuf)
    }

    const handleKeyUp = (e) => {
      if (e.key === 'ArrowLeft') keysPressedRef.current.left = false
      if (e.key === 'ArrowRight') keysPressedRef.current.right = false
      if (e.key === 'ArrowUp') keysPressedRef.current.up = false
      if (e.key === 'ArrowDown') keysPressedRef.current.down = false
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [gameState, launchMissile, selectedWeapon, typedBuffer])

  // Pointer drag / move inside arena to glide jet freely in 2D (X and Y)
  const updateJetFromPointer = (clientX, clientY) => {
    const arena = arenaRef.current
    if (!arena) return
    const rect = arena.getBoundingClientRect()
    const pctX = ((clientX - rect.left) / rect.width) * 100
    const pctY = ((clientY - rect.top) / rect.height) * 100
    const clampedX = Math.max(8, Math.min(92, pctX))
    const clampedY = Math.max(16, Math.min(90, pctY))
    jetPosRef.current = { x: clampedX, y: clampedY }
    setJetPos(jetPosRef.current)
  }

  const handleArenaPointerDown = (e) => {
    if (gameState !== 'playing') return
    isDraggingJetRef.current = true
    updateJetFromPointer(e.clientX, e.clientY)
  }

  const handleArenaPointerMove = (e) => {
    if (gameState !== 'playing') return
    if (e.pointerType === 'mouse' || isDraggingJetRef.current) {
      updateJetFromPointer(e.clientX, e.clientY)
    }
  }

  const handleArenaPointerUp = () => {
    isDraggingJetRef.current = false
  }

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = () => {
    const el = rootRef.current
    if (!el) return
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  return (
    <div
      ref={rootRef}
      className={`w-full max-w-6xl mx-auto flex flex-col gap-3 sm:gap-4 ${
        isFullscreen ? 'bg-washi p-3 sm:p-5 h-dvh overflow-y-auto' : 'min-h-[calc(100dvh-7.5rem)]'
      }`}
    >
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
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
          {gameState === 'playing' && (
            <span className="px-2.5 py-1 rounded-full bg-[#fffdf8] text-[#1d3557] shadow-sm">
              Wave {wave}
            </span>
          )}
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#1d3557] text-white shadow-sm">
            Skor: {score}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#fffdf8] hover:bg-[#e9e1d2] text-[#1d3557] shadow-sm transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden md:inline text-xs">
              {isFullscreen ? 'Normal' : 'Full Page'}
            </span>
          </button>
        </div>
      </div>

      {/* Group & Speed Filter (only when ready or gameover) */}
      {gameState !== 'playing' && (
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 shrink-0">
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

          <div className="flex items-center justify-center gap-1.5">
            <span className="text-xs font-semibold text-[#5d6473] mr-1">Kecepatan:</span>
            {SPEED_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSpeedMode(mode.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                  speedMode === mode.id
                    ? 'bg-[#1d3557] text-white shadow-sm'
                    : 'bg-[#fffdf8] text-[#5d6473] hover:bg-[#e9e1d2]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full-Page Responsive Arena + Command Deck (Portrait: stacked, Landscape/Desktop: side-by-side) */}
      <div className="flex-1 bg-[#fffdf8] rounded-3xl p-3 sm:p-5 shadow-[0_20px_50px_-15px_rgba(29,53,87,0.18)] flex flex-col lg:grid lg:grid-cols-12 landscape:grid landscape:grid-cols-12 gap-3 sm:gap-5">
        {/* Left / Main: Galaxy Space Sky Arena */}
        <div
          className={`flex flex-col ${
            gameState === 'playing'
              ? 'lg:col-span-8 landscape:col-span-8'
              : 'lg:col-span-12 landscape:col-span-12'
          }`}
        >
          <div
            ref={arenaRef}
            onPointerDown={handleArenaPointerDown}
            onPointerMove={handleArenaPointerMove}
            onPointerUp={handleArenaPointerUp}
            onPointerLeave={handleArenaPointerUp}
            className={`relative w-full rounded-3xl bg-[#0f1c30] overflow-hidden select-none touch-none shadow-[inset_0_4px_28px_rgba(0,0,0,0.45)] cursor-crosshair ${
              gameState === 'playing'
                ? 'h-[48dvh] sm:h-[54dvh] lg:h-[calc(100dvh-13rem)] landscape:h-[calc(100dvh-10rem)] min-h-[280px]'
                : 'h-[56dvh] lg:h-[calc(100dvh-16rem)] landscape:h-[calc(100dvh-13rem)] min-h-[320px]'
            }`}
          >
          {/* Starfield */}
          {STARS.map((star, idx) => (
            <div
              key={idx}
              aria-hidden="true"
              style={{ top: star.top, left: star.left }}
              className={`absolute rounded-full bg-white/40 pointer-events-none ${star.size}`}
            />
          ))}

          {/* Live Laser Aim Line from Jet */}
          {gameState === 'playing' && (
            <div
              aria-hidden="true"
              style={{ left: `${jetPos.x}%`, bottom: `${100 - jetPos.y}%` }}
              className="absolute top-0 w-0.5 -translate-x-1/2 bg-[#c83e37]/35 pointer-events-none"
            />
          )}

          {/* Ready State */}
          {gameState === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4 z-10">
              <div className="w-16 h-16 rounded-2xl bg-[#c83e37] flex items-center justify-center shadow-lg">
                <Plane className="w-8 h-8 -rotate-45" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h3 className="text-xl font-bold">Pertahankan Galaksi Hiragana!</h3>
                <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
                  Gerakkan pesawat bebas (atas, bawah, kiri, kanan) untuk menghindar dan membidik! Jangan sampai pesawat tertabrak huruf musuh!
                </p>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Mulai Terbang</span>
              </button>
            </div>
          )}

          {/* Game Over State */}
          {gameState === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4 bg-[#0b1524]/92 z-10">
              <div className="w-16 h-16 rounded-2xl bg-[#c83e37] flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-bold">Misi Selesai!</h3>
                <p className="text-sm text-[#cbd5e1]">
                  Skor: <strong className="text-white">{score}</strong> • Wave:{' '}
                  <strong className="text-white">{wave}</strong> • Pesawat Hancur:{' '}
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

          {/* Attacking Hiragana Enemy Squadron */}
          {gameState === 'playing' &&
            enemies.map((e) => {
              const isAimed = Math.abs(e.x - jetPos.x) < 10.5 && e.y < jetPos.y
              const isDanger = e.y > 62
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    jetPosRef.current = { ...jetPosRef.current, x: e.x }
                    setJetPos(jetPosRef.current)
                    launchMissile(jetPosRef.current, selectedWeapon)
                  }}
                  style={{ left: `${e.x}%`, top: `${e.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-13 h-13 sm:w-15 sm:h-15 rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center justify-center cursor-crosshair transition-transform ${isAimed
                      ? 'bg-[#fffdf8] text-[#c83e37] ring-4 ring-[#c83e37]/80 scale-110'
                      : isDanger
                        ? 'bg-[#ffe5e5] text-[#c83e37] ring-2 ring-[#c83e37]/60'
                        : 'bg-[#fffdf8] hover:bg-[#f6f1e7] text-[#1d3557]'
                    }`}
                >
                  <span className="font-jp-serif text-2xl sm:text-3xl font-bold leading-none">
                    {e.char}
                  </span>
                </button>
              )
            })}

          {/* Flying Upward Missiles */}
          {missiles.map((m) => (
            <div
              key={m.id}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
            >
              <span className="px-2.5 py-0.5 rounded-full bg-[#52b788] text-[#0b1524] text-[11px] font-extrabold shadow-[0_0_12px_rgba(82,183,136,0.85)]">
                {m.romaji}
              </span>
              <span className="w-1 h-4 rounded-full bg-[#52b788]/80" />
            </div>
          ))}

          {/* Hit Bursts */}
          {hitBursts.map((b) => (
            <div
              key={b.id}
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none animate-pop-shrink-fade"
            >
              <span className="font-jp-serif text-3xl font-black text-[#fffdf8]">
                {b.char}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#3f6a4f] text-white text-xs font-bold">
                {b.romaji}
              </span>
            </div>
          ))}

          {/* Free-Gliding 2D Galaxy Jet Fighter */}
          {gameState === 'playing' && (
            <div
              style={{ left: `${jetPos.x}%`, top: `${jetPos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#c83e37] text-white flex items-center justify-center shadow-[0_0_22px_rgba(200,62,55,0.75)]">
                <Plane className="w-6 h-6 -rotate-45" />
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1d3557] text-white text-[10px] font-bold shadow">
                <Zap className="w-2.5 h-2.5 text-[#e79ca8]" />
                <span>{selectedWeapon ? selectedWeapon.toUpperCase() : '—'}</span>
              </span>
            </div>
          )}
          </div>
        </div>

        {/* Right / Bottom: Flight Controls & Stable Weapon / Mimis Selector Rack */}
        {gameState === 'playing' && (
          <div className="lg:col-span-4 landscape:col-span-4 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#c83e37]">
                    銀河射撃 • Kokpit
                  </p>
                  <h2 className="text-base font-bold text-[#1f2430]">Kontrol &amp; Mimis</h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#3f6a4f]/15 text-[#3f6a4f] text-xs font-bold">
                  Combo ×{combo}
                </span>
              </div>

              {/* 2D D-Pad Steering + Fire Button */}
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button
                  type="button"
                  onClick={() => {
                    jetPosRef.current = {
                      ...jetPosRef.current,
                      y: Math.max(16, jetPosRef.current.y - 10),
                    }
                    setJetPos(jetPosRef.current)
                  }}
                  className="py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <ChevronUp className="w-4 h-4" />
                  <span>Maju</span>
                </button>
                <div />

                <button
                  type="button"
                  onClick={() => {
                    jetPosRef.current = {
                      ...jetPosRef.current,
                      x: Math.max(8, jetPosRef.current.x - 10),
                    }
                    setJetPos(jetPosRef.current)
                  }}
                  className="py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Kiri</span>
                </button>

                <button
                  type="button"
                  onClick={() => launchMissile(jetPosRef.current, selectedWeapon)}
                  className="py-2.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-bold text-xs inline-flex items-center justify-center gap-1 shadow-md transition cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" />
                  <span>TEMBAK</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    jetPosRef.current = {
                      ...jetPosRef.current,
                      x: Math.min(92, jetPosRef.current.x + 10),
                    }
                    setJetPos(jetPosRef.current)
                  }}
                  className="py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <span>Kanan</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div />
                <button
                  type="button"
                  onClick={() => {
                    jetPosRef.current = {
                      ...jetPosRef.current,
                      y: Math.min(90, jetPosRef.current.y + 10),
                    }
                    setJetPos(jetPosRef.current)
                  }}
                  className="py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>Mundur</span>
                </button>
                <div />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5d6473]">
                <span className="font-semibold">
                  Pilih Mimis (klik / tekan 1–8 / huruf awal), lalu Spasi atau TEMBAK:
                </span>
                {typedBuffer && (
                  <span className="font-mono font-bold text-[#1d3557]">
                    Ketik: {typedBuffer}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 lg:grid-cols-2 landscape:grid-cols-2 gap-2">
                {ammoRack.map((romaji, idx) => {
                  const isSelected = selectedWeapon === romaji
                  return (
                    <button
                      key={romaji}
                      type="button"
                      onClick={() => setSelectedWeapon(romaji)}
                      className={`relative py-2.5 px-2 rounded-xl font-bold text-sm tracking-wide transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#c83e37] text-white shadow-md scale-[1.03]'
                          : 'bg-[#f6f1e7] hover:bg-[#e9e1d2] text-[#1d3557]'
                      }`}
                    >
                      <span
                        className={`hidden sm:inline-block absolute top-1 left-1.5 text-[10px] font-mono ${
                          isSelected ? 'text-white/80' : 'text-[#8d93a1]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span>{romaji}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Status Message inside Command Deck */}
            {statusMessage && (
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold ${
                  statusMessage.isError
                    ? 'bg-[#c83e37]/15 text-[#c83e37]'
                    : 'bg-[#3f6a4f]/15 text-[#3f6a4f]'
                }`}
              >
                {statusMessage.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ShooterGame
