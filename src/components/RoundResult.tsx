function RoundResult({
  config,
  score,
  correctCount,
  mistakes,
  passed,
  hasNextLevel,
  onRetry,
  onNextLevel,
  onBackHome,
}) {
  return (
    <div className="max-w-lg mx-auto bg-[#fffdf8] rounded-3xl p-8 shadow-[0_20px_50px_-15px_rgba(29,53,87,0.18)] text-center space-y-6">
      <div className="flex justify-center">
        <div
          className={`w-24 h-24 rounded-full flex flex-col items-center justify-center shadow-md ${
            passed
              ? 'bg-[#3f6a4f] text-[#fffdf8]'
              : 'bg-[#c83e37] text-[#fffdf8]'
          }`}
        >
          <span className="font-jp-serif text-2xl font-bold leading-none">
            {passed ? '合格' : '再戦'}
          </span>
          <span className="text-[11px] uppercase tracking-widest mt-1 opacity-90">
            {passed ? 'Lulus' : 'Coba Lagi'}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
          {config.jpTitle}
        </p>
        <h2 className="text-2xl font-bold text-[#1f2430]">{config.title}</h2>
        <p className="text-sm text-[#5d6473]">
          {passed
            ? 'Hebat! Kamu memenuhi syarat dan berhasil menyelesaikan level ini.'
            : config.requireZeroMistakes && mistakes > 0
              ? 'Belum lolos! Level ini wajib diselesaikan tanpa ada kesalahan.'
              : `Skor belum mencapai minimum (${config.minScore} poin). Ayo coba lagi!`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 bg-[#f6f1e7] rounded-2xl p-4">
        <div>
          <p className="text-xs text-[#5d6473]">Skor</p>
          <p className="text-xl font-bold text-[#1d3557]">{score}</p>
        </div>
        <div>
          <p className="text-xs text-[#5d6473]">Benar</p>
          <p className="text-xl font-bold text-[#3f6a4f]">
            {correctCount}/{config.questionCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5d6473]">Salah</p>
          <p className="text-xl font-bold text-[#c83e37]">{mistakes}</p>
        </div>
      </div>

      <div className="bg-[#f3ece0] rounded-xl px-4 py-2.5 text-xs text-[#5d6473]">
        Syarat Lulus: Minimal <strong className="text-[#1f2430]">{config.minScore}</strong> poin
        {config.requireZeroMistakes && (
          <span>
            {' '}
            &amp; <strong className="text-[#c83e37]">0 kesalahan</strong>
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <button
          type="button"
          onClick={onRetry}
          className="flex-1 py-3 px-5 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-semibold transition cursor-pointer"
        >
          Main Ulang
        </button>

        {passed && hasNextLevel && (
          <button
            type="button"
            onClick={onNextLevel}
            className="flex-1 py-3 px-5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold shadow-md transition cursor-pointer"
          >
            Lanjut Level Berikutnya
          </button>
        )}

        <button
          type="button"
          onClick={onBackHome}
          className="flex-1 py-3 px-5 rounded-xl bg-[#1d3557] hover:bg-[#162842] text-white font-semibold transition cursor-pointer"
        >
          Menu Dojo
        </button>
      </div>
    </div>
  )
}

export default RoundResult
