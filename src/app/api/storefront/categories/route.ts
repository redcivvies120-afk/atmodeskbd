// src/app/api/storefront/categories/route.ts
// Real categories in menu order. The index in this array is the `category`
// number used by /api/storefront/products.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
        products: {
          where: { isActive: true },
          take: 1,
          orderBy: [{ isFeatured: 'desc' }, { soldCount: 'desc' }],
          include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        },
      },
    })

    const payload = categories.map((c) => ({
      name: c.name,
      slug: c.slug,
      image: c.image || c.products[0]?.images[0]?.url || '',
      count: c._count.products,
    }))

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (error) {
    console.error('Storefront categories API error:', error)
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 })
  }
}
