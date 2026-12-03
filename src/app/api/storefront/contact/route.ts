// src/app/api/storefront/contact/route.ts
// Contact form: saved to the database (Notification, type CONTACT_MESSAGE)
// so it shows up in the admin dashboard inbox.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isValidBDPhone, normalizeBDPhone } from '@/lib/utils'
import { getClientIp, checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit'
import { sanitizeString, sanitizePhone, sanitizeMultiline } from '@/lib/security'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req)
    const rate = await checkRateLimit(`contact:${ip}`, 5, 600)
    if (!rate.success) return rateLimitExceededResponse(rate)

    const body = await req.json().catch(() => ({}))
    const name = sanitizeString(body?.name, 100)
    const rawPhone = sanitizePhone(body?.phone)
    const message = sanitizeMultiline(body?.message, 2000)

    if (!name || !rawPhone || !message) {
      return NextResponse.json({ error: 'Please fill in your name, mobile number and message.' }, { status: 400 })
    }
    if (!isValidBDPhone(rawPhone)) {
      return NextResponse.json({ error: 'Enter a valid mobile number (01XXXXXXXXX).' }, { status: 400 })
    }
    const phone = normalizeBDPhone(rawPhone)

    await prisma.notification.create({
      data: {
        type: 'CONTACT_MESSAGE',
        title: `Contact form: ${name} (${phone})`,
        message,
      },
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Storefront contact API error:', error)
    return NextResponse.json({ error: 'Could not send your message. Please WhatsApp us instead.' }, { status: 500 })
  }
}
