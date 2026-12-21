import Link from 'next/link'
import React from 'react'

export type MaterialCardData = {
  id: number | string
  model: string
  slug?: string | null
  brand?: string | null
  category?: string | null
  package?: string | null
  tier?: string | null
  stockQuantity?: number | null
  stockStatus?: string | null
  images?: Array<{
    id?: number | string
    url?: string | null
    alt?: string | null
    sizes?: { card?: { url?: string | null } | null } | null
  }> | null
}

export const CATEGORY_LABELS: Record<string, string> = {
  ic: 'IC 集成电路',
  discrete: '分立器件',
  passive: '被动元件',
  connector: '连接器',
  sensor: '传感器',
}

export const TIER_LABELS: Record<string, string> = {
  high: '高货值',
  medium: '中货值',
  low: '低货值',
}

export const STOCK_LABELS: Record<string, string> = {
  sufficient: '库存充足',
  medium: '库存中等',
  low: '库存少量',
}

export function formatStock(quantity?: number | null): string {
  if (quantity === null || quantity === undefined) return '—'
  if (quantity >= 10000) return `${(quantity / 10000).toFixed(1)}万`
  if (quantity >= 1000) return `${(quantity / 1000).toFixed(1)}k`
  return String(quantity)
}

export function MaterialCard({ material }: { material: MaterialCardData }) {
  const image = material.images?.[0]
  const imageUrl = image?.sizes?.card?.url || image?.url
  const glyph = (material.brand || 'IC').slice(0, 2).toUpperCase()

  return (
    <Link className="product-card material-card" href={`/materials/${material.slug}`}>
      <div className="product-thumb part-thumb">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={image?.alt || material.model} loading="lazy" />
        ) : (
          <span className="part-glyph">{glyph}</span>
        )}
      </div>
      <div className="product-body">
        <span className="product-brand">
          {material.brand} · {material.package}
        </span>
        <h3 className="product-name">{material.model}</h3>
        <div className="card-meta">
          <span className={`tier-badge tier-${material.tier || 'medium'}`}>
            {TIER_LABELS[material.tier || 'medium']}
          </span>
          <span className="card-stock">库存 {formatStock(material.stockQuantity)}</span>
        </div>
      </div>
    </Link>
  )
}
