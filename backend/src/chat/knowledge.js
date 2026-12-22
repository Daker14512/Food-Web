// Thông tin nhà hàng mà chatbot được phép nói. Khớp với trang Contact và Footer của web
export const INFO = {
  address: '128 Nguyen Hue Street, District 1, Ho Chi Minh City',
  phone: '+84 28 3822 1234',
  email: 'reservations@aurelia.vn',
  hours: '10:00 AM – 11:00 PM',
  hoursVi: '10:00 – 23:00',
}

// Tên tiếng Việt và từ khoá (không dấu) của các món gốc, theo _id
export const DISH_VI = {
  0: ['Hàu nướng phô mai Parmesan', 'hau nuong', 'hau', 'oyster', 'oysters'],
  1: ['Salad cá hồi xông khói', 'salad ca hoi', 'ca hoi xong khoi', 'smoked salmon', 'salad'],
  2: ['Tôm sú chiên tempura', 'tempura', 'tom chien', 'tom su', 'prawn tempura'],
  3: ['Há cảo tôm hấp', 'ha cao', 'dumpling', 'dumplings'],
  4: ['Bò Wagyu A5 áp chảo', 'wagyu', 'bit tet', 'bo bit tet', 'thit bo', 'steak', 'beef'],
  5: ['Tôm hùm nướng bơ tỏi', 'tom hum', 'lobster'],
  6: ['Mì Ý sốt kem nấm truffle đen', 'mi y', 'spaghetti', 'pasta', 'truffle'],
  7: ['Vịt quay Bắc Kinh', 'vit quay', 'vit bac kinh', 'thit vit', 'peking duck', 'duck'],
  8: ['Sashimi tổng hợp', 'sashimi', 'ca song'],
  9: ['Cà ri cừu Ấn Độ', 'ca ri', 'cari', 'thit cuu', 'lamb', 'curry'],
  10: ['Cá tuyết sốt miso', 'ca tuyet', 'miso', 'cod'],
  11: ['Tiramisu truyền thống', 'tiramisu'],
  12: ['Kem cháy vani', 'kem chay', 'creme brulee', 'brulee'],
  13: ['Bánh sô-cô-la chảy', 'lava', 'socola', 'so co la', 'chocolate'],
  14: ['Panna cotta dâu', 'panna cotta', 'panna'],
  15: ['Rượu vang đỏ Bordeaux', 'vang do', 'ruou vang', 'bordeaux', 'red wine', 'wine'],
  16: ['Cocktail Aurelia', 'cocktail'],
  17: ['Matcha Nhật Bản', 'matcha', 'tra xanh'],
  18: ['Mocktail nhiệt đới', 'mocktail'],
}

export const CATEGORY_WORDS = [
  ['Starters', 'món khai vị', /\b(khai vi|starters?|appeti[sz]ers?)\b/],
  ['Mains', 'món chính', /\b(mon chinh|mains?|main courses?)\b/],
  ['Desserts', 'món tráng miệng', /\b(trang mieng|do ngot|mon ngot|desserts?|sweets?)\b/],
  ['Drinks', 'đồ uống', /\b(do uong|thuc uong|nuoc uong|drinks?|beverages?)\b/],
]

// bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng
export const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
