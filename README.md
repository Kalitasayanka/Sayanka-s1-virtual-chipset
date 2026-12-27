# Sayanka Chipset

An interactive fictional GPU launch by Sayanka Kalita. Hardware and specifications are fictional.

## Run locally

Use Node 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run tests with `node --test *.test.js`. For a production build run `npm run build`, then serve `dist/` or run `npm run preview`.

## Structure

- `index.html`: Opening composition, single-screen S1 picker & specifications, and footer.
- `main.js`: Scroll progress, 16-second silent launch sequence, product data, and 3D viewer controls.
- `gallery.js` & `pager.js`: Continuous scroll through the opening studio scenes, transitioning into single-scroll section stepping from *One chip, many worlds.* onward.
- `motion.js` & `motion.css`: Section-arrival animations and the navbar-to-footer `Sayanka` transition.
- `chip.js` & `chipMaps.js`: Four-layer Three.js processor with procedural noise, normal/roughness/AO maps, HDRI studio lighting, planar reflections, subsurface scattering, and subtle directional motion blur (plus CSS fallback).
- `style.css`: Responsive desktop and mobile layouts and reduced-motion rules.
- `public/`: Concept artwork and the Sayanka mark.
