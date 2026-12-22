// Ảnh có sẵn: /dishes/ten.webp kèm /dishes/ten-sm.webp (thu nhỏ) và /dishes/ten-depth.webp (độ sâu cho cảnh 3D)
const bundled = (src) => /^\/dishes\/[\w-]+\.webp$/.test(src || '')

export const photoOf = (dish) => dish?.image || ''
export const thumbOf = (dish) => (bundled(dish?.image) ? dish.image.replace('.webp', '-sm.webp') : photoOf(dish))
export const depthOf = (dish) => (bundled(dish?.image) ? dish.image.replace('.webp', '-depth.webp') : null)
