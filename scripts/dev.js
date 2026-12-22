// Chạy cùng lúc backend (cổng 5000) và frontend Vite (cổng 5173). Ctrl+C để dừng cả hai
import { spawn } from 'node:child_process'

const run = (name, dir, color) => {
  const p = spawn('npm', ['run', 'dev'], { cwd: dir, shell: true })
  const tag = `\x1b[${color}m[${name}]\x1b[0m `
  const pipe = (src, dst) => {
    let buf = ''
    src.on('data', (d) => {
      buf += d
      const lines = buf.split(/\r?\n/)
      buf = lines.pop()
      for (const l of lines) dst.write(tag + l + '\n')
    })
  }
  pipe(p.stdout, process.stdout)
  pipe(p.stderr, process.stderr)
  p.on('exit', (code) => {
    console.log(`${tag}đã dừng (mã ${code})`)
    process.exit(code ?? 0)
  })
  return p
}

const procs = [run('api', 'backend', 33), run('web', 'frontend', 36)]
const stop = () => procs.forEach((p) => p.kill())
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
