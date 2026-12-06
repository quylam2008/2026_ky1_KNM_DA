export const plantCatalog = [
  { id: 'morning_sprout', name: 'Mầm ban mai', price: 250, variant: 1, vip: false, rare: false },
  { id: 'green_pine', name: 'Tùng xanh', price: 480, variant: 0, vip: false, rare: false },
  { id: 'silver_leaf', name: 'Lá bạc', price: 700, variant: 2, vip: false, rare: false },
  { id: 'night_sakura', name: 'Sakura đêm', price: 0, variant: 3, vip: true, rare: true },
  { id: 'golden_ancient', name: 'Cổ thụ vàng', price: 0, variant: 1, vip: true, rare: true },
  { id: 'aurora_forest', name: 'Rừng cực quang', price: 0, variant: 2, vip: true, rare: true },
] as const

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
