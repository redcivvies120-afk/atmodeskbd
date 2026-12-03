// src/app/api/storefront/track/route.ts
// Track order: needs BOTH the order number and the mobile number used at checkout,
// so nobody can look up a stranger's order by guessing one value.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isValidBDPhone, normalizeBDPhone, getOrderStatusLabel } from '@/lib/utils'
import { getClientIp, checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit'
import { sanitizeString, sanitizePhone } from '@/lib/security'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req)
    const rate = await checkRateLimit(`track:${ip}`, 20, 600)
    if (!rate.success) return rateLimitExceededResponse(rate)

    const body = await req.json().catch(() => ({}))
    const orderNumber = sanitizeString(body?.order, 40).toUpperCase()
    const rawPhone = sanitizePhone(body?.phone)

    if (!orderNumber || !rawPhone) {
      return NextResponse.json(
        { error: 'Enter both your order number and the mobile number you ordered with.' },
        { status: 400 }
      )
    }
    if (!isValidBDPhone(rawPhone)) {
      return NextResponse.json({ error: 'Enter a valid mobile number (01XXXXXXXXX).' }, { status: 400 })
    }
    const phone = normalizeBDPhone(rawPhone)

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        user: { select: { phone: true } },
        address: { select: { phone: true } },
        items: { select: { name: true, quantity: true, total: true } },
      },
    })

    const phones = [order?.user?.phone, order?.address?.phone]
      .filter(Boolean)
      .map((p) => normalizeBDPhone(String(p)))

    if (!order || !phones.includes(phone)) {
      return NextResponse.json(
        { error: 'No order matches that order number and mobile number.' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      orderNumber: order.orderNumber,
      status: order.status,
      statusLabel: getOrderStatusLabel(order.status),
      placedAt: order.createdAt,
      estimatedDelivery: order.estimatedDelivery,
      trackingNumber: order.trackingNumber,
      shippingMethod: order.shippingMethod,
      subtotal: order.subtotal,
      shippingCost: order.shippingCost,
      total: order.total,
      items: order.items.map((i) => ({ name: i.name, q: i.quantity, total: i.total })),
    })
  } catch (error) {
    console.error('Storefront track API error:', error)
    return NextResponse.json({ error: 'Could not check the order right now.' }, { status: 500 })
  }
}
