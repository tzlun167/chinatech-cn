import assert from 'node:assert/strict'
import test from 'node:test'

import { sanitizeWhereEmptyIds } from '../../src/hooks/sanitizeWhereEmptyIds'

type AnyRec = Record<string, any>

const runHook = (where: AnyRec, operation: string): AnyRec => {
  sanitizeWhereEmptyIds({ args: { where }, operation } as never)
  return where
}

test('過濾事故現場的空值 id（2026-12-22 批量刪除 500 的 query 形狀）', () => {
  const where = runHook({ and: [{ id: { in: ['10', '9', '8', '7', '6', ''] } }] }, 'read')
  assert.deepEqual(where.and[0].id.in, ['10', '9', '8', '7', '6'])
})

test('過濾 null / undefined', () => {
  const where = runHook({ id: { in: [10, null, undefined, 11] } }, 'read')
  assert.deepEqual(where.id.in, [10, 11])
})

test('全部為空 → 改為 id.exists:false（避免 IN () 空 SQL）', () => {
  const where = runHook({ and: [{ id: { in: [''] } }] }, 'read')
  assert.deepEqual(where.and[0], { id: { exists: false } })
  assert.equal('in' in where.and[0].id, false)
})

test('delete 操作同樣被清理（批量刪除走的 op）', () => {
  const where = runHook({ and: [{ id: { in: [null] } }] }, 'delete')
  assert.deepEqual(where.and[0], { id: { exists: false } })
})

test('只動 id 路徑；文字欄位 in 含空字串是合法語意，不得誤濾', () => {
  const where = runHook({ model: { in: ['A', ''] } }, 'read')
  assert.deepEqual(where.model.in, ['A', ''])
})

test('巢狀 and / or 與 version.id（drafts 查詢）一併處理', () => {
  const where = runHook(
    { or: [{ and: [{ id: { in: [''] } }] }, { 'version.id': { in: [3, null] } }] },
    'read',
  )
  assert.deepEqual(where.or[0].and[0], { id: { exists: false } })
  assert.deepEqual(where.or[1]['version.id'].in, [3])
})

test('沒有 where 的操作（create）原樣通過', () => {
  const result = sanitizeWhereEmptyIds({ args: { data: { a: 1 } }, operation: 'create' } as never)
  assert.ok(result)
})
