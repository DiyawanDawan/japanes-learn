import {
  AlertTriangle,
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
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HIRAGANA_CHARS } from '../data/hiraganaData'
import { playCorrectSound, playFeedbackWithSpeech, playWrongSound } from '../utils/sound'

const MAX_PLAYER_HP = 7
const MAX_ENEMIES = 5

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

function FighterJet3DSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      width="116"
      height="66"
      viewBox="0 0 108 62"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Under-wing Shadow & Depth */}
      <path d="M54 12L102 44L82 48L54 34L26 48L6 44L54 12Z" fill="rgba(32, 26, 26, 0.25)" />
      {/* Main Swept Wings */}
      <path d="M54 8L100 39L80 42L54 28L28 42L8 39L54 8Z" fill="#fffafb" />
      {/* Wing Teal Markings */}
      <path d="M54 13L88 36L74 38L54 26L34 38L20 36L54 13Z" fill="#004441" />
      {/* Wingtip Crimson Accents */}
      <path d="M12 37L24 39L20 41L8 39L12 37Z" fill="#9e2431" />
      <path d="M96 37L84 39L88 41L100 39L96 37Z" fill="#9e2431" />
      {/* Central 3D Fuselage Spine */}
      <path d="M54 2L63 32L59 48H49L45 32L54 2Z" fill="#fffafb" />
      <path d="M54 2L59 32L56 48H52L49 32L54 2Z" fill="#f9eaed" />
      {/* Cockpit Canopy */}
      <ellipse cx="54" cy="18" rx="4" ry="8" fill="#005e5a" />
      <ellipse cx="53" cy="16" rx="1.6" ry="4.5" fill="rgba(255, 250, 251, 0.78)" />
      {/* Twin Angled Tail Stabilizers */}
      <path d="M46 34L35 50L48 46L46 34Z" fill="#9e2431" />
      <path d="M62 34L73 50L60 46L62 34Z" fill="#9e2431" />
      {/* Twin Glowing Afterburner Cones */}
      <ellipse cx="50" cy="52" rx="3" ry="6" fill="#9e2431" />
      <ellipse cx="50" cy="50" rx="1.6" ry="3.5" fill="#ffb3b7" />
      <ellipse cx="58" cy="52" rx="3" ry="6" fill="#9e2431" />
      <ellipse cx="58" cy="50" rx="1.6" ry="3.5" fill="#ffb3b7" />
    </svg>
  )
}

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
  const [jetPos, setJetPos] = useState({ x: 50, y: 82 })
  const [jetBank, setJetBank] = useState(0)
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
  const jetPosRef = useRef({ x: 50, y: 82 })
  const jetBankTimeoutRef = useRef<number | null>(null)
  const keysPressedRef = useRef({ left: false, right: false, up: false, down: false })

  const applyJetBank = useCallback((deg: number) => {
    setJetBank(deg)
    if (jetBankTimeoutRef.current !== null) {
      window.clearTimeout(jetBankTimeoutRef.current)
    }
    if (deg !== 0) {
      jetBankTimeoutRef.current = window.setTimeout(() => {
        setJetBank(0)
      }, 220)
    }
  }, [])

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
      if (currentEnemies.length >= MAX_ENEMIES) return null

      const spawnY = 8 + Math.random() * 6
      const lanes = [16, 33, 50, 67, 84].sort(() => Math.random() - 0.5)
      let safeBaseX: number | null = forcedBaseX

      if (safeBaseX === null) {
        for (const lane of lanes) {
          const candidate = Math.max(14, Math.min(86, lane + (Math.random() - 0.5) * 6))
          const crowded = currentEnemies.some(
            (e) => Math.abs(e.x - candidate) < 17 && Math.abs(e.y - spawnY) < 22,
          )
          if (!crowded) {
            safeBaseX = candidate
            break
          }
        }
      }

      if (safeBaseX === null) return null

      const charObj = pool[Math.floor(Math.random() * pool.length)]
      const id = nextIdRef.current
      nextIdRef.current += 1
      const maxHp = 3

      return {
        id,
        char: charObj.char,
        romaji: charObj.romaji,
        hp: maxHp,
        maxHp,
        baseX: safeBaseX,
        x: safeBaseX,
        y: spawnY,
        sway: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        speed: activeSpeed.baseSpeed + Math.min(activeSpeed.maxBonus, scoreRef.current / 6000),
      }
    },
    [activeSpeed.baseSpeed, activeSpeed.maxBonus, pool],
  )

  const startGame = () => {
    // Spawn an opening attacking squadron of 3 spaced-out enemies
    const starter: any[] = []
    ;[
      { bx: 20, y: 10 },
      { bx: 50, y: 20 },
      { bx: 80, y: 13 },
    ].forEach(({ bx, y }) => {
      const spawned = spawnEnemy(starter, bx)
      if (spawned) {
        starter.push({ ...spawned, y })
      }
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
        const dx = (k.right ? 2.4 : 0) - (k.left ? 2.4 : 0)
        const nextX = Math.max(8, Math.min(92, jetPosRef.current.x + dx))
        const nextY = Math.max(
          24,
          Math.min(88, jetPosRef.current.y + (k.down ? 2.2 : 0) - (k.up ? 2.2 : 0)),
        )
        jetPosRef.current = { x: nextX, y: nextY }
        setJetPos(jetPosRef.current)
        if (dx !== 0) {
          applyJetBank(dx < 0 ? -12 : 12)
        }
      }

      // 2. Move attacking enemy squadron downward with gentle sine-wave weave
      let nextEnemies = enemiesRef.current.map((e) => {
        const nextY = e.y + e.speed
        const weaveX = Math.max(
          12,
          Math.min(88, e.baseX + Math.sin(nextY * 0.08 + e.phase) * Math.min(e.sway, 3.2)),
        )
        return { ...e, y: nextY, x: weaveX }
      })

      // Gentle horizontal separation so meteors never stack on top of each other
      for (let i = 0; i < nextEnemies.length; i += 1) {
        for (let j = i + 1; j < nextEnemies.length; j += 1) {
          const a = nextEnemies[i]
          const b = nextEnemies[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
            const push = dx >= 0 ? 1.1 : -1.1
            nextEnemies[i] = { ...a, x: Math.max(12, Math.min(88, a.x - push)) }
            nextEnemies[j] = { ...b, x: Math.max(12, Math.min(88, b.x + push)) }
          }
        }
      }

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

      // 7. Spawn attacking waves capped at MAX_ENEMIES so meteors never crowd or overlap
      const idleSeconds = (Date.now() - lastHitAtRef.current) / 1000
      const desiredCount = Math.min(
        MAX_ENEMIES,
        3 + Math.floor(hitsRef.current / 10) + Math.floor(idleSeconds / 6),
      )
      const spawnChance = idleSeconds > 5 ? 0.06 : 0.035
      if (nextEnemies.length < desiredCount && (nextEnemies.length < 2 || Math.random() < spawnChance)) {
        const spawned = spawnEnemy(nextEnemies)
        if (spawned) {
          nextEnemies = [...nextEnemies, spawned]
        }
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
  }, [applyJetBank, gameState, onAddScore, onClearMistake, onCompleteSection, onRecordMistake, registerWrongShot, spawnEnemy])

  useEffect(() => {
    return () => {
      if (jetBankTimeoutRef.current !== null) {
        window.clearTimeout(jetBankTimeoutRef.current)
      }
    }
  }, [])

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
    const clampedY = Math.max(24, Math.min(88, pctY))
    const dx = clampedX - jetPosRef.current.x
    if (Math.abs(dx) > 0.6) {
      applyJetBank(dx < 0 ? -12 : 12)
    }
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

  const positionLabel = jetPos.x < 38 ? 'Kiri' : jetPos.x > 62 ? 'Kanan' : 'Tengah'

  const steerJetLane = (dir: 'left' | 'center' | 'right') => {
    const targetX = dir === 'left' ? 24 : dir === 'right' ? 76 : 50
    applyJetBank(dir === 'left' ? -12 : dir === 'right' ? 12 : 0)
    jetPosRef.current = { ...jetPosRef.current, x: targetX }
    setJetPos(jetPosRef.current)
  }

  return (
    <div
      ref={rootRef}
      className="flex h-dvh min-h-0 w-full max-w-none flex-col gap-3 overflow-hidden bg-washi p-2 sm:gap-4 sm:p-5"
    >
      <style>{`
        .sky-chase-corridor {
          perspective: 240px;
          perspective-origin: 50% 0%;
        }
        .cloud-deck-3d {
          transform: rotateX(74deg);
          transform-origin: 50% 0%;
        }
        .meteor-3d-sphere {
          background: radial-gradient(circle at 32% 28%, #FDA8A8 0%, #9E2431 48%, #7D061D 100%);
        }
        .meteor-3d-far {
          background: radial-gradient(circle at 32% 28%, #FFB5B5 0%, #9E2431 60%, #7D061D 100%);
        }
        .laser-3d-beam {
          clip-path: polygon(46% 0%, 54% 0%, 100% 100%, 0% 100%);
        }
        @keyframes cloudDeckGlide {
          0% { transform: translateY(-18%); }
          100% { transform: translateY(18%); }
        }
        .animate-cloud-deck {
          animation: cloudDeckGlide 5.5s linear infinite;
        }
      `}</style>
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
            className="relative min-h-[280px] w-full flex-1 overflow-hidden rounded-3xl bg-gradient-to-b from-[#004441] via-[#005e5a]/80 to-[#fffafb] shadow-[inset_0_4px_28px_rgba(0,68,65,0.28)] select-none touch-none cursor-crosshair"
          >
          {/* Upper Sky Dome + Distant Horizon Sun Glow + Fluffy Multi-Puff Clouds */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-[#004441] via-[#005e5a]/85 to-[#fffafb] pointer-events-none"
          >
            {/* Soft Distant Horizon Haze */}
            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#fffafb] via-[#fffafb]/75 to-transparent" />
            {/* Distant Circular Sun Glow at Vanishing Point */}
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-12 w-40 h-40 rounded-full bg-[#ffdadb]/30" />
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 w-24 h-24 rounded-full bg-[#fffafb]/75" />

            {/* Fluffy Multi-Puff Sky Cloud Left */}
            <svg
              className="absolute left-3 sm:left-8 top-10 w-32 sm:w-40 h-16 text-[#fffafb] opacity-35"
              viewBox="0 0 160 72"
              fill="currentColor"
            >
              <circle cx="52" cy="40" r="18" />
              <circle cx="82" cy="30" r="24" />
              <circle cx="114" cy="38" r="18" />
              <rect x="24" y="42" width="112" height="18" rx="9" />
            </svg>

            {/* Fluffy Multi-Puff Sky Cloud Right */}
            <svg
              className="absolute right-3 sm:right-8 top-12 w-36 sm:w-44 h-16 text-[#fffafb] opacity-35"
              viewBox="0 0 180 72"
              fill="currentColor"
            >
              <circle cx="46" cy="42" r="17" />
              <circle cx="76" cy="32" r="23" />
              <circle cx="108" cy="28" r="21" />
              <circle cx="136" cy="41" r="16" />
              <rect x="26" y="40" width="128" height="18" rx="9" />
            </svg>

            {/* Distant Horizon Fluffy Cloud Bank Left & Right */}
            <svg
              className="absolute left-[4%] sm:left-[12%] -bottom-1 w-40 sm:w-48 h-14 text-[#fffafb] opacity-90"
              viewBox="0 0 180 60"
              fill="currentColor"
            >
              <circle cx="38" cy="40" r="16" />
              <circle cx="68" cy="30" r="22" />
              <circle cx="102" cy="28" r="24" />
              <circle cx="136" cy="38" r="18" />
              <rect x="20" y="38" width="140" height="22" rx="11" />
            </svg>
            <svg
              className="absolute right-[4%] sm:right-[12%] -bottom-1 w-40 sm:w-48 h-14 text-[#fffafb] opacity-90"
              viewBox="0 0 180 60"
              fill="currentColor"
            >
              <circle cx="42" cy="38" r="18" />
              <circle cx="76" cy="28" r="24" />
              <circle cx="110" cy="30" r="22" />
              <circle cx="142" cy="40" r="16" />
              <rect x="20" y="38" width="140" height="22" rx="11" />
            </svg>
          </div>

          {/* Lower 3D Cloud Sea & Radial Flight Speed Lines */}
          <div
            aria-hidden="true"
            className="sky-chase-corridor absolute inset-x-0 top-[42%] bottom-0 overflow-hidden pointer-events-none"
          >
            <div className="cloud-deck-3d mx-auto w-[92%] max-w-[680px] h-[640px] relative bg-gradient-to-b from-[#fffafb] via-[#004441]/15 to-[#004441]/30">
              {/* Subtle Perspective Flight Guides */}
              <div className="absolute inset-y-0 left-[18%] w-px bg-[#004441]/20" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-[#fffafb]/75" />
              <div className="absolute inset-y-0 left-[82%] w-px bg-[#004441]/20" />

              {/* Animated Receding Fluffy Cumulus Cloud Banks on the 3D Deck */}
              <div className="absolute inset-0 animate-cloud-deck">
                <svg
                  className="absolute left-[2%] top-[12%] w-36 h-16 text-[#fffafb] opacity-90"
                  viewBox="0 0 140 60"
                  fill="currentColor"
                >
                  <circle cx="34" cy="38" r="16" />
                  <circle cx="64" cy="28" r="22" />
                  <circle cx="96" cy="34" r="18" />
                  <rect x="16" y="36" width="104" height="20" rx="10" />
                </svg>
                <svg
                  className="absolute right-[2%] top-[18%] w-36 h-16 text-[#fffafb] opacity-90"
                  viewBox="0 0 140 60"
                  fill="currentColor"
                >
                  <circle cx="44" cy="34" r="18" />
                  <circle cx="76" cy="28" r="22" />
                  <circle cx="106" cy="38" r="16" />
                  <rect x="20" y="36" width="104" height="20" rx="10" />
                </svg>
                <svg
                  className="absolute left-[4%] top-[48%] w-44 h-20 text-[#fffafb] opacity-95"
                  viewBox="0 0 160 64"
                  fill="currentColor"
                >
                  <circle cx="36" cy="40" r="18" />
                  <circle cx="72" cy="28" r="24" />
                  <circle cx="112" cy="34" r="20" />
                  <rect x="14" y="38" width="124" height="22" rx="11" />
                </svg>
                <svg
                  className="absolute right-[4%] top-[54%] w-44 h-20 text-[#fffafb] opacity-95"
                  viewBox="0 0 160 64"
                  fill="currentColor"
                >
                  <circle cx="48" cy="34" r="20" />
                  <circle cx="88" cy="28" r="24" />
                  <circle cx="124" cy="40" r="18" />
                  <rect x="22" y="38" width="124" height="22" rx="11" />
                </svg>
              </div>
            </div>

            {/* Foreground Fluffy Passing Clouds at Bottom Corners */}
            <svg
              className="absolute -left-8 bottom-8 w-44 h-20 text-[#fffafb] opacity-90"
              viewBox="0 0 180 72"
              fill="currentColor"
            >
              <circle cx="42" cy="44" r="20" />
              <circle cx="78" cy="32" r="26" />
              <circle cx="118" cy="38" r="22" />
              <circle cx="148" cy="48" r="16" />
              <rect x="14" y="44" width="152" height="26" rx="13" />
            </svg>
            <svg
              className="absolute -right-8 bottom-8 w-44 h-20 text-[#fffafb] opacity-90"
              viewBox="0 0 180 72"
              fill="currentColor"
            >
              <circle cx="32" cy="48" r="16" />
              <circle cx="62" cy="38" r="22" />
              <circle cx="102" cy="32" r="26" />
              <circle cx="138" cy="44" r="20" />
              <rect x="14" y="44" width="152" height="26" rx="13" />
            </svg>
          </div>

          {/* Transparent Floating In-Arena Top HUD Overlay */}
          {gameState === 'playing' && (
            <div className="absolute inset-x-0 top-3 z-20 flex flex-col items-center gap-2 px-3 pointer-events-none">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004441]/75 border border-[#fffafb]/25 px-3 py-1 text-[11px] font-bold text-[#fffafb] shadow-sm backdrop-blur-sm">
                  Bos Meteor • Sektor {wave}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb]/90 border border-[#fffafb]/60 px-3 py-1 text-[11px] font-bold text-[#9e2431] shadow-sm backdrop-blur-sm">
                  <Crosshair className="w-3.5 h-3.5 text-[#9e2431]" />
                  <span>
                    {activeWeapon
                      ? `Mimis: ${activeWeapon.toUpperCase()}`
                      : selectedEnemy
                        ? `Target: ${selectedEnemy.char}`
                        : 'Siap Tembak'}
                  </span>
                </span>
              </div>

              {statusMessage && (
                <div
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] sm:text-xs font-bold shadow-md ${
                    statusMessage.isError
                      ? 'bg-[#ba1a1a] text-white'
                      : 'bg-[#004441]/90 text-[#fffafb]'
                  }`}
                >
                  {statusMessage.isError && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{statusMessage.text}</span>
                </div>
              )}
            </div>
          )}

          {/* Live Laser Aim Guide from Jet */}
          {gameState === 'playing' && (
            <div
              aria-hidden="true"
              style={{ left: `${jetPos.x}%`, bottom: `${100 - jetPos.y}%` }}
              className="absolute top-0 w-px -translate-x-1/2 bg-gradient-to-t from-[#9e2431]/40 via-[#ffb3b7]/30 to-transparent pointer-events-none"
            />
          )}

          {/* Ready State */}
          {gameState === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white z-20">
              <div className="max-w-sm rounded-3xl bg-[#003331]/80 backdrop-blur-md border border-white/20 px-6 py-6 shadow-2xl space-y-4">
                <div className="mx-auto flex items-center justify-center">
                  <FighterJet3DSvg className="w-24 h-14 drop-shadow-lg" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-block rounded-full bg-[#fffafb]/15 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#ffdadb]">
                    Arena 3D Sky-Chase
                  </span>
                  <h3 className="text-xl font-bold text-[#fffafb]">Bos Meteor Galaxy!</h3>
                  <p className="text-xs sm:text-sm text-[#e0f2f1] leading-relaxed">
                    Hindari tabrakan dengan meteor huruf, lalu klik tombol huruf latin di Kokpit atau tekan Spasi / TEMBAK untuk menghancurkan target yang sesuai.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#9e2431] hover:bg-[#7d061d] text-white font-semibold text-sm shadow-lg transition cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Mulai Terbang</span>
                </button>
              </div>
            </div>
          )}

          {/* Game Over State */}
          {gameState === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-[#002927]/80 backdrop-blur-md z-20">
              <div className="max-w-sm rounded-3xl bg-[#201a1a]/90 border border-white/15 px-6 py-6 shadow-2xl space-y-4">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#9e2431] flex items-center justify-center shadow-lg">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-2xl font-bold">Misi Selesai!</h3>
                  <p className="text-sm text-[#f9d7de]">
                    Skor: <strong className="text-white">{score}</strong> • Sektor:{' '}
                    <strong className="text-white">{wave}</strong> • Meleset:{' '}
                    <strong className="text-white">{misses}</strong> • Hancur:{' '}
                    <strong className="text-[#ffb3b7]">{hits}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 justify-center">
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#9e2431] hover:bg-[#7d061d] text-white font-semibold text-sm shadow-md transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Main Lagi</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="px-6 py-2.5 rounded-full bg-[#fffafb] hover:bg-[#f9eaed] text-[#9e2431] font-semibold text-sm transition cursor-pointer"
                  >
                    Kembali ke Dojo
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3D Depth-Scaled Meteor Spheres Streaming From Distant Horizon */}
          {gameState === 'playing' &&
            enemies.map((e) => {
              const isSelected = selectedTargetId === e.id
              const isFar = e.y < 38
              const depthProgress = Math.max(0, Math.min(1, (e.y - 6) / 80))
              const depthScale = 0.72 + depthProgress * 0.44
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    setSelectedTargetId(e.id)
                  }}
                  style={{
                    left: `${e.x}%`,
                    top: `${e.y}%`,
                    transform: `translate(-50%, -50%) scale(${isSelected ? depthScale * 1.08 : depthScale})`,
                  }}
                  className="absolute z-10 flex flex-col items-center gap-1 cursor-crosshair transition-transform duration-100"
                >
                  <span
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full text-[#fffafb] flex items-center justify-center shadow-[0_10px_24px_rgba(125,6,29,0.42)] ${
                      isFar ? 'meteor-3d-far' : 'meteor-3d-sphere'
                    } ${
                      isSelected
                        ? 'ring-4 ring-[#ffb3b7] shadow-[0_0_24px_rgba(255,179,183,0.9)]'
                        : 'ring-2 ring-[#fffafb]/65'
                    }`}
                  >
                    <span className="font-jp-serif text-2xl sm:text-3xl font-bold leading-none drop-shadow-sm">
                      {e.char}
                    </span>
                  </span>
                  <span
                    className="flex items-center gap-0.5"
                    aria-label={`Nyawa meteor ${e.hp} dari ${e.maxHp}`}
                  >
                    {Array.from({ length: e.maxHp }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1 w-3 rounded-full ${
                          idx < e.hp
                            ? isFar
                              ? 'bg-[#fffafb]'
                              : 'bg-[#004441]'
                            : isFar
                              ? 'bg-[#fffafb]/35'
                              : 'bg-[#004441]/25'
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
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#fffafb] text-[#004441] shadow-[0_6px_18px_rgba(0,68,65,0.35)] ring-2 ring-[#004441]/50 flex items-center justify-center pointer-events-none animate-pulse"
              >
                <Plus className="w-6 h-6 stroke-[3]" />
              </div>
            ))}

          {/* Flying Upward 3D Plasma Bolts */}
          {missiles.map((m) => (
            <div
              key={m.id}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
            >
              <span className="px-2.5 py-0.5 rounded-full bg-[#004441] text-[#fffafb] border border-[#fffafb]/60 text-[11px] font-extrabold shadow-[0_0_12px_rgba(0,68,65,0.65)]">
                {m.romaji}
              </span>
              <span className="laser-3d-beam w-2.5 h-6 bg-gradient-to-t from-[#9e2431] via-[#ffb3b7] to-transparent" />
            </div>
          ))}

          {/* Hit Bursts */}
          {hitBursts.map((b) => (
            <div
              key={b.id}
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none animate-pop-shrink-fade"
            >
              <span className="font-jp-serif text-3xl font-black text-[#9e2431] drop-shadow-[0_2px_6px_rgba(255,250,251,0.95)]">
                {b.char}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#004441] text-white text-xs font-bold shadow">
                {b.romaji}
              </span>
            </div>
          ))}

          {/* 3D Rear-Chase Swept-Wing Fighter Jet Flying Into the Sky */}
          {gameState === 'playing' && (
            <div
              style={{ left: `${jetPos.x}%`, top: `${jetPos.y}%` }}
              className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none transition-opacity ${
                isJetHurt ? 'opacity-50 animate-pulse' : 'opacity-100'
              }`}
            >
              {/* Converging 3D Laser Beam Toward Horizon */}
              <div className="laser-3d-beam w-3.5 h-14 bg-gradient-to-t from-[#9e2431] via-[#ffb3b7] to-transparent -mb-2" />

              {/* Bankable 3D Chase-Cam Swept-Wing Fighter Jet */}
              <div
                style={{
                  transform: `perspective(300px) rotateX(14deg) rotateZ(${jetBank}deg)`,
                }}
                className="flex flex-col items-center transition-transform duration-150"
              >
                <FighterJet3DSvg className="w-24 sm:w-28 h-auto drop-shadow-lg" />
                {/* Soft Shadow on Cloud Deck Below */}
                <div className="w-16 h-2 rounded-full bg-[#004441]/25 -mt-1 mb-1" />
              </div>

              {/* Compact Ship Status Pills ([Combo] [♥ Lives]) */}
              <div className="inline-flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[#004441] text-[#fffafb] text-[11px] font-bold tabular-nums leading-none shadow-sm">
                  {combo}
                </span>
                <span
                  aria-label={`Nyawa pesawat ${playerHp} dari ${MAX_PLAYER_HP}`}
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#ba1a1a] text-white text-[11px] font-bold tabular-nums leading-none shadow-sm"
                >
                  <Heart className="w-2.5 h-2.5 fill-white text-white" />
                  <span>{playerHp}</span>
                </span>
              </div>
            </div>
          )}

          {/* On-Screen Floating Stitch Joystick & Circular TEMBAK Button when Cockpit is Hidden */}
          {gameState === 'playing' && !showCockpit && (
            <>
              <div
                className="absolute bottom-3 left-3 z-20 flex flex-col items-center gap-1"
                onPointerDown={(ev) => ev.stopPropagation()}
              >
                <div
                  className="relative w-20 h-20 rounded-full bg-[#201a1a]/85 border-2 border-[#857374]/50 shadow-md flex items-center justify-center"
                  role="group"
                  aria-label="Joystick Pesawat"
                >
                  <button
                    type="button"
                    onClick={() => steerJetLane('left')}
                    aria-label="Geser pesawat ke kiri"
                    className="absolute inset-y-0 left-0 w-7 rounded-l-full cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => steerJetLane('right')}
                    aria-label="Geser pesawat ke kanan"
                    className="absolute inset-y-0 right-0 w-7 rounded-r-full cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => steerJetLane('center')}
                    aria-label="Pusatkan pesawat"
                    className="w-10 h-10 rounded-full bg-[#9e2431] text-white border-2 border-[#ffb3b7]/60 shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white/85" aria-hidden="true" />
                  </button>
                </div>
                <span className="rounded-full bg-[#fffafb]/85 px-2 py-0.5 text-[11px] font-bold text-[#524344] tabular-nums shadow-sm">
                  Posisi: {positionLabel}
                </span>
              </div>

              <div
                className="absolute bottom-3 right-3 z-20 flex flex-col items-center gap-1"
                onPointerDown={(ev) => ev.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => fireAtTarget()}
                  aria-label="Tembak laser"
                  className="w-20 h-20 rounded-full bg-[#9e2431] hover:bg-[#7d061d] text-white border-4 border-[#c83e37] shadow-lg flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer"
                >
                  <Crosshair className="w-5 h-5" />
                  <span className="text-[11px] font-extrabold tracking-wide">TEMBAK</span>
                </button>
                <span className="rounded-full bg-[#fffafb]/85 px-2 py-0.5 text-[11px] font-bold text-[#524344] shadow-sm">
                  Auto + Manual
                </span>
              </div>
            </>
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
                    applyJetBank(-12)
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
                  className="py-3 rounded-xl bg-[#9e2431] hover:bg-[#7d061d] text-white font-bold text-xs inline-flex items-center justify-center gap-1 shadow-md transition cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" />
                  <span>TEMBAK</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    applyJetBank(12)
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

              <div className="rounded-2xl bg-[#004441] px-4 py-3 text-center text-white shadow-md">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#b2dfdb]">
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
