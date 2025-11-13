import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack: (config: any, { isServer }: any) => {
    // Add externals for NEAR SDK and other packages
    config.externals.push('pino-pretty', 'lokijs', 'encoding');
    
    // Configure for both client and server
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    
    return config;
  },
};

export default nextConfig;
