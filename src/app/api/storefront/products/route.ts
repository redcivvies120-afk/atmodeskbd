// src/app/api/storefront/products/route.ts
// Feeds CONFIG.api.products in public/storefront.html.
// Base contract (Cloud handoff): [{ id, name, category, price, oldPrice?, image }]
// Extra fields are optional extras the storefront uses for rails and product pages.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    const [categories, products] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          specs: true,
        },
        orderBy: [{ isFeatured: 'desc' }, { soldCount: 'desc' }, { createdAt: 'desc' }],
      }),
    ])

    const catIndex = new Map<string, number>()
    categories.forEach((c, i) => catIndex.set(c.id, i))

    const payload = products.map((p) => {
      const sorted = [...p.images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
      const images = sorted.map((i) => i.url)
      const oldPrice =
        p.originalPrice && p.originalPrice > p.price ? Math.round(p.originalPrice) : undefined

      return {
        id: p.sku || p.id,
        name: p.name,
        category: p.categoryId ? catIndex.get(p.categoryId) ?? 0 : 0,
        price: Math.round(p.price),
        oldPrice,
        image: images[0] || '/logo.jpg',
        images,
        slug: p.slug,
        stock: p.stock,
        description: p.description || '',
        details: p.details || '',
        specs: p.specs.map((s) => ({ k: s.key, v: s.value })),
        featured: p.isFeatured,
        isNew: p.isNewArrival,
        best: p.isBestSeller,
        sold: p.soldCount,
        rating: p.rating,
        reviews: p.reviewCount,
      }
    })

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (error) {
    console.error('Storefront products API error:', error)
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 })
  }
}
