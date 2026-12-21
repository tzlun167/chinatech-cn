import React from 'react'
import Link from 'next/link'
import './styles.css'
import { Analytics } from '@/components/Analytics'
import { ContactEmail } from '@/components/ContactEmail'
import { HeaderSearch } from '@/components/HeaderSearch'

export const metadata = {
  title: {
    default: '上海优电电子科技有限公司 — 测试与量测仪器',
    template: '%s — 上海优电 CTS',
  },
  description:
    '上海优电电子科技有限公司（Chinatech Corporation 上海分公司）成立于 2005 年，代理与经销美国、英国、瑞士、中国、台湾地区的高精密电子量测仪器与系统。',
}

const NAV = [
  { href: '/about', label: '关于我们' },
  { href: '/brands', label: '品牌' },
  { href: '/products', label: '仪器' },
  { href: '/materials', label: '电子原料' },
  { href: '/contact', label: '联系方式' },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="wrap header-inner">
            <Link href="/" className="brand-mark">
              <span className="brand-name">CTS</span>
              <span className="brand-sub">上海优电电子科技</span>
            </Link>
            <nav className="site-nav">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
            <HeaderSearch />
          </div>
        </header>

        <main>{children}</main>

        <footer className="site-footer">
          <div className="wrap footer-grid">
            <div>
              <h4>上海优电电子科技有限公司</h4>
              <p>
                台湾中仪科技股份有限公司（Chinatech Corporation）上海分公司
                <br />
                成立于 2005 年
              </p>
            </div>
            <div>
              <h4>联系方式</h4>
              <p>
                电话：021-58133801
                <br />
                邮箱：<ContactEmail />
              </p>
            </div>
            <div>
              <h4>地址</h4>
              <p>
                上海市浦东新区康桥镇
                <br />
                康桥东路 1258 弄 10 号厂房
              </p>
            </div>
          </div>
          <div className="wrap copyright">
            © {new Date().getFullYear()} CTS 上海优电电子科技有限公司
          </div>
        </footer>

        <Analytics />
      </body>
    </html>
  )
}
