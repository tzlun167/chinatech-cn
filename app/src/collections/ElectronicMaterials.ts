import type { CollectionConfig } from 'payload'

import { sanitizeWhereEmptyIds } from '../hooks/sanitizeWhereEmptyIds'

const tierRank: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
}

/**
 * 電子原料（庫存特賣）
 * 前台公開已發布物料；後台由登入人員維護，編輯者可刪除。
 */
export const ElectronicMaterials: CollectionConfig = {
  slug: 'electronic-materials',
  labels: {
    singular: '電子原料',
    plural: '電子原料',
  },
  admin: {
    useAsTitle: 'model',
    group: '電子原料',
    defaultColumns: ['model', 'brand', 'category', 'package', 'stockQuantity', 'status'],
    description: '庫存特賣的 IC 與電子元器件，支援型號檢索、庫存數量與詢價。',
    listSearchableFields: ['model', 'brand', 'package', 'description'],
    components: {
      beforeList: ['/components/admin/MaterialsBatchImport#MaterialsBatchImport'],
    },
  },
  access: {
    read: ({ req }) => {
      if (req.user) return true
      return { status: { equals: 'published' } }
    },
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  // 2026-12-22：批量刪除勾選含空 id 時 where[id][in]='' → Postgres 500。
  // beforeOperation 先濾空值，讓幽靈勾選變成查無文件，不再炸 500。
  hooks: {
    beforeOperation: [sanitizeWhereEmptyIds],
  },
  versions: {
    drafts: true,
    maxPerDoc: 20,
  },
  fields: [
    {
      name: 'model',
      type: 'text',
      label: '型號',
      required: true,
      unique: true,
    },
    {
      name: 'slug',
      type: 'text',
      label: '網址代稱',
      required: true,
      unique: true,
      index: true,
      admin: { description: '留空會由型號自動產生。' },
      hooks: {
        beforeValidate: [
          ({ value, data }) =>
            value ||
            data?.model
              ?.toLowerCase()
              .replace(/\s+/g, '-')
              .replace(/[^a-z0-9-]/g, ''),
        ],
      },
    },
    {
      name: 'brand',
      type: 'text',
      label: '品牌',
      required: true,
      index: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          type: 'select',
          label: '品類',
          required: true,
          defaultValue: 'ic',
          index: true,
          options: [
            { label: 'IC 積體電路', value: 'ic' },
            { label: '分立器件', value: 'discrete' },
            { label: '被動元件', value: 'passive' },
            { label: '連接器', value: 'connector' },
            { label: '感測器', value: 'sensor' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'package',
          type: 'text',
          label: '封裝',
          required: true,
          index: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'tier',
      type: 'select',
      label: '貨值檔',
      required: true,
      defaultValue: 'medium',
      index: true,
      options: [
        { label: '高貨值', value: 'high' },
        { label: '中貨值', value: 'medium' },
        { label: '低貨值', value: 'low' },
      ],
      hooks: {
        beforeChange: [
          ({ data, value }) => {
            if (data && value) data.tierRank = tierRank[value] ?? 0
            return value
          },
        ],
      },
    },
    {
      name: 'tierRank',
      type: 'number',
      label: '貨值排序值',
      hidden: true,
      defaultValue: 0,
      index: true,
    },
    {
      name: 'stockQuantity',
      type: 'number',
      label: '庫存數量',
      required: true,
      min: 0,
      defaultValue: 0,
      index: true,
    },
    {
      name: 'stockStatus',
      type: 'select',
      label: '庫存狀態',
      required: true,
      defaultValue: 'medium',
      index: true,
      options: [
        { label: '庫存充足', value: 'sufficient' },
        { label: '庫存中等', value: 'medium' },
        { label: '庫存少量', value: 'low' },
      ],
    },
    {
      name: 'batch',
      type: 'text',
      label: '來源批次',
      index: true,
      admin: { description: '例：11/06 原庫存、11/09 新增。用於前台批次篩選。' },
    },
    {
      name: 'functionalCategory',
      type: 'text',
      label: '功能分類',
      index: true,
      admin: {
        description:
          '對齊庫存台账的功能分類（BMS 前端／充電管理／電池保護／電池監控／電池計量／電源控制／電源管理 IC 等），用於前台篩選與表格欄。',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: '物料說明',
      required: true,
    },
    {
      name: 'specs',
      type: 'array',
      label: '規格',
      labels: { singular: '規格項', plural: '規格' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'label',
              type: 'text',
              label: '規格名',
              required: true,
              admin: { width: '40%' },
            },
            {
              name: 'value',
              type: 'text',
              label: '規格值',
              required: true,
              admin: { width: '60%' },
            },
          ],
        },
      ],
    },
    {
      name: 'images',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      label: '物料圖片',
      admin: { description: '建議上傳正面、背面與絲印特寫。' },
    },
    {
      name: 'datasheet',
      type: 'upload',
      relationTo: 'media',
      label: '規格書',
      filterOptions: { mimeType: { equals: 'application/pdf' } },
    },
    {
      name: 'relatedMaterials',
      type: 'relationship',
      relationTo: 'electronic-materials',
      hasMany: true,
      label: '相關物料',
      admin: { description: '留空則按品牌與品類自動推薦。' },
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
    },
    {
      name: 'hotRank',
      type: 'number',
      label: '熱門排序',
      required: true,
      defaultValue: 100,
      admin: { description: '數字越小越靠前。' },
    },
    {
      name: 'status',
      type: 'select',
      label: '狀態',
      required: true,
      defaultValue: 'draft',
      index: true,
      options: [
        { label: '草稿', value: 'draft' },
        { label: '已發布', value: 'published' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: '發布時間',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (siblingData?.status === 'published' && !value) return new Date()
            return value
          },
        ],
      },
    },
  ],
}
