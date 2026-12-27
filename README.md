# raoufrezouali.com

The portfolio of Raouf Rezouali, Junior Systems & Network Administrator:
[raoufrezouali.com](https://raoufrezouali.com)

Built with Next.js (App Router), React, TypeScript, Tailwind CSS and three.js.

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build, also type-checks
npm run lint
```

## Change the content

The text lives in JSON files, so most updates need no code:

| What                          | Where                     |
| ----------------------------- | ------------------------- |
| Headline, current role        | `src/data/home.json`      |
| Work experience               | `src/data/career.json`    |
| Education                     | `src/data/education.json` |
| Projects                      | `src/data/projects.json`  |
| Skills and the scrolling tape | `src/data/skills.json`    |
| Social links                  | `src/data/socials.json`   |
| Blog posts                    | `src/data/posts.json`     |
| Privacy policy                | `src/data/privacy.md`     |

The text of a post is in `src/data/posts/<slug>.mdx`. That is Markdown, plus the
figures listed at the end of `components` in `src/components/MDXContent.tsx`.
The Blog link in the menu, the Writing section of the home page and the
sitemap show up with the first post.

`currentRole.company` in `home.json` has to match a `name` in `career.json`:
that is how the hero finds the link to the company.

Before adding a photo to `public/img`, remove its metadata. Phone photos carry
the GPS position where they were taken.

## Generated files

| Command                       | Writes                                    | From                           |
| ----------------------------- | ----------------------------------------- | ------------------------------ |
| `npm run resume`              | `public/resume.pdf`                       | `resume/resume.html`           |
| `npm run icons`               | favicon and app icons in `public/`        | `scripts/logo.mjs`             |
| `npm run brand`               | GitHub images in `brand/`                 | `scripts/logo.mjs`             |
| `npm run http-server-preview` | the HTTP server's video in `public/video` | `scripts/http-server-preview/` |

All but `icons` use a local Chrome or Edge; set `CHROME_PATH` if it is not
found. `http-server-preview` also needs ffmpeg and Blender 4.5 or newer (set
`BLENDER` to its path), and takes about 15 minutes. The link preview image is
drawn at build time by `src/app/opengraph-image.tsx`.

## Credits

MIT licensed, see [LICENSE.txt](LICENSE.txt). Started from the portfolio
template by Ang Wei Feng (Ted). Inter and Instrument Serif are under the SIL
Open Font License (`src/assets/fonts`).
