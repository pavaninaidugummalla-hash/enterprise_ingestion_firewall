# React + Vite frontend

This dashboard connects to the FastAPI backend through Vite's local proxy.
Install Node.js 18 or newer before running it.

## Run locally

In PowerShell, start the backend in one terminal:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --port 8001
```

In a second terminal, start the frontend:

```powershell
cd frontend-react
npm.cmd install
npm.cmd run dev
```

Open the URL Vite prints (normally `http://127.0.0.1:5173`). The Vite proxy
forwards `/api`, `/health`, and `/docs` to `http://127.0.0.1:8001`.

To use a different backend address, set `API_PROXY_TARGET` before starting
Vite, or configure `VITE_API_URL` in a local `.env` file for a production
build. See `.env.example`.

## Production build

```powershell
npm.cmd run build
npm.cmd run preview
```

Use the `.cmd` commands in PowerShell if its execution policy blocks `npm.ps1`.
