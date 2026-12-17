# Floodline Arena

An interactive seat explorer for a fictional stadium, built with Vite, TypeScript, React and Three.js. It models 48 sections in two tiers with 12 rows of 18 seats per section. Prices and availability are illustrative. The chosen seat stays in memory for the current page session.

## Run

Use Node 24 and npm. Run `npm ci` and `npm run dev` for development. For a production build run `npm run build`, then `npm run preview`. The static output is in `dist`.

## Explore

Enter the stadium to open the roof. Click or tap a stand, a block and a cyan seat. The lists provide keyboard access. Scrolling down advances the current choice and scrolling up reverses the flight. Escape and browser Back also retrace the route.

Block 303, row 6, seat 11 is a reproducible sample. Compare the standard ticket with the VIP skybox, then enter the chosen view. Drag or use arrow keys to pan. Panorama plays a 12.5-second sweep. Recenter restores the sightline. Confirm ticket displays a local demo summary without placing an order.

## Implementation

- `src/shots.ts` defines section identifiers, prices and deterministic availability.
- `src/seating.ts` defines shared coordinates, seat instancing, availability colors and raycasting.
- `src/architecture.ts` animates the twelve roof panels.
- `src/stadium.ts` generates the architectural shell, pitch, floodlights and surrounding city.
- `src/camera.ts` computes viewpoints and interpolates each flight. `src/render.ts` handles drawing, pointer input, panning and reduced motion.
- `src/main.tsx` controls selection, keyboard navigation, history and the fallback. `src/style.css` contains layout and colors.

The uploaded recording guided timing and interactions. All stadium graphics are procedural. The older local stadium stills in `public/stills` supply approximate views when WebGL is unavailable. Inter and Archivo Narrow are bundled via Fontsource under the SIL Open Font License.
