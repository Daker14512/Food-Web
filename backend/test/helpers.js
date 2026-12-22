import mongoose from 'mongoose'
import { connectDb } from '../src/db.js'

// Test cần một MongoDB đang chạy. Mỗi file test dùng một DB riêng và xoá sạch trước khi chạy
export async function testDb(name) {
  const base = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017'
  await mongoose.connect(`${base.replace(/\/$/, '')}/aurelia_test_${name}`)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  await connectDb(`${base.replace(/\/$/, '')}/aurelia_test_${name}`)
}

export function caller(base) {
  return async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    })
    const text = await res.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {
      // HTML hoặc redirect
    }
    return { status: res.status, body: json, text, location: res.headers.get('location') }
  }
}
