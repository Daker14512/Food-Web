import credits from '../data/photoCredits.json'

// Giấy phép CC BY yêu cầu ghi tên tác giả, nguồn và việc ảnh đã được chỉnh sửa
export default function Credits() {
  return (
    <section className="mx-auto max-w-4xl px-5 py-16">
      <h1 className="font-serif text-4xl">Photo credits</h1>
      <p className="mt-4 max-w-2xl leading-7 text-muted">
        The photographs on this site were shared on Flickr under the{' '}
        <a href="https://creativecommons.org/licenses/by/2.0/" className="text-gold underline">Creative Commons Attribution 2.0</a> license and found through the
        Open Images dataset. They have been cropped and color-adjusted, and illustrate the dishes rather than show Aurelia&apos;s own plates.
      </p>
      <ul className="mt-10 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {credits.map((c) => (
          <li key={c.file} className="flex items-center gap-4">
            <img src={`/${c.file}`} alt="" loading="lazy" className="h-16 w-16 flex-none rounded-lg object-cover" />
            <p className="min-w-0 text-sm leading-6">
              <a href={c.source} target="_blank" rel="noreferrer" className="line-clamp-2 text-gold hover:underline">{c.title}</a>
              <span className="text-muted">{c.author}, {c.license}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
