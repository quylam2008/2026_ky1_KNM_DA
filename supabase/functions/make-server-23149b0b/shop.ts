// Cây bán bằng Xu, dùng chung cho app và máy chủ (máy chủ lấy giá từ đây khi trừ Xu).

export type Region = 'classic' | 'asia' | 'europe' | 'africa' | 'america' | 'antarctica'

export type ShopPlant = { id: string; name: string; price: number; region: Region; note: string }

export const regionNames: Record<Region, string> = {
  classic: 'Cơ bản',
  asia: 'Châu Á',
  europe: 'Châu Âu',
  africa: 'Châu Phi',
  america: 'Châu Mỹ',
  antarctica: 'Nam Cực',
}

export const shopPlants: ShopPlant[] = [
  { id: 'morning_sprout', name: 'Mầm ban mai', price: 250, region: 'classic', note: 'Cây sồi nhỏ cho người mới' },
  { id: 'green_pine', name: 'Tùng xanh', price: 480, region: 'classic', note: 'Xanh quanh năm' },
  { id: 'silver_leaf', name: 'Lá bạc', price: 700, region: 'classic', note: 'Thân trắng, lá bạc lấp lánh' },

  { id: 'asia_sakura', name: 'Anh đào Nhật Bản', price: 1200, region: 'asia', note: 'Hoa hồng phấn rơi theo gió' },
  { id: 'asia_ginkgo', name: 'Bạch quả', price: 1500, region: 'asia', note: 'Lá hình quạt, vàng rực mùa thu' },
  { id: 'asia_banyan', name: 'Cây đa làng', price: 1800, region: 'asia', note: 'Rễ phụ buông dài, gốc cổ thụ' },
  { id: 'asia_redmaple', name: 'Phong đỏ Kyoto', price: 2200, region: 'asia', note: 'Tán lá đỏ thẫm' },
  { id: 'asia_wisteria', name: 'Tử đằng', price: 2600, region: 'asia', note: 'Chùm hoa tím rủ xuống' },

  { id: 'europe_oak', name: 'Sồi Anh quốc', price: 1000, region: 'europe', note: 'Tán rộng, sống hàng trăm năm' },
  { id: 'europe_olive', name: 'Ô liu Địa Trung Hải', price: 1600, region: 'europe', note: 'Thân xoắn, lá xanh bạc, có quả' },
  { id: 'europe_cypress', name: 'Bách Tuscany', price: 1900, region: 'europe', note: 'Dáng thon cao như ngọn lửa' },
  { id: 'europe_apple', name: 'Táo Normandy', price: 2300, region: 'europe', note: 'Tán tròn trĩu quả đỏ' },
  { id: 'europe_spruce', name: 'Vân sam Na Uy', price: 2800, region: 'europe', note: 'Phủ tuyết trắng' },

  { id: 'africa_acacia', name: 'Keo dù Savanna', price: 1400, region: 'africa', note: 'Tán phẳng như chiếc ô' },
  { id: 'africa_date', name: 'Chà là sa mạc', price: 1700, region: 'africa', note: 'Cọ ốc đảo, chùm quả cam' },
  { id: 'africa_baobab', name: 'Bao báp', price: 2400, region: 'africa', note: 'Thân phình khổng lồ' },
  { id: 'africa_dragon', name: 'Huyết rồng Socotra', price: 3200, region: 'africa', note: 'Tán dày úp như cây nấm' },

  { id: 'america_sugarmaple', name: 'Phong đường Canada', price: 1300, region: 'america', note: 'Lá cam vàng rực' },
  { id: 'america_saguaro', name: 'Saguaro Arizona', price: 1600, region: 'america', note: 'Xương rồng khổng lồ có hoa' },
  { id: 'america_jacaranda', name: 'Phượng tím', price: 2100, region: 'america', note: 'Tán hoa tím biếc' },
  { id: 'america_sequoia', name: 'Cự sam', price: 3500, region: 'america', note: 'Cây cao nhất thế giới' },

  { id: 'antarctic_moss', name: 'Rêu Nam Cực', price: 2000, region: 'antarctica', note: 'Sống sót giữa băng giá' },
  { id: 'antarctic_icepine', name: 'Tùng băng', price: 3800, region: 'antarctica', note: 'Lá xanh băng, đọng sương giá' },
  { id: 'antarctic_crystal', name: 'Cây pha lê băng', price: 5000, region: 'antarctica', note: 'Kết tinh dưới cực quang' },
]
