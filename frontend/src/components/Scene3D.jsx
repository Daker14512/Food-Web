import { useEffect, useRef, useState } from 'react'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Chỗ đặt một cảnh three.js. three.js chỉ được tải khi cần; ảnh tĩnh `children` hiện trong lúc chờ,
// và ở lại nếu máy không có WebGL hoặc người dùng tắt chuyển động.
//   load      () => import('../three/...')
//   props     tham số cho cảnh; cảnh được dựng lại khi `sceneKey` đổi
//   apiRef    nhận đối tượng điều khiển mà cảnh trả về
export default function Scene3D({ load, props, sceneKey, apiRef, className = '', children }) {
  const box = useRef(null)
  const latest = useRef(props)
  const [shown, setShown] = useState(null)

  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    if (still()) return
    let scene = null
    let gone = false
    load()
      .then((m) => {
        if (gone) return
        // Các hàm on... luôn gọi bản mới nhất, để không phải dựng lại cảnh mỗi lần render
        const p = { ...latest.current }
        for (const k of Object.keys(p)) if (typeof p[k] === 'function') p[k] = (...a) => latest.current[k]?.(...a)
        scene = m.default(box.current, { ...p, onFirstFrame: () => setShown(sceneKey) })
        if (apiRef) apiRef.current = scene
      })
      .catch((e) => console.warn('3D scene unavailable:', e.message))
    return () => {
      gone = true
      if (apiRef) apiRef.current = null
      scene?.dispose()
    }
    // load và apiRef không đổi trong suốt vòng đời
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey])

  const ready = shown === sceneKey
  return (
    <div className={`relative ${className}`}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'pointer-events-none opacity-0' : ''}`} aria-hidden={ready}>
        {children}
      </div>
      <div ref={box} className={`absolute inset-0 transition-opacity duration-700 ${ready ? '' : 'pointer-events-none opacity-0'}`} />
    </div>
  )
}
