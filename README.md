# DreamAiTrip (Frontend MVP)

Static multi-page website for DreamAiTrip, focused on accessible city itineraries by budget tier.

## Stack

- HTML, CSS, vanilla JavaScript
- Static data source: `assets/data/itineraries.json`
- No backend required for local run

## Local development

```bash
npm start
```

Open [http://localhost:8080](http://localhost:8080).

## Validation

```bash
npm run check
```

This validates key launch requirements:

- Required metadata exists on each HTML page
- Local `href`/`src` references resolve to real files
- `sitemap.xml` includes key pages

## Launch notes

- Canonical/OG URLs currently point to `https://dreamaitrip.com`.
  - Update if your production domain is different.
- Contact form posts to [FormSubmit](https://formsubmit.co/) via `contact.html`.
  - Replace destination email and `_next` URL as needed.
- Crawl files are included:
  - `robots.txt`
  - `sitemap.xml`
  - `site.webmanifest`
- Hosting configs included:
  - `vercel.json`
  - `netlify.toml`

## Main pages

- `/`
- `/itineraries.html`
- `/destinations.html`
- `/services.html`
- `/pricing.html`
- `/about.html`
- `/contact.html`
- `/blog.html`
- `/careers.html`
- `/privacy.html`
- `/terms.html`
