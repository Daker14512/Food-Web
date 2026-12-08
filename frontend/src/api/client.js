import axios from 'axios'

// Vite proxy chuyển /api sang backend (localhost:5000)
export const api = axios.create({ baseURL: '/api', timeout: 10000 })

// Gắn token. Đọc từ localStorage để tránh import vòng với authStore
api.interceptors.request.use((cfg) => {
  try {
    const token = JSON.parse(localStorage.getItem('aurelia-auth'))?.state?.token
    if (token) cfg.headers.Authorization = `Bearer ${token}`
  } catch {
    // bỏ qua dữ liệu hỏng
  }
  return cfg
})

// Token hết hạn: authStore đăng ký hàm đăng xuất ở đây
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn)

api.interceptors.response.use(undefined, (err) => {
  if (err.response?.status === 401 && err.config?.headers?.Authorization) onUnauthorized()
  return Promise.reject(err)
})

// Lấy thông báo lỗi dễ đọc từ phản hồi { error, fields }
export const errMsg = (e) =>
  e?.response?.data?.error || (e?.response ? 'Something went wrong' : 'Cannot reach the server')
export const errFields = (e) => e?.response?.data?.fields || {}
