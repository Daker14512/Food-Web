import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import Placeholder from './pages/Placeholder'
import Home from './pages/Home'
import Menu from './pages/Menu'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Orders from './pages/Orders'
import OrderTracking from './pages/OrderTracking'
import Reservation from './pages/Reservation'
import Contact from './pages/Contact'
import Login from './pages/Login'
import Dish from './pages/Dish'
import Credits from './pages/Credits'
import AdminLayout from './pages/admin/AdminLayout'

// Trang admin tải riêng để khách không phải tải recharts
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminReservations = lazy(() => import('./pages/admin/AdminReservations'))
const AdminMenu = lazy(() => import('./pages/admin/AdminMenu'))
const AdminStock = lazy(() => import('./pages/admin/AdminStock'))
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'))

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/dish/:id" element={<Dish />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderTracking />} />
        <Route path="/reservation" element={<Reservation />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="reservations" element={<AdminReservations />} />
          <Route path="menu" element={<AdminMenu />} />
          <Route path="stock" element={<AdminStock />} />
          <Route path="messages" element={<AdminMessages />} />
        </Route>
        <Route path="*" element={<Placeholder title="Page not found" />} />
      </Route>
    </Routes>
  )
}