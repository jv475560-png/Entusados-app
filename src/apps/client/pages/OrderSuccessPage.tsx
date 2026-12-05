import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, MessageCircle } from 'lucide-react'
import { useOrder } from '@/modules/ordering/hooks/useOrders'
import { formatCOP } from '@/shared/lib/format'
import {
  buildReceiptMessage,
  WHATSAPP_NUMBER,
} from '@/shared/lib/whatsapp'
import { Button } from '@/shared/ui/Button'
import { EmptyState, Skeleton } from '@/shared/ui/Feedback'

export function orderNumberFromCode(code: string): string {
  if (/^\d+$/.test(code)) return code
  const parts = code.split('-')
  const suffix = parts[parts.length - 1] ?? ''
  const numeric = Number.parseInt(suffix, 10)
  if (Number.isFinite(numeric)) return String(numeric)
  const digits = code.replace(/\D/g, '')
  return digits ? String(Number.parseInt(digits.slice(-4), 10)) : code
}

export function OrderSuccessPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { order, loading } = useOrder(orderId)

  if (loading) {
    return (
      <div className="mx-auto max-w-lg space-y-3 py-4">
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (!order) {
    return (
      <EmptyState
        title="No encontramos el pedido"
        description="Vuelve al menú e intenta de nuevo."
        action={<Button onClick={() => navigate('/')}>Volver al menú</Button>}
      />
    )
  }

  const number = orderNumberFromCode(order.code)
  const amount = formatCOP(order.total).replace(/\s+/g, '')
  const modeLabel =
    order.channel === 'pickup' || order.channel === 'local' || order.channel === 'dine_in'
      ? 'Recogida'
      : 'Domicilio'
  const message = buildReceiptMessage({
    orderNumber: number,
    modeLabel,
    amount,
  })

  const openWhatsApp = () => {
    const text = encodeURIComponent(message)
    const userAgent = navigator.userAgent

    if (/Android/i.test(userAgent)) {
      window.location.href = `intent://send?phone=${WHATSAPP_NUMBER}&text=${text}#Intent;package=com.whatsapp;scheme=whatsapp;end`
      return
    }

    if (/iPhone|iPad|iPod/i.test(userAgent)) {
      window.location.href = `whatsapp://send?phone=${WHATSAPP_NUMBER}&text=${text}`
      return
    }

    window.open(
      `https://web.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${text}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  return (
    <div className="mx-auto max-w-lg py-4">
      <div className="rounded-3xl border border-white/10 bg-ink-900 p-6 text-center shadow-card">
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-emerald-500/15" />
          <span className="absolute inset-3 rounded-full border border-emerald-400/30 bg-emerald-500/20" />
          <span className="relative flex h-14 w-14 animate-check-pop items-center justify-center rounded-full bg-emerald-500 text-ink-950 shadow-[0_0_40px_rgba(16,185,129,.55)]">
            <CheckCircle2 className="h-8 w-8 stroke-[2.5]" />
          </span>
        </div>

        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-emerald-400">
          Pedido realizado
        </p>
        <p className="mt-1 font-display text-3xl text-white">Orden {number}.</p>
        <p className="mt-1 text-sm font-semibold text-white/50">
          Total · {formatCOP(order.total)}
        </p>
        <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-white/45">
          Envía tu comprobante de pago por WhatsApp para que podamos iniciar la preparación de tu
          pedido.
        </p>

        <Button
          className="mt-5 w-full bg-emerald-500 text-ink-950 hover:bg-emerald-400"
          size="lg"
          onClick={openWhatsApp}
        >
          <MessageCircle className="h-5 w-5" />
          Enviar comprobante por WhatsApp
        </Button>
      </div>
    </div>
  )
}
