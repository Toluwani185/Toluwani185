# Toluwani Ogundiji’s creative portfolio

A creative portfolio homepage with dedicated case studies for MangaVeyl, MangaVeyl Studio, Llysabel, Speedway Global Logistics, Motion Graphics and Shopify Store Design. The Llysabel case includes the captioned AI promo The Braids I Saved as a playable and downloadable MP4. The Speedway case includes three original campaign designs and a Christmas video excerpt. The Motion Graphics gallery contains all four approved videos. The Shopify case study covers My Clevora Bags, Snizzer Toys and Snizzer Wellness.

## Preview and build

Use Node.js 20 or later. From the project folder, run:

```sh
npm run dev
```

Open http://localhost:4173. The script builds the homepage and all six case study pages, then starts a local preview server. Run `npm run build` after editing the source. Use `npm run preview` if you already have a build. The deployable files are in `dist/`.

## Deploy on Vercel

Import the source folder as a Git repository in Vercel. The included `vercel.json` sets the build to `npm run build` and the output directory to `dist`. The project uses Vercel’s **Other** framework preset.

Vercel’s production hostname supplies the canonical URL, sitemap and absolute social image URL automatically. When you have a custom domain, set the Vercel production environment variable `SITE_URL` to its HTTPS origin and rebuild. Locally, you can verify the production metadata with `SITE_URL=https://your-domain.example npm run build`.

A private test build can be generated with `PORTFOLIO_PRIVATE=1 npm run build`. This adds crawler directives. Use your hosting provider’s private-access settings to restrict viewing.

See [Vercel’s build settings documentation](https://vercel.com/docs/builds/configure-a-build).

## Edit the portfolio

- `content.mjs` contains the About text, project case studies, video descriptions and the YouTube and TikTok URLs.
- Add confirmed public contact links to `profile.contact` as objects with `label` and `url`. The contact section appears when there is at least one link.
- `public/assets/` contains the portfolio artwork, approved motion exports, video posters, social banner and shared styles.
- `public/favicon.svg` is the vector icon. The alternate favicon and Apple icon are included.
- `build.mjs` renders the homepage, the project pages under `/projects/` and their metadata. Each case study has a direct URL. Older homepage links to a case or gallery item lead to the corresponding project page.

Concept covers and representative product imagery are labeled in their case studies. The Motion Graphics gallery includes player controls for each video. Review the copy, project artwork and contact preferences before publishing.
