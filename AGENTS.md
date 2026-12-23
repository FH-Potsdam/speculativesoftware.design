# Instructions for coding agents

Website of the exhibition _Fork the Future: Speculating with Software_: a
static site built with Astro and published to GitHub Pages. No framework
components and no CSS framework, only Astro, TypeScript and plain CSS.

## Tools

- Node and pnpm come from `mise.toml` (`mise install`). Use **pnpm**, never npm
  or yarn; `pnpm-lock.yaml` is the lockfile.
- Before you call a change done, run `pnpm format` (Prettier), `pnpm check`
  (type check) and `pnpm build`. CI runs `pnpm format:check`, `pnpm check` and
  `pnpm build` on every pull request; deploys run the type check and build.
- Formatting is Prettier's job (`.prettierrc.json`, tabs from `.editorconfig`,
  line width 100). Let it format; do not hand-format code.

## Development

When starting the dev server, use background mode:

```
pnpm astro dev --background
```

Manage the background server with `pnpm astro dev stop`, `pnpm astro dev status`,
and `pnpm astro dev logs`. It serves at http://localhost:4321.

## Where things are

| What                                                      | Where                                                     |
| --------------------------------------------------------- | --------------------------------------------------------- |
| Exhibition texts, dates, venue, metadata, share image     | `src/data/site.ts`                                        |
| Participant names, project titles and descriptions        | `src/content/projects/<slug>/index.md`                    |
| Participant page template                                 | `src/layouts/project.astro`                               |
| Turning that data into what the page shows                | `src/lib/page-model.ts`                                   |
| Links inside texts (`[text](url)`, nothing else)          | `src/lib/rich-text.ts`                                    |
| Metadata, Open Graph, JSON-LD                             | `src/layouts/default.astro`, `src/lib/structured-data.ts` |
| HTML of the page                                          | `src/components/PageContent.astro`                        |
| Gradients, rows, interaction, sound (canvas, client-side) | `src/scripts/future-gradients/`                           |
| Tuning values for the gradients                           | `src/scripts/future-gradients/config.ts`                  |
| Project header gradient and glitch settings               | `src/scripts/project-header/config.ts`                    |
| Shared typography, grid and spacing                       | `src/styles/globals.css`                                  |
| Landing page spacing and ticker speeds                    | custom properties in `src/styles/landing.css` (`:root`)   |
| Styles                                                    | `src/styles/globals.css`, `src/styles/landing.css`        |
| `/llms.txt`, `/robots.txt`, `/sitemap.xml`                | `src/pages/*.ts`                                          |
| Printed postcards: size, dots, CMYK blue                  | `src/data/postcard.ts`                                    |
| Printed postcards: layout, PDF script (`pnpm postcards`)  | `src/pages/dev/postcards/`, `scripts/postcards.ts`        |
| Fonts (local, set up in `astro.config.mjs`)               | `src/assets/fonts/`                                       |
| Plans and decisions that are not code yet                 | `docs/plans/`                                             |

## Conventions

- **Exhibition texts live in `src/data/site.ts`.** Texts may contain Markdown-style links; use `plainText()` wherever only plain text fits (meta tags, JSON-LD).
- **Projects live in `src/content/projects/<slug>/index.md`.** Use `author` and `title` for the byline and project title, `url` for the author profile and `projectUrl` for the external project. Use `keywords` for article tags. Keep images beside `index.md` and use relative paths in `splashImage` and the Markdown body. The sharing description uses `description`, then the first Markdown paragraph, then the exhibition description. The project folder name determines the URL, unless `slug` is set in the frontmatter: keep the old name there when renaming a folder, because printed postcards link to it. The homepage lists participants from this collection.
- Keep dates consistent: the displayed `dates`, the ISO `startDate`/`endDate`,
  and any dates written in descriptions or alt texts.
- Put tuning numbers in `config.ts` (script) or as custom properties in
  `globals.css` (shared styles) or `landing.css` (landing page only), with a comment on what
  they do and their unit, rather than inline in the drawing code or formulas.
- Keep text in HTML for accessibility and search engines. The landing canvas draws gradients. The project header canvas dithers the splash image or a gradient, never the text.
- The page inlines its styles (`build.inlineStylesheets: "always"`). Keep the
  page small and avoid adding dependencies without a good reason.
- Plans for larger changes go in `docs/plans/<topic>.md` with a status line at
  the top.

## Builds and deploys

- Pushing to `main` builds the site and deploys it to GitHub Pages
  (`.github/workflows/deploy.yml`).
- Pushing any other branch (except Dependabot's) deploys a preview to its own bunny.net site,
  built with `STAGING=true` (`.github/workflows/preview.yml`). The address is
  in the workflow run's summary. Deleting the branch deletes the site.
- Build with `STAGING=true` for any non-production deploy: the page then gets
  `noindex, nofollow` and `/robots.txt` leaves out the sitemap. Do not make
  `robots.txt` disallow crawling on staging: crawlers must be able to fetch the
  page to see its `noindex`.
- Design variants are developed on branches named `feat/variant-*`.

## Astro documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Adding styles](https://docs.astro.build/en/guides/styling/)
