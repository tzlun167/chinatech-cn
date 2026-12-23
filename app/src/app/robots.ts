import type { MetadataRoute } from 'next'

// 2026-12-23 SEO：robots 明確允許所有搜尋引擎（含 Baiduspider），
// 後台 /admin 禁止索引，並指向 sitemap。
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin'],
      },
    ],
    sitemap: 'https://chinatech-cn.com/sitemap.xml',
  }
}
