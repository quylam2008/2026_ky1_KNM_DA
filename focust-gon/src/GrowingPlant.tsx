import { useId } from 'react'

// Cây vẽ bằng SVG, 3 giai đoạn: 0 mầm, 1 trung, 2 trưởng thành. Mỗi loài một dáng và bảng màu riêng.
// Tán lá tô gradient tròn (sáng góc trên trái, tối phía dưới) để có khối; thân thuôn có mặt tối.

type Look = {
  shape: 'round' | 'pine' | 'blossom'
  dark: string
  mid: string
  light: string
  accent: string
  trunk: string
  trunkDark: string
}

const looks: Record<string, Look> = {
  morning_sprout: { shape: 'round', dark: '#24603a', mid: '#4f9a52', light: '#a9d886', accent: '#f4c95d', trunk: '#8a5f3c', trunkDark: '#5f3f26' },
  green_pine: { shape: 'pine', dark: '#123f2c', mid: '#21694a', light: '#4f9e72', accent: '#8a5a33', trunk: '#7a5236', trunkDark: '#4e3321' },
  silver_leaf: { shape: 'round', dark: '#5e7a74', mid: '#9db8b1', light: '#e6f0ed', accent: '#ffffff', trunk: '#e2dccf', trunkDark: '#a9a193' },
  night_sakura: { shape: 'blossom', dark: '#a23d74', mid: '#dd78aa', light: '#fbd0e3', accent: '#fff4f9', trunk: '#4a3247', trunkDark: '#2c1d2a' },
  golden_ancient: { shape: 'round', dark: '#8a5d17', mid: '#d19d32', light: '#f8dc7a', accent: '#fff6c4', trunk: '#6b4325', trunkDark: '#43291a' },
  aurora_forest: { shape: 'pine', dark: '#1d4b66', mid: '#2f7f9a', light: '#6fd8c8', accent: '#c4a1ff', trunk: '#3d4a5c', trunkDark: '#262f3c' },
}

const wiltedLook: Omit<Look, 'shape'> = {
  dark: '#7a6638',
  mid: '#a98f52',
  light: '#d2bd84',
  accent: '#c8ae70',
  trunk: '#7b5b3e',
  trunkDark: '#523a27',
}

// Vị trí các chùm lá của tán tròn (x, y, bán kính), xếp từ sau ra trước.
const canopy: [number, number, number][] = [
  [50, 30, 19], [33, 40, 14], [67, 40, 15], [41, 22, 12], [60, 21, 12],
  [27, 50, 11], [73, 51, 11], [50, 46, 16], [38, 52, 11], [62, 53, 11],
]
const smallCanopy: [number, number, number][] = [[50, 52, 12], [41, 58, 8], [59, 57, 8], [50, 45, 8]]

export function GrowingPlant({
  plantId,
  stage = 2,
  wilted = false,
  size = 120,
}: {
  plantId?: string | null
  stage?: 0 | 1 | 2
  wilted?: boolean
  size?: number
}) {
  const uid = useId().replace(/:/g, '')
  const base = looks[plantId ?? ''] ?? looks.morning_sprout
  const look = wilted ? { ...base, ...wiltedLook } : base
  const leafFill = `url(#leaf-${uid})`
  const trunkFill = `url(#trunk-${uid})`
  const blobs = stage === 2 ? canopy : smallCanopy
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="plant-sway">
      <defs>
        <radialGradient id={`leaf-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={look.light} />
          <stop offset=".55" stopColor={look.mid} />
          <stop offset="1" stopColor={look.dark} />
        </radialGradient>
        <linearGradient id={`trunk-${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor={look.trunkDark} />
          <stop offset=".45" stopColor={look.trunk} />
          <stop offset="1" stopColor={look.trunkDark} />
        </linearGradient>
        <radialGradient id={`soil-${uid}`} cx="50%" cy="30%" r="70%">
          <stop offset="0" stopColor="#8b6444" />
          <stop offset="1" stopColor="#4d3524" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="92" rx="30" ry="5" fill="#000" opacity=".16" />
      <path d="M26 91q24-10 48 0z" fill={`url(#soil-${uid})`} />
      {[30, 37, 63, 70].map((x) => (
        <path
          key={x}
          d={`M${x} 90q-1-5-3-7M${x} 90q1-6 0-9M${x} 90q2-5 4-6`}
          stroke={wilted ? '#9c8a55' : '#5c9a4c'}
          strokeWidth="1.1"
          strokeLinecap="round"
          fill="none"
        />
      ))}
      <g style={{ transformOrigin: '50px 90px', transform: wilted ? 'rotate(12deg)' : undefined }}>
        {stage === 0 && (
          <>
            <path d="M50 89q-1-9 0-17" stroke={wilted ? '#8f8050' : '#5e9a4c'} strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M50 75c-10 1-16-5-16-11 9-1 16 3 16 11z" fill={leafFill} />
            <path d="M50 75c-5-2-10-5-13-9" stroke={look.dark} strokeWidth=".8" fill="none" opacity=".5" />
            <path d="M50 72c9-2 14-8 13-14-9 0-14 6-13 14z" fill={leafFill} />
            <path d="M50 72c4-3 8-7 11-12" stroke={look.dark} strokeWidth=".8" fill="none" opacity=".5" />
          </>
        )}
        {stage > 0 && look.shape !== 'pine' && (
          <>
            {stage === 2 ? (
              <>
                <path d="M45 90c2-12 2-28 1-42h8c-1 14-1 30 1 42z" fill={trunkFill} />
                <path d="M49 66c-5-6-11-9-17-10M51 70c5-6 11-8 17-9M50 56c-3-5-7-8-11-9" stroke={look.trunk} strokeWidth="2.6" strokeLinecap="round" fill="none" />
                <path d="M47 82c1-4 1-9 1-13M52 78c0-3 0-6 1-9" stroke={look.trunkDark} strokeWidth=".7" opacity=".6" />
              </>
            ) : (
              <path d="M48 90c1-8 1-18 1-30h3c0 12 0 22 1 30z" fill={trunkFill} />
            )}
            {blobs.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill={leafFill} />
            ))}
            {/* bóng tối dưới tán để tán có chiều sâu */}
            <ellipse cx="50" cy={stage === 2 ? 60 : 62} rx={stage === 2 ? 22 : 10} ry="3.5" fill={look.dark} opacity=".35" />
            {stage === 2 &&
              [
                [36, 30], [57, 18], [68, 38], [45, 44], [28, 48], [62, 50], [50, 30], [40, 56], [74, 50],
              ].map(([x, y]) => (
                <circle
                  key={`${x}-${y}`}
                  cx={x}
                  cy={y}
                  r={look.shape === 'blossom' ? 2.6 : 1.5}
                  fill={look.accent}
                  opacity={look.shape === 'blossom' ? 0.95 : 0.8}
                />
              ))}
            {look.shape === 'blossom' && stage === 2 && !wilted && (
              <>
                <circle className="petal-fall" cx="30" cy="66" r="1.6" fill={look.light} />
                <circle className="petal-fall" cx="70" cy="62" r="1.4" fill={look.mid} style={{ animationDelay: '1.4s' }} />
              </>
            )}
          </>
        )}
        {stage > 0 && look.shape === 'pine' && (
          <>
            <path d={stage === 2 ? 'M47 90l1-26h4l1 26z' : 'M48.5 90v-18h3V90z'} fill={trunkFill} />
            {(stage === 2
              ? [
                  [70, 24, 27],
                  [56, 22, 22],
                  [42, 20, 17],
                  [28, 18, 11],
                ]
              : [
                  [74, 16, 15],
                  [64, 14, 11],
                  [54, 12, 7],
                ]
            ).map(([y, h, w], i) => (
              // mỗi tầng lá là tam giác có mép răng cưa, tầng dưới rộng hơn
              <path
                key={i}
                d={`M50 ${y - h}L${50 + w} ${y}l-${w * 0.25} -1.5l-${w * 0.25} 2l-${w * 0.25} -1.5l-${w * 0.25} 2l-${w * 0.25} -2l-${w * 0.25} 1.5l-${w * 0.25} -2l-${w * 0.25} 1.5z`}
                fill={leafFill}
              />
            ))}
            {stage === 2 &&
              [
                [44, 40], [57, 52], [38, 62], [62, 66], [50, 26],
              ].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill={look.accent} opacity=".9" />)}
          </>
        )}
      </g>
    </svg>
  )
}

/** Khớp màn HoloPlant: 0 mầm (dưới 50%), 1 trung (50-99%), 2 trưởng thành khi xong. */
export const stageOf = (progress: number): 0 | 1 | 2 => (progress < 0.5 ? 0 : progress < 1 ? 1 : 2)
