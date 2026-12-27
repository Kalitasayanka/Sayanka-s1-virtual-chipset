# Sayanka Chipset

An interactive fictional GPU launch by Sayanka Kalita, inspired by the scrolling product presentation at [Oryzo](https://oryzo.ai/). Hardware and specifications are fictional.

## Run locally

Use Node 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

For a production build run `npm run build`. Serve `dist/` at the site root or use `npm run preview`.

## Edit the experience

- `index.html` contains the opening composition and section copy.
- `main.js` controls scroll progress, the 16-second silent launch sequence, product data, and viewer interactions.
- `chip.js` builds the four-layer Three.js processor and a CSS fallback. The lid texture uses coordinates from `public/board.webp`.
- `style.css` contains viewport layouts and the reduced-motion rules.
- `public/` contains the generated concept artwork and the Sayanka mark.

Scroll through the studio, the hand interaction, the five-frame gallery and the thermal view. Hover over the hand or tap it to spin the chip. The 3D model responds to dragging or arrow keys. Use Escape to close the viewer or the mobile menu. The thermal demo illustrates a workload change and does not read sensor data.

## Local design tools

Installed with npm and Skild 0.13.1 for this project. These skills are optional for running the site and excluded from the hosted source.

- frontend-design from anthropics/skills
- threejs-animation from CloudAI-X/threejs-skills
- threejs-performance from the threejs-skills 0.1.10 npm package
