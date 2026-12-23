import type { CollectionConfig } from 'payload'

import { notifyInquiry, rateLimitInquiry } from '../lib/inquiry-notify'

/**
 * 詢價表單（F-09）
 * 前台可寫、後台可讀；不可由 API 讀取（防個資外洩）。
 */
export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: {
    singular: '詢價單',
    plural: '詢價單',
  },
  admin: {
    useAsTitle: 'name',
    group: '內容',
    defaultColumns: ['name', 'email', 'product', 'material', 'status', 'createdAt'],
    description: '儀器與電子原料的詢價記錄。',
  },
  access: {
    // 任何人可送出（create）；僅登入者可讀取
    create: () => true,
    read: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  // 2026-12-23：同 IP 頻率限制 + 新詢價自動寄信（未設 SMTP_HOST 只記 log）
  hooks: {
    beforeChange: [rateLimitInquiry],
    afterChange: [notifyInquiry],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: '稱呼',
      required: true,
    },
    {
      name: 'email',
      type: 'email',
      label: 'Email',
      required: true,
    },
    {
      name: 'phone',
      type: 'text',
      label: '聯絡電話',
    },
    {
      name: 'company',
      type: 'text',
      label: '公司名稱',
    },
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: '詢問儀器',
      admin: { description: '由儀器頁面自動帶入。' },
    },
    {
      name: 'material',
      type: 'relationship',
      relationTo: 'electronic-materials',
      label: '詢問電子原料',
      admin: { description: '由電子原料頁面自動帶入。' },
    },
    {
      name: 'quantity',
      type: 'text',
      label: '需求數量',
      admin: { description: '電子原料詢價時填寫。' },
    },
    {
      name: 'leadTime',
      type: 'text',
      label: '期望交期',
      admin: { description: '例如：2 週內。' },
    },
    {
      name: 'message',
      type: 'textarea',
      label: '內容',
      required: true,
    },
    {
      name: 'source',
      type: 'text',
      label: '來源頁面',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'status',
      type: 'select',
      label: '處理狀態',
      required: true,
      defaultValue: 'new',
      options: [
        { label: '新進', value: 'new' },
        { label: '已回覆', value: 'replied' },
        { label: '已結案', value: 'closed' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
