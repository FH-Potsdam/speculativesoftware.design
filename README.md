# speculativesoftware.design

Website of the exhibition _Fork the Future: Software as a Designed Medium_,
built with [Astro](https://astro.build).

## Commands

```sh
mise install   # Node and pnpm, in the versions of mise.toml
pnpm install
pnpm dev       # development server at http://localhost:4321
pnpm check     # type check
pnpm format    # format all files with Prettier
pnpm build     # static site in dist/
pnpm preview   # serve dist/
```

Pushing to `main` builds the site and publishes it to GitHub Pages. Pushing any
other branch (except Dependabot's) publishes a preview on bunny.net, at an address shown in the
workflow run's summary and in the pull request; deleting the branch deletes the
preview. Previews need the repository secret `BUNNYNET_API_KEY`.

## Project images

Keep each project’s images next to its `index.md` in `src/content/projects/<slug>/`. The folder name sets the page URL: `/participants/<slug>/`. Use `splashImage: "./splash.jpg"` for the sharing image and `![Description](./detail.jpg)` for an image in the Markdown body.

## Where things are

| What                                     | Where                                                     |
| ---------------------------------------- | --------------------------------------------------------- |
| Exhibition texts, dates, venue, metadata | `src/data/site.ts`                                        |
| Participants and project descriptions    | `src/content/projects/<slug>/index.md`                    |
| Participant page template                | `src/layouts/project.astro`                               |
| Metadata, Open Graph, JSON-LD            | `src/layouts/default.astro`, `src/lib/structured-data.ts` |
| HTML of the page                         | `src/components/PageContent.astro`                        |
| Gradients, rows, interaction, sound      | `src/scripts/future-gradients/` (tuning in `config.ts`)   |
| Styles                                   | `src/styles/globals.css`, `src/styles/landing.css`        |
| Plain text overview for agents, sitemap  | `src/pages/llms.txt.ts`, `src/pages/sitemap.xml.ts`       |
