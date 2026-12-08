import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(
      `\n[config] Missing required env var ${name}.\n` +
        `  Local: copy backend/.env.example to backend/.env and fill it in.\n` +
        `  Render: add it under your service -> Environment.\n`,
    );
    process.exit(1);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  isProd: process.env.NODE_ENV === 'production',
  supabaseUrl: required('SUPABASE_URL'),
  supabaseServiceKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  // Comma-separated list, trailing slashes removed so they match the browser's Origin header.
  frontendUrls: (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  bucket: 'photos',
  maxPhotoBytes: 2 * 1024 * 1024, // 2 MB per photo
  maxStripBytes: 8 * 1024 * 1024, // the finished PNG strip is bigger than a single JPEG
};
