import { useId, type ReactNode } from 'react'

// 5 loài cây, mỗi loài 3 giai đoạn: 0 = mầm, 1 = cây non, 2 = trưởng thành.
export type Species = 'oak' | 'pine' | 'birch' | 'sakura' | 'maple'
export type PlantStage = 0 | 1 | 2

type Palette = { leaf: [string, string, string]; trunk: string; extra: string }

const palettes: Record<Species, Palette> = {
  oak: { leaf: ['#2f7a45', '#4f9d55', '#8cc66b'], trunk: '#6b4a2f', extra: '#b5d98a' },
  pine: { leaf: ['#2a7d4f', '#3c9a60', '#76c486'], trunk: '#6b4a30', extra: '#c8f0c0' },
  birch: { leaf: ['#5f9a6a', '#8dbb84', '#c3dcae'], trunk: '#efeee6', extra: '#2f2f2f' },
  sakura: { leaf: ['#e98aa8', '#f4b1c6', '#fde0ea'], trunk: '#5b3a33', extra: '#fff4f7' },
  maple: { leaf: ['#b8401f', '#e2702b', '#f4b23e'], trunk: '#5e3b26', extra: '#ffd36b' },
}

// Cây trong cửa hàng (id lưu trên máy chủ, không đổi) -> loài và bảng màu riêng.
const plantSpecies: Record<string, { species: Species; palette?: Palette }> = {
  morning_sprout: { species: 'oak' },
  green_pine: { species: 'pine' },
  silver_leaf: { species: 'birch' },
  night_sakura: { species: 'sakura' },
  golden_ancient: { species: 'maple' },
  aurora_forest: {
    species: 'pine',
    palette: { leaf: ['#1d4e6b', '#2f8f8a', '#7fd6b4'], trunk: '#3d3550', extra: '#b7a4ff' },
  },
}

export const speciesNames: Record<Species, string> = {
  oak: 'Sồi',
  pine: 'Tùng',
  birch: 'Bạch dương',
  sakura: 'Anh đào',
  maple: 'Phong',
}

export function speciesOf(plantId?: string | null) {
  const entry = (plantId && plantSpecies[plantId]) || { species: 'oak' as Species }
  return { species: entry.species, palette: entry.palette ?? palettes[entry.species] }
}

const blob = (cx: number, cy: number, r: number, fill: string, key?: string | number) => (
  <circle key={key ?? `${cx}-${cy}-${r}`} cx={cx} cy={cy} r={r} fill={fill} />
)

function Sprout({ p, id, bud }: { p: Palette; id: string; bud?: string }) {
  return (
    <g>
      <path d="M60 108 C60 100 59 94 60 86" stroke="#7fae5c" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M60 92 C52 84 42 85 38 90 C45 97 54 97 60 92Z" fill={`url(#${id}-leaf)`} />
      <path d="M60 88 C66 78 78 77 83 82 C77 91 67 92 60 88Z" fill={p.leaf[1]} />
      <path d="M60 92 C52 88 46 88 41 90" stroke={p.leaf[0]} strokeWidth=".8" fill="none" opacity=".6" />
      {bud && <circle cx="60" cy="85" r="3.2" fill={bud} />}
    </g>
  )
}

function Oak({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Sprout p={p} id={id} />
  if (stage === 1)
    return (
      <g>
        <path d="M57 108 L58.5 72 L61.5 72 L63 108Z" fill={`url(#${id}-trunk)`} />
        <path d="M60 84 L50 76 M60 80 L70 72" stroke={p.trunk} strokeWidth="2" strokeLinecap="round" />
        <g className="plant-sway">
          {blob(60, 62, 17, p.leaf[0])}
          {blob(46, 70, 12, p.leaf[1])}
          {blob(74, 70, 12, p.leaf[1])}
          {blob(55, 55, 10, p.leaf[2])}
          {blob(67, 58, 8, p.leaf[2])}
        </g>
      </g>
    )
  return (
    <g>
      <path d="M52 108 C55 100 55 84 56 66 L64 66 C65 84 65 100 68 108Z" fill={`url(#${id}-trunk)`} />
      <path d="M57 86 C50 80 42 78 36 72 M63 80 C70 74 78 72 84 66 M59 74 L52 60" stroke={p.trunk} strokeWidth="3" strokeLinecap="round" fill="none" />
      <g className="plant-sway">
        {[
          [60, 44, 24, 0], [36, 58, 17, 0], [84, 56, 18, 0], [46, 38, 15, 1], [74, 36, 16, 1],
          [30, 70, 11, 1], [90, 70, 11, 1], [60, 64, 16, 1], [52, 30, 10, 2], [70, 26, 9, 2],
          [40, 50, 7, 2], [82, 46, 8, 2], [62, 48, 9, 2],
        ].map(([cx, cy, r, c], i) => blob(cx, cy, r, p.leaf[c], i))}
        {[[44, 40], [72, 32], [86, 54], [34, 60]].map(([cx, cy], i) => (
          <circle key={`h${i}`} cx={cx} cy={cy} r="2" fill="#fff" opacity=".35" />
        ))}
      </g>
    </g>
  )
}

function Pine({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const tier = (y: number, w: number, h: number, c: string, key: number) => (
    <path
      key={key}
      d={`M60 ${y - h} L${60 + w * 0.55} ${y - h * 0.35} L${60 + w * 0.35} ${y - h * 0.38} L${60 + w} ${y} L${60 - w} ${y} L${60 - w * 0.35} ${y - h * 0.38} L${60 - w * 0.55} ${y - h * 0.35}Z`}
      fill={c}
    />
  )
  if (stage === 0)
    return (
      <g>
        <path d="M60 108 L60 92" stroke="#7a5a3a" strokeWidth="2.5" strokeLinecap="round" />
        <g className="plant-sway">
          {[-50, -25, 0, 25, 50].map((a, i) => (
            <path key={i} d="M60 92 L60 78" stroke={p.leaf[1 + (i % 2)]} strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${a} 60 92)`} />
          ))}
        </g>
      </g>
    )
  if (stage === 1)
    return (
      <g>
        <rect x="57.5" y="92" width="5" height="16" rx="1.5" fill={`url(#${id}-trunk)`} />
        <g className="plant-sway">
          {tier(96, 22, 22, p.leaf[0], 1)}
          {tier(82, 17, 20, p.leaf[1], 2)}
          {tier(68, 11, 18, p.leaf[2], 3)}
        </g>
      </g>
    )
  return (
    <g>
      <rect x="56" y="94" width="8" height="14" rx="2" fill={`url(#${id}-trunk)`} />
      <g className="plant-sway">
        {tier(98, 34, 26, p.leaf[0], 1)}
        {tier(80, 28, 24, p.leaf[1], 2)}
        {tier(62, 22, 22, p.leaf[0], 3)}
        {tier(46, 16, 20, p.leaf[1], 4)}
        {tier(30, 10, 18, p.leaf[2], 5)}
        {[[48, 88], [74, 72], [52, 56], [66, 40]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.6" fill={p.extra} opacity=".8" />
        ))}
      </g>
    </g>
  )
}

function Birch({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const marks = (x: number, top: number, bottom: number, w: number) =>
    Array.from({ length: Math.floor((bottom - top) / 7) }, (_, i) => (
      <rect key={i} x={x - w / 2 + (i % 2 ? w * 0.35 : 0)} y={top + 4 + i * 7} width={w * 0.6} height="1.3" rx=".6" fill={p.extra} opacity=".75" />
    ))
  const leaves = (pts: number[][]) =>
    pts.map(([cx, cy, r, c], i) => (
      <ellipse key={i} cx={cx} cy={cy} rx={r} ry={r * 1.35} fill={p.leaf[c]} transform={`rotate(${(i * 37) % 60 - 30} ${cx} ${cy})`} />
    ))
  if (stage === 0) return <Sprout p={p} id={id} />
  if (stage === 1)
    return (
      <g>
        <rect x="58" y="66" width="4" height="42" rx="2" fill={p.trunk} />
        {marks(60, 66, 108, 4)}
        <g className="plant-sway">
          {leaves([[60, 60, 7, 0], [52, 66, 6, 1], [68, 64, 6, 1], [56, 54, 5, 2], [65, 54, 5, 2], [60, 48, 4, 1]])}
        </g>
      </g>
    )
  return (
    <g>
      <path d="M56 108 L57.5 34 L62.5 34 L64 108Z" fill={p.trunk} stroke="#cfcfc4" strokeWidth=".6" />
      {marks(60, 34, 108, 7)}
      <path d="M59 70 L46 58 M61 60 L74 48" stroke={p.trunk} strokeWidth="2" strokeLinecap="round" />
      <g className="plant-sway">
        {leaves([
          [60, 30, 8, 0], [48, 40, 7, 1], [72, 38, 7, 0], [42, 54, 7, 0], [76, 50, 7, 1],
          [54, 22, 6, 2], [66, 22, 6, 1], [38, 44, 5, 2], [82, 42, 5, 2], [60, 46, 6, 1],
          [50, 62, 6, 2], [70, 60, 6, 2], [46, 30, 5, 1], [74, 28, 5, 2],
        ])}
      </g>
    </g>
  )
}

function Sakura({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const cluster = (cx: number, cy: number, r: number, key: number) => (
    <g key={key}>
      {blob(cx, cy, r, p.leaf[0])}
      {blob(cx - r * 0.45, cy - r * 0.3, r * 0.7, p.leaf[1])}
      {blob(cx + r * 0.35, cy - r * 0.45, r * 0.5, p.leaf[2])}
    </g>
  )
  if (stage === 0) return <Sprout p={palettes.oak} id={id} bud={p.leaf[0]} />
  if (stage === 1)
    return (
      <g>
        <path d="M58 108 C58 96 61 88 58 76 M59 90 C66 84 70 80 74 72 M58 82 C52 78 48 74 46 68" stroke={p.trunk} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <g className="plant-sway">
          {cluster(58, 70, 9, 1)}
          {cluster(74, 68, 8, 2)}
          {cluster(46, 64, 7, 3)}
        </g>
      </g>
    )
  return (
    <g>
      <path d="M54 108 C56 96 58 86 55 74 C53 64 58 56 60 50 L64 50 C63 60 60 66 62 74 C64 86 64 98 68 108Z" fill={`url(#${id}-trunk)`} />
      <path d="M57 74 C46 68 38 64 30 56 M61 66 C72 60 80 56 90 50 M60 56 C56 46 54 40 50 32 M62 54 C68 44 72 38 78 32" stroke={p.trunk} strokeWidth="3" fill="none" strokeLinecap="round" />
      <g className="plant-sway">
        {[[30, 52, 12], [46, 40, 14], [62, 34, 15], [80, 38, 13], [92, 50, 11], [38, 62, 10], [72, 52, 12], [54, 52, 10]].map(
          ([cx, cy, r], i) => cluster(cx, cy, r, i),
        )}
      </g>
      {[[40, 80, 0], [76, 86, 1.2], [58, 92, 2.4], [86, 74, 3.1]].map(([x, y, d], i) => (
        <ellipse key={`p${i}`} className="plant-petal" style={{ animationDelay: `${d}s` }} cx={x} cy={y} rx="2" ry="1.3" fill={p.leaf[1]} />
      ))}
    </g>
  )
}

function Maple({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const leaf = (x: number, y: number, s: number, c: string, key: number) => (
    <path
      key={key}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -10 L2.5 -4 L8 -6 L5.5 -1 L10 1 L4 3 L5 8 L0 5 L-5 8 L-4 3 L-10 1 L-5.5 -1 L-8 -6 L-2.5 -4Z"
      fill={c}
    />
  )
  if (stage === 0)
    return (
      <g>
        <path d="M60 108 L60 88" stroke="#8a5a36" strokeWidth="2.5" strokeLinecap="round" />
        <g className="plant-sway">{leaf(60, 84, 0.9, p.leaf[1], 1)}{leaf(53, 92, 0.55, p.leaf[2], 2)}</g>
      </g>
    )
  if (stage === 1)
    return (
      <g>
        <path d="M57 108 L58.5 70 L61.5 70 L63 108Z" fill={`url(#${id}-trunk)`} />
        <g className="plant-sway">
          {blob(60, 62, 16, p.leaf[0])}
          {blob(48, 68, 10, p.leaf[1])}
          {blob(72, 68, 10, p.leaf[1])}
          {blob(60, 52, 9, p.leaf[2])}
          {leaf(52, 56, 0.5, p.extra, 9)}
        </g>
      </g>
    )
  return (
    <g>
      <path d="M53 108 C56 98 56 84 57 66 L63 66 C64 84 64 98 67 108Z" fill={`url(#${id}-trunk)`} />
      <path d="M58 80 L42 66 M62 74 L80 60" stroke={p.trunk} strokeWidth="3" strokeLinecap="round" />
      <g className="plant-sway">
        {[
          [60, 48, 26, 0], [36, 60, 16, 0], [84, 58, 17, 0], [44, 40, 14, 1], [76, 38, 15, 1],
          [60, 30, 13, 2], [30, 50, 9, 1], [90, 46, 9, 2], [62, 64, 13, 1],
        ].map(([cx, cy, r, c], i) => blob(cx, cy, r, p.leaf[c], i))}
        {[[46, 46], [70, 30], [82, 52], [56, 58], [38, 62]].map(([x, y], i) => leaf(x, y, 0.45, p.extra, 20 + i))}
      </g>
      {[[34, 84, 0.3], [82, 90, 1.6], [64, 96, 2.8]].map(([x, y, d], i) => (
        <g key={`f${i}`} className="plant-petal" style={{ animationDelay: `${d}s` }}>{leaf(x, y, 0.35, p.leaf[1], 40 + i)}</g>
      ))}
    </g>
  )
}

const drawers: Record<Species, (props: { stage: PlantStage; p: Palette; id: string }) => ReactNode> = {
  oak: Oak,
  pine: Pine,
  birch: Birch,
  sakura: Sakura,
  maple: Maple,
}

export function PlantSvg({
  plantId,
  stage,
  wilted = false,
  size = 96,
  animated = true,
  label,
}: {
  plantId?: string | null
  stage: PlantStage
  wilted?: boolean
  size?: number
  animated?: boolean
  label?: string
}) {
  const id = useId().replace(/:/g, '')
  const { species, palette } = speciesOf(plantId)
  const Draw = drawers[species]
  const name = label ?? `${speciesNames[species]} – ${wilted ? 'đã héo' : ['mầm', 'cây non', 'trưởng thành'][stage]}`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={name}
      className={`${animated ? 'plant-animated' : ''} ${wilted ? 'plant-wilted' : ''}`}
    >
      <defs>
        <linearGradient id={`${id}-trunk`} x1="0" x2="1">
          <stop offset="0" stopColor={palette.trunk} />
          <stop offset=".55" stopColor={palette.trunk} stopOpacity=".85" />
          <stop offset="1" stopColor="#2b1c12" />
        </linearGradient>
        <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={palette.leaf[2]} />
          <stop offset="1" stopColor={palette.leaf[0]} />
        </linearGradient>
        <radialGradient id={`${id}-soil`} cx=".5" cy=".3" r=".7">
          <stop offset="0" stopColor="#8a6446" />
          <stop offset="1" stopColor="#5a3d29" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="112" rx={22 + stage * 10} ry="4.5" fill="#000" opacity=".14" />
      <ellipse cx="60" cy="108.5" rx={12 + stage * 6} ry="4" fill={`url(#${id}-soil)`} />
      <g key={stage} className="plant-grow">
        <Draw stage={stage} p={palette} id={id} />
      </g>
    </svg>
  )
}
