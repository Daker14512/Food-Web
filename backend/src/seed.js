// Dữ liệu gốc của menu và mã giảm giá (giá tính bằng USD)
// Ảnh nằm trong frontend/public/dishes (nguồn và giấy phép: trang /credits)
const IMAGES = [
  'oysters', 'salmon-salad', 'tempura', 'dumplings', 'wagyu', 'lobster',
  'truffle-spaghetti', 'peking-duck', 'sashimi', 'lamb-curry', 'miso-cod', 'tiramisu',
  'creme-brulee', 'lava-cake', 'panna-cotta', 'red-wine', 'cocktail', 'matcha',
  'mocktail',
]
export const seedImage = (id) => (IMAGES[id] ? `/dishes/${IMAGES[id]}.webp` : '')

const d = (id, category, emoji, name, desc, price, signature = false) =>
  ({ _id: id, category, emoji, image: seedImage(id), name, desc, price, signature, sort: id })

export const seedDishes = [
  d(0, 'Starters', '🦪', 'Baked Oysters Parmesan', 'Fresh oysters baked with garlic butter and parmesan', 18),
  d(1, 'Starters', '🥗', 'Smoked Salmon Salad', 'Micro greens, passion fruit dressing', 15),
  d(2, 'Starters', '🍤', 'Tiger Prawn Tempura', 'Crisp, served with wasabi mayo', 16),
  d(3, 'Starters', '🥟', 'Steamed Prawn Dumplings', 'Translucent wrapper, fresh prawn filling', 12),
  d(4, 'Mains', '🥩', 'Wagyu A5 Steak', 'Pan-seared, with truffle mashed potato', 125, true),
  d(5, 'Mains', '🦞', 'Butter-Grilled Lobster', 'Canadian lobster with garlic butter', 138, true),
  d(6, 'Mains', '🍝', 'Black Truffle Spaghetti', 'Fresh pasta in black truffle cream', 34, true),
  d(7, 'Mains', '🦆', 'Peking Duck', 'Crisp skin, pancakes and hoisin', 66),
  d(8, 'Mains', '🍣', 'Sashimi Selection', 'Salmon, tuna and scallop, served fresh', 50),
  d(9, 'Mains', '🍛', 'Indian Lamb Curry', 'Slow-braised 6 hours in masala', 36),
  d(10, 'Mains', '🐟', 'Miso Glazed Cod', 'Alaskan cod marinated in miso', 72),
  d(11, 'Desserts', '🍰', 'Classic Tiramisu', 'Mascarpone, espresso, cocoa', 10, true),
  d(12, 'Desserts', '🍮', 'Vanilla Crème Brûlée', 'Crisp caramel, silky custard', 9),
  d(13, 'Desserts', '🍫', 'Chocolate Lava Cake', 'Belgian chocolate with vanilla ice cream', 11),
  d(14, 'Desserts', '🍓', 'Strawberry Panna Cotta', 'Italian cream, strawberry coulis', 9),
  d(15, 'Drinks', '🍷', 'Bordeaux Red Wine', '150 ml glass, notes of ripe plum', 25),
  d(16, 'Drinks', '🍸', 'Aurelia Cocktail', 'Signature gin, lychee, rose', 18, true),
  d(17, 'Drinks', '🍵', 'Japanese Matcha', 'Hand-whisked Uji matcha', 8),
  d(18, 'Drinks', '🍹', 'Tropical Mocktail', 'Passion fruit, mango, mint', 8),
]

export const seedPromos = [{ _id: 'AURELIA10', rate: 0.1 }]

// ----- Kho mẫu -----
// GIẢ ĐỊNH: tồn kho, mức báo sắp hết và công thức dưới đây là số ước lượng để có dữ liệu chạy thử.
// Nhà hàng cần sửa lại theo thực tế ở Admin → Stock.
const ing = (id, name, unit, stock, low, ...aliases) => ({ _id: id, name, unit, stock, low, aliases })

export const seedIngredients = [
  ing('hau', 'Hàu tươi', 'pcs', 120, 24, 'hàu', 'oyster', 'oysters'),
  ing('ca-hoi', 'Cá hồi', 'g', 5000, 1000, 'salmon', 'cá hồi xông khói'),
  ing('ca-ngu', 'Cá ngừ', 'g', 3000, 600, 'tuna'),
  ing('so-diep', 'Sò điệp', 'g', 2000, 400, 'scallop', 'scallops'),
  ing('ca-tuyet', 'Cá tuyết', 'g', 4000, 800, 'cod'),
  ing('tom-su', 'Tôm sú', 'g', 6000, 1200, 'tôm', 'prawn', 'prawns', 'shrimp'),
  ing('tom-hum', 'Tôm hùm', 'pcs', 12, 3, 'lobster', 'lobsters'),
  ing('bo-wagyu', 'Bò Wagyu A5', 'g', 4000, 1000, 'thịt bò', 'bò', 'wagyu', 'beef', 'thịt bò wagyu'),
  ing('thit-cuu', 'Thịt cừu', 'g', 5000, 1000, 'cừu', 'lamb'),
  ing('vit', 'Vịt nguyên con', 'pcs', 10, 2, 'vịt', 'thịt vịt', 'duck'),
  ing('bo-lat', 'Bơ lạt', 'g', 3000, 500, 'bơ', 'butter'),
  ing('toi', 'Tỏi', 'g', 1000, 200, 'garlic'),
  ing('pho-mai-parmesan', 'Phô mai Parmesan', 'g', 1500, 300, 'parmesan', 'phô mai', 'cheese'),
  ing('mascarpone', 'Phô mai Mascarpone', 'g', 1500, 300, 'mascarpone', 'phô mai', 'cheese'),
  ing('nam-truffle', 'Nấm truffle đen', 'g', 300, 50, 'truffle', 'nấm truffle', 'nấm'),
  ing('khoai-tay', 'Khoai tây', 'g', 8000, 1500, 'potato', 'potatoes'),
  ing('mi-spaghetti', 'Mì spaghetti', 'g', 4000, 800, 'mì', 'mì ý', 'spaghetti', 'pasta'),
  ing('rau-mam', 'Rau mầm', 'g', 1500, 300, 'rau', 'micro greens', 'greens'),
  ing('bot-mi', 'Bột mì', 'g', 10000, 2000, 'bột', 'flour'),
  ing('trung-ga', 'Trứng gà', 'pcs', 120, 30, 'trứng', 'egg', 'eggs'),
  ing('duong', 'Đường', 'g', 5000, 1000, 'sugar'),
  ing('kem-tuoi', 'Kem tươi', 'ml', 5000, 1000, 'cream', 'whipping cream'),
  ing('miso', 'Tương miso', 'g', 1000, 200, 'miso'),
  ing('bot-ca-ri', 'Bột cà ri', 'g', 800, 150, 'cà ri', 'curry', 'masala'),
  ing('ca-phe', 'Cà phê espresso', 'g', 1000, 200, 'cà phê', 'espresso', 'coffee'),
  ing('so-co-la', 'Sô-cô-la Bỉ', 'g', 2000, 400, 'socola', 'sô cô la', 'chocolate'),
  ing('dau-tay', 'Dâu tây', 'g', 2000, 400, 'dâu', 'strawberry', 'strawberries'),
  ing('chanh-day', 'Chanh dây', 'g', 2000, 400, 'passion fruit', 'chanh leo'),
  ing('xoai', 'Xoài', 'g', 3000, 600, 'mango'),
  ing('vai', 'Vải', 'g', 1500, 300, 'lychee', 'quả vải'),
  ing('vang-bordeaux', 'Vang đỏ Bordeaux', 'ml', 7500, 1500, 'vang đỏ', 'rượu vang', 'red wine', 'wine'),
  ing('gin', 'Rượu gin', 'ml', 3000, 700, 'gin'),
  ing('bot-matcha', 'Bột matcha Uji', 'g', 300, 50, 'matcha', 'bột matcha'),
]

const rc = (o) => Object.entries(o).map(([ingredient, qty]) => ({ ingredient, qty }))
// Nguyên liệu chính cho một phần, theo _id của món
export const seedRecipes = {
  0: rc({ hau: 6, 'pho-mai-parmesan': 40, 'bo-lat': 25, toi: 8 }),
  1: rc({ 'ca-hoi': 90, 'rau-mam': 60, 'chanh-day': 40 }),
  2: rc({ 'tom-su': 180, 'bot-mi': 60, 'trung-ga': 1 }),
  3: rc({ 'tom-su': 120, 'bot-mi': 50 }),
  4: rc({ 'bo-wagyu': 200, 'khoai-tay': 180, 'bo-lat': 30, 'nam-truffle': 3 }),
  5: rc({ 'tom-hum': 1, 'bo-lat': 60, toi: 12 }),
  6: rc({ 'mi-spaghetti': 120, 'kem-tuoi': 100, 'nam-truffle': 6, 'pho-mai-parmesan': 20 }),
  7: rc({ vit: 1, 'bot-mi': 100 }),
  8: rc({ 'ca-hoi': 100, 'ca-ngu': 100, 'so-diep': 80 }),
  9: rc({ 'thit-cuu': 250, 'bot-ca-ri': 15, toi: 10 }),
  10: rc({ 'ca-tuyet': 200, miso: 30 }),
  11: rc({ mascarpone: 80, 'ca-phe': 10, 'trung-ga': 1, duong: 25 }),
  12: rc({ 'kem-tuoi': 120, 'trung-ga': 2, duong: 30 }),
  13: rc({ 'so-co-la': 70, 'bo-lat': 40, 'trung-ga': 2, 'bot-mi': 20 }),
  14: rc({ 'kem-tuoi': 120, 'dau-tay': 60, duong: 20 }),
  15: rc({ 'vang-bordeaux': 150 }),
  16: rc({ gin: 50, vai: 40 }),
  17: rc({ 'bot-matcha': 4 }),
  18: rc({ 'chanh-day': 60, xoai: 80 }),
}
