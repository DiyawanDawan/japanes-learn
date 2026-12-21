import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Heart,
  Maximize2,
  Minimize2,
  Plane,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HIRAGANA_CHARS } from '../data/hiraganaData'
import { playCorrectSound, playFeedbackWithSpeech, playWrongSound } from '../utils/sound'

const MAX_PLAYER_HP = 7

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

function findMatchingEnemy(answer: string, list: any[], selectedTargetId: number | null) {
  const normalized = answer.trim().toLowerCase()
  if (!normalized) return null
  if (selectedTargetId !== null) {
    const selected = list.find((e) => e.id === selectedTargetId)
    if (selected && selected.romaji.toLowerCase() === normalized) {
      return selected
    }
  }
  return (
    list
      .filter((e) => e.romaji.toLowerCase() === normalized)
      .sort((a, b) => b.y - a.y)[0] || null
  )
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
  const [showCockpit, setShowCockpit] = useState(true)
  const [groupFilter, setGroupFilter] = useState('Semua')
  const [speedMode, setSpeedMode] = useState('slow')
  const [gameState, setGameState] = useState('ready') // 'ready' | 'playing' | 'gameover'
  const [enemies, setEnemies] = useState([])
  const [missiles, setMissiles] = useState([])
  const [jetPos, setJetPos] = useState({ x: 50, y: 84 })
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [misses, setMisses] = useState(0)
  const [combo, setCombo] = useState(0)
  const [wave, setWave] = useState(1)
  const [playerHp, setPlayerHp] = useState(MAX_PLAYER_HP)
  const [healthPickups, setHealthPickups] = useState<any[]>([])
  const [isJetHurt, setIsJetHurt] = useState(false)
  const [hitBursts, setHitBursts] = useState([])
  const [statusMessage, setStatusMessage] = useState(null)
  const [activeWeapon, setActiveWeapon] = useState('')
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null)

  const nextIdRef = useRef(1)
  const activeWeaponRef = useRef('')
  const enemiesRef = useRef([])
  const missilesRef = useRef([])
  const healthPickupsRef = useRef<any[]>([])
  const playerHpRef = useRef(MAX_PLAYER_HP)
  const invulnerableUntilRef = useRef(0)
  const lastHealthSpawnAtRef = useRef(0)
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const hitsRef = useRef(0)
  const lastHitAtRef = useRef(0)
  const jetPosRef = useRef({ x: 50, y: 84 })
  const keysPressedRef = useRef({ left: false, right: false, up: false, down: false })

  const pool = useMemo(() => getPool(groupFilter), [groupFilter])
  const activeSpeed = useMemo(
    () => SPEED_MODES.find((m) => m.id === speedMode) ?? SPEED_MODES[0],
    [speedMode],
  )
  const selectedEnemy = useMemo(() => {
    if (gameState !== 'playing' || selectedTargetId === null) return null
    return enemies.find((enemy) => enemy.id === selectedTargetId) ?? null
  }, [enemies, gameState, selectedTargetId])

  const latinWeapons = useMemo(() => {
    if (gameState !== 'playing') return []
    const activeRomaji = Array.from(new Set(enemies.map((e) => e.romaji.toLowerCase())))
    const extras: string[] = []
    for (const item of pool) {
      const r = item.romaji.toLowerCase()
      if (!activeRomaji.includes(r) && !extras.includes(r)) {
        extras.push(r)
      }
      if (activeRomaji.length + extras.length >= Math.max(6, activeRomaji.length + 2)) {
        break
      }
    }
    return [...activeRomaji, ...extras].sort((a, b) => a.localeCompare(b))
  }, [enemies, gameState, pool])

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

      const maxHp = 3

      return {
        id,
        char: charObj.char,
        romaji: charObj.romaji,
        hp: maxHp,
        maxHp,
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

  const startGame = () => {
    // Spawn an opening attacking squadron of 4 enemies
    const starter = []
      ;[18, 40, 62, 82].forEach((bx) => {
        starter.push(spawnEnemy(starter, bx))
      })

    enemiesRef.current = starter
    missilesRef.current = []
    healthPickupsRef.current = []
    playerHpRef.current = MAX_PLAYER_HP
    invulnerableUntilRef.current = 0
    lastHealthSpawnAtRef.current = Date.now()
    scoreRef.current = 0
    comboRef.current = 0
    hitsRef.current = 0
    lastHitAtRef.current = Date.now()
    jetPosRef.current = { x: 50, y: 84 }

    setEnemies(starter)
    setMissiles([])
    setHealthPickups([])
    setPlayerHp(MAX_PLAYER_HP)
    setIsJetHurt(false)
    setJetPos({ x: 50, y: 84 })
    setScore(0)
    setHits(0)
    setMisses(0)
    setCombo(0)
    setWave(1)
    setHitBursts([])
    const initialWeapon = starter[0]?.romaji.toLowerCase() ?? ''
    activeWeaponRef.current = initialWeapon
    setActiveWeapon(initialWeapon)
    setSelectedTargetId(null)
    setStatusMessage({
      isError: false,
      text: 'Klik tombol huruf latin di Kokpit atau tekan Spasi / TEMBAK. Ambil ikon + untuk mengisi nyawa!',
    })
    setGameState('playing')
  }

  const registerWrongShot = useCallback(
    (target, message) => {
      playWrongSound()
      if (target) onRecordMistake(target.char)
      comboRef.current = 0
      setCombo(0)
      setMisses((count) => count + 1)
      setSelectedTargetId(null)
      setStatusMessage({ isError: true, text: message })
    },
    [onRecordMistake],
  )

  const launchMissile = useCallback(
    (fromPos: { x: number; y: number }, target) => {
      if (gameState !== 'playing') return
      const id = nextIdRef.current
      nextIdRef.current += 1
      const newMissile = {
        id,
        x: fromPos.x,
        y: Math.max(4, fromPos.y - 5),
        romaji: target.romaji,
        targetId: target.id,
      }
      const nextMissiles = [...missilesRef.current, newMissile]
      missilesRef.current = nextMissiles
      setMissiles(nextMissiles)
    },
    [gameState],
  )

  const fireAtTarget = useCallback(
    (overrideAnswer?: string) => {
      if (gameState !== 'playing') return

      const raw = typeof overrideAnswer === 'string' ? overrideAnswer : activeWeaponRef.current
      const answer = raw.trim().toLowerCase()
      if (!answer) {
        setStatusMessage({
          isError: true,
          text: 'Pilih tombol huruf latin di Kokpit untuk menembak.',
        })
        return
      }

      const target = findMatchingEnemy(answer, enemiesRef.current, selectedTargetId)
      if (!target) {
        const clickedEnemy =
          selectedTargetId !== null
            ? enemiesRef.current.find((enemy) => enemy.id === selectedTargetId) ?? null
            : null
        registerWrongShot(
          clickedEnemy,
          clickedEnemy
            ? `Jawaban salah. "${clickedEnemy.char}" dibaca ${clickedEnemy.romaji}. Combo direset.`
            : `Tidak ada musuh dengan bacaan "${answer}". Combo direset.`,
        )
        return
      }

      setSelectedTargetId(null)
      setStatusMessage({
        isError: false,
        text: `Tepat! Rudal "${target.romaji}" menuju "${target.char}".`,
      })
      launchMissile(jetPosRef.current, target)
    },
    [gameState, launchMissile, registerWrongShot, selectedTargetId],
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
      const expiredMissiles = missilesRef.current.filter((m) => m.y <= 3.4)

      const damagedEnemyHp = new Map<number, number>()
      const destroyedEnemyIds = new Set()
      const consumedMissileIds = new Set()

      // 4. A missile damages the targeted kana (reducing enemy HP; destroys when HP reaches 0).
      nextMissiles.forEach((m) => {
        if (consumedMissileIds.has(m.id)) return
        const hitTarget = nextEnemies.find(
          (e) =>
            e.id === m.targetId &&
            !destroyedEnemyIds.has(e.id) &&
            Math.abs(m.x - e.x) < 11.5 &&
            Math.abs(m.y - e.y) < 9.5,
        )
        if (!hitTarget) return

        consumedMissileIds.add(m.id)
        const currentHp = damagedEnemyHp.get(hitTarget.id) ?? hitTarget.hp
        const remainingHp = currentHp - 1

        playFeedbackWithSpeech(true, hitTarget.char)
        comboRef.current += 1
        lastHitAtRef.current = Date.now()
        setCombo(comboRef.current)

        if (remainingHp > 0) {
          damagedEnemyHp.set(hitTarget.id, remainingHp)
          const hitPoints = 50
          scoreRef.current += hitPoints
          setScore(scoreRef.current)
          onAddScore(hitPoints)
          setStatusMessage({
            isError: false,
            text: `Kena! "${hitTarget.char}" (${hitTarget.romaji}) sisa nyawa ${remainingHp}/${hitTarget.maxHp} (+${hitPoints} poin)`,
          })
          return
        }

        destroyedEnemyIds.add(hitTarget.id)
        onClearMistake(hitTarget.char)

        const earned = 100 + comboRef.current * 15
        scoreRef.current += earned
        hitsRef.current += 1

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
      })

      if (damagedEnemyHp.size > 0) {
        nextEnemies = nextEnemies.map((e) =>
          damagedEnemyHp.has(e.id) ? { ...e, hp: damagedEnemyHp.get(e.id)! } : e,
        )
      }
      if (destroyedEnemyIds.size > 0) {
        nextEnemies = nextEnemies.filter((e) => !destroyedEnemyIds.has(e.id))
      }
      if (consumedMissileIds.size > 0) {
        nextMissiles = nextMissiles.filter((m) => !consumedMissileIds.has(m.id))
      }

      expiredMissiles.forEach((missile) => {
        if (consumedMissileIds.has(missile.id)) return
        const missedTarget = nextEnemies.find((enemy) => enemy.id === missile.targetId)
        registerWrongShot(
          missedTarget,
          missedTarget
            ? `Rudal meleset dari "${missedTarget.char}". Combo direset.`
            : 'Rudal meleset. Combo direset.',
        )
      })

      // 5. Move medical (+) health pickups & check if jet collects one
      let nextPickups = healthPickupsRef.current
        .map((p) => ({ ...p, y: p.y + 0.16 }))
        .filter((p) => p.y < 95)

      const collectedPickup = nextPickups.find(
        (p) =>
          Math.abs(p.x - jetPosRef.current.x) < 9.5 &&
          Math.abs(p.y - jetPosRef.current.y) < 9.5,
      )
      if (collectedPickup) {
        nextPickups = nextPickups.filter((p) => p.id !== collectedPickup.id)
        playCorrectSound()
        if (playerHpRef.current < MAX_PLAYER_HP) {
          playerHpRef.current += 1
          setPlayerHp(playerHpRef.current)
          setStatusMessage({
            isError: false,
            text: `+1 Nyawa! Nyawa pesawat sekarang ${playerHpRef.current}/${MAX_PLAYER_HP}.`,
          })
        } else {
          scoreRef.current += 50
          setScore(scoreRef.current)
          onAddScore(50)
          setStatusMessage({
            isError: false,
            text: 'Nyawa sudah penuh! Bonus +50 poin.',
          })
        }
      }

      const now = Date.now()
      const spawnIntervalMs = playerHpRef.current < MAX_PLAYER_HP ? 11000 : 18000
      if (nextPickups.length === 0 && now - lastHealthSpawnAtRef.current > spawnIntervalMs) {
        lastHealthSpawnAtRef.current = now
        const pickupId = nextIdRef.current
        nextIdRef.current += 1
        nextPickups = [
          ...nextPickups,
          {
            id: pickupId,
            x: 14 + Math.floor(Math.random() * 72),
            y: 6,
          },
        ]
      }
      healthPickupsRef.current = nextPickups
      setHealthPickups(nextPickups)

      // 6. Direct collision between player's jet and any enemy ship -> reduces player HP (Game Over at 0)
      const collidedEnemy =
        now >= invulnerableUntilRef.current
          ? nextEnemies.find(
              (e) =>
                Math.abs(e.x - jetPosRef.current.x) < 8.5 &&
                Math.abs(e.y - jetPosRef.current.y) < 8.5,
            )
          : null

      if (collidedEnemy) {
        playWrongSound()
        onRecordMistake(collidedEnemy.char)
        nextEnemies = nextEnemies.filter((e) => e.id !== collidedEnemy.id)
        playerHpRef.current = Math.max(0, playerHpRef.current - 1)
        setPlayerHp(playerHpRef.current)
        comboRef.current = 0
        setCombo(0)

        if (playerHpRef.current <= 0) {
          enemiesRef.current = []
          missilesRef.current = []
          healthPickupsRef.current = []
          setEnemies([])
          setMissiles([])
          setHealthPickups([])
          setStatusMessage({
            isError: true,
            text: `Pesawat tertabrak huruf "${collidedEnemy.char}" (${collidedEnemy.romaji}) dan kehabisan nyawa!`,
          })
          setGameState('gameover')
          return
        }

        invulnerableUntilRef.current = now + 1400
        setIsJetHurt(true)
        window.setTimeout(() => setIsJetHurt(false), 1400)
        setStatusMessage({
          isError: true,
          text: `Tertabrak "${collidedEnemy.char}"! Sisa nyawa: ${playerHpRef.current}/${MAX_PLAYER_HP}. Cari ikon + untuk isi nyawa!`,
        })
      }

      // 6. Remove enemies that passed below the screen.
      if (nextEnemies.some((e) => e.y >= 95)) {
        nextEnemies = nextEnemies.filter((e) => e.y < 95)
      }

      // 7. Spawn attacking waves: scales up when the player is slow to shoot enemies
      const idleSeconds = (Date.now() - lastHitAtRef.current) / 1000
      const desiredCount = Math.min(10, 4 + Math.floor(hitsRef.current / 8) + Math.floor(idleSeconds / 4))
      const spawnChance = idleSeconds > 4 ? 0.09 : 0.05
      if (nextEnemies.length < desiredCount && (nextEnemies.length < 2 || Math.random() < spawnChance)) {
        nextEnemies = [...nextEnemies, spawnEnemy(nextEnemies)]
      }

      // 8. Keep jet's Latin weapon equipped to an active enemy on screen
      const hasActiveWeaponEnemy = nextEnemies.some(
        (e) => e.romaji.toLowerCase() === activeWeaponRef.current,
      )
      if (!hasActiveWeaponEnemy) {
        const lowestEnemy = [...nextEnemies].sort((a, b) => b.y - a.y)[0]
        const nextWeapon = lowestEnemy ? lowestEnemy.romaji.toLowerCase() : ''
        if (nextWeapon !== activeWeaponRef.current) {
          activeWeaponRef.current = nextWeapon
          setActiveWeapon(nextWeapon)
        }
      }

      enemiesRef.current = nextEnemies
      missilesRef.current = nextMissiles
      setEnemies(nextEnemies)
      setMissiles(nextMissiles)
    }, 45)

    return () => window.clearInterval(tick)
  }, [gameState, onAddScore, onClearMistake, onCompleteSection, onRecordMistake, registerWrongShot, spawnEnemy])

  // Keyboard controls: arrows steer, Space/Enter fires active weapon.
  useEffect(() => {
    if (gameState !== 'playing') return undefined

    const handleKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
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
        fireAtTarget()
      }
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
  }, [fireAtTarget, gameState])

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
      className="flex h-dvh min-h-0 w-full max-w-none flex-col gap-3 overflow-hidden bg-washi p-2 sm:gap-4 sm:p-5"
    >
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs sm:text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
          <span className="hidden sm:inline">ke Dojo</span>
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          {gameState === 'playing' && (
            <span
              aria-label={`Nyawa pesawat ${playerHp} dari ${MAX_PLAYER_HP}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fffafb] shadow-sm"
            >
              {Array.from({ length: MAX_PLAYER_HP }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    idx < playerHp
                      ? 'fill-[#c83e37] text-[#c83e37]'
                      : 'text-[#e5c1c9]'
                  }`}
                />
              ))}
            </span>
          )}
          {gameState === 'playing' && (
            <span className="px-2.5 py-1 rounded-full bg-[#fffafb] text-[#9e2431] shadow-sm">
              Wave {wave}
            </span>
          )}
          {gameState === 'playing' && (
            <span className="px-2.5 py-1 rounded-full bg-[#fffafb] text-[#c83e37] shadow-sm">
              Meleset: {misses}
            </span>
          )}
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
          {gameState === 'playing' && (
            <button
              type="button"
              onClick={() => setShowCockpit((prev) => !prev)}
              title={showCockpit ? 'Sembunyikan Kokpit' : 'Tampilkan Kokpit'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#fffafb] hover:bg-[#f2d6dc] text-[#9e2431] shadow-sm transition cursor-pointer"
            >
              {showCockpit ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="hidden sm:inline text-xs">
                {showCockpit ? 'Sembunyikan Kokpit' : 'Tampilkan Kokpit'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#fffafb] hover:bg-[#f2d6dc] text-[#9e2431] shadow-sm transition cursor-pointer"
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
                    : 'bg-[#fffafb] text-[#6f4e56] hover:bg-[#f2d6dc]'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <span className="text-xs font-semibold text-[#6f4e56] mr-1">Kecepatan:</span>
            {SPEED_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSpeedMode(mode.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                  speedMode === mode.id
                    ? 'bg-[#9e2431] text-white shadow-sm'
                    : 'bg-[#fffafb] text-[#6f4e56] hover:bg-[#f2d6dc]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full-Page Responsive Arena + Command Deck (Portrait: stacked, Landscape/Desktop: side-by-side) */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden rounded-3xl bg-[#fffafb] p-3 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.18)] sm:gap-5 sm:p-5 lg:grid lg:grid-cols-12 lg:grid-rows-1 landscape:grid landscape:grid-cols-12 landscape:grid-rows-1">
        {/* Left / Main: Galaxy Space Sky Arena */}
        <div
          className={`flex min-h-0 flex-1 flex-col ${
            gameState === 'playing' && showCockpit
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
            className="relative min-h-[240px] w-full flex-1 overflow-hidden rounded-3xl bg-[#4a1219] shadow-[inset_0_4px_28px_rgba(0,0,0,0.45)] select-none touch-none cursor-crosshair"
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
                <p className="text-xs sm:text-sm text-[#f9d7de] leading-relaxed">
                  Hindari tabrakan dengan pesawat musuh, lalu klik tombol huruf latin di Kokpit atau tekan Spasi / TEMBAK untuk menghancurkan huruf yang sesuai. Jika terlalu lambat, musuh akan datang semakin banyak!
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
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4 bg-[#330b10]/92 z-10">
              <div className="w-16 h-16 rounded-2xl bg-[#c83e37] flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-bold">Misi Selesai!</h3>
                <p className="text-sm text-[#f9d7de]">
                  Skor: <strong className="text-white">{score}</strong> • Wave:{' '}
                  <strong className="text-white">{wave}</strong> • Meleset:{' '}
                  <strong className="text-white">{misses}</strong> • Pesawat Hancur:{' '}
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
                  className="px-6 py-2.5 rounded-xl bg-[#fffafb] hover:bg-[#f9eaed] text-[#9e2431] font-semibold text-sm transition cursor-pointer"
                >
                  Kembali ke Dojo
                </button>
              </div>
            </div>
          )}

          {/* Attacking Hiragana Enemy Squadron */}
          {gameState === 'playing' &&
            enemies.map((e) => {
              const isSelected = selectedTargetId === e.id
              const isDanger = e.y > 62
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    setSelectedTargetId(e.id)
                  }}
                  style={{ left: `${e.x}%`, top: `${e.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center gap-1 cursor-crosshair transition-transform ${isSelected
                      ? 'bg-[#fffafb] text-[#c83e37] ring-4 ring-[#c83e37]/80 scale-110'
                      : isDanger
                        ? 'bg-[#ffe5e5] text-[#c83e37] ring-2 ring-[#c83e37]/60'
                        : 'bg-[#fffafb] hover:bg-[#f9eaed] text-[#9e2431]'
                    }`}
                >
                  <span className="font-jp-serif text-2xl sm:text-3xl font-bold leading-none">
                    {e.char}
                  </span>
                  <span className="flex items-center gap-0.5" aria-label={`Nyawa musuh ${e.hp} dari ${e.maxHp}`}>
                    {Array.from({ length: e.maxHp }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 w-2.5 rounded-full ${
                          idx < e.hp ? 'bg-[#c83e37]' : 'bg-[#efd5db]'
                        }`}
                      />
                    ))}
                  </span>
                </button>
              )
            })}

          {/* Medical (+) Health Pickups */}
          {gameState === 'playing' &&
            healthPickups.map((p) => (
              <div
                key={p.id}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-2xl bg-[#fffafb] text-[#c83e37] shadow-[0_0_18px_rgba(255,250,251,0.75)] ring-2 ring-[#c83e37]/50 flex items-center justify-center pointer-events-none animate-pulse"
              >
                <Plus className="w-6 h-6 stroke-[3]" />
              </div>
            ))}

          {/* Flying Upward Missiles */}
          {missiles.map((m) => (
            <div
              key={m.id}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
            >
              <span className="px-2.5 py-0.5 rounded-full bg-[#52b788] text-[#330b10] text-[11px] font-extrabold shadow-[0_0_12px_rgba(82,183,136,0.85)]">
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
              <span className="font-jp-serif text-3xl font-black text-[#fffafb]">
                {b.char}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#b83b4a] text-white text-xs font-bold">
                {b.romaji}
              </span>
            </div>
          ))}

          {/* Free-Gliding 2D Galaxy Jet Fighter */}
          {gameState === 'playing' && (
            <div
              style={{ left: `${jetPos.x}%`, top: `${jetPos.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none transition-opacity ${
                isJetHurt ? 'opacity-50 animate-pulse' : 'opacity-100'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#c83e37] text-white flex items-center justify-center shadow-[0_0_22px_rgba(200,62,55,0.75)]">
                <Plane className="w-6 h-6 -rotate-45" />
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#9e2431] text-white text-[10px] font-bold shadow">
                <Crosshair className="w-2.5 h-2.5 text-[#e79ca8]" />
                <span>
                  {activeWeapon
                    ? `MIMIS: ${activeWeapon.toUpperCase()}`
                    : selectedEnemy
                      ? `TARGET: ${selectedEnemy.char}`
                      : 'SIAP TEMBAK'}
                </span>
              </span>
              <span
                aria-label={`Nyawa pesawat ${playerHp} dari ${MAX_PLAYER_HP}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#330b10]/85 shadow"
              >
                {Array.from({ length: MAX_PLAYER_HP }).map((_, idx) => (
                  <Heart
                    key={idx}
                    className={`w-3 h-3 ${
                      idx < playerHp
                        ? 'fill-[#ff6b6b] text-[#ff6b6b]'
                        : 'text-white/25'
                    }`}
                  />
                ))}
              </span>
            </div>
          )}
          </div>

          {/* Compact Quick-Fire Bar when Kokpit is hidden (especially helpful on Android/Mobile) */}
          {gameState === 'playing' && !showCockpit && (
            <div className="mt-2.5 flex items-center gap-2 shrink-0">
              <div className="flex-1 overflow-x-auto flex items-center gap-1.5 py-0.5">
                {latinWeapons.map((romaji) => {
                  const isEquipped = activeWeapon === romaji
                  return (
                    <button
                      key={romaji}
                      type="button"
                      onClick={() => {
                        activeWeaponRef.current = romaji
                        setActiveWeapon(romaji)
                        fireAtTarget(romaji)
                      }}
                      className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold lowercase transition cursor-pointer shadow-sm ${
                        isEquipped
                          ? 'bg-[#c83e37] text-white'
                          : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                      }`}
                    >
                      {romaji}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => fireAtTarget()}
                className="shrink-0 px-4 py-2 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-bold text-xs inline-flex items-center gap-1 shadow-md transition cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                <span>TEMBAK</span>
              </button>
            </div>
          )}
        </div>

        {/* Right / Bottom: Flight and target-answer controls */}
        {gameState === 'playing' && showCockpit && (
          <div className="min-h-0 max-h-[44dvh] lg:max-h-none landscape:max-h-none overflow-y-auto flex flex-col justify-between gap-2.5 lg:col-span-4 landscape:col-span-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#c83e37]">
                    銀河射撃 • Kokpit
                  </p>
                  <h2 className="text-sm sm:text-base font-bold text-[#2b171b]">Kontrol Pesawat</h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-xs font-bold">
                  Combo ×{combo}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#6f4e56]">
                    {selectedEnemy ? (
                      <>
                        Target dipilih:{' '}
                        <span className="font-jp-serif text-base font-bold text-[#9e2431]">
                          {selectedEnemy.char}
                        </span>
                      </>
                    ) : (
                      'Mimis Huruf Latin (Otomatis)'
                    )}
                  </span>
                  {activeWeapon && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#9e2431] text-white text-[11px] font-bold uppercase tracking-wider">
                      {activeWeapon}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {latinWeapons.map((romaji) => {
                    const isEquipped = activeWeapon === romaji
                    return (
                      <button
                        key={romaji}
                        type="button"
                        onClick={() => {
                          activeWeaponRef.current = romaji
                          setActiveWeapon(romaji)
                          fireAtTarget(romaji)
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-bold lowercase transition cursor-pointer shadow-sm ${
                          isEquipped
                            ? 'bg-[#c83e37] text-white scale-105'
                            : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                        }`}
                      >
                        {romaji}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 2D steering and answer-checked firing controls */}
              <div className="grid grid-cols-3 gap-2">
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
                  className="py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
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
                  className="py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Kiri</span>
                </button>

                <button
                  type="button"
                  onClick={() => fireAtTarget()}
                  className="py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-bold text-xs inline-flex items-center justify-center gap-1 shadow-md transition cursor-pointer"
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
                  className="py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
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
                  className="py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>Mundur</span>
                </button>
                <div />
              </div>

              <div className="rounded-2xl bg-[#4a1219] px-4 py-3 text-center text-white shadow-md">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#e79ca8]">
                  Weapon Aktif
                </p>
                <p className="mt-0.5 text-3xl font-black uppercase tracking-wider text-white">
                  {activeWeapon || '—'}
                </p>
              </div>
            </div>

            {/* Status Message inside Command Deck */}
            {statusMessage && (
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold ${
                  statusMessage.isError
                    ? 'bg-[#c83e37]/15 text-[#c83e37]'
                    : 'bg-[#b83b4a]/15 text-[#b83b4a]'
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
