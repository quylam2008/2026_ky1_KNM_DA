import { regionNames, shopPlants, type Region } from '../supabase/functions/make-server-23149b0b/shop'

export { regionNames, type Region }

export type CatalogPlant = { id: string; name: string; price: number; vip: boolean; rare: boolean; region: Region | 'vip'; note: string }

export const plantCatalog: CatalogPlant[] = [
  ...shopPlants.map((plant) => ({ ...plant, vip: false, rare: plant.price >= 3000 })),
  { id: 'night_sakura', name: 'Sakura đêm', price: 0, vip: true, rare: true, region: 'vip', note: 'Hoa phát sáng trong đêm' },
  { id: 'golden_ancient', name: 'Cổ thụ vàng', price: 0, vip: true, rare: true, region: 'vip', note: 'Lá vàng óng ả' },
  { id: 'aurora_forest', name: 'Rừng cực quang', price: 0, vip: true, rare: true, region: 'vip', note: 'Ánh xanh tím cực quang' },
]

// Cây có ảnh tải lên Supabase Storage (bộ cây đầu tiên); cây mới vẽ bằng SVG.
export const imagePlantIds = ['morning_sprout', 'green_pine', 'silver_leaf', 'night_sakura', 'golden_ancient', 'aurora_forest']

// Cây mở khóa theo cấp bậc (kiểm tra lại trên máy chủ khi trồng).
export const tierPlants = [
  { id: 'desert_cactus', name: 'Xương rồng', tier: 'Bần nông' },
  { id: 'lucky_bamboo', name: 'Tre may mắn', tier: 'Trung nông' },
  { id: 'river_willow', name: 'Liễu bờ sông', tier: 'Phú nông' },
  { id: 'zen_bonsai', name: 'Bonsai', tier: 'Địa chủ' },
  { id: 'island_coconut', name: 'Dừa đảo', tier: 'Quý tộc' },
  { id: 'pond_lotus', name: 'Sen hồ', tier: 'Hoàng tộc' },
  { id: 'focust_crown', name: 'Vương miện Focust', tier: 'Vua chúa' },
] as const

export const tierOrder = ['Cố nông', 'Bần nông', 'Trung nông', 'Phú nông', 'Địa chủ', 'Quý tộc', 'Hoàng tộc', 'Vua chúa']

export const tierUnlockedPlantIds = (tier: string) =>
  tierPlants.filter((plant) => tierOrder.indexOf(plant.tier) <= tierOrder.indexOf(tier)).map((plant) => plant.id)

export const allPlants: { id: string; name: string; unlock: string }[] = [
  { id: '', name: 'Sồi', unlock: '' },
  ...plantCatalog.map((plant) => ({ id: plant.id, name: plant.name, unlock: plant.vip ? 'VIP' : `${plant.price} Xu` })),
  ...tierPlants.map((plant) => ({ id: plant.id, name: plant.name, unlock: `Cấp ${plant.tier}` })),
]
