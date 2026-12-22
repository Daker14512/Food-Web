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
