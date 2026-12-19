import { useCallback, useEffect, useState } from 'react'
import AboutPage from './components/AboutPage'
import Flashcards from './components/Flashcards'
import GojuonChart from './components/GojuonChart'
import Level1Quiz from './components/Level1Quiz'
import Level2Arrange from './components/Level2Arrange'
import Level3Type from './components/Level3Type'
import LevelSelect from './components/LevelSelect'
import ListeningQuiz from './components/ListeningQuiz'
import MatchingGame from './components/MatchingGame'
import Navbar from './components/Navbar'
import ShooterGame from './components/ShooterGame'
import WritingCanvas from './components/WritingCanvas'
import {
  addBonusScore,
  loadProgress,
  markSectionCompleted,
  recordCharMistake,
  reduceCharMistake,
  resetProgress,
  resetSectionProgress,
  saveLevelResult,
  saveStageResult,
} from './utils/storage'

const PAGE_TITLES = {
  null: 'ひらがな道場 (Hiragana Dojo) — Belajar Bahasa Jepang & Game Hiragana',
  1: 'Level 1: Tebak Huruf Bertahap — ひらがな道場',
  2: 'Level 2: Susun Kata Hiragana — ひらがな道場',
  3: 'Level 3: Tulis Kata Hiragana — ひらがな道場',
  canvas: 'Kanvas Menulis Hiragana — ひらがな道場',
  flashcards: 'Flashcard & Mnemonic Hiragana — ひらがな道場',
  gojuon: 'Tabel Gojūon & Dakuten — ひらがな道場',
  listening: 'Kuis Mendengar Hiragana — ひらがな道場',
  matching: 'Cocokkan Bentuk & Bacaan — ひらがな道場',
  shooter: 'Pesawat Mimis Hiragana — ひらがな道場',
  weak: 'Latih Huruf Lemah — ひらがな道場',
  about: 'Tentang Aplikasi — ひらがな道場 (Hiragana Dojo)',
}

function App() {
  const [progress, setProgress] = useState(() => loadProgress())
  const [activeLevel, setActiveLevel] = useState(null)
  const [canvasInitialChar, setCanvasInitialChar] = useState(null)

  useEffect(() => {
    document.title = PAGE_TITLES[String(activeLevel)] ?? PAGE_TITLES.null
  }, [activeLevel])

  const handleLevelComplete = useCallback((level, score, passed) => {
    const updated = saveLevelResult(level, score, passed)
    setProgress(updated)
  }, [])

  const handleStageComplete = useCallback((stageId, totalStages, score, passed) => {
    const updated = saveStageResult(stageId, totalStages, score, passed)
    setProgress(updated)
  }, [])

  const handleRecordMistake = useCallback((char) => {
    const updated = recordCharMistake(char)
    setProgress(updated)
  }, [])

  const handleClearMistake = useCallback((char) => {
    const updated = reduceCharMistake(char)
    setProgress(updated)
  }, [])

  const handleAddScore = useCallback((points) => {
    const updated = addBonusScore(points)
    setProgress(updated)
  }, [])

  const handleResetProgress = () => {
    const fresh = resetProgress()
    setProgress(fresh)
  }

  const handleCompleteSection = useCallback((sectionId) => {
    const updated = markSectionCompleted(sectionId)
    setProgress(updated)
  }, [])

  return (
    <div className="min-h-screen bg-washi pb-10">
      <Navbar
        activeLevel={activeLevel}
        totalScore={progress.totalScore}
        onNavigate={(target) => {
          if (target === 'canvas') setCanvasInitialChar(null)
          setActiveLevel(target)
        }}
      />

      <div className="px-4 sm:px-6 lg:px-8">
        {activeLevel === null && (
          <LevelSelect
            progress={progress}
            onSelectLevel={(lvl) => setActiveLevel(lvl)}
            onOpenCanvas={() => {
              setCanvasInitialChar(null)
              setActiveLevel('canvas')
            }}
            onOpenFlashcards={() => setActiveLevel('flashcards')}
            onOpenGojuon={() => setActiveLevel('gojuon')}
            onOpenListening={() => setActiveLevel('listening')}
            onOpenMatching={() => setActiveLevel('matching')}
            onOpenShooter={() => setActiveLevel('shooter')}
            onOpenWeakReview={() => setActiveLevel('weak')}
            onResetSection={(section) => {
              const updated = resetSectionProgress(section)
              setProgress(updated)
            }}
            onResetProgress={handleResetProgress}
          />
        )}

        {activeLevel === 'flashcards' && (
          <Flashcards
            onCompleteSection={() => handleCompleteSection('flashcards')}
            onBackHome={() => setActiveLevel(null)}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
          />
        )}

        {activeLevel === 'gojuon' && (
          <GojuonChart
            onCompleteSection={() => handleCompleteSection('gojuon')}
            onBackHome={() => setActiveLevel(null)}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
          />
        )}

        {activeLevel === 'listening' && (
          <ListeningQuiz
            onCompleteSection={() => handleCompleteSection('listening')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 'matching' && (
          <MatchingGame
            onCompleteSection={() => handleCompleteSection('matching')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 'shooter' && (
          <ShooterGame
            onCompleteSection={() => handleCompleteSection('shooter')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {(activeLevel === 1 || activeLevel === 'weak') && (
          <Level1Quiz
            progress={progress}
            initialWeakMode={activeLevel === 'weak'}
            onStageComplete={handleStageComplete}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onNextLevel={() => setActiveLevel(2)}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 2 && (
          <Level2Arrange
            onComplete={handleLevelComplete}
            onNextLevel={() => setActiveLevel(3)}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 3 && (
          <Level3Type
            onComplete={handleLevelComplete}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 'canvas' && (
          <WritingCanvas
            initialChar={canvasInitialChar}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {activeLevel === 'about' && (
          <AboutPage
            onBackHome={() => setActiveLevel(null)}
            onStartPath={() => setActiveLevel('flashcards')}
          />
        )}
      </div>
    </div>
  )
}

export default App
