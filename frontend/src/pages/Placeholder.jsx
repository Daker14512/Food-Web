import { Link } from 'react-router-dom'

export default function Placeholder({ title }) {
  return (
    <section className="px-5 py-32 text-center">
      <h1 className="font-serif text-4xl text-gold">{title}</h1>
      <p className="mt-3 text-muted">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="mt-6 inline-block text-gold underline">Back to home</Link>
    </section>
  )
}