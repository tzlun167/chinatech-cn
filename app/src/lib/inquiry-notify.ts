import { APIError } from 'payload'
import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

/**
 * 詢價單通知（2026-12-23）
 * 之前：詢價只進 DB，沒人主動看就永遠躺著。
 * 現在：新詢價 → 自動寄信到 INQUIRY_NOTIFY_EMAIL（預設業務信箱），
 *       Reply-To 帶詢價者信箱，業務直接回信。
 *
 * 防灌水：同一 IP 每小時最多 5 筆（in-memory，單機部署足夠）。
 * SMTP 未設定（無 SMTP_HOST）時不寄、只記 log，詢價功能不受影響。
 * 寄信失敗絕不擋詢價：fire-and-forget，失敗只記 error log。
 */

const RATE_LIMIT_MAX = 5
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000

const hits = new Map<string, number[]>()

function clientIp(req: { headers: Headers; ip?: string }): string {
  const xff = req.headers?.get?.('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return (req as { ip?: string }).ip || 'unknown'
}

/** 同 IP 頻率限制；超量回 429 */
export const rateLimitInquiry: CollectionBeforeChangeHook = ({ req, data }) => {
  const ip = clientIp(req as unknown as { headers: Headers; ip?: string })
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  if (arr.length >= RATE_LIMIT_MAX) {
    throw new APIError('送出太頻繁，請稍後再試。', 429)
  }
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) {
    for (const [k, v] of hits) {
      const alive = v.filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
      if (alive.length === 0) hits.delete(k)
      else hits.set(k, alive)
    }
  }
  return data
}

type InquiryDoc = {
  id?: number | string
  name?: string
  email?: string
  phone?: string
  company?: string
  product?: number | string | null
  material?: number | string | null
  quantity?: string
  leadTime?: string
  message?: string
  source?: string
  createdAt?: string
}

async function lookupTitle(
  payload: Parameters<CollectionAfterChangeHook>[0]['req']['payload'],
  collection: 'products' | 'electronic-materials',
  id: number | string | null | undefined,
): Promise<string> {
  if (id === null || id === undefined) return ''
  try {
    const doc = await payload.findByID({ collection, id, depth: 0, overrideAccess: true })
    const title = (doc as { title?: string; model?: string; name?: string }).title
    return title || (doc as { model?: string }).model || String(id)
  } catch {
    return String(id)
  }
}

async function sendInquiryEmail(
  payload: Parameters<CollectionAfterChangeHook>[0]['req']['payload'],
  doc: InquiryDoc,
): Promise<void> {
  const to = process.env.INQUIRY_NOTIFY_EMAIL || 'frank@chinatech.com.tw'
  const productName = await lookupTitle(payload, 'products', doc.product)
  const materialName = await lookupTitle(payload, 'electronic-materials', doc.material)
  const item =
    [productName && `儀器：${productName}`, materialName && `電子原料：${materialName}`]
      .filter(Boolean)
      .join('；') || '（未帶品項）'

  const lines = [
    `官網新詢價（${doc.createdAt ?? new Date().toISOString()}）`,
    '',
    `稱呼：${doc.name ?? ''}`,
    doc.company ? `公司：${doc.company}` : '',
    `Email：${doc.email ?? ''}`,
    doc.phone ? `電話：${doc.phone}` : '',
    `品項：${item}`,
    doc.quantity ? `數量：${doc.quantity}` : '',
    doc.leadTime ? `期望交期：${doc.leadTime}` : '',
    `來源頁：${doc.source ?? '（未記錄）'}`,
    '',
    '內容：',
    doc.message ?? '',
  ].filter((l) => l !== '')

  const text = lines.join('\n')
  const html = lines
    .map((l) => (l === '' ? '<br/>' : l.startsWith('內容：') || !l.includes('：') ? l : `<b>${l.split('：')[0]}：</b>${l.split('：').slice(1).join('：')}`))
    .join('<br/>')

  await payload.sendEmail({
    to,
    replyTo: doc.email,
    subject: `【官網詢價】${doc.name ?? ''} — ${item}`,
    text,
    html: `<div style="font-family:sans-serif;font-size:14px">${html}</div>`,
  })
}

/** 新詢價 → 寄通知信；SMTP 未設定只記 log；寄信失敗不擋詢價 */
export const notifyInquiry: CollectionAfterChangeHook = ({ doc, operation, req }) => {
  if (operation !== 'create') return doc
  if (!process.env.SMTP_HOST) {
    req.payload.logger.info({
      msg: `詢價通知未寄出（未設定 SMTP_HOST）— inquiry id=${String((doc as InquiryDoc).id)}`,
    })
    return doc
  }
  void sendInquiryEmail(req.payload, doc as InquiryDoc).catch((err: Error) => {
    req.payload.logger.error({
      msg: `詢價通知寄送失敗 — inquiry id=${String((doc as InquiryDoc).id)}：${err.message}`,
    })
  })
  return doc
}
