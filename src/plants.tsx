import { useId, type ReactNode } from 'react'

// 5 loài cây, mỗi loài 3 giai đoạn: 0 = mầm, 1 = cây non, 2 = trưởng thành.
export type Species = 'oak' | 'pine' | 'birch' | 'sakura' | 'maple' | 'cactus' | 'bamboo' | 'bonsai' | 'willow' | 'coconut' | 'lotus' | 'crown'
export type PlantStage = 0 | 1 | 2

type Palette = { leaf: [string, string, string]; trunk: string; extra: string }

const palettes: Record<Species, Palette> = {
  oak: { leaf: ['#2f7a45', '#4f9d55', '#8cc66b'], trunk: '#6b4a2f', extra: '#b5d98a' },
  pine: { leaf: ['#2a7d4f', '#3c9a60', '#76c486'], trunk: '#6b4a30', extra: '#c8f0c0' },
  birch: { leaf: ['#5f9a6a', '#8dbb84', '#c3dcae'], trunk: '#efeee6', extra: '#2f2f2f' },
  sakura: { leaf: ['#e98aa8', '#f4b1c6', '#fde0ea'], trunk: '#5b3a33', extra: '#fff4f7' },
  maple: { leaf: ['#b8401f', '#e2702b', '#f4b23e'], trunk: '#5e3b26', extra: '#ffd36b' },
  cactus: { leaf: ['#2f7a55', '#47a06c', '#86cf95'], trunk: '#c97b4a', extra: '#ff7aa8' },
  bamboo: { leaf: ['#3f8c3a', '#6cb04f', '#b6dc84'], trunk: '#8fbf5a', extra: '#5d8a32' },
  bonsai: { leaf: ['#2d6b3f', '#4a8f50', '#8bbf6a'], trunk: '#5a3b28', extra: '#a6784f' },
  willow: { leaf: ['#5c8f3c', '#86b35a', '#c3de8e'], trunk: '#6a4c33', extra: '#e9f5c9' },
  coconut: { leaf: ['#2f7d3c', '#4fa152', '#9ad07a'], trunk: '#9b7246', extra: '#6b4a2a' },
  lotus: { leaf: ['#e77da5', '#f4a8c4', '#fde3ee'], trunk: '#3f8a5c', extra: '#ffd56b' },
  crown: { leaf: ['#b8862b', '#e2b84a', '#fff0a8'], trunk: '#4a3524', extra: '#9be8ff' },
}

// Cây đổi màu theo mùa: thu lá vàng đỏ, đông có tuyết, Tết hoa đỏ.
const seasonal = (species: Species, palette: Palette, month = new Date().getMonth() + 1): Palette => {
  if ((species === 'oak' || species === 'birch' || species === 'willow') && month >= 9 && month <= 11)
    return { ...palette, leaf: ['#b36a1f', '#d99a2b', '#f2cd5c'] }
  if (species === 'pine' && (month === 12 || month <= 2)) return { ...palette, extra: '#ffffff' }
  if (species === 'sakura' && month <= 2) return { ...palette, leaf: ['#d6456e', '#ef7a98', '#ffc2d2'] }
  return palette
}

// Cây trong cửa hàng (id lưu trên máy chủ, không đổi) -> loài và bảng màu riêng.
const plantSpecies: Record<string, { species: Species; palette?: Palette }> = {
  morning_sprout: { species: 'oak' },
  green_pine: { species: 'pine' },
  silver_leaf: { species: 'birch' },
  night_sakura: { species: 'sakura' },
  golden_ancient: { species: 'maple' },
  desert_cactus: { species: 'cactus' },
  lucky_bamboo: { species: 'bamboo' },
  zen_bonsai: { species: 'bonsai' },
  river_willow: { species: 'willow' },
  island_coconut: { species: 'coconut' },
  pond_lotus: { species: 'lotus' },
  focust_crown: { species: 'crown' },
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
  cactus: 'Xương rồng',
  bamboo: 'Tre',
  bonsai: 'Bonsai',
  willow: 'Liễu',
  coconut: 'Dừa',
  lotus: 'Sen',
  crown: 'Vương miện Focust',
}

export function speciesOf(plantId?: string | null) {
  const entry = (plantId && plantSpecies[plantId]) || { species: 'oak' as Species }
  return { species: entry.species, palette: seasonal(entry.species, entry.palette ?? palettes[entry.species]) }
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

function Cactus({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const spines = (x: number, y1: number, y2: number) =>
    Array.from({ length: Math.floor((y2 - y1) / 7) }, (_, i) => (
      <path key={`${x}-${i}`} d={`M${x - 2} ${y1 + i * 7} l-2.5 -1.5 M${x + 2} ${y1 + i * 7 + 3} l2.5 -1.5`} stroke={p.leaf[2]} strokeWidth=".8" />
    ))
  const pot = <path d="M44 100h32l-3 10H47Z" fill={p.trunk} />
  if (stage === 0)
    return (
      <g>
        {pot}
        <rect x="54" y="84" width="12" height="17" rx="6" fill={`url(#${id}-leaf)`} />
        {spines(60, 88, 100)}
      </g>
    )
  const h = stage === 1 ? 40 : 62
  return (
    <g>
      {pot}
      <g className="plant-sway">
        <rect x="51" y={101 - h} width="18" height={h} rx="9" fill={`url(#${id}-leaf)`} />
        <path d={`M60 ${104 - h} V100`} stroke={p.leaf[0]} strokeWidth="1.5" opacity=".5" />
        {spines(60, 106 - h, 98)}
        <path d={`M51 ${stage === 1 ? 84 : 76} h-8 a5 5 0 0 1 -5 -5 v-${stage === 1 ? 10 : 16} a5 5 0 0 1 10 0 v8 h3`} fill={p.leaf[1]} />
        {stage === 2 && <path d="M69 70 h8 a5 5 0 0 0 5 -5 v-12 a5 5 0 0 0 -10 0 v7 h-3" fill={p.leaf[1]} />}
        {stage === 2 && (
          <g>
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="60" cy="34" rx="2.6" ry="5" fill={p.extra} transform={`rotate(${a} 60 38)`} />
            ))}
            <circle cx="60" cy="38" r="2.4" fill="#ffd56b" />
          </g>
        )}
      </g>
    </g>
  )
}

function Bamboo({ stage, p }: { stage: PlantStage; p: Palette; id: string }) {
  const stalk = (x: number, top: number, key: number) => (
    <g key={key}>
      <rect x={x - 3} y={top} width="6" height={108 - top} rx="2" fill={p.trunk} />
      {Array.from({ length: Math.floor((108 - top) / 14) }, (_, i) => (
        <rect key={i} x={x - 3.6} y={top + 12 + i * 14} width="7.2" height="2" rx="1" fill={p.extra} />
      ))}
      <path d={`M${x} ${top + 6} q10 -8 18 -4 q-10 6 -18 4Z`} fill={p.leaf[1]} />
      <path d={`M${x} ${top + 14} q-10 -8 -18 -3 q10 6 18 3Z`} fill={p.leaf[0]} />
    </g>
  )
  if (stage === 0)
    return (
      <g className="plant-sway">
        <rect x="58" y="88" width="5" height="20" rx="2" fill={p.trunk} />
        <path d="M60 90 q9 -8 16 -4 q-8 6 -16 4Z" fill={p.leaf[1]} />
      </g>
    )
  return (
    <g className="plant-sway">
      {stage === 1 ? [stalk(56, 62, 1), stalk(66, 74, 2)] : [stalk(48, 30, 1), stalk(60, 18, 2), stalk(72, 40, 3)]}
      {stage === 2 && [[40, 52], [82, 60], [64, 30]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q8 -6 15 -3 q-8 5 -15 3Z`} fill={p.leaf[2]} />)}
    </g>
  )
}

function Bonsai({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const pot = <g><rect x="34" y="100" width="52" height="8" rx="2" fill="#3a5a7a" /><rect x="38" y="106" width="44" height="4" rx="1" fill="#2a4560" /></g>
  if (stage === 0) return <g>{pot}<path d="M60 100 C58 94 62 92 60 86" stroke={p.trunk} strokeWidth="3" fill="none" />{blob(60, 84, 6, p.leaf[1])}</g>
  return (
    <g>
      {pot}
      <path d={stage === 1 ? 'M58 100 C52 90 66 84 58 72' : 'M56 100 C44 88 70 80 52 64 C46 58 58 50 66 48'} stroke={`url(#${id}-trunk)`} strokeWidth={stage === 1 ? 5 : 7} fill="none" strokeLinecap="round" />
      {stage === 2 && <path d="M58 76 C68 74 76 72 84 66" stroke={p.trunk} strokeWidth="4" fill="none" strokeLinecap="round" />}
      <g className="plant-sway">
        {(stage === 1
          ? [[58, 68, 11, 0], [50, 72, 7, 1], [66, 70, 7, 2]]
          : [[66, 44, 14, 0], [52, 50, 10, 1], [78, 48, 9, 2], [86, 62, 10, 0], [94, 60, 6, 1], [42, 60, 8, 0]]
        ).map(([cx, cy, r, c], i) => <ellipse key={i} cx={cx} cy={cy} rx={r * 1.4} ry={r * 0.75} fill={p.leaf[c]} />)}
      </g>
    </g>
  )
}

function Willow({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Sprout p={p} id={id} />
  const top = stage === 1 ? 62 : 40
  const strands = stage === 1 ? 7 : 13
  return (
    <g>
      <path d={`M55 108 C57 96 56 ${top + 16} 58 ${top} L62 ${top} C63 ${top + 16} 63 96 66 108Z`} fill={`url(#${id}-trunk)`} />
      {blob(60, top, stage === 1 ? 14 : 22, p.leaf[0])}
      <g className="plant-sway">
        {Array.from({ length: strands }, (_, i) => {
          const x = 60 + (i - (strands - 1) / 2) * (stage === 1 ? 5 : 5.5)
          const len = (stage === 1 ? 26 : 50) - Math.abs(i - strands / 2) * 2
          return <path key={i} d={`M${x} ${top - 4} q${(i % 2 ? 4 : -4)} ${len / 2} 0 ${len}`} stroke={p.leaf[1 + (i % 2)]} strokeWidth="3" fill="none" strokeLinecap="round" />
        })}
      </g>
    </g>
  )
}

function Coconut({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0)
    return (
      <g>
        <ellipse cx="60" cy="102" rx="9" ry="7" fill={p.extra} />
        <path d="M60 96 q-6 -10 -14 -10 M60 96 q6 -10 14 -10" stroke={p.leaf[1]} strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
    )
  const top = stage === 1 ? 64 : 34
  const frond = (a: number, len: number, i: number) => (
    <path key={i} d={`M60 ${top} q${len * 0.5} ${-12} ${len} 6`} stroke={p.leaf[i % 3]} strokeWidth="5" fill="none" strokeLinecap="round" transform={`rotate(${a} 60 ${top})`} />
  )
  return (
    <g>
      <path d={`M57 108 C58 ${top + 30} 66 ${top + 20} 61 ${top}`} stroke={`url(#${id}-trunk)`} strokeWidth={stage === 1 ? 5 : 7} fill="none" />
      <g className="plant-sway">
        {[0, 40, 140, 180, 210, -30].map((a, i) => frond(a, stage === 1 ? 20 : 32, i))}
        {stage === 2 && [[56, 40], [64, 40], [60, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={p.extra} />)}
      </g>
    </g>
  )
}

function Lotus({ stage, p }: { stage: PlantStage; p: Palette; id: string }) {
  const pad = (cx: number, cy: number, r: number, key: number) => (
    <path key={key} d={`M${cx} ${cy} m-${r} 0 a${r} ${r * 0.45} 0 1 0 ${r * 2} 0 a${r} ${r * 0.45} 0 1 0 -${r * 2} 0 M${cx} ${cy} l${r * 0.8} -${r * 0.2}`} fill={p.trunk} stroke="#2f6b47" strokeWidth=".8" />
  )
  const petals = (cx: number, cy: number, s: number) => (
    <g>
      {[-50, -25, 0, 25, 50].map((a, i) => (
        <ellipse key={i} cx={cx} cy={cy - 9 * s} rx={4.5 * s} ry={11 * s} fill={p.leaf[i % 2 ? 1 : 0]} transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
      <circle cx={cx} cy={cy - 3 * s} r={3.2 * s} fill={p.extra} />
    </g>
  )
  return (
    <g>
      <ellipse cx="60" cy="106" rx={20 + stage * 10} ry="5" fill="#7cc4d8" opacity=".55" />
      {pad(48, 104, 9, 1)}
      {stage >= 1 && pad(74, 103, 11, 2)}
      <g className="plant-sway">
        {stage === 0 ? (
          <ellipse cx="60" cy="94" rx="5" ry="9" fill={p.leaf[1]} />
        ) : stage === 1 ? (
          <g><path d="M60 104 V84" stroke={p.trunk} strokeWidth="2.4" />{petals(60, 84, 0.8)}</g>
        ) : (
          <g>
            <path d="M60 104 V70 M70 104 V86" stroke={p.trunk} strokeWidth="2.6" />
            {petals(60, 70, 1.2)}
            <ellipse cx="70" cy="80" rx="4" ry="7" fill={p.leaf[1]} />
          </g>
        )}
      </g>
    </g>
  )
}

function Crown({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Sprout p={p} id={id} bud={p.extra} />
  const r = stage === 1 ? 16 : 26
  const cy = stage === 1 ? 64 : 48
  return (
    <g>
      <path d={`M54 108 C57 96 56 ${cy + 18} 58 ${cy + 6} L62 ${cy + 6} C64 ${cy + 18} 63 96 66 108Z`} fill={`url(#${id}-trunk)`} />
      <g className="plant-sway">
        {blob(60, cy, r, p.leaf[0])}
        {blob(60 - r * 0.7, cy + r * 0.3, r * 0.6, p.leaf[1])}
        {blob(60 + r * 0.7, cy + r * 0.3, r * 0.6, p.leaf[1])}
        {blob(60, cy - r * 0.4, r * 0.55, p.leaf[2])}
        <path d={`M${60 - r * 0.6} ${cy - r * 0.9} l${r * 0.2} ${-r * 0.5} l${r * 0.2} ${r * 0.3} l${r * 0.2} ${-r * 0.5} l${r * 0.2} ${r * 0.5} l${r * 0.2} ${-r * 0.3} l${r * 0.2} ${r * 0.5}Z`} fill="#ffd34d" stroke="#b8862b" strokeWidth="1" />
        {[[-0.5, 0.1], [0.4, -0.1], [0, 0.5]].map(([dx, dy], i) => (
          <circle key={i} cx={60 + dx * r} cy={cy + dy * r} r="2.2" fill={p.extra} className="plant-petal" style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </g>
    </g>
  )
}

const drawers: Record<Species, (props: { stage: PlantStage; p: Palette; id: string }) => ReactNode> = {
  oak: Oak,
  pine: Pine,
  birch: Birch,
  sakura: Sakura,
  maple: Maple,
  cactus: Cactus,
  bamboo: Bamboo,
  bonsai: Bonsai,
  willow: Willow,
  coconut: Coconut,
  lotus: Lotus,
  crown: Crown,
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
