/**
 * 电子原料批量导入（Excel / CSV → electronic-materials）
 *
 * 用法：
 *   npm run import:materials -- path/to/台账.xlsx
 *   npm run import:materials -- path/to/台账.csv
 *
 * 列头映射（宽容匹配，顺序不限，多余的列忽略）：
 *   型号*        model      （必填，唯一键，重复型号=更新）
 *   品牌*        brand      （必填；空则填 "TI" 不行——必填）
 *   功能分类      functionalCategory  （台账 7 类：BMS 前端/充电管理/电池保护/电池监控/电池计量/电源控制/电源管理 IC…自由文本）
 *   品类         category   （ic/discrete/passive/connector/sensor；空默认 ic）
 *   封装         package    （空默认 待补充）
 *   货值档       tier       （高/中/低 或 high/medium/low；空默认 medium）
 *   库存数量*    stockQuantity（必填，数字）
 *   来源批次      batch      （例：11/06 原库存）
 *   物料说明      description（空则自动生成）
 *   台账料号      orderCode  （并入 specs 台账料号）
 *   备注         note       （并入 specs 台账备注）
 *   状态         status     （草稿/published；空默认 published）
 *
 * 下载範本：后台管理员登入后访问 /api/materials/import-template
 *   （或直接用 node scripts/make-import-template.mts 生成 import-template.xlsx）
 *
 * 幂等：按型号 upsert，重复执行安全。
 */
import 'dotenv/config'
import * as XLSX from 'xlsx'
import { getPayload } from 'payload'
import type { ElectronicMaterial } from '../src/payload-types'

import { readFile } from 'node:fs/promises'

async function readWorkbook(filePath: string): Promise<XLSX.WorkBook> {
  const data = await readFile(filePath)
  return XLSX.read(data, { type: 'buffer' })
}

import config from '../src/payload.config'

type Row = Record<string, unknown>

function normHeader(h: string): string {
  return h.replace(/\s+/g, '').toLowerCase()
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

function mapRow(row: Row): Record<string, unknown> | null {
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

const payload = await getPayload({ config })

const filePath = process.argv[2]
if (!filePath) {
  console.error('用法: npm run import:materials -- <台账.xlsx | 台账.csv>')
  process.exit(1)
}

const workbook = await readWorkbook(filePath)
// 取「库存数据」工作表；找不到就退回第一個（相容使用者自建檔）
const sheetName =
  workbook.SheetNames.find((name) => name.includes('库存') || name.toLowerCase().includes('stock')) ||
  workbook.SheetNames[0]
const rawRows = XLSX.utils.sheet_to_json<Row>(workbook.Sheets[sheetName], { defval: '' })
console.log(`讀取工作表「${sheetName}」，共 ${rawRows.length} 列`)
if (rawRows.length === 0) {
  console.error('工作表沒有資料列，結束。')
  process.exit(1)
}

let created = 0
let updated = 0
let skipped = 0
const errors: string[] = []

for (const [index, raw] of rawRows.entries()) {
  const line = index + 2 // Excel 行号（含表头）
  const row = mapRow(raw)
  if (!row) {
    skipped += 1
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
      await payload.update({ collection: 'electronic-materials', id: existing.docs[0].id, data: data as never })
      updated += 1
      console.log(`↻ 更新 ${model}`)
    } else {
      await payload.create({ collection: 'electronic-materials', data: data as never })
      created += 1
      console.log(`✓ 新建 ${model}`)
    }
  } catch (error) {
    errors.push(`第 ${line} 行 ${model}: ${(error as Error).message}`)
    console.error(`✗ 第 ${line} 行 ${model}:`, (error as Error).message)
  }
}

console.log(`\n导入完成：新建 ${created}、更新 ${updated}、跳过（缺必填）${skipped}、失败 ${errors.length}`)
if (errors.length > 0) {
  console.log('失败明细：')
  errors.forEach((e) => console.log(`  - ${e}`))
}
process.exit(errors.length > 0 ? 1 : 0)
