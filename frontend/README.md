# TripEX frontend

This is the React/TypeScript interface for TripEX. For the complete local setup, optional API keys, and backend details, see the [repository README](../README.md).

Run the interface locally:

```bash
npm ci
npm run dev
```

Vite prints the local address (usually `http://localhost:5173`). The frontend uses `http://localhost:8000` for the local API by default. Set `VITE_API_URL` in `frontend/.env` only if you need to override that local address. `VITE_GOOGLE_MAPS_API_KEY` is optional and is required only for the Google Maps JavaScript map.

Useful commands:

```bash
npm run build
npm run lint
```
