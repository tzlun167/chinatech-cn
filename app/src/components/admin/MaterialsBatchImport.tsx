'use client'

import React, { useRef, useState } from 'react'
import { toast } from '@payloadcms/ui'

type ImportResponse = {
  ok?: boolean
  message?: string
  sheetName?: string
  rowCount?: number
  created?: number
  updated?: number
  skipped?: number
  failed?: number
  errors?: string[]
  log?: string[]
}

export function MaterialsBatchImport() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResponse | null>(null)

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    const file = inputRef.current?.files?.[0]
    if (!file) return

    setBusy(true)
    setResult(null)
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await fetch('/api/materials/import', {
        method: 'POST',
        body,
        credentials: 'include',
      })
      const data = (await res.json()) as ImportResponse
      setResult(data)
      if (res.ok && data.ok) {
        toast.success(
          `导入完成：新建 ${data.created}、更新 ${data.updated}、跳过 ${data.skipped}、失败 ${data.failed}`,
        )
        if (inputRef.current) inputRef.current.value = ''
        // 刷新列表資料
        setTimeout(() => window.location.reload(), 1200)
      } else {
        toast.error(data.message || `导入失败（HTTP ${res.status}）`)
      }
    } catch (error) {
      toast.error(`上传失败：${(error as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 'var(--style-radius-s)',
        padding: '16px 20px',
        marginBottom: '16px',
        background: 'var(--theme-elevation-50)',
      }}
    >
      <h4 style={{ margin: '0 0 6px' }}>批量导入</h4>
      <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--theme-elevation-500)' }}>
        上傳 Excel（.xlsx/.xls）或 CSV，第一列為欄位名（型号／品牌／库存数量…）。
        型號重複會<strong>更新</strong>該筆（冪等），不會重複建立。
        <a
          href="/api/materials/import-template"
          style={{ marginLeft: '8px' }}
          target="_blank"
          rel="noreferrer"
        >
          下載範本
        </a>
      </p>
      <form onSubmit={onSubmit} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          disabled={busy}
          style={{ fontSize: '13px' }}
        />
        <button
          className="btn btn--style-primary"
          type="submit"
          disabled={busy}
          style={{ fontSize: '13px' }}
        >
          {busy ? '导入中…' : '上传并导入'}
        </button>
      </form>
      {result ? (
        <div
          style={{
            marginTop: '12px',
            fontSize: '13px',
            borderTop: '1px dashed var(--theme-elevation-150)',
            paddingTop: '10px',
          }}
        >
          {result.ok ? (
            <>
              <strong>
                新建 {result.created}、更新 {result.updated}、跳过 {result.skipped}、失败{' '}
                {result.failed}
              </strong>
              {result.log && result.log.length > 0 ? (
                <details style={{ marginTop: '6px' }}>
                  <summary style={{ cursor: 'pointer' }}>逐列明細</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0', fontSize: '12px' }}>
                    {result.log.join('\n')}
                  </pre>
                </details>
              ) : null}
            </>
          ) : (
            <strong style={{ color: 'var(--theme-error-500)' }}>{result.message}</strong>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default MaterialsBatchImport
