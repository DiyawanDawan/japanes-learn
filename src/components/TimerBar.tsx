function TimerBar({ timeLeft, totalTime }) {
  const percentage = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100))
  const isUrgent = timeLeft <= 3

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-[#6f4e56] uppercase tracking-wider">Waktu Tersisa</span>
        <span
          className={`font-mono text-sm px-2.5 py-0.5 rounded-full ${
            isUrgent
              ? 'bg-[#c83e37]/15 text-[#c83e37]'
              : 'bg-[#9e2431]/10 text-[#9e2431]'
          }`}
        >
          {timeLeft} detik
        </span>
      </div>
      <div className="w-full h-2.5 rounded-full bg-[#efd5db] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isUrgent ? 'bg-[#c83e37]' : 'bg-[#9e2431]'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

export default TimerBar
