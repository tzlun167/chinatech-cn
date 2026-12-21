import { getPayload } from 'payload'
import * as XLSX from 'xlsx'

import config from '@payload-config'

import { importMaterialsFromRows } from '@/lib/materials-import'

export const dynamic = 'force-dynamic'

// POST /api/materials/import（後台登入限定）
// Content-Type: multipart/form-data，欄位 file = .xlsx / .xls / .csv
export async function POST(request: Request) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) {
    return Response.json({ message: '未登入或登入已過期' }, { status: 401 })
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ message: '請用 multipart/form-data 上傳檔案' }, { status: 400 })
  }

  const file = form.get('file')
  if (!(file instanceof File)) {
    return Response.json({ message: '缺少檔案欄位 file' }, { status: 400 })
  }

  const name = file.name || 'upload.xlsx'
  const lower = name.toLowerCase()
  if (!/\.(xlsx|xls|csv)$/.test(lower)) {
    return Response.json({ message: '只支援 .xlsx / .xls / .csv' }, { status: 400 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return Response.json({ message: '檔案超過 10MB 上限' }, { status: 400 })
  }

  let workbook: XLSX.WorkBook
  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    workbook = XLSX.read(buffer, { type: 'buffer' })
  } catch (error) {
    return Response.json({ message: `無法解析檔案：${(error as Error).message}` }, { status: 400 })
  }

  // 取「库存数据」工作表；找不到就退回第一個（相容自建檔）
  const sheetName =
    workbook.SheetNames.find((n) => n.includes('库存') || n.toLowerCase().includes('stock')) ||
    workbook.SheetNames[0]
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  })

  if (rawRows.length === 0) {
    return Response.json(
      { message: `工作表「${sheetName}」沒有資料列。請確認格式（第一列為欄位名）。` },
      { status: 400 },
    )
  }

  const result = await importMaterialsFromRows(rawRows, payload)

  return Response.json({
    ok: true,
    sheetName,
    rowCount: rawRows.length,
    created: result.created,
    updated: result.updated,
    skipped: result.skipped,
    failed: result.failed,
    errors: result.errors,
    log: result.log,
  })
}
