import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { Dish, Ingredient, Promo, User } from './models.js'
import { seedDishes, seedIngredients, seedPromos, seedRecipes } from './seed.js'

export async function connectDb(uri = config.mongoUri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  await ensureSeed()
  return mongoose.connection
}

export const disconnectDb = () => mongoose.disconnect()

// Chỉ nạp dữ liệu gốc khi collection còn trống, không ghi đè dữ liệu đã có
export async function ensureSeed() {
  if (!(await Dish.exists({}))) await Dish.insertMany(seedDishes)
  // DB tạo từ bản cũ chưa có trường image: gắn ảnh cho món gốc còn đúng tên
  if (await Dish.exists({ image: { $exists: false } })) {
    await Dish.bulkWrite(
      seedDishes.map((s) => ({
        updateOne: { filter: { _id: s._id, name: s.name, image: { $exists: false } }, update: { $set: { image: s.image } } },
      }))
    )
  }
  // DB tạo từ bản chưa có kho: thêm kho mẫu, và công thức mẫu cho món gốc còn đúng tên mà chưa từng có công thức
  if (!(await Ingredient.exists({}))) {
    await Ingredient.insertMany(seedIngredients)
    await Dish.bulkWrite(
      seedDishes.map((s) => ({
        updateOne: {
          filter: { _id: s._id, name: s.name, $or: [{ recipe: { $exists: false } }, { recipe: { $size: 0 } }] },
          update: { $set: { recipe: seedRecipes[s._id] } },
        },
      }))
    )
  }
  if (!(await Promo.exists({}))) await Promo.insertMany(seedPromos)
  if (!(await User.exists({ role: 'admin' }))) {
    await User.create({
      name: 'Aurelia Admin',
      email: 'admin@aurelia.vn',
      passwordHash: bcrypt.hashSync(config.adminPassword, 10),
      role: 'admin',
    })
  }
}
