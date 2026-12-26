# NewsBuddy

A bilingual (English and Hindi) India news blog. Headlines are collected automatically into a
private queue; a person writes and publishes each story. Needs Node 24+, no packages.

## Run

1. `cp .env.example .env` and fill it in.
2. `npm start`
3. Site: http://localhost:3001 — admin: http://localhost:3001/admin

`npm test` runs the checks.

## Deploy on Render

1. `npm run export` (copies your stories and images into `seed/`).
2. Push this folder to a GitHub repository. `.env` and `data/` are not uploaded.
3. In Render: New > Blueprint > pick the repository. It reads `render.yaml`.
4. Enter `OWNER_NAME`, `OWNER_LOCATION` and `CONTACT_EMAIL`. Leave `ADSENSE_CLIENT` and `SITE_URL` empty for now.
5. After the deploy, find `ADMIN_PASSWORD` under the service's Environment tab.
6. To use your own domain, add it under Settings > Custom Domains, then set `SITE_URL`.

The plan and disk in `render.yaml` are paid. A free service has no disk, so it would lose new
stories and messages at every restart.

`seed/` is read only when the server's database is empty. After the first deploy, write and edit
stories in the live site's admin; changes made on your computer are not copied over.

## Before applying to AdSense

No setup guarantees approval. Google decides, mainly on the quality of the stories.

- [ ] Real name and contact email set; About page is true.
- [ ] 25+ stories of 300+ words that add something of your own: context, explanation, what it means
      for readers. (Our targets, not Google rules.) Publish over several weeks.
- [ ] Both languages genuinely written, not raw machine translation.
- [ ] Only images you have the right to use.
- [ ] Site added to Google Search Console; `/sitemap.xml` submitted.
- [ ] Apply at https://adsense.google.com, put your ID in `ADSENSE_CLIENT`, restart.
      The ad script and `/ads.txt` then appear automatically.
- [ ] In AdSense, set up the consent message under Privacy & messaging.

## Note on Google News feeds

Google's news feed terms limit them to personal, non-commercial use. They are used here only as a
private list of topics; nothing from them is shown to visitors. To use other feeds (for example
publishers' own or government releases), edit `feedUrl` in `src/feeds.js`.
