import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The profile data lives in the portfolio (../../src/data) so both apps share one source of truth.
  experimental: { externalDir: true },
  outputFileTracingRoot: path.join(__dirname, '../..'),
  poweredByHeader: false,
  // Serverless Chrome for PDF downloads: keep it out of the bundle and ship its compressed binary.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: { '/api/pdf': ['./node_modules/@sparticuz/chromium/bin/**'] },
};

export default nextConfig;
