'use client'

import React, { useState } from 'react'

/** 电子原料询价：资料送入 Payload `inquiries` collection。 */
export function MaterialInquiryForm({
  materialId,
  model,
}: {
  materialId: number | string
  model: string
}) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'ok' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus('sending')
    const form = event.currentTarget
    const formData = new FormData(form)

    if (formData.get('website')) {
      setStatus('ok')
      return
    }

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          phone: formData.get('phone') || undefined,
          company: formData.get('company') || undefined,
          material: materialId,
          quantity: formData.get('quantity') || undefined,
          leadTime: formData.get('leadTime') || undefined,
          message: formData.get('message'),
          source: typeof window !== 'undefined' ? window.location.pathname : '',
        }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.errors?.[0]?.message || `HTTP ${response.status}`)
      }

      const umami = (
        window as unknown as { umami?: { track: (name: string, data?: unknown) => void } }
      ).umami
      umami?.track('material_inquiry_submit', { model })

      setStatus('ok')
      setMessage('已收到您的询问，我们将尽快与您联系。')
      form.reset()
    } catch (error) {
      setStatus('error')
      setMessage(`提交失败：${(error as Error).message}`)
    }
  }

  if (status === 'ok') {
    return (
      <div className="inquiry-box">
        <h3>✓ 询价已提交</h3>
        <p>{message}</p>
      </div>
    )
  }

  return (
    <div className="inquiry-box">
      <h3>求购询价</h3>
      <p>此物料走询价确认，留下需求信息，我们将回复报价、交期与样品安排。</p>
      <form onSubmit={onSubmit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="mi-name">称呼 *</label>
            <input id="mi-name" name="name" required />
          </div>
          <div className="field">
            <label htmlFor="mi-email">Email *</label>
            <input id="mi-email" name="email" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="mi-phone">联系电话</label>
            <input id="mi-phone" name="phone" />
          </div>
          <div className="field">
            <label htmlFor="mi-company">公司名称</label>
            <input id="mi-company" name="company" />
          </div>
          <div className="field">
            <label htmlFor="mi-quantity">需求数量</label>
            <input id="mi-quantity" name="quantity" />
          </div>
          <div className="field">
            <label htmlFor="mi-leadtime">期望交期</label>
            <input id="mi-leadtime" name="leadTime" placeholder="如 2 周内" />
          </div>
          <div className="field field-full">
            <label htmlFor="mi-message">询价内容 *</label>
            <textarea
              id="mi-message"
              name="message"
              rows={4}
              required
              defaultValue={`我想询问 ${model} 的报价、交期与样品安排。`}
            />
          </div>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            style={{ position: 'absolute', left: '-9999px' }}
            aria-hidden="true"
          />
        </div>
        <p style={{ marginTop: 16 }}>
          <button className="btn btn-brand" type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? '提交中…' : '提交询价'}
          </button>
        </p>
        {status === 'error' ? (
          <p style={{ color: '#b03a2e' }} role="alert">
            {message}
          </p>
        ) : null}
      </form>
    </div>
  )
}
