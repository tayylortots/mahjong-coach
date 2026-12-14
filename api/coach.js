/*
 * /api/coach when the Vercel project builds from the repo root. The function itself lives in
 * app/api/coach.js, so it is also found when the project's Root Directory is set to `app`.
 * The config is repeated here because Vercel reads it from the entry file itself.
 */
export const config = { runtime: 'edge' }
export { default } from '../app/api/coach.js'
