import { useId, type ReactNode } from 'react'

// 5 loài cây, mỗi loài 3 giai đoạn: 0 = mầm, 1 = cây non, 2 = trưởng thành.
export type Species =
  | 'oak' | 'pine' | 'birch' | 'sakura' | 'maple' | 'cactus' | 'bamboo' | 'bonsai' | 'willow' | 'coconut' | 'lotus' | 'crown'
  | 'ginkgo' | 'banyan' | 'wisteria' | 'olive' | 'cypress' | 'apple' | 'acacia' | 'baobab' | 'dragon' | 'sequoia' | 'moss' | 'crystal'
export type PlantStage = 0 | 1 | 2

type Palette = { leaf: [string, string, string]; trunk: string; extra: string; snow?: boolean }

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
  ginkgo: { leaf: ['#c48a14', '#e6b52c', '#f8dc6a'], trunk: '#6b5038', extra: '#fff3b0' },
  banyan: { leaf: ['#25603a', '#3b8048', '#6fae62'], trunk: '#7a5d44', extra: '#8f735a' },
  wisteria: { leaf: ['#7a55b8', '#a07fd8', '#d4c0f4'], trunk: '#6a5040', extra: '#5e9a4c' },
  olive: { leaf: ['#5d7a52', '#86a07a', '#bccbb0'], trunk: '#7d6a55', extra: '#3e3a2e' },
  cypress: { leaf: ['#1f4f33', '#2f6b45', '#5b9468'], trunk: '#5a4030', extra: '#86b88f' },
  apple: { leaf: ['#3a7d3c', '#5a9e48', '#95c76c'], trunk: '#6b4a2f', extra: '#d8352a' },
  acacia: { leaf: ['#5f7d2c', '#86a33c', '#b9c96a'], trunk: '#6e5236', extra: '#e8d48a' },
  baobab: { leaf: ['#4f7a34', '#74a04a', '#a8c97a'], trunk: '#a8876a', extra: '#c9ad8f' },
  dragon: { leaf: ['#1f5a3a', '#2f7a4c', '#5aa46c'], trunk: '#b9a48c', extra: '#a52a2a' },
  sequoia: { leaf: ['#235a34', '#367a45', '#64a266'], trunk: '#8e4a2c', extra: '#b86a42' },
  moss: { leaf: ['#3f7a3a', '#5f9e4a', '#9ccc6a'], trunk: '#8a7a6a', extra: '#c8443a', snow: true },
  crystal: { leaf: ['#5fb4e0', '#9ad8f4', '#e4f7ff'], trunk: '#7fa8c8', extra: '#ffffff' },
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
  asia_sakura: { species: 'sakura' },
  asia_ginkgo: { species: 'ginkgo' },
  asia_banyan: { species: 'banyan' },
  asia_redmaple: { species: 'maple', palette: { leaf: ['#7f1616', '#b82a26', '#e4564a'], trunk: '#4a2e22', extra: '#ff8f70' } },
  asia_wisteria: { species: 'wisteria' },
  europe_oak: { species: 'oak', palette: { leaf: ['#285f36', '#3d8044', '#7aae58'], trunk: '#5e4129', extra: '#b5d98a' } },
  europe_olive: { species: 'olive' },
  europe_cypress: { species: 'cypress' },
  europe_apple: { species: 'apple' },
  europe_spruce: { species: 'pine', palette: { leaf: ['#1d5340', '#2a6d52', '#4f957a'], trunk: '#5a3e2a', extra: '#ffffff', snow: true } },
  africa_acacia: { species: 'acacia' },
  africa_date: { species: 'coconut', palette: { leaf: ['#4f7a3a', '#6e9a4a', '#a3c27a'], trunk: '#a07a4e', extra: '#e0802a' } },
  africa_baobab: { species: 'baobab' },
  africa_dragon: { species: 'dragon' },
  america_sugarmaple: { species: 'maple', palette: { leaf: ['#c0461a', '#e8822a', '#f6c444'], trunk: '#5e3b26', extra: '#ffd36b' } },
  america_saguaro: { species: 'cactus', palette: { leaf: ['#3a7350', '#559a68', '#93c99a'], trunk: '#d2a56c', extra: '#fff1f5' } },
  america_jacaranda: { species: 'sakura', palette: { leaf: ['#6847b4', '#9675d6', '#c9b5f2'], trunk: '#4f3c30', extra: '#f3edff' } },
  america_sequoia: { species: 'sequoia' },
  antarctic_moss: { species: 'moss' },
  antarctic_icepine: { species: 'pine', palette: { leaf: ['#2a6782', '#4593b0', '#9ed6ec'], trunk: '#4f5e6e', extra: '#ffffff', snow: true } },
  antarctic_crystal: { species: 'crystal' },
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
  ginkgo: 'Bạch quả',
  banyan: 'Cây đa',
  wisteria: 'Tử đằng',
  olive: 'Ô liu',
  cypress: 'Bách',
  apple: 'Táo',
  acacia: 'Keo dù',
  baobab: 'Bao báp',
  dragon: 'Huyết rồng',
  sequoia: 'Cự sam',
  moss: 'Rêu',
  crystal: 'Cây pha lê',
}

export function speciesOf(plantId?: string | null) {
  const entry = (plantId && plantSpecies[plantId]) || { species: 'oak' as Species }
  return { species: entry.species, palette: seasonal(entry.species, entry.palette ?? palettes[entry.species]) }
}

// Khối lá: thêm mảng sáng phía trên-trái và bóng phía dưới để có chiều sâu.
const blob = (cx: number, cy: number, r: number, fill: string, key?: string | number) => (
  <g key={key ?? `${cx}-${cy}-${r}`}>
    <circle cx={cx} cy={cy} r={r} fill={fill} />
    {r >= 7 && <path d={`M${cx - r * 0.86} ${cy + r * 0.35} A${r} ${r} 0 0 0 ${cx + r * 0.86} ${cy + r * 0.35} A${r * 1.15} ${r * 0.8} 0 0 1 ${cx - r * 0.86} ${cy + r * 0.35}Z`} fill="#0b2a14" opacity=".13" />}
    {r >= 7 && <circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.45} fill="#fff" opacity=".1" />}
  </g>
)

// Rải điểm đều trong hình elip (kiểu hoa hướng dương), dùng cho tán lá dày mà vẫn cố định giữa các lần vẽ.
const scatter = (n: number, cx: number, cy: number, rx: number, ry: number) =>
  Array.from({ length: n }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / n)
    const a = i * 2.39996
    return [cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a), i] as const
  })

// Vân vỏ cây: vài nét sẫm dọc thân.
const bark = (x: number, top: number, bottom: number, color = '#2b1c12') => (
  <path d={`M${x - 2} ${bottom - 2} C${x - 3} ${(top + bottom) / 2} ${x - 1} ${top + 8} ${x - 2} ${top + 2} M${x + 2.5} ${bottom - 6} C${x + 1.5} ${(top + bottom) / 2 + 4} ${x + 3} ${top + 14} ${x + 1.5} ${top + 8}`} stroke={color} strokeWidth=".9" fill="none" opacity=".35" strokeLinecap="round" />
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
      {bark(60, 66, 108)}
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
        {p.snow &&
          [[98, 34, 26], [80, 28, 24], [62, 22, 22], [46, 16, 20], [30, 10, 18]].map(([y, w, h], i) => (
            <g key={`s${i}`} fill="#fff" opacity=".92">
              <path d={`M60 ${y - h} L${60 + w * 0.32} ${y - h * 0.55} Q60 ${y - h * 0.62} ${60 - w * 0.32} ${y - h * 0.55}Z`} />
              <ellipse cx={60 - w * 0.75} cy={y - 1} rx={w * 0.2} ry="1.3" />
              <ellipse cx={60 + w * 0.7} cy={y - 1} rx={w * 0.18} ry="1.2" />
            </g>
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
      {bark(60, 66, 108)}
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


function Ginkgo({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const fan = (x: number, y: number, s: number, c: string, rot: number, key: number) => (
    <path key={key} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} d="M0 2 L-6.5 -6 Q-3 -10 0 -8.5 Q3 -10 6.5 -6 Z" fill={c} />
  )
  if (stage === 0)
    return (
      <g>
        <path d="M60 108 L60 90" stroke={p.trunk} strokeWidth="2.4" strokeLinecap="round" />
        <g className="plant-sway">{fan(60, 88, 1.3, p.leaf[1], 0, 1)}{fan(54, 94, 0.9, p.leaf[2], -40, 2)}{fan(66, 94, 0.9, p.leaf[0], 40, 3)}</g>
      </g>
    )
  const big = stage === 2
  const top = big ? 18 : 50
  return (
    <g>
      <path d={`M57 108 L58.5 ${top + 16} L61.5 ${top + 16} L63 108Z`} fill={`url(#${id}-trunk)`} />
      {big && <path d="M59.5 80 L46 66 M60.5 70 L74 56 M60 56 L50 44" stroke={p.trunk} strokeWidth="2.2" strokeLinecap="round" />}
      <g className="plant-sway">
        {scatter(big ? 70 : 26, 60, big ? 54 : 70, big ? 30 : 16, big ? 38 : 20).map(([x, y, i]) =>
          fan(x, y, big ? 1.05 : 0.9, p.leaf[i % 3], ((i * 47) % 70) - 35, i),
        )}
      </g>
      {big && [[40, 92, 0], [80, 96, 1.4], [62, 100, 2.6]].map(([x, y, d], i) => (
        <g key={`f${i}`} className="plant-petal" style={{ animationDelay: `${d}s` }}>{fan(x, y, 0.6, p.leaf[2], 20, 90 + i)}</g>
      ))}
    </g>
  )
}

function Banyan({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Sprout p={p} id={id} />
  const big = stage === 2
  const cy = big ? 42 : 64
  const w = big ? 46 : 24
  return (
    <g>
      <path d={big ? 'M46 108 C52 96 50 80 54 62 L66 62 C70 80 68 96 74 108Z' : 'M55 108 L57 72 L63 72 L65 108Z'} fill={`url(#${id}-trunk)`} />
      {big && bark(60, 62, 108)}
      {/* Rễ phụ buông từ tán xuống đất */}
      {Array.from({ length: big ? 9 : 4 }, (_, i) => {
        const x = 60 - w * 0.8 + (i * (w * 1.6)) / (big ? 8 : 3)
        return Math.abs(x - 60) < 8 ? null : (
          <path key={i} d={`M${x} ${cy + 8} C${x + (i % 2 ? 1.5 : -1.5)} ${cy + 30} ${x} ${cy + 46} ${x + (i % 2 ? 1 : -1)} 108`} stroke={p.extra} strokeWidth={i % 3 ? 1 : 1.8} fill="none" opacity=".85" />
        )
      })}
      <g className="plant-sway">
        {(big
          ? [[60, 34, 18, 0], [40, 42, 15, 0], [80, 42, 15, 0], [24, 50, 11, 1], [96, 50, 11, 1], [50, 28, 12, 1], [70, 28, 12, 2], [60, 48, 14, 1], [34, 54, 10, 2], [86, 54, 10, 2]]
          : [[60, 60, 12, 0], [48, 66, 9, 1], [72, 66, 9, 1], [60, 54, 7, 2]]
        ).map(([x, y, r, c], i) => blob(x, y, r, p.leaf[c], i))}
      </g>
    </g>
  )
}

function Wisteria({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const cluster = (x: number, y: number, len: number, c: string, key: number) => (
    <g key={key}>
      {Array.from({ length: Math.round(len / 3) }, (_, i) => (
        <circle key={i} cx={x + Math.sin(i * 1.3) * 1.2} cy={y + i * 3} r={Math.max(1.1, 2.8 - i * 0.22)} fill={c} />
      ))}
    </g>
  )
  if (stage === 0) return <Sprout p={{ ...p, leaf: [p.extra, p.extra, p.extra] }} id={id} bud={p.leaf[1]} />
  const big = stage === 2
  const top = big ? 34 : 62
  return (
    <g>
      <path d={`M56 108 C52 96 66 88 58 ${top + 20} C54 ${top + 10} 62 ${top + 4} 60 ${top}`} stroke={`url(#${id}-trunk)`} strokeWidth={big ? 6 : 4} fill="none" strokeLinecap="round" />
      <g className="plant-sway">
        {scatter(big ? 18 : 8, 60, top, big ? 34 : 16, big ? 8 : 5).map(([x, y, i]) => blob(x, y, big ? 7 : 5, i % 2 ? p.extra : '#4c8a3e', `l${i}`))}
        {scatter(big ? 16 : 7, 60, top + 6, big ? 32 : 15, big ? 4 : 2).map(([x, y, i]) =>
          cluster(x, y, (big ? 26 : 14) - (i % 4) * 3, p.leaf[i % 3], i),
        )}
      </g>
    </g>
  )
}

function Olive({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const leaf = (x: number, y: number, c: string, rot: number, key: number) => (
    <ellipse key={key} cx={x} cy={y} rx="4.6" ry="1.6" fill={c} transform={`rotate(${rot} ${x} ${y})`} />
  )
  if (stage === 0)
    return (
      <g>
        <path d="M60 108 C59 100 61 96 60 90" stroke={p.trunk} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <g className="plant-sway">{[[56, 90, -30], [64, 88, 30], [60, 84, 80]].map(([x, y, r], i) => leaf(x, y, p.leaf[i], r, i))}</g>
      </g>
    )
  const big = stage === 2
  return (
    <g>
      <path d={big ? 'M50 108 C58 98 46 86 56 74 C60 68 52 62 58 54 M68 108 C62 96 74 88 64 76 C60 70 68 64 62 56' : 'M57 108 C61 96 55 86 60 72 M62 108 C60 96 66 86 61 74'} stroke={`url(#${id}-trunk)`} strokeWidth={big ? 6 : 3.5} fill="none" strokeLinecap="round" />
      <g className="plant-sway">
        {scatter(big ? 90 : 34, 60, big ? 44 : 64, big ? 34 : 17, big ? 20 : 11).map(([x, y, i]) => leaf(x, y, p.leaf[i % 3], ((i * 53) % 120) - 60, i))}
        {big && scatter(9, 60, 48, 26, 14).map(([x, y, i]) => <circle key={`o${i}`} cx={x + 2} cy={y + 2} r="2" fill={p.extra} />)}
      </g>
    </g>
  )
}

function Cypress({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0)
    return (
      <g className="plant-sway">
        <path d="M60 108 V96" stroke={p.trunk} strokeWidth="2" />
        <path d="M60 78 C65 86 65 94 62 98 L58 98 C55 94 55 86 60 78Z" fill={`url(#${id}-leaf)`} />
      </g>
    )
  const top = stage === 1 ? 52 : 10
  return (
    <g>
      <rect x="57.5" y="98" width="5" height="10" rx="1.5" fill={p.trunk} />
      <g className="plant-sway">
        <path d={`M60 ${top} C${stage === 1 ? 69 : 73} ${top + 26} ${stage === 1 ? 70 : 75} ${top + 60} 64 100 L56 100 C${stage === 1 ? 50 : 45} ${top + 60} ${stage === 1 ? 51 : 47} ${top + 26} 60 ${top}Z`} fill={p.leaf[0]} />
        <path d={`M60 ${top + 4} C${stage === 1 ? 66 : 69} ${top + 26} ${stage === 1 ? 66 : 70} ${top + 56} 62 98 L60 98Z`} fill={p.leaf[1]} opacity=".75" />
        {Array.from({ length: stage === 1 ? 8 : 16 }, (_, i) => {
          const y = top + 8 + i * ((100 - top - 12) / (stage === 1 ? 8 : 16))
          const x = 60 + ((i % 3) - 1) * 4
          return <path key={i} d={`M${x - 3} ${y} q3 -3 6 0`} stroke={p.leaf[2]} strokeWidth="1" fill="none" opacity=".7" />
        })}
      </g>
    </g>
  )
}

function Apple({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Sprout p={p} id={id} />
  const big = stage === 2
  const fruit = (x: number, y: number, key: number) => (
    <g key={key}>
      <circle cx={x} cy={y} r={big ? 3.4 : 2.6} fill={p.extra} />
      <circle cx={x - 1} cy={y - 1} r="1" fill="#fff" opacity=".55" />
      <path d={`M${x} ${y - 3} l1 -2`} stroke="#5a3a20" strokeWidth=".8" />
    </g>
  )
  return (
    <g>
      <path d={big ? 'M54 108 C56 98 56 86 57 72 L63 72 C64 86 64 98 66 108Z' : 'M57.5 108 L58.5 76 L61.5 76 L62.5 108Z'} fill={`url(#${id}-trunk)`} />
      {big && bark(60, 72, 108)}
      {big && <path d="M58 84 L44 72 M62 80 L76 68" stroke={p.trunk} strokeWidth="2.6" strokeLinecap="round" />}
      <g className="plant-sway">
        {(big
          ? [[60, 48, 22, 0], [40, 58, 15, 0], [80, 58, 15, 0], [48, 40, 13, 1], [72, 40, 13, 1], [60, 64, 13, 1], [60, 32, 10, 2]]
          : [[60, 64, 14, 0], [49, 70, 9, 1], [71, 70, 9, 1], [60, 56, 8, 2]]
        ).map(([x, y, r, c], i) => blob(x, y, r, p.leaf[c], i))}
        {(big ? [[44, 56], [56, 44], [72, 50], [82, 62], [62, 66], [38, 64], [66, 34], [50, 66]] : [[52, 68], [66, 62], [60, 72]]).map(([x, y], i) => fruit(x, y, i))}
      </g>
    </g>
  )
}

function Acacia({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0)
    return (
      <g>
        <path d="M60 108 L60 92" stroke={p.trunk} strokeWidth="2" strokeLinecap="round" />
        <g className="plant-sway"><ellipse cx="60" cy="90" rx="10" ry="3.2" fill={p.leaf[1]} /><ellipse cx="60" cy="88" rx="6" ry="2.2" fill={p.leaf[2]} /></g>
      </g>
    )
  const big = stage === 2
  const cy = big ? 40 : 66
  return (
    <g>
      <path d={big ? `M58 108 C59 90 58 76 54 62 L44 ${cy + 6} M60 80 C64 70 70 62 78 ${cy + 4} M56 70 L62 ${cy + 2}` : `M59 108 L60 ${cy + 6} M60 84 L68 ${cy + 4}`} stroke={`url(#${id}-trunk)`} strokeWidth={big ? 4 : 2.6} fill="none" strokeLinecap="round" />
      <g className="plant-sway">
        <ellipse cx="60" cy={cy + 3} rx={big ? 44 : 22} ry={big ? 8 : 5} fill={p.leaf[0]} />
        <ellipse cx={big ? 54 : 58} cy={cy - 1} rx={big ? 36 : 18} ry={big ? 7 : 4.5} fill={p.leaf[1]} />
        <ellipse cx={big ? 64 : 62} cy={cy - 5} rx={big ? 24 : 12} ry={big ? 5 : 3} fill={p.leaf[2]} />
        {big && scatter(22, 60, cy, 40, 6).map(([x, y, i]) => <circle key={i} cx={x} cy={y} r="1.1" fill={p.extra} opacity=".8" />)}
      </g>
    </g>
  )
}

function Baobab({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0)
    return (
      <g>
        <path d="M56 108 C54 100 58 94 60 90 C62 94 66 100 64 108Z" fill={p.trunk} />
        <g className="plant-sway">{blob(60, 88, 5, p.leaf[1])}</g>
      </g>
    )
  const big = stage === 2
  const top = big ? 42 : 72
  return (
    <g>
      <path d={big ? 'M40 108 C34 92 40 70 48 54 L50 46 L70 46 L72 54 C80 70 86 92 80 108Z' : 'M50 108 C46 98 50 84 55 74 L65 74 C70 84 74 98 70 108Z'} fill={`url(#${id}-trunk)`} />
      {big && <path d="M48 104 C46 90 50 70 54 58 M60 106 V56 M72 104 C74 90 70 70 66 58" stroke="#5a4636" strokeWidth=".9" fill="none" opacity=".3" />}
      <path d={big ? `M52 ${top + 4} L38 ${top - 10} M56 ${top + 2} L50 ${top - 16} M64 ${top + 2} L70 ${top - 16} M68 ${top + 4} L84 ${top - 8} M60 ${top} V${top - 18}` : `M57 ${top + 2} L50 ${top - 8} M63 ${top + 2} L70 ${top - 8}`} stroke={p.trunk} strokeWidth={big ? 3.4 : 2.4} strokeLinecap="round" />
      <g className="plant-sway">
        {(big ? [[38, top - 12, 7], [50, top - 18, 7], [60, top - 20, 8], [70, top - 18, 7], [84, top - 10, 7], [44, top - 4, 5], [76, top - 4, 5]] : [[50, top - 10, 5], [70, top - 10, 5], [60, top - 6, 5]]).map(([x, y, r], i) =>
          blob(x, y, r, p.leaf[i % 3], i),
        )}
      </g>
    </g>
  )
}

function Dragon({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0)
    return (
      <g className="plant-sway">
        <path d="M60 108 V94" stroke={p.trunk} strokeWidth="3" />
        {[-40, -15, 15, 40].map((a, i) => <path key={i} d="M60 94 L60 80" stroke={p.leaf[i % 3]} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${a} 60 94)`} />)}
      </g>
    )
  const big = stage === 2
  const cy = big ? 44 : 70
  const rx = big ? 42 : 20
  return (
    <g>
      <path d={big ? 'M55 108 L56 84 L65 84 L66 108Z' : 'M57.5 108 L58 88 L62 88 L62.5 108Z'} fill={`url(#${id}-trunk)`} />
      {Array.from({ length: big ? 7 : 3 }, (_, i) => {
        const x = 60 - rx * 0.8 + (i * rx * 1.6) / (big ? 6 : 2)
        return <path key={i} d={`M60 ${big ? 86 : 90} C60 ${cy + 26} ${x} ${cy + 22} ${x} ${cy + 4}`} stroke={p.trunk} strokeWidth={big ? 3 : 2} fill="none" strokeLinecap="round" />
      })}
      <g className="plant-sway">
        <path d={`M${60 - rx} ${cy + 6} C${60 - rx} ${cy - rx * 0.6} ${60 + rx} ${cy - rx * 0.6} ${60 + rx} ${cy + 6} C${60 + rx * 0.5} ${cy + 10} ${60 - rx * 0.5} ${cy + 10} ${60 - rx} ${cy + 6}Z`} fill={p.leaf[0]} />
        <path d={`M${60 - rx * 0.8} ${cy + 1} C${60 - rx * 0.7} ${cy - rx * 0.45} ${60 + rx * 0.6} ${cy - rx * 0.5} ${60 + rx * 0.75} ${cy}`} stroke={p.leaf[2]} strokeWidth={big ? 3 : 2} fill="none" opacity=".6" strokeLinecap="round" />
        {scatter(big ? 40 : 14, 60, cy - rx * 0.1, rx * 0.85, rx * 0.28).map(([x, y, i]) => (
          <path key={i} d={`M${x - 2.5} ${y} l2.5 -3 l2.5 3`} stroke={p.leaf[1]} strokeWidth="1" fill="none" />
        ))}
      </g>
    </g>
  )
}

function Sequoia({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  if (stage === 0) return <Pine stage={0} p={p} id={id} />
  const big = stage === 2
  const top = big ? 6 : 50
  const clumps = big ? 7 : 3
  return (
    <g>
      <path d={big ? `M50 108 C55 96 56 60 58.5 ${top + 8} L61.5 ${top + 8} C64 60 65 96 70 108Z` : `M55 108 C57 98 58 ${top + 20} 59 ${top + 6} L61 ${top + 6} C62 ${top + 20} 63 98 65 108Z`} fill={p.trunk} />
      <path d={big ? 'M56 104 C57 80 58 50 59.5 20 M64 104 C63 80 62 50 60.5 20' : 'M58.5 104 L59.5 64'} stroke="#5a2a18" strokeWidth=".8" fill="none" opacity=".45" />
      <g className="plant-sway">
        {Array.from({ length: clumps }, (_, i) => {
          const y = top + 8 + i * ((big ? 66 : 34) / clumps)
          const w = (big ? 8 : 6) + i * (big ? 3.2 : 3.5)
          return (
            <g key={i}>
              <ellipse cx={60 - w * 0.35} cy={y + 2} rx={w * 0.7} ry={big ? 5.5 : 4.5} fill={p.leaf[0]} />
              <ellipse cx={60 + w * 0.35} cy={y} rx={w * 0.7} ry={big ? 5 : 4} fill={p.leaf[1]} />
              <ellipse cx={60 + (i % 2 ? -1 : 1) * w * 0.2} cy={y - 2.5} rx={w * 0.45} ry={big ? 3 : 2.4} fill={p.leaf[2]} />
            </g>
          )
        })}
      </g>
    </g>
  )
}

function Moss({ stage, p }: { stage: PlantStage; p: Palette; id: string }) {
  const n = [5, 9, 14][stage]
  const w = [10, 18, 28][stage]
  return (
    <g>
      <ellipse cx="60" cy="106" rx={w + 8} ry="4" fill="#e9f3f8" />
      {scatter(n, 60, 101, w, 4).map(([x, y, i]) => (
        <ellipse key={i} cx={x} cy={y} rx={4 + (i % 3)} ry={3 + (i % 2)} fill={p.leaf[i % 3]} />
      ))}
      <g className="plant-sway">
        {stage > 0 &&
          scatter(stage === 2 ? 9 : 4, 60, 98, w * 0.8, 2).map(([x, , i]) => (
            <g key={`s${i}`}>
              <path d={`M${x} 100 q${i % 2 ? 2 : -2} -8 0 ${-12 - (i % 3) * 3}`} stroke="#8a6a3a" strokeWidth=".8" fill="none" />
              <ellipse cx={x} cy={88 - (i % 3) * 3} rx="1.1" ry="2" fill={p.extra} />
            </g>
          ))}
      </g>
      {[[60 - w * 0.6, 99], [60 + w * 0.4, 97]].map(([x, y], i) => (
        <ellipse key={`n${i}`} cx={x} cy={y} rx="3" ry="1.3" fill="#fff" opacity=".9" />
      ))}
    </g>
  )
}

function Crystal({ stage, p, id }: { stage: PlantStage; p: Palette; id: string }) {
  const shard = (x: number, y: number, h: number, rot: number, c: string, key: number) => (
    <path key={key} d={`M${x} ${y} l${h * 0.22} ${-h * 0.55} l${-h * 0.22} ${-h * 0.45} l${-h * 0.22} ${h * 0.45}Z`} fill={c} opacity=".9" stroke="#fff" strokeWidth=".5" transform={`rotate(${rot} ${x} ${y})`} />
  )
  if (stage === 0)
    return <g className="plant-sway">{shard(60, 106, 18, 0, p.leaf[1], 1)}{shard(56, 106, 10, -25, p.leaf[2], 2)}{shard(64, 106, 10, 25, p.leaf[0], 3)}</g>
  const big = stage === 2
  return (
    <g>
      <path d={big ? 'M56 108 L58 50 L62 50 L64 108Z' : 'M58 108 L59 76 L61 76 L62 108Z'} fill={`url(#${id}-leaf)`} opacity=".85" />
      <g className="plant-sway">
        {(big
          ? [[60, 52, 34, 0], [56, 70, 26, -45], [64, 66, 26, 45], [58, 86, 20, -70], [62, 84, 20, 70], [52, 58, 18, -25], [68, 56, 18, 25], [60, 40, 16, 0]]
          : [[60, 78, 20, 0], [57, 88, 14, -45], [63, 86, 14, 45]]
        ).map(([x, y, h, rot], i) => shard(x, y, h, rot, p.leaf[i % 3], i))}
        {(big ? [[44, 40], [78, 36], [60, 18], [36, 66], [86, 62]] : [[50, 70], [72, 66]]).map(([x, y], i) => (
          <path key={`k${i}`} className="plant-petal" style={{ animationDelay: `${i * 0.8}s` }} d={`M${x} ${y - 3} L${x + 0.8} ${y - 0.8} L${x + 3} ${y} L${x + 0.8} ${y + 0.8} L${x} ${y + 3} L${x - 0.8} ${y + 0.8} L${x - 3} ${y} L${x - 0.8} ${y - 0.8}Z`} fill={p.extra} />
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
  ginkgo: Ginkgo,
  banyan: Banyan,
  wisteria: Wisteria,
  olive: Olive,
  cypress: Cypress,
  apple: Apple,
  acacia: Acacia,
  baobab: Baobab,
  dragon: Dragon,
  sequoia: Sequoia,
  moss: Moss,
  crystal: Crystal,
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
      {species !== 'moss' && species !== 'crystal' && species !== 'lotus' && (
        <g stroke="#6fa457" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity=".85">
          {[-1, 1].map((side) => (
            <path key={side} d={`M${60 + side * (13 + stage * 6)} 109 l${-side * 1.5} -4 M${60 + side * (15 + stage * 6)} 109 l${side * 0.5} -5 M${60 + side * (17 + stage * 6)} 109 l${side * 2} -3.5`} />
          ))}
        </g>
      )}
      <g key={stage} className="plant-grow">
        <Draw stage={stage} p={palette} id={id} />
      </g>
    </svg>
  )
}
