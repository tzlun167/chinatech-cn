import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'

import config from '@payload-config'

// 2026-12-23 SEO：動態 sitemap——靜態頁＋全部已發布的儀器與電子原料。
// 每小時重算一次（revalidate），材料/儀器新增或更新後自動進 sitemap。
export const revalidate = 3600

const BASE = 'https://chinatech-cn.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload({ config })

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/brands`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/products`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/materials`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE}/contact`, changeFrequency: 'monthly', priority: 0.6 },
  ]

  // 注意：過濾用自訂欄位 status（與前台匿名可見條件一致），不是系統的 _status
  const [products, materials] = await Promise.all([
    payload.find({
      collection: 'products',
      depth: 0,
      limit: 0,
      overrideAccess: true,
      where: { status: { equals: 'published' } },
    }),
    payload.find({
      collection: 'electronic-materials',
      depth: 0,
      limit: 0,
      overrideAccess: true,
      where: { status: { equals: 'published' } },
    }),
  ])

  return [
    ...staticRoutes,
    ...products.docs.map((doc) => ({
      url: `${BASE}/products/${doc.slug}`,
      lastModified: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...materials.docs.map((doc) => ({
      url: `${BASE}/materials/${doc.slug}`,
      lastModified: doc.updatedAt ? new Date(doc.updatedAt) : undefined,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ]
}
