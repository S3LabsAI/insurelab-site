# insurelab-site

Static site for [insurelab.dev](https://insurelab.dev): custom software & AI tools for insurance agencies.

- `index.html`: home
- `services.html`: the nine services
- `pricing.html`: pricing overview, with one page per area: `pricing-web.html`, `pricing-custom-software.html`, `pricing-content-research.html`
- `contact.html`: book a call
- `styles.css`: design tokens and components for every page (dark only)
- `site.js`: scroll reveals, the falling tiles and the pinned "Three steps" section on the home page. All motion is off when the visitor prefers reduced motion.
- `assets/`: logo files
- `assets/vendor/matter.min.js`: Matter.js 0.20.0 (MIT, license beside it), loaded on the home page only

No build step. Deploy the repo root as a static site.

## Contact form

There is no form backend. `contact.html` shows tom@insurepages.com, and sending the form opens the visitor's email app with a message to that address, filled in from the fields (`site.js`, `form[data-mailto]`). To do: send requests from the site itself so a visitor without an email app can still reach us.
