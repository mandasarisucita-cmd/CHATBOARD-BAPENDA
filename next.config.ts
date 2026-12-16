import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['pdfjs-dist', 'tesseract.js', 'mammoth', 'exceljs'],
  outputFileTracingIncludes: {
    '/api/**': ['./src/generated/**'],
    '/knowledge-base/**': ['./src/generated/**'],
  },
};

export default nextConfig;
