import Link from 'next/link'
import React from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

import { getPayloadClient, SITE } from '@/lib/payload'
import { MaterialInquiryForm } from '@/components/MaterialInquiryForm'
import {
  CATEGORY_LABELS,
  MaterialCard,
  STOCK_LABELS,
  TIER_LABELS,
  formatStock,
  type MaterialCardData,
} from '@/components/MaterialCard'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

function normalizeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

async function loadMaterial(rawSlug: string) {
  const payload = await getPayloadClient()
  const slug = normalizeSlug(rawSlug)
  const result = await payload.find({
    collection: 'electronic-materials',
    where: { slug: { equals: slug }, status: { equals: 'published' } },
    limit: 1,
    depth: 2,
  })
  return result.docs[0] ?? null
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params
  const material = await loadMaterial(slug)
  if (!material) return { title: '电子原料' }
  return {
    title: `${material.model} · ${material.brand}`,
    description: material.description || undefined,
    alternates: { canonical: `/materials/${material.slug}` },
    openGraph: {
      title: `${material.model} · ${material.brand}`,
      description: material.description || undefined,
    },
  }
}

export default async function MaterialDetailPage(props: Props) {
  const { slug } = await props.params
  const material = await loadMaterial(slug)
  if (!material) notFound()

  const payload = await getPayloadClient()
  const image = material.images?.find((item) => typeof item === 'object' && item?.url)
  const imageObject = typeof image === 'object' ? image : null
  const glyph = (material.brand || 'IC').slice(0, 2).toUpperCase()

  let related: Array<Record<string, unknown>> = []
  if (material.relatedMaterials?.length) {
    related = material.relatedMaterials.filter(
      (item) => typeof item === 'object',
    ) as unknown as Array<Record<string, unknown>>
  } else {
    const result = await payload.find({
      collection: 'electronic-materials',
      where: {
        status: { equals: 'published' },
        id: { not_equals: material.id },
        or: [
          { brand: { equals: material.brand } },
          { category: { equals: material.category } },
        ],
      },
      limit: 4,
      sort: 'hotRank',
      depth: 1,
    })
    related = result.docs as unknown as Array<Record<string, unknown>>
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: material.model,
    sku: material.model,
    brand: { '@type': 'Brand', name: material.brand },
    description: material.description,
    url: `${SITE.url}/materials/${material.slug}`,
  }

  return (
    <div className="wrap">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="breadcrumb">
        <Link href="/">首页</Link> / <Link href="/materials">电子原料</Link> /{' '}
        {material.model}
      </div>

      <div className="detail-grid material-detail">
        <div>
          <div className="gallery-main">
            {imageObject?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageObject.url} alt={imageObject.alt || material.model} />
            ) : (
              <span className="part-hero-glyph">{glyph}</span>
            )}
          </div>
          <div className="gallery-thumbs">
            <div className="part-thumb-sm part-thumb-sm-active">{glyph}</div>
            <div className="part-thumb-sm">正面</div>
            <div className="part-thumb-sm">背面</div>
            <div className="part-thumb-sm">丝印</div>
          </div>
          <div className="notice" style={{ marginTop: 18 }}>
            物料图片为占位示意。正式上线后替换为实物拍摄图（正面 / 背面 / 丝印特写），增强现货可信度。
          </div>
        </div>

        <div>
          <span className="detail-brand">
            {material.brand} · {material.package}
          </span>
          <h1 className="detail-title">{material.model}</h1>

          <div className="detail-tags">
            <span className={`tier-badge tier-${material.tier || 'medium'}`}>
              {TIER_LABELS[material.tier || 'medium']}
            </span>
            <span className="stock-badge">
              {STOCK_LABELS[material.stockStatus || 'medium']} · {formatStock(material.stockQuantity)}
            </span>
          </div>

          <div className="detail-cats">
            <Link className="chip" href={`/materials?cat=${material.category}`}>
              {CATEGORY_LABELS[material.category || 'ic']}
            </Link>
          </div>

          {material.description ? (
            <div className="rich-text" style={{ marginTop: 20 }}>
              <p>{material.description}</p>
            </div>
          ) : null}

          {material.specs?.length ? (
            <table className="spec-table">
              <tbody>
                {material.specs.map((spec, index) => (
                  <tr key={index}>
                    <th>{spec.label}</th>
                    <td>{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {material.datasheet && typeof material.datasheet === 'object' && material.datasheet.url ? (
            <p style={{ marginTop: 20 }}>
              <a
                className="btn btn-brand"
                href={material.datasheet.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                下载规格书
              </a>
            </p>
          ) : null}

          <MaterialInquiryForm materialId={material.id} model={material.model} />
        </div>
      </div>

      {related.length ? (
        <section className="section">
          <div className="section-head">
            <span className="eyebrow">Related Materials</span>
            <h2>相关物料</h2>
          </div>
          <div className="product-grid">
            {related.slice(0, 4).map((item) => (
              <MaterialCard
                key={String(item.id)}
                material={item as unknown as MaterialCardData}
              />
            ))}
          </div>
        </section>
      ) : null}

      <div style={{ height: 40 }} />
    </div>
  )
}
