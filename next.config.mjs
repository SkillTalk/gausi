/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    typedRoutes: true,
  },
  images: {
    // Serve modern formats; browser picks the best it supports
    formats: ['image/avif', 'image/webp'],
    // Cache optimized images for 1 year (CDN-friendly)
    minimumCacheTTL: 31536000,
    // Tighten device/image size steps to avoid generating unnecessary variants
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 192, 256],
  },
  compress: true,
  async redirects() {
    return [{ source: '/demo', destination: '/', permanent: false }];
  },
  async headers() {
    const headers = [
      {
        // Cache public branding assets for 1 week (not immutable — can change without hash)
        source: '/branding/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
    ];

    // Next.js already fingerprints production /_next/static files. Applying
    // immutable caching in `next dev` is unsafe because those filenames stay
    // stable, so the browser can keep serving stale webpack chunks.
    if (process.env.NODE_ENV === 'production') {
      headers.unshift({
        source: '/_next/static/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      });
    }

    return headers;
  },
};

export default nextConfig;
