import { getPayload } from 'payload'
import * as XLSX from 'xlsx'

import config from '@payload-config'

export const dynamic = 'force-dynamic'

// 电子原料批量导入範本（含填寫說明 + 15 筆真實庫存示例）
// 後台管理員（admin/editor）登入後可下載；匿名回 401。
const GUIDE: (string | number)[][] = [
  ['欄位', '必填', '說明'],
  ['型号', '✓', '唯一鍵；重複型號=更新該筆（冪等，可重複上傳）'],
  ['品牌', '✓', '例：TI、ADI'],
  ['功能分类', '', '對齊台账：BMS 前端／充電管理／電池保護／電池監控／電池計量／電源控制／電源管理 IC（自由文字亦可）'],
  ['品类', '', 'ic／discrete／passive／connector／sensor；留空預設 ic'],
  ['封装', '', '例：PWR-14；留空預設「待补充」'],
  ['货值档', '', '高／中／低（或 high/medium/low）；留空預設 中'],
  ['库存数量', '✓', '數字（pcs）；前台顯示檔位自動判定 ≥5000 充足／2000-4999 中等／<2000 少量'],
  ['来源批次', '', '例：11/06 原库存、11/09 新增（前台可批次篩選）'],
  ['物料说明', '', '留空自動生成'],
  ['台账料号', '', '標準訂購料號（併入詳情頁規格表）'],
  ['备注', '', '例：待核对、同 G4（併入詳情頁規格表）'],
  ['状态', '', 'published／草稿；留空預設 published'],
  [],
  ['使用方式', ''],
  ['1', '在「库存数据」工作表填寫／貼上庫存台账資料（保留表頭）'],
  ['2', '存檔後交給管理者：npm run import:materials -- 檔案.xlsx（或 CSV）'],
]

export async function GET(request: Request) {
  const payload = await getPayload({ config })

  // 需登入（任何後台使用者）才能下載；必須傳入原始 request.headers 才收得到 cookie
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) {
    return Response.json({ message: '未登入或登入已過期' }, { status: 401 })
  }

  // 從資料庫抓真實資料當示例（最多 15 筆）
  const materials = await payload.find({
    collection: 'electronic-materials',
    limit: 15,
    sort: '-stockQuantity',
    depth: 0,
  })

  const header = [
    '型号',
    '品牌',
    '功能分类',
    '品类',
    '封装',
    '货值档',
    '库存数量',
    '来源批次',
    '物料说明',
    '台账料号',
    '备注',
    '状态',
  ]
  const tierLabel: Record<string, string> = { high: '高', medium: '中', low: '低' }
  const rows = materials.docs.map((doc) => {
    const m = doc as unknown as {
      model: string
      brand: string
      functionalCategory?: string
      category: string
      package: string
      tier: string
      stockQuantity: number
      batch?: string
      description: string
      specs?: Array<{ label: string; value: string }>
      status: string
    }
    const spec = (label: string) => m.specs?.find((s) => s.label === label)?.value || ''
    return [
      m.model,
      m.brand,
      m.functionalCategory || spec('功能分类'),
      m.category,
      m.package,
      tierLabel[m.tier] || '中',
      m.stockQuantity,
      m.batch || spec('来源批次'),
      m.description,
      spec('台账料号'),
      spec('台账备注'),
      m.status,
    ]
  })

  const sample = [header, ...rows]

  const wb = XLSX.utils.book_new()
  const wsGuide = XLSX.utils.aoa_to_sheet(GUIDE)
  wsGuide['!cols'] = [{ wch: 12 }, { wch: 6 }, { wch: 90 }]
  XLSX.utils.book_append_sheet(wb, wsGuide, '填寫說明')
  const wsSample = XLSX.utils.aoa_to_sheet(sample)
  wsSample['!cols'] = Array.from({ length: 12 }, (_, i) => ({ wch: i === 8 ? 42 : 18 }))
  XLSX.utils.book_append_sheet(wb, wsSample, '库存数据')

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer

  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        "attachment; filename=\"CTS-electronic-materials-import-template.xlsx\"; filename*=UTF-8''%E9%9B%BB%E5%AD%90%E5%8E%9F%E6%96%99%E6%89%B9%E9%87%8F%E5%B0%8E%E5%85%A5%E7%AF%84%E6%9C%AC.xlsx",
      'Cache-Control': 'no-store',
    },
  })
}
