'use client'

import { useEffect, useState } from 'react'

/**
 * Cloudflare 會在 HTML 解析階段改寫 Email，因此等 hydration 完成後再填入。
 * SSR 與 client 初次 render 都是空字串，避免 hydration mismatch。
 */
export function ContactEmail() {
  const [email, setEmail] = useState('')

  useEffect(() => {
    setEmail('frank@chinatech.com.tw')
  }, [])

  return <span>{email}</span>
}
