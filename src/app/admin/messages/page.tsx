import { requireAdmin } from '@/lib/admin-guard'
import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function AdminMessagesPage() {
  await requireAdmin()
  let messages: { id: string; title: string; message: string; sentAt: Date }[] = []
  try {
    messages = await prisma.notification.findMany({
      where: { type: 'CONTACT_MESSAGE' },
      orderBy: { sentAt: 'desc' },
      take: 200,
      select: { id: true, title: true, message: true, sentAt: true },
    })
  } catch (err) {
    console.error('Error fetching contact messages:', err)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Customer Messages</h1>
        <p className="text-xs text-slate-500 mt-1">
          Messages sent from the Contact page of the storefront. Reply by phone or WhatsApp.
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No messages yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => {
            const phone = /\((01\d{9})\)/.exec(m.title)?.[1]
            return (
              <li key={m.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-slate-900">{m.title.replace('Contact form: ', '')}</strong>
                  <span className="text-xs text-slate-500">{formatDate(m.sentAt)}</span>
                </div>
                <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{m.message}</p>
                {phone && (
                  <div className="mt-3 flex gap-3 text-xs font-semibold">
                    <a className="text-emerald-700 hover:underline" href={`https://wa.me/88${phone}`} target="_blank" rel="noopener noreferrer">
                      Reply on WhatsApp
                    </a>
                    <a className="text-slate-700 hover:underline" href={`tel:${phone}`}>
                      Call
                    </a>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
