# Color Repicker

A simple browser-based tool for replacing one color in a photo and exporting the edited result as a PNG.

![Color Repicker screenshot](docs/color-repicker-screenshot.png)

## What It Does

Color Repicker runs entirely in the browser. Upload an image, choose the color you want to replace, pick the new color, adjust the tolerance for real-world photo variation, and download the repicked image as a PNG.

## Features

- Upload or drag in a photo
- Pick source and replacement colors with color inputs or hex values
- Adjust match tolerance for compressed photos, shadows, and soft edges
- Preview the original and recolored image side by side
- Download the processed result as a PNG
- No backend, accounts, or external image processing

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL shown by Vite, usually:

```bash
http://127.0.0.1:5173/
```

## Scripts

```bash
npm run dev       # Start the local development server
npm run build     # Type-check and build for production
npm run preview   # Preview the production build
npm run test:e2e  # Run the Playwright workflow test
```

## Tech Stack

- Vite
- React
- TypeScript
- Canvas API
- Playwright

## Notes

Color replacement is done with RGB distance matching. A higher tolerance changes more near-matching pixels, which is useful for photos where the same visible color contains compression artifacts, lighting changes, or soft gradients.
