import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-line bg-bg2 px-5 py-10 text-center text-sm text-muted">
      <p className="font-serif text-xl tracking-[0.2em] text-gold">AURELIA</p>
      <p className="mt-3">128 Nguyen Hue Street, District 1, Ho Chi Minh City</p>
      <p>Open daily 10:00 AM – 11:00 PM</p>
      <p className="mt-6">
        © 2026 Aurelia Restaurant ·{' '}
        <Link to="/credits" className="underline hover:text-gold">Photo credits</Link>
      </p>
    </footer>
  )
}