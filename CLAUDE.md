# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SignageList is a curated directory of 548+ digital signage products. It's a static site built with **Hugo** using Content Adapters to generate pages from YAML data files. Product data lives as individual YAML files in `data/products/`, and Hugo generates individual product profile pages, taxonomy pages, and a filterable list page.

Site: https://signagelist.org

## Commands

```bash
# Development
bun run dev              # Start Hugo dev server
bun run build            # Build static site (hugo --minify)
bun run preview          # Preview built site

# Data tools
bun run check            # Validate all YAML files against Zod schema
bun run add              # Scaffold a new product YAML file

# Data CLI (scripts/cli.ts) — run `bun run cli help` for the full list
bun run cli <command>    # check | add | gen-og | gen-terms |
                         # sync-amazon | discover-rss | fetch-feeds | check-urls
bun run gen:og           # Generate missing OG images
# Mutating commands (sync-amazon, discover-rss) are dry-run by
# default; pass --write to persist changes.

# Linting
bun run lint             # Check TypeScript with Biome
bun run lint:fix         # Auto-fix lint issues
```

## Architecture

### Data Flow

Individual product YAML files (`data/products/*.yaml`) → Hugo Content Adapter (`content/products/_content.gotmpl`) generates pages from data → Hugo templates render product profiles, list pages, taxonomy pages → TypeScript handles client-side filtering and sorting.

### No Build Pipeline

Unlike the previous Astro+React setup, there is no preprocessing step. `hugo --minify` does everything:

- Reads YAML data files directly
- Generates all HTML pages via Content Adapters
- Compiles TypeScript via `js.Build` (esbuild)
- Processes Tailwind CSS via `css.TailwindCSS`
- Generates sitemap, robots.txt, llms.txt

### Frontend Architecture

- **Hugo** generates all HTML server-side (SSG) with Go templates
- **Content Adapters** (`content/products/_content.gotmpl`) generate pages from YAML data — no markdown content files
- **Tailwind v4** installed via Bun, processed by Hugo's `css.TailwindCSS` pipe
- **TypeScript** compiled by Hugo's `js.Build` (esbuild) — handles client-side filtering, sorting, URL sync
- **Zod** (`scripts/lib/schema.ts`) validates product data at development time

### Key Template Flow

`layouts/index.html` (homepage = product list) → `layouts/partials/filters.html` (filter controls) → `layouts/partials/product-row.html` (table rows with data-* attributes) → `assets/ts/filter.ts` (FilterEngine toggles row visibility) → `assets/ts/url-sync.ts` (syncs state to URL params)

### Product Pages

- `/products/` — Filterable product table (`layouts/products/list.html`)
- `/products/{slug}/` — G2-style product profile (`layouts/products/single.html`)
- `/categories/{name}/` — Products by category (`layouts/categories/term.html`)
- `/platforms/{name}/` — Products by platform (`layouts/platforms/term.html`)
- `/compliance/{standard}/` — Products by held compliance claim (`layouts/standards/term.html`). Taxonomy `standards`, filled by the content adapter from certified/compliant claims; each standard needs `content/standards/{slug}/_index.md` with its title, SEO title and explanation

### Companies and company changes

Ownership lives in two data sets plus one product field, all validated by `bun run check`:

- `data/companies/{slug}.yaml` is an owner: a parent group, a vendor with more than one product, or an outside buyer. Create one only when the company owns two or more listed products, has a parent, or is named in a change. Schema in `scripts/lib/companies.ts`
- `data/changes/{date}-{slug}.yaml` is something that happened to a company or its products. Ownership types (`acquisition`, `asset_purchase`, `merger`, `spin_off`) require an `acquirer`; lifecycle types (`rebrand`, `liquidation`, `shutdown`, `end_of_life`) must not have one. `company` is the company it happened to: the target, the seller, or the one closing. The filename starts with the date, as with incidents. Schema in `scripts/lib/changes.ts`
- `owner` on a product is the slug of its current owner. History is never stored on the product; it is derived from the changes that list it. The check fails when `owner` is not the acquirer of the product's latest ownership change, or a company under that acquirer

Pages: `/changes/` and `/changes/{slug}/` (`layouts/changes/`), `/companies/` and `/companies/{slug}/` (`layouts/companies/`). `layouts/partials/company/data.html` derives a company's products, subsidiaries and changes. Product pages show the owner in Details and a "Company changes" block from `layouts/partials/product/changes.html`.

### Product Data Schema

Each product YAML in `data/products/` has normalized fields: `name`, `slug`, `description`, `website`, `year_founded`, `headquarters` (always `string[]`), `owner` (company slug or null), `open_source`, `self_signup`, `discontinued`, `has_logo`, `categories`, `platforms` (top-level, always `string[]`), `models` (pricing/delivery), `stats`, `notes`, `aliases` (former slugs; each gets a redirect page), and future fields (`features`, `integrations`, `target_audience`, etc.). See `scripts/lib/schema.ts` for the full Zod schema.

### SEO

- **Schema.org**: WebSite+SearchAction, BreadcrumbList, Dataset (home), SoftwareApplication + FAQPage (products), CollectionPage + ItemList (list pages)
- **OG/Twitter Cards**: Product logos used as OG images for product pages
- **Sitemap**: Auto-generated by Hugo
- **UTM tracking**: All outbound links include `utm_source=signagelist&utm_medium=referral&utm_campaign=...`

### AI readability (GEO)

Every page ships a Markdown twin through the `md` output format: append `index.md`
to any URL (`/products/screenly/index.md`). Those are linked from each page's
`<link rel="alternate" type="text/markdown">`, so crawlers find them without
guessing.

Whole-dataset endpoints, all generated at build time:

| URL | Template | What it holds |
|-----|----------|---------------|
| `/llms.txt` | `layouts/_default/home.llms.txt` | llmstxt.org index: counts, schema description, links to every category and platform |
| `/llms-full.txt` | `layouts/_default/home.llmsfull.txt` | Every product with its full record as plain text |
| `/products.json` | `layouts/_default/home.productsjson.json` | The raw YAML records as one JSON document |
| `/index.md` | `layouts/_default/home.md` | Directory index in Markdown, linking every product |

Product prose (the visible Overview block, the visible FAQ, the FAQPage JSON-LD,
the Markdown twin and `llms-full.txt`) all come from the same three partials, so
the HTML and the machine-readable copies can never drift apart:

- `layouts/partials/product/facts.html` — derives lowest/highest monthly price, delivery models, capabilities, compliance list from the YAML
- `layouts/partials/product/summary.html` — answer-first prose summary, returns a slice of sentences
- `layouts/partials/product/faq.html` — question/answer pairs

`layouts/partials/term-intro.html` does the same job for category and platform
pages (counts of open-source, freemium and self-signup products in that term).

`robots.txt` explicitly allows the named AI crawlers (GPTBot, ClaudeBot,
PerplexityBot, Google-Extended, and so on) and points at the entry points above.

One gotcha: YAML integers reach templates as `uint64`, and Hugo's `gt`/`lt`
return false when comparing `uint64` against a float literal. Cast with `float`
before comparing prices.

## Code Style

Enforced by Biome:
- **Tabs** for indentation
- **No semicolons** (as needed)
- **Single quotes**

## Adding a Product

1. Create `data/products/{slug}.yaml` (or use `bun run add`)
2. Optionally add logo to `logos/originals/dark/` or `logos/originals/light/`, then process to `static/assets/logos/{slug}.webp`
3. Run `bun run check` to validate
4. Commit the YAML file (and logo if added)

## CI/CD

GitHub Actions (`.github/workflows/deploy.yml`) on push to `main`:

1. Installs Bun + Hugo binary
2. `bun install` + `hugo --minify`
3. Deploys to GitHub Pages

No auto-commit of generated files. No preprocessing steps.

## Key Files

| File | Purpose |
|------|---------|
| `hugo.toml` | Site config, taxonomies, output formats |
| `data/products/*.yaml` | Source of truth — one YAML per product |
| `content/products/_content.gotmpl` | Content adapter generating pages from data |
| `layouts/products/single.html` | Product profile page template |
| `layouts/products/list.html` | Filterable product table template |
| `layouts/index.html` | Homepage (renders product list) |
| `assets/ts/filter.ts` | FilterEngine — client-side filtering |
| `assets/ts/main.ts` | Entry point — wires up all interactivity |
| `assets/css/main.css` | Tailwind v4 CSS with theme tokens |
| `layouts/partials/product/*.html` | Shared product facts, summary and FAQ generators |
| `layouts/partials/schema/*.html` | Schema.org JSON-LD partials |
| `scripts/cli.ts` | Data CLI entry — dispatches to `scripts/commands/*` |
| `scripts/lib/schema.ts` | Zod schema for normalized YAML (source of truth) |
| `scripts/lib/products.ts` | Shared data layer — validated `loadProducts()` used by every command |
| `scripts/commands/*.ts` | One module per command (`check`, `gen-og`, `sync-amazon`, …) |
| `biome.json` | Biome linter configuration |
