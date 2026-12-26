# NewsBuddy

A bilingual (English and Hindi) India news blog. Headlines are collected automatically into a
private queue; a person writes and publishes each story. Needs Node 24+, a MongoDB database and,
for image uploads, a Cloudinary account.

## Run

1. `cp .env.example .env` and fill it in.
2. `npm install`
3. `npm start`
4. Site: http://localhost:3001 — admin: http://localhost:3001/admin

`npm test` runs the checks.

## Deploy on Render

1. Create a MongoDB Atlas cluster and a database user. Under Network Access, allow Render's
   outbound addresses (shown on the Render service under Connect > Outbound).
2. Copy your Cloudinary "API environment variable".
3. In Render: New > Blueprint > pick the repository, and enter the values it asks for.
   For a manual Web Service use build command `npm ci && npm test`, start command `node server.js`.
4. To use your own domain, add it under Settings > Custom Domains, then set `SITE_URL`.

An empty database is filled from `seed/posts.json` on first start. `npm run export` refreshes that
file from your database.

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
