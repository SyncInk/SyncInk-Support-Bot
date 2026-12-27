/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Ensure source maps are NOT exposed in production client bundles (Checklist Item 17)
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.discordapp.com' },
      { protocol: 'https', hostname: 'files.catbox.moe' },
      { protocol: 'https', hostname: 'cdn3.emoji.gg' },
      { protocol: 'https', hostname: 'syncink.github.io' },
    ],
  },
  async headers() {
    const surpriseSecurityHeaders = [
      {
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow, noarchive',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(self), geolocation=(self), browsing-topics=()',
      },
      {
        key: 'Content-Security-Policy',
        value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com https://static.cloudflareinsights.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "img-src 'self' data: blob: https://i.ytimg.com https://*.scdn.co https://*.spotifycdn.com https://*.google.com",
          "font-src 'self' data: https: https://fonts.gstatic.com",
          "media-src 'self' blob: mediastream:",
          "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com",
          "connect-src 'self' https://get.geojs.io https://ipapi.co https://ipwho.is https://www.youtube.com https://youtube.com https://*.googlevideo.com https://cloudflareinsights.com",
          "frame-ancestors 'self'",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; '),
      },
    ];

    return [
      {
        source: '/((?!surprise2027).*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
          },
          // Content Security Policy (Checklist Item 2)
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://discord.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://cdn.discordapp.com https://files.catbox.moe https://cdn3.emoji.gg https://syncink.github.io https://*.google.com https://*.googleusercontent.com",
              "font-src 'self' data: https:",
              "connect-src 'self' https://discord.com https://ticket.syncink.site https://voice.syncink.site wss://ticket.syncink.site wss://voice.syncink.site https://*.supabase.co wss:",
              "frame-ancestors 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://discord.com",
            ].join('; '),
          },
        ],
      },
      // Tighten CORS Settings for API Routes (Checklist Item 11)
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: 'https://syncink.site',
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value: 'Content-Type, Authorization, x-session-id, x-token, x-requested-with',
          },
          {
            key: 'Access-Control-Allow-Credentials',
            value: 'true',
          },
        ],
      },
      {
        source: '/surprise2027',
        headers: [
          ...surpriseSecurityHeaders,
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, must-revalidate',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'no-store',
          },
          {
            key: 'Vercel-CDN-Cache-Control',
            value: 'no-store',
          },
        ],
      },
      {
        source: '/surprise2027/index.html',
        headers: [
          ...surpriseSecurityHeaders,
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, must-revalidate',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'no-store',
          },
          {
            key: 'Vercel-CDN-Cache-Control',
            value: 'no-store',
          },
        ],
      },
      {
        source: '/surprise2027/:path*',
        headers: surpriseSecurityHeaders,
      },
      {
        source: '/surprise2027/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Gallery media filenames are content-hashed, but keep a shorter
        // window than the JS/CSS assets so a same-name replacement still
        // reaches returning visitors within a week.
        source: '/surprise2027/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/surprise2027/audio/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/surprise2027',
          destination: '/surprise2027/index.html',
        },
        {
          source: '/surprise2027/',
          destination: '/surprise2027/index.html',
        },
        {
          source: '/dashboard/voice',
          destination: 'https://voice.syncink.site/dashboard/voice/',
        },
        {
          source: '/dashboard/voice/:path*',
          destination: 'https://voice.syncink.site/dashboard/voice/:path*',
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        source: '/dashboard/tickets/servers',
        destination: '/dashboard/tickets',
        permanent: false,
      },
      {
        source: '/dashboard/tickets/servers/:path*',
        destination: '/dashboard/tickets',
        permanent: false,
      },
      { source: '/dashboard/tickets/rules', destination: '/rules', permanent: true },
      { source: '/dashboard/tickets/faqs', destination: '/dashboard/tickets/faq', permanent: true },
      {
        source: '/dashboard/tickets/guide',
        destination: '/dashboard/tickets/guides',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
