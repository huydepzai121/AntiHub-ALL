import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  // Docker 多阶段构建需要
  output: 'standalone',
};

export default withNextIntl(nextConfig);

