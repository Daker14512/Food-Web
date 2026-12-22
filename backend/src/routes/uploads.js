import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { HttpError } from '../util.js'

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads')

// Nhận dạng theo nội dung file, không tin tên file hay Content-Type trình duyệt gửi
function imageExt(b) {
  if (b.length > 12) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  }
  return null
}

export const adminUploads = Router()

// Admin gửi thẳng nội dung file ảnh (tối đa 5 MB). Trả { url } để lưu vào dish.image
adminUploads.post('/', requireAdmin, express.raw({ type: () => true, limit: '5mb' }), async (req, res) => {
  const ext = Buffer.isBuffer(req.body) ? imageExt(req.body) : null
  if (!ext) throw new HttpError(400, 'Please choose a JPG, PNG or WebP photo')
  const name = `${crypto.randomUUID()}.${ext}`
  await fs.mkdir(UPLOAD_DIR, { recursive: true })
  await fs.writeFile(path.join(UPLOAD_DIR, name), req.body)
  res.status(201).json({ url: `/api/uploads/${name}` })
})
