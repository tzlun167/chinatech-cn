import Link from 'next/link'
import React from 'react'
import type { Metadata } from 'next'

import { getPayloadClient } from '@/lib/payload'
import type { Where } from 'payload'
import {
  CATEGORY_LABELS,
  MaterialCard,
  STOCK_LABELS,
  TIER_LABELS,
  type MaterialCardData,
} from '@/components/MaterialCard'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '电子原料',
  description: '库存特卖的 IC 与电子元器件现货，型号持续更新，支持样品与规格书，询价确认交期。',
}

const PAGE_SIZE = 12

type SearchParams = {
  q?: string
  cat?: string
  brand?: string
  pkg?: string
  tier?: string
  stock?: string
  batch?: string
  func?: string
  sort?: string
  view?: string
  page?: string
}

const SORT_OPTIONS = [
  { value: 'stock', label: '库存从多到少' },
  { value: 'model', label: '型号 A→Z' },
  { value: 'brand', label: '品牌 A→Z' },
  { value: 'default', label: '推荐排序' },
] as const

type SortValue = (typeof SORT_OPTIONS)[number]['value']

function isSort(value?: string): value is SortValue {
  return SORT_OPTIONS.some((option) => option.value === value)
}

function isTier(value?: string): boolean {
  return value === 'high' || value === 'medium' || value === 'low'
}

function isStock(value?: string): boolean {
  return value === 'sufficient' || value === 'medium' || value === 'low'
}

export default async function MaterialsPage(props: {
  searchParams: Promise<SearchParams>
}) {
  const searchParams = await props.searchParams
  const query = (searchParams.q || '').trim()
  const category = (searchParams.cat || '').trim()
  const brand = (searchParams.brand || '').trim()
  const packageName = (searchParams.pkg || '').trim()
  const tier = isTier(searchParams.tier) ? searchParams.tier : ''
  const stock = isStock(searchParams.stock) ? searchParams.stock : ''
  const batch = (searchParams.batch || '').trim()
  const func = (searchParams.func || '').trim()
  const sort: SortValue = isSort(searchParams.sort) ? searchParams.sort : 'stock'
  const view = searchParams.view === 'cards' ? 'cards' : 'table'
  const page = Math.max(1, Number.parseInt(searchParams.page || '1', 10) || 1)

  const payload = await getPayloadClient()
  const where: Where = { status: { equals: 'published' } }

  if (category) where.category = { equals: category }
  if (brand) where.brand = { equals: brand }
  if (packageName) where.package = { equals: packageName }
  if (tier) where.tier = { equals: tier }
  if (stock) where.stockStatus = { equals: stock }
  if (batch) where.batch = { equals: batch }
  if (func) where.functionalCategory = { equals: func }
  if (query) {
    where.or = [
      { model: { like: query } },
      { brand: { like: query } },
      { package: { like: query } },
      { description: { like: query } },
    ]
  }

  const sortClause =
    sort === 'stock'
      ? ['-stockQuantity', 'model']
      : sort === 'model'
        ? 'model'
        : sort === 'brand'
          ? ['brand', '-stockQuantity', 'model']
          : ['hotRank', 'model']

  const [result, allMaterials] = await Promise.all([
    payload.find({
      collection: 'electronic-materials',
      where,
      limit: PAGE_SIZE,
      page,
      sort: sortClause,
      depth: 1,
    }),
    payload.find({
      collection: 'electronic-materials',
      where: { status: { equals: 'published' } },
      limit: 500,
      sort: 'brand',
      depth: 0,
    }),
  ])

  const batches = [
    ...new Set(
      allMaterials.docs
        .map((doc) => (doc as unknown as { batch?: string }).batch || '')
        .filter(Boolean),
    ),
  ].sort()

  const functionalCategories = [
    ...new Set(
      allMaterials.docs
        .map((doc) => (doc as unknown as { functionalCategory?: string }).functionalCategory || '')
        .filter(Boolean),
    ),
  ].sort()

  const brands = [...new Set(allMaterials.docs.map((doc) => doc.brand).filter(Boolean))] as string[]
  const packages = [...new Set(allMaterials.docs.map((doc) => doc.package).filter(Boolean))] as string[]

  const buildHref = (overrides: Record<string, string | number | undefined>) => {
    const merged = {
      q: query,
      cat: category,
      brand,
      pkg: packageName,
      tier,
      stock,
      batch,
      func,
      sort,
      view,
      page,
      ...overrides,
    }
    const params = new URLSearchParams()
    Object.entries(merged).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && !(key === 'page' && Number(value) <= 1)) {
        params.set(key, String(value))
      }
    })
    const queryString = params.toString()
    return queryString ? `/materials?${queryString}` : '/materials'
  }

  return (
    <div className="wrap">
      <div className="breadcrumb">
        <Link href="/">首页</Link> / 电子原料
      </div>

      <div className="section-head section-head-row">
        <div>
          <span className="eyebrow">Inventory Clearance</span>
          <h2>电子原料 · 库存特卖</h2>
          <p>
            公司自用及渠道富余的 IC 与电子元器件现货，全新原装、批次清晰。型号持续更新，先到先得；量大可议，支持提供样品与规格书。所有交易走询价确认。
          </p>
        </div>
        <div className="material-stats">
          <span>
            <b>{result.totalDocs}</b> 个在库型号
          </span>
          <span>
            <b>{brands.length}</b> 个覆盖品牌
          </span>
        </div>
      </div>

      <div className="filter-panel">
        <div className="filter-row">
          <span className="filter-label">品类</span>
          <Link
            className={`chip${!category ? ' chip-active' : ''}`}
            href={buildHref({ cat: undefined, page: 1 })}
          >
            全部
          </Link>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <Link
              key={value}
              className={`chip${category === value ? ' chip-active' : ''}`}
              href={buildHref({ cat: value, page: 1 })}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="filter-row">
          <span className="filter-label">筛选</span>
          <form className="filter-form" method="get" action="/materials">
            <input type="hidden" name="q" value={query} />
            <input type="hidden" name="cat" value={category} />
            <select className="select-sm" name="brand" defaultValue={brand} aria-label="品牌">
              <option value="">全部品牌</option>
              {brands.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              className="select-sm"
              name="pkg"
              defaultValue={packageName}
              aria-label="封装"
            >
              <option value="">全部封装</option>
              {packages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select className="select-sm" name="tier" defaultValue={tier} aria-label="货值档">
              <option value="">全部货值档</option>
              {Object.entries(TIER_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="select-sm"
              name="stock"
              defaultValue={stock}
              aria-label="库存状态"
            >
              <option value="">全部库存状态</option>
              {Object.entries(STOCK_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select className="select-sm" name="batch" defaultValue={batch} aria-label="来源批次">
              <option value="">全部批次</option>
              {batches.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              className="select-sm"
              name="func"
              defaultValue={func}
              aria-label="功能分类"
            >
              <option value="">全部功能分类</option>
              {functionalCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <button className="btn btn-brand btn-sm" type="submit">
              应用筛选
            </button>
          </form>
        </div>

        <div className="filter-row">
          <span className="filter-label">搜索</span>
          <form className="filter-form" method="get" action="/materials">
            <input
              className="search-sm"
              type="search"
              name="q"
              defaultValue={query}
              placeholder="输入型号精确/模糊搜索，如 STM32 或 TPS5430"
              aria-label="搜索电子原料"
            />
            <button className="btn btn-brand btn-sm" type="submit">
              搜索
            </button>
          </form>
        </div>
      </div>

      <div className="result-meta result-meta-row">
        <span>
          共 {result.totalDocs} 个型号
          {result.totalPages > 1 ? `（第 ${result.page ?? 1} / ${result.totalPages} 页）` : ''}
        </span>
        <div className="result-controls">
          <form className="filter-form" method="get" action="/materials">
            <input type="hidden" name="q" value={query} />
            <input type="hidden" name="cat" value={category} />
            <input type="hidden" name="brand" value={brand} />
            <input type="hidden" name="pkg" value={packageName} />
            <input type="hidden" name="tier" value={tier} />
            <input type="hidden" name="stock" value={stock} />
            <input type="hidden" name="batch" value={batch} />
            <input type="hidden" name="func" value={func} />
            <input type="hidden" name="view" value={view} />
            <select className="select-sm" name="sort" defaultValue={sort} aria-label="排序">
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button className="btn btn-brand btn-sm" type="submit">
              排序
            </button>
          </form>
          <div className="view-toggle">
            <Link
              className={`view-btn${view === 'table' ? ' view-btn-active' : ''}`}
              href={buildHref({ view: 'table', page: 1 })}
              aria-label="表格视图"
            >
              表格
            </Link>
            <Link
              className={`view-btn${view === 'cards' ? ' view-btn-active' : ''}`}
              href={buildHref({ view: 'cards', page: 1 })}
              aria-label="卡片视图"
            >
              卡片
            </Link>
          </div>
        </div>
      </div>

      {result.docs.length > 0 && view === 'table' ? (
        <div className="table-wrap">
          <table className="stock-table">
            <thead>
              <tr>
                <th>型号 / 品名功能</th>
                <th>品牌</th>
                <th>功能分类</th>
                <th>来源批次</th>
                <th>库存（pcs）</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {result.docs.map((material) => {
                const row = material as unknown as MaterialCardData & {
                  batch?: string
                  functionalCategory?: string
                  description?: string | null
                  specs?: Array<{ label: string; value: string }>
                }
                const categoryLabel =
                  CATEGORY_LABELS[row.category as keyof typeof CATEGORY_LABELS] || '—'
                const functionalLabel =
                  row.functionalCategory ||
                  row.specs?.find((spec) => spec.label === '功能分类')?.value ||
                  ''
                return (
                  <tr key={row.id}>
                    <td>
                      <div className="model-cell">
                        <Link href={`/materials/${row.slug}`} className="model-link">
                          <strong>{row.model}</strong>
                        </Link>
                        {row.tier === 'high' ? <span className="minitag">高货值</span> : null}
                      </div>
                      <div className="sub-cell">{(row.description || '').split('。')[0]}</div>
                    </td>
                    <td>{row.brand}</td>
                    <td>{functionalLabel || categoryLabel}</td>
                    <td>{row.batch || '—'}</td>
                    <td className="num">{(row.stockQuantity ?? 0).toLocaleString('zh-CN')}</td>
                    <td>
                      <Link className="row-link" href={`/materials/${row.slug}`}>
                        询价 →
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : result.docs.length > 0 ? (
        <div className="product-grid">
          {result.docs.map((material) => (
            <MaterialCard
              key={material.id}
              material={material as unknown as MaterialCardData}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          没有符合条件的电子原料。
          <br />
          <Link className="more-link" href="/materials">
            清除筛选
          </Link>
        </div>
      )}

      {result.totalPages > 1 ? (
        <nav className="pagination" aria-label="分页">
          {result.hasPrevPage ? (
            <Link href={buildHref({ page: (result.page ?? 1) - 1 })}>上一页</Link>
          ) : null}
          {Array.from({ length: result.totalPages }, (_, index) => index + 1).map((number) =>
            number === (result.page ?? 1) ? (
              <span key={number} className="current">
                {number}
              </span>
            ) : (
              <Link key={number} href={buildHref({ page: number })}>
                {number}
              </Link>
            ),
          )}
          {result.hasNextPage ? (
            <Link href={buildHref({ page: (result.page ?? 1) + 1 })}>下一页</Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
