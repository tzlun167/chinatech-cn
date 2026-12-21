/**
 * 电子原料批量导入核心逻辑（CLI 與後台 API 共用）
 * 規則：
 *   - 型號為唯一鍵，重複型號 = 更新（冪等）
 *   - 列頭寬鬆映射（中英文常見寫法、順序不限、多餘欄忽略）
 *   - 缺必填（型號/品牌/庫存數量）的列跳過並記錄
 */
import type { Payload } from 'payload'
import type { ElectronicMaterial } from '../payload-types'

export type ImportRow = Record<string, unknown>

export type ImportResult = {
  created: number
  updated: number
  skipped: number
  failed: number
  errors: string[]
  log: string[]
}

// 列头别名（含中文常见写法）
const HEADER_MAP: Record<string, string> = {
  型号: 'model',
  料号: 'model',
  model: 'model',
  品牌: 'brand',
  brand: 'brand',
  功能分类: 'functionalCategory',
  品名功能: 'functionalCategory',
  功能: 'functionalCategory',
  品类: 'category',
  category: 'category',
  封装: 'package',
  package: 'package',
  货值档: 'tier',
  货值: 'tier',
  tier: 'tier',
  库存数量: 'stockQuantity',
  库存: 'stockQuantity',
  数量: 'stockQuantity',
  stock: 'stockQuantity',
  stockquantity: 'stockQuantity',
  来源批次: 'batch',
  批次: 'batch',
  batch: 'batch',
  物料说明: 'description',
  说明: 'description',
  description: 'description',
  台账料号: 'orderCode',
  订购料号: 'orderCode',
  标准订购料号: 'orderCode',
  ordercode: 'orderCode',
  备注: 'note',
  note: 'note',
  状态: 'status',
  status: 'status',
}

export function normHeader(h: string): string {
  return h.replace(/\s+/g, '').toLowerCase()
}

function mapRow(row: ImportRow): Record<string, unknown> | null {
  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    const field = HEADER_MAP[normHeader(String(key))]
    if (field && value !== undefined && value !== null && String(value).trim() !== '') {
      mapped[field] = typeof value === 'string' ? value.trim() : value
    }
  }
  if (!mapped.model || !mapped.brand || mapped.stockQuantity === undefined) return null
  return mapped
}

function normTier(value: unknown): ElectronicMaterial['tier'] {
  const v = String(value ?? '').toLowerCase()
  if (v.includes('高') || v === 'high') return 'high'
  if (v.includes('低') || v === 'low') return 'low'
  return 'medium'
}

function normCategory(value: unknown): ElectronicMaterial['category'] {
  const v = String(value ?? '').toLowerCase()
  if (v === 'discrete') return 'discrete'
  if (v === 'passive') return 'passive'
  if (v === 'connector') return 'connector'
  if (v === 'sensor') return 'sensor'
  return 'ic'
}

function stockStatusFor(qty: number): ElectronicMaterial['stockStatus'] {
  if (qty >= 5000) return 'sufficient'
  if (qty >= 2000) return 'medium'
  return 'low'
}

function slugify(model: string): string {
  return model.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

/** 逐列 upsert；傳回摘要與逐列 log（供 API 回傳或 CLI 印出） */
export async function importMaterialsFromRows(
  rawRows: ImportRow[],
  payload: Payload,
): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, skipped: 0, failed: 0, errors: [], log: [] }

  for (const [index, raw] of rawRows.entries()) {
    const line = index + 2 // Excel 行号（含表头）
    const row = mapRow(raw)
    if (!row) {
      result.skipped += 1
      result.log.push(`第 ${line} 行：缺必填（型号/品牌/库存数量），跳过`)
      continue
    }

    const model = String(row.model)
    const brand = String(row.brand)
    const stockQuantity = Math.max(0, Math.floor(Number(row.stockQuantity) || 0))
    const tier = normTier(row.tier)
    const category = normCategory(row.category)
    const batch = row.batch ? String(row.batch) : ''
    const functionalCategory = row.functionalCategory ? String(row.functionalCategory) : ''
    const orderCode = row.orderCode ? String(row.orderCode) : ''
    const note = row.note ? String(row.note) : ''
    const statusRaw = String(row.status ?? 'published').toLowerCase()
    const status: ElectronicMaterial['status'] =
      statusRaw.includes('草稿') || statusRaw === 'draft' ? 'draft' : 'published'

    const description =
      row.description && String(row.description).trim()
        ? String(row.description).trim()
        : `${functionalCategory || '库存现货'}。全新原装，询价确认报价与交期，量大可议。`

    const specs: Array<{ label: string; value: string }> = []
    if (batch) specs.push({ label: '来源批次', value: batch })
    if (orderCode) specs.push({ label: '台账料号', value: orderCode })
    if (note) specs.push({ label: '台账备注', value: note })
    if (functionalCategory) specs.push({ label: '功能分类', value: functionalCategory })

    const data = {
      model,
      slug: slugify(model),
      brand,
      batch,
      functionalCategory,
      category,
      package: row.package ? String(row.package) : '待补充',
      tier,
      stockQuantity,
      stockStatus: stockStatusFor(stockQuantity),
      description,
      specs,
      status,
    }

    try {
      const existing = await payload.find({
        collection: 'electronic-materials',
        where: { model: { equals: model } },
        limit: 1,
      })
      if (existing.docs.length > 0) {
        await payload.update({
          collection: 'electronic-materials',
          id: existing.docs[0].id,
          data: data as never,
        })
        result.updated += 1
        result.log.push(`第 ${line} 行：↻ 更新 ${model}`)
      } else {
        await payload.create({ collection: 'electronic-materials', data: data as never })
        result.created += 1
        result.log.push(`第 ${line} 行：✓ 新建 ${model}`)
      }
    } catch (error) {
      result.failed += 1
      result.errors.push(`第 ${line} 行 ${model}: ${(error as Error).message}`)
      result.log.push(`第 ${line} 行：✗ ${model} — ${(error as Error).message}`)
    }
  }

  return result
}
