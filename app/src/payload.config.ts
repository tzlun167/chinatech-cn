import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { zhTw } from '@payloadcms/translations/languages/zhTw'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Brands } from './collections/Brands'
import { Categories } from './collections/Categories'
import { Products } from './collections/Products'
import { Pages } from './collections/Pages'
import { Inquiries } from './collections/Inquiries'
import { ElectronicMaterials } from './collections/ElectronicMaterials'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
// 對外網址用於 CORS／CSRF；同時保留本機維護入口，避免 localhost 請求被擋。
// 2026-12-22：加 www 網域。extractJWT 會拿 Origin 比對這份白名單，缺 www 時從
// www 進後台 POST（登出等）會被拒（400 No User）。nginx 已 301 www→apex，這裡是保險。
const allowedOrigins = [
  ...new Set([
    serverURL,
    'https://www.chinatech-cn.com',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]),
]

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: '— 上海優電 CTS 官網管理',
    },
  },
  // 後台介面語系（繁體中文）；使用者可在後台自行切換
  i18n: {
    // Payload 的語系鍵為 BCP 47 格式（zh-TW），套件匯出名為 zhTw。
    supportedLanguages: { 'zh-TW': zhTw },
    fallbackLanguage: 'zh-TW',
  },
  collections: [
    Users,
    Media,
    Brands,
    Categories,
    Products,
    Pages,
    Inquiries,
    ElectronicMaterials,
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
  // 2026-12-23：詢價自動寄信。未設 SMTP_HOST 時用 Payload 預設（只 log 不寄）
  email: process.env.SMTP_HOST
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM || 'noreply@chinatech-cn.com',
        defaultFromName: '上海優電官網',
        transportOptions: {
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
          auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
          // 2026-12-31：SMTP_HOST=localhost 時，Postfix 憑證是 mail.chinatech-cn.com、
          // 主機名不符會讓 STARTTLS 握手失敗。loopback 連線不出主機，跳過憑證名稱驗證安全。
          // 若未來 SMTP_HOST 改回遠端主機，此行應移除。
          tls: { rejectUnauthorized: false },
        },
      })
    : undefined,
  cors: allowedOrigins,
  csrf: allowedOrigins,
  plugins: [],
})
