# Aurelia — frontend

React 19 + Vite 8 + Tailwind 4 + zustand + react-router 7. Gọi API qua `/api` (Vite proxy sang backend cổng 5000)
và Socket.IO qua `/socket.io`.

```bash
npm install
npm run dev      # http://localhost:5173, cần backend đang chạy
npm run build    # ra dist/, backend tự phục vụ thư mục này khi chạy npm start
npm run lint
```

Hướng dẫn chạy toàn bộ dự án xem `README.md` ở thư mục gốc.
