# Luciferog • SentaX Online

3D multiplayer prototype with your character (`public/assets/model.glb`), animated lobby, room-code squads, Squad (BR) and Team Deathmatch rooms.

## Run locally
1. Install Node.js 18+
2. `npm install`
3. `npm start` → open http://localhost:3000 on 2+ devices/browsers
4. First player taps START (room code auto-generated), shares the code/invite link; friends enter it and tap START to join. Only the room leader starts the match.

## Deploy on Render
Upload this folder to a GitHub repo → Render → New Web Service → Build `npm install`, Start `npm start` (render.yaml included).
Open the Render https URL on phones (WebSocket uses wss automatically).

## Notes
- model.glb is a single static mesh (no skeleton), so animation is whole-body: idle breathing, walk bob/lean, lobby turn. Limb animation needs a rigged model (e.g. rig in Mixamo/Blender and export GLB with animations).
- Server: tested locally with 2-5 simulated clients (join, leader-only start, move relay, damage validation, path traversal block, GLB serving). Browser rendering and phone controls were NOT tested here.
- Damage is validated on the server (fixed per weapon, range and fire-rate checked), but there is no full anti-cheat, loot, zone or matchmaking.
- Three.js loads from jsDelivr (r160, ES modules): clients need internet.
