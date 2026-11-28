import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The profile data lives in the portfolio (../../src/data) so both apps share one source of truth.
  experimental: { externalDir: true },
  outputFileTracingRoot: path.join(__dirname, '../..'),
  poweredByHeader: false,
};

export default nextConfig;
