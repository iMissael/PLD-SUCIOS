/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Una segunda instancia (otra SOFOM) necesita su propia carpeta de compilación: NEXT_DIST_DIR=.next-b
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

module.exports = nextConfig;
