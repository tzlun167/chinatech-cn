import 'dotenv/config'
import { getPayload } from 'payload'
import type { ElectronicMaterial } from '../src/payload-types'

import config from '../src/payload.config'

const payload = await getPayload({ config })

/**
 * 真實庫存資料（來源：庫存台账 DEMO.xlsx 首批，原型 assets/data.js）
 * 15 筆 TI/ADI 電源與電池管理 IC，合計 48,001 pcs。
 * - category 對齊 collection select 選項（ic/discrete/passive/connector/sensor）：
 *   本批全部為 IC。
 * - package / tier 台帳缺資料：package 以「待補充」註記，tier 一律 medium（前端顯示「中貨值」）。
 * - stockStatus 依原型列表頁檔位：>=5000 充足 / 2000–4999 中等 / <2000 少量。
 * - 原型 batch（來源批次）與 orderCode/stockCode 備註放進 description 開頭，供內部識別。
 */
type MaterialSeed = {
  model: string
  slug: string
  brand: string
  batch: string
  functionalCategory: string
  category: ElectronicMaterial['category']
  package: string
  tier: ElectronicMaterial['tier']
  stockQuantity: number
  stockStatus: ElectronicMaterial['stockStatus']
  hotRank: number
  description: string
  specs: Array<{ label: string; value: string }>
}

function stockStatusFor(qty: number): ElectronicMaterial['stockStatus'] {
  if (qty >= 5000) return 'sufficient'
  if (qty >= 2000) return 'medium'
  return 'low'
}

// 原型 data.js 的 15 筆（model/brand/desc/stock/batch/orderCode/note）
const raw: Array<{
  model: string
  brand: string
  categoryLabel: string
  stock: number
  batch: string
  orderCode: string
  desc: string
  note?: string
}> = [
  { model: 'BQ20Z655DBTR-R1', brand: 'TI', categoryLabel: '电池计量', stock: 3627, batch: '11/06 原库存', orderCode: 'BQ20Z655DBTR-R1（待核对）', desc: 'Gas Gauge', note: '待核对' },
  { model: 'BQ78350DBTR', brand: 'TI', categoryLabel: '电池计量', stock: 1173, batch: '11/06 原库存', orderCode: 'BQ78350DBTR', desc: 'Gas Gauge & Battery Management Controller' },
  { model: 'BQ4050RSMR', brand: 'TI', categoryLabel: '电池计量', stock: 1500, batch: '11/06 原库存', orderCode: 'BQ4050RSMR', desc: 'Gas Gauge' },
  { model: 'LM5069MM-2/NOPB', brand: 'TI', categoryLabel: '电源控制', stock: 1000, batch: '11/06 原库存', orderCode: 'LM5069MM-2/NOPB', desc: 'Positive Hot Swap Controller' },
  { model: 'BQ34Z100PWR-G1', brand: 'TI', categoryLabel: '电池计量', stock: 14700, batch: '11/06 原库存', orderCode: 'BQ34Z100PWR-G1', desc: 'Fuel Gauge' },
  { model: 'BQ29412DCTR', brand: 'TI', categoryLabel: '电池保护', stock: 5300, batch: '11/09 新增', orderCode: 'BQ29412DCTR（同 G4）', desc: '电池过压保护', note: '同 G4' },
  { model: 'BQ77908ADBTR', brand: 'TI', categoryLabel: '电池保护', stock: 1100, batch: '11/09 新增', orderCode: 'BQ77908ADBTR / ADBT', desc: '多节锂电精密保护器' },
  { model: 'BQ76PL102RGTT', brand: 'TI', categoryLabel: '电池监控', stock: 1635, batch: '11/09 新增', orderCode: 'BQ76PL102RGTT / RGTR', desc: 'PowerLAN 电池监控' },
  { model: 'BQ78PL116RGZT', brand: 'TI', categoryLabel: '电源管理 IC', stock: 1750, batch: '11/09 新增', orderCode: 'BQ78PL116RGZT / RGZR', desc: 'PowerPump 主控' },
  { model: 'BQ24600RVAR', brand: 'TI', categoryLabel: '充电管理', stock: 2600, batch: '11/09 新增', orderCode: 'BQ24600RVAR / RVAT', desc: '充电控制 IC' },
  { model: 'BQ7694000DBTR', brand: 'TI', categoryLabel: 'BMS 前端', stock: 1550, batch: '11/09 新增', orderCode: 'BQ7694000DBTR / DBT', desc: '9–15 串 BMS 模拟前端' },
  { model: 'LTC4020EUHF#PBF', brand: 'ADI', categoryLabel: '充电管理', stock: 4485, batch: '11/16 追加', orderCode: 'LTC4020EUHF#PBF（待核对）', desc: '55V 升降压多化学充电控制器', note: '待核对' },
  { model: 'BQ294703DSGR', brand: 'TI', categoryLabel: '电池保护', stock: 6375, batch: '11/16 追加', orderCode: 'BQ294703DSGR（DSGT 为小卷同元件）', desc: '2–4 串锂电二级过压保护' },
  { model: 'BQ76200PWR', brand: 'TI', categoryLabel: '电池保护', stock: 573, batch: '11/17 追加', orderCode: 'BQ76200PWR', desc: '100V 高侧 NFET 电池保护驱动器' },
  { model: 'BQ7693000DBTR', brand: 'TI', categoryLabel: 'BMS 前端', stock: 633, batch: '11/17 追加', orderCode: 'BQ7693000DBTR', desc: '6–10 串 BMS 模拟前端（BQ76930）' },
]

function slugify(model: string): string {
  return model.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

const items: MaterialSeed[] = raw.map((r, i) => ({
  model: r.model,
  slug: slugify(r.model),
  brand: r.brand,
  batch: r.batch,
  functionalCategory: r.categoryLabel,
  category: 'ic' as const,
  package: '待补充',
  tier: 'medium' as const,
  stockQuantity: r.stock,
  stockStatus: stockStatusFor(r.stock),
  hotRank: i + 1,
  description: [
    `${r.desc}。`,
    `来源批次：${r.batch}。`,
    `台账料号：${r.orderCode}${r.note ? `（备注：${r.note}）` : ''}。`,
    '全新原装库存现货，询价确认报价与交期，量大可议。',
  ].join(''),
  specs: [
    { label: '功能分类', value: r.categoryLabel },
    { label: '来源批次', value: r.batch },
    { label: '台账料号', value: r.orderCode },
    ...(r.note ? [{ label: '台账备注', value: r.note }] : []),
    { label: '物料状态', value: '库存现货' },
  ],
}))

let updated = 0
let created = 0
for (const item of items) {
  const existing = await payload.find({
    collection: 'electronic-materials',
    where: { model: { equals: item.model } },
    limit: 1,
  })

  if (existing.docs.length > 0) {
    await payload.update({
      collection: 'electronic-materials',
      id: existing.docs[0].id,
      data: { ...item, status: 'published' } as never,
    })
    updated += 1
    console.log(`✓ 已更新电子原料：${item.model}`)
  } else {
    await payload.create({
      collection: 'electronic-materials',
      data: { ...item, status: 'published' } as never,
    })
    created += 1
    console.log(`✓ 已建立电子原料：${item.model}`)
  }
}

console.log(`\n真实库存 seed 完成：新建 ${created} 筆、更新 ${updated} 筆，共 ${items.length} 筆（合计 ${items.reduce((s, x) => s + x.stockQuantity, 0)} pcs）。`)
console.log('提示：若数据库中仍有旧演示数据（STM32F103C8T6 等 4 笔），请到后台删除。')
process.exit(0)
