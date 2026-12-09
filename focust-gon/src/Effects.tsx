import { useEffect } from 'react'

// Hiệu ứng phủ màn hình: pháo hoa khi học xong, ném cà chua khi bỏ cuộc. Tự tắt sau vài giây.
export function SessionEffect({ kind, onDone }: { kind: 'fireworks' | 'tomato'; onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, kind === 'fireworks' ? 3200 : 2600)
    return () => window.clearTimeout(id)
  }, [kind, onDone])

  if (kind === 'fireworks') {
    const bursts = [
      { x: 25, y: 28, color: '#ffd166', delay: 0 },
      { x: 72, y: 22, color: '#ef476f', delay: 0.35 },
      { x: 50, y: 45, color: '#06d6a0', delay: 0.7 },
      { x: 30, y: 60, color: '#4cc9f0', delay: 1.05 },
      { x: 75, y: 58, color: '#f78c6b', delay: 1.4 },
    ]
    return (
      <div className="fx-layer" role="status" aria-label="Hoàn thành phiên học">
        {bursts.map((b, i) => (
          <div key={i} className="fx-burst" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
            {Array.from({ length: 12 }, (_, k) => (
              <span
                key={k}
                className="fx-spark"
                style={{
                  background: b.color,
                  animationDelay: `${b.delay}s`,
                  ['--a' as string]: `${k * 30}deg`,
                }}
              />
            ))}
          </div>
        ))}
        <p className="fx-title">🎉 Hoàn thành! Cây đã trưởng thành</p>
      </div>
    )
  }

  return (
    <div className="fx-layer" role="status" aria-label="Đã bỏ cuộc">
      {[
        { from: -20, y: 30, delay: 0 },
        { from: 120, y: 42, delay: 0.3 },
        { from: -20, y: 55, delay: 0.6 },
        { from: 120, y: 25, delay: 0.9 },
        { from: -20, y: 68, delay: 1.2 },
      ].map((t, i) => (
        <span
          key={i}
          className="fx-tomato"
          style={{ top: `${t.y}%`, ['--from' as string]: `${t.from}vw`, animationDelay: `${t.delay}s` }}
        >
          🍅
        </span>
      ))}
      <p className="fx-title">🥀 Bạn đã bỏ cuộc, cây đã héo</p>
    </div>
  )
}
