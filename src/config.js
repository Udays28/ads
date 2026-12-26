import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env;

// cloudinary://API_KEY:API_SECRET@CLOUD_NAME, as shown on the Cloudinary dashboard.
const cloudinary = (env.CLOUDINARY_URL || '').trim().match(/^cloudinary:\/\/([^:]+):([^@]+)@([\w-]+)$/);

export const config = {
  siteUrl: (env.SITE_URL || env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  siteName: env.SITE_NAME || 'NewsBuddy',
  ownerName: env.OWNER_NAME || '',
  email: env.CONTACT_EMAIL || '',
  location: env.OWNER_LOCATION || '',
  adminPassword: env.ADMIN_PASSWORD || '',
  adsense: /^ca-pub-\d{10,20}$/.test(env.ADSENSE_CLIENT || '') ? env.ADSENSE_CLIENT : '',
  port: Number(env.PORT || 3000),
  mongoUri: (env.MONGODB_URI || '').trim(),
  dbName: env.MONGODB_DB || 'newsbuddy',
  cloudinary: cloudinary ? { key: cloudinary[1], secret: cloudinary[2], cloud: cloudinary[3] } : null,
  social: [['Instagram', 'https://www.instagram.com/new.sbuddy/'], ['Facebook', 'https://www.facebook.com/Newsbuddyfb']],
  minWords: 300,
  fetchMinutes: 30,
};

export const LANGS = ['en', 'hi'];

export const CATEGORIES = {
  india: { en: 'India', hi: 'भारत', topic: 'NATION' },
  world: { en: 'World', hi: 'दुनिया', topic: 'WORLD' },
  business: { en: 'Business', hi: 'कारोबार', topic: 'BUSINESS' },
  technology: { en: 'Technology', hi: 'टेक्नोलॉजी', topic: 'TECHNOLOGY' },
  sports: { en: 'Sports', hi: 'खेल', topic: 'SPORTS' },
  entertainment: { en: 'Entertainment', hi: 'मनोरंजन', topic: 'ENTERTAINMENT' },
};
