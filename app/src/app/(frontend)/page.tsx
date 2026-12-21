import Link from 'next/link'
import React from 'react'

import { getPayloadClient, SITE } from '@/lib/payload'
import { ProductCard, type ProductCardData } from '@/components/ProductCard'
import { MaterialCard, type MaterialCardData } from '@/components/MaterialCard'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const payload = await getPayloadClient()

  const [featured, brandCount, productCount, materialCount, featuredMaterials] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { status: { equals: 'published' } },
      limit: 4,
      sort: 'sortOrder',
      depth: 2,
    }),
    payload.count({ collection: 'brands', where: { status: { equals: 'active' } } }),
    payload.count({ collection: 'products', where: { status: { equals: 'published' } } }),
    payload.count({ collection: 'electronic-materials', where: { status: { equals: 'published' } } }),
    payload.find({
      collection: 'electronic-materials',
      where: { status: { equals: 'published' } },
      limit: 4,
      sort: 'hotRank',
      depth: 1,
    }),
  ])

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <h1>高精密电子量测仪器与系统</h1>
          <p>
            {SITE.name}成立于 2005 年，为{SITE.parent}设立于上海的分公司，
            从事测试与量测仪器设备以及电子零件的销售。
          </p>
          <p>
            代理与经销美国、英国、瑞士、中国、台湾地区等国际知名品牌，
            提供从产品选型、教育训练到安装校准、维修的完整服务。
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/products">
              浏览仪器
            </Link>
            <Link className="btn btn-ghost" href="/materials">
              电子原料现货 →
            </Link>
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <b>
                {productCount.totalDocs}
                <em>项</em>
              </b>
              <span>在售仪器</span>
            </div>
            <div className="hero-stat">
              <b>
                {brandCount.totalDocs}
                <em>个</em>
              </b>
              <span>代理品牌</span>
            </div>
            <div className="hero-stat">
              <b>
                {materialCount.totalDocs}
                <em>个</em>
              </b>
              <span>电子原料型号</span>
            </div>
            <div className="hero-stat">
              <b>
                2005
                <em>年</em>
              </b>
              <span>成立至今</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">Our Capabilities</span>
            <h2>专业能力</h2>
          </div>
          <div className="info-grid">
            <div className="info-card">
              <h3>品牌代理</h3>
              <p>Aim TTi、N4L、Voltech、Powertek 等国际知名品牌</p>
            </div>
            <div className="info-card">
              <h3>产品品类</h3>
              <p>直流／交流电源、电子负载、频谱分析仪、信号发生器、EMC 测试系统等</p>
            </div>
            <div className="info-card">
              <h3>售后服务</h3>
              <p>安装调整测试、定期校正、维修产品，中港台分销商与客户支援</p>
            </div>
            <div className="info-card">
              <h3>电子原料现货</h3>
              <p>IC 与元器件库存现货，型号持续更新，支持样品与规格书，询价确认</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-soft">
        <div className="wrap">
          <div className="section-head section-head-row">
            <div>
              <span className="eyebrow">Instruments</span>
              <h2>仪器</h2>
              <p>
                目前收录 {productCount.totalDocs} 项仪器，涵盖 {brandCount.totalDocs}{' '}
                个代理品牌。
              </p>
            </div>
            <Link className="more-link" href="/products">
              查看全部产品 →
            </Link>
          </div>

          {featured.docs.length > 0 ? (
            <div className="product-grid">
              {featured.docs.map((p) => (
                <ProductCard key={p.id} product={p as unknown as ProductCardData} />
              ))}
            </div>
          ) : (
            <div className="notice notice-warn">
              ⚠️ 尚无已发布的仪器。请至后台「仪器」将草稿状态改为「已发布」，仪器即会出现在此处。
            </div>
          )}
        </div>
      </section>

      <section className="section section-soft">
        <div className="wrap">
          <div className="section-head section-head-row">
            <div>
              <span className="eyebrow">Electronic Materials</span>
              <h2>电子原料 · 库存特卖</h2>
              <p>IC 与电子元器件现货，型号持续更新，询价确认交期。</p>
            </div>
            <Link className="more-link" href="/materials">
              查看全部电子原料 →
            </Link>
          </div>

          {featuredMaterials.docs.length > 0 ? (
            <div className="product-grid">
              {featuredMaterials.docs.map((material) => (
                <MaterialCard
                  key={material.id}
                  material={material as unknown as MaterialCardData}
                />
              ))}
            </div>
          ) : (
            <div className="notice notice-warn">
              暂无已发布的电子原料。请至后台「电子原料」新增物料并将状态改为「已发布」。
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">About Us</span>
            <h2>关于我们</h2>
          </div>
          <div className="prose">
            <p>
              上海优电电子科技有限公司以专业的、完善的产品和服务，普遍为业界所支持和认同。
              公司不仅能够为中港台分销商和客户提供产品资讯、产品说明、教育训练、技术支援等服务，
              更能提供有效、快捷、专业的安装调整测试、定期校正、维修产品等售后服务。
            </p>
            <p>
              <Link className="more-link" href="/about">
                了解更多 →
              </Link>
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
