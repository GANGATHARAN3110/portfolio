# Gangatharan R — Portfolio Website

Live personal portfolio website for **Gangatharan R** (`Software Engineer | Java | Generative AI | Agentic AI`), built with plain HTML, CSS, vanilla JavaScript, and a zero-dependency Node.js HTTP server backed by JSON files on disk.

The About section includes a photo placeholder; no image is bundled. To add or replace the photograph, copy it into `public/images/` and set `candidate.photoSrc` in `data/profile.json` to its public path (for example, `/images/profile.jpg`). Leave `photoSrc` unset to keep the placeholder visible.

## Quick Start

```bash
npm install
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

To run with auto-reload during development (Node 18+):

```bash
npm run dev
```

You can also customize the port via `PORT=8080 npm start`.

## Updating Content via JSON Files

All portfolio content and submitted contact messages live in `data/` and are read/written via `lib/jsonStore.js`:

- **`data/profile.json`**: Holds candidate details, summary, snapshot card, experience timeline, featured projects, grouped skills, achievements, and education. Edit this file and refresh the browser to update the live site without touching HTML or restarting the server (`GET /api/profile` serves with `Cache-Control: no-store`).
- **`data/messages.json`**: Stores contact form submissions received via `POST /api/contact` as a JSON array (`id`, `name`, `email`, `subject`, `message`, `createdAt`).

## Project Structure

```text
gangatharan-portfolio/
├── data/
│   ├── profile.json      # Seed portfolio content
│   └── messages.json     # Persisted contact form submissions
├── lib/
│   └── jsonStore.js      # Atomic JSON read/write helper
├── public/
│   ├── css/
│   │   └── styles.css    # Architectural Slate design tokens & responsive styles
│   ├── images/
│   │   └── profile.jpg   # Optional About-section photograph (drop in this file)
│   ├── js/
│   │   └── app.js        # JSON hydration, smooth scroll, mobile menu, contact form
│   └── index.html        # Semantic HTML shell
├── package.json
├── README.md
└── server.js             # Node.js static + JSON API server
```
