'use client'

import React, { useState } from 'react'

/** 頂部搜尋：可選擇「电子原料」或「仪器」範圍。 */
export function HeaderSearch() {
  const [scope, setScope] = useState<'materials' | 'products'>('materials')
  const action = scope === 'materials' ? '/materials' : '/products'

  return (
    <form className="header-search" action={action} method="get">
      <select
        name="scope"
        value={scope}
        onChange={(event) => setScope(event.target.value as 'materials' | 'products')}
        aria-label="搜索范围"
      >
        <option value="materials">电子原料</option>
        <option value="products">仪器</option>
      </select>
      <input
        type="search"
        name="q"
        placeholder="搜索型号 / 品牌"
        aria-label="搜索"
      />
      <button type="submit" aria-label="搜索">
        搜索
      </button>
    </form>
  )
}
