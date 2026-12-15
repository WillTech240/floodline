# Floodline Arena

An interactive seat explorer for a fictional stadium, built with Vite, TypeScript, React and Three.js. It models 48 sections in two tiers with 12 rows of 18 seats per section. Prices and availability are illustrative. The chosen seat stays in memory for the current page session.

## Run

Use Node 24 and npm. Run `npm ci` and `npm run dev` for development. For a production build run `npm run build`, then `npm run preview`. The static output is in `dist`.

## Explore

Hover over a block and click to fly in. On touch, preview a block and confirm with View section. Pick a cyan seat or use the seat list. Drag or use arrow keys to look around. Recenter restores the initial sightline. Use Escape, browser Back or the on-screen controls to reverse the two flights. Focus mode hides the information bar until the close control is pressed.

Section 303, row 6, seat 11 is a reproducible sample. Select seat displays the local summary. Change seat clears the selection and returns to the block.

## Implementation

- `src/shots.ts` defines section identifiers, prices and deterministic availability.
- `src/seating.ts` defines shared coordinates, seat instancing, availability colors and raycasting.
- `src/stadium.ts` generates the architectural shell, pitch, floodlights and surrounding city.
- `src/camera.ts` computes viewpoints and interpolates each flight. `src/render.ts` handles drawing, pointer input, panning and reduced motion.
- `src/main.tsx` controls selection, keyboard navigation, history and the fallback. `src/style.css` contains layout and colors.

The uploaded recording guided timing and interactions. All stadium graphics are procedural. The older local stadium stills in `public/stills` supply approximate views when WebGL is unavailable. Inter and Archivo Narrow are bundled via Fontsource under the SIL Open Font License.
