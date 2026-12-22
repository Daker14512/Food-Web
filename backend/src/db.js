import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { Dish, Promo, User } from './models.js'
import { seedDishes, seedPromos } from './seed.js'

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
