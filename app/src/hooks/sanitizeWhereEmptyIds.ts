import type { CollectionBeforeOperationHook, Where } from 'payload'

/**
 * Payload 後台批量刪除（DeleteMany）在勾選狀態含空值 id 時，會送出
 * `where[and][0][id][in][N]=`（空值）的請求；Postgres 對 `IN ('')` 直接
 * cast 失敗 → 500（chinatech-cn.com 2026-12-22 實際事故）。
 *
 * Payload 3.93 內建的 sanitizeWhereQuery 只改寫 virtual 欄位路徑，不濾空值，
 * 所以在 beforeOperation 層，針對 id 路徑（`id` / `*.id`，含 drafts 查詢的
 * `version.id`）的 in 陣列濾掉空值（'' / null / undefined）。
 *
 * 只處理 id 路徑：文字等欄位的 `in: ['']` 是合法查詢語意，不能誤濾。
 * 全部濾光時，把整個 in 條件換成 `exists: false`（型別無關、恆為假），
 * 避免留下 `IN ()` 空陣列爆 SQL。結果：幽靈勾選 → 查無文件 → 不再 500。
 */

const isEmptyValue = (value: unknown): boolean =>
  value === '' || value === null || value === undefined

const sanitizeNode = (node: unknown, parentKey = ''): void => {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach((child) => sanitizeNode(child, parentKey))
    return
  }
  const obj = node as Record<string, unknown>
  const isIdPath = parentKey === 'id' || parentKey.endsWith('.id')
  for (const [key, value] of Object.entries(obj)) {
    if (key === 'in' && isIdPath && Array.isArray(value)) {
      const cleaned = value.filter((v) => !isEmptyValue(v))
      if (cleaned.length === 0) {
        delete obj.in
        obj.exists = false
      } else {
        obj.in = cleaned
      }
    } else {
      sanitizeNode(value, key)
    }
  }
}

/**
 * 掛在 collection hooks.beforeOperation；read / update / delete 都會過。
 * 必須回傳 args（buildBeforeOperation 以回傳值取代 args，且 where 在
 * hook 之後才被解構使用）。
 */
export const sanitizeWhereEmptyIds: CollectionBeforeOperationHook = ({ args, operation }) => {
  if (operation !== 'read' && operation !== 'update' && operation !== 'delete') return args
  // args 是各操作的聯合型別（FindByIDArgs 等沒有 where），先窄化取出
  const where = (args as { where?: Where }).where
  if (!where) return args
  sanitizeNode(where)
  return args
}
