import { useEffect, useState } from 'react'
import {
  ChefHat,
  CheckCheck,
  Clock3,
  Flame,
  PackageCheck,
  Timer,
  Truck,
  Wallet,
} from 'lucide-react'
import { useOrders } from '@/modules/ordering/hooks/useOrders'
import { formatCOP, minutesSince } from '@/shared/lib/format'
import { orderNumberFromCode } from '@/shared/lib/orderCode'
import type { Order, OrderStatus } from '@/shared/types'
import { Button } from '@/shared/ui/Button'
import { ChannelBadge, PAYMENT_META, PaymentStatusBadge } from '@/shared/ui/OrderMeta'
import { Badge } from '@/shared/ui/Badge'
import { cn } from '@/shared/lib/format'

function timerTone(minutes: number): { tone: 'green' | 'amber' | 'red'; classes: string; label: string } {
  if (minutes < 10) {
    return { tone: 'green', classes: 'border-emerald-400/40 bg-emerald-400/10', label: 'En tiempo' }
  }
  if (minutes < 20) {
    return { tone: 'amber', classes: 'border-amber-400/40 bg-amber-400/10', label: 'Atención' }
  }
  return { tone: 'red', classes: 'border-accent-400/50 bg-accent-500/10', label: 'Demorado' }
}

function isCourierDelivery(order: Order): boolean {
  return (
    order.channel === 'own_delivery' ||
    order.channel === 'front_delivery' ||
    order.channel === 'rappi' ||
    order.channel === 'didi'
  )
}

function OrderCard({
  order,
  now,
  onAdvance,
  onConfirmPayment,
  onHandoff,
  onCancel,
}: {
  order: Order
  now: number
  onAdvance: () => void
  onConfirmPayment: () => void
  onHandoff: () => void
  onCancel: () => void
}) {
  const minutes = Math.max(0, Math.floor((now - new Date(order.created_at).getTime()) / 60000))
  const tone = timerTone(minutes)
  const needsPayment = order.payment_status !== 'confirmed' && order.channel !== 'dine_in'
  const handoff = order.status === 'ready' && isCourierDelivery(order)
  const nextLabel =
    order.status === 'pending'
      ? 'Confirmar y preparar'
      : order.status === 'preparing'
        ? 'Marcar listo'
        : handoff
          ? 'Entregado al domiciliario'
          : 'Entregar'
  const Icon = handoff
    ? Truck
    : order.status === 'pending'
      ? ChefHat
      : order.status === 'preparing'
        ? Flame
        : PackageCheck

  return (
    <article
      className={cn(
        'rounded-2xl border bg-ink-900 p-3 text-white shadow-lg transition',
        tone.classes,
        minutes >= 20 && order.status !== 'ready' && 'animate-pulse-ring',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-extrabold tracking-wide text-brand-300">
            {orderNumberFromCode(order.code)}
            {order.channel === 'dine_in' && (
              <span className="rounded bg-brand-500 px-1.5 py-0.5 text-[9px] font-bold text-ink-950">
                MESA
              </span>
            )}
          </p>
          <p className="text-[11px] text-white/50">
            {order.customer_name} · {minutes} min
          </p>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
            tone.tone === 'green'
              ? 'bg-emerald-400/20 text-emerald-300'
              : tone.tone === 'amber'
                ? 'bg-amber-400/20 text-amber-300'
                : 'bg-accent-500/25 text-accent-200',
          )}
        >
          <Clock3 className="h-3 w-3" />
          {tone.label}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        <ChannelBadge channel={order.channel} />
        {order.channel === 'dine_in' && order.payment_status === 'pending' ? (
          <Badge variant="outline">Pago al final</Badge>
        ) : (
          <PaymentStatusBadge status={order.payment_status} />
        )}
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/60">
          {PAYMENT_META[order.payment_method]}
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/60">
          {formatCOP(order.total)}
        </span>
      </div>

      {order.channel === 'front_delivery' && (
        <p className="mt-2 rounded-lg border border-amber-300/40 bg-amber-400/15 px-2 py-1 text-[10px] font-bold text-amber-200">
          ENFRENTE · {order.delivery_zone_name ?? order.delivery_address ?? 'Condominios del Ensueño 1'}
        </p>
      )}

      <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
        {(order.items ?? []).map((item) => (
          <li key={item.id} className="text-xs text-white/85">
            <span className="font-bold text-brand-200">{item.quantity}×</span> {item.product_name}
            {item.toppings.length > 0 && (
              <span className="block pl-4 text-[10px] text-white/40">
                + {item.toppings.map((t) => t.name).join(', ')}
              </span>
            )}
            {item.notes && (
              <span className="block pl-4 text-[10px] italic text-amber-300/80">“{item.notes}”</span>
            )}
          </li>
        ))}
        {(order.items ?? []).length === 0 && (
          <li className="text-[11px] text-white/40">Sin ítems cargados</li>
        )}
      </ul>

      {order.notes && (
        <p className="mt-2 rounded-lg bg-amber-400/10 px-2 py-1 text-[10px] text-amber-200">
          Nota general: {order.notes}
        </p>
      )}

      <div className="mt-2.5 flex gap-1.5">
        {needsPayment ? (
          <Button size="sm" variant="success" className="flex-1" onClick={onConfirmPayment}>
            <Wallet className="h-3.5 w-3.5" />
            Confirmar pago
          </Button>
        ) : (
          <Button
            size="sm"
            className="flex-1"
            onClick={handoff ? onHandoff : onAdvance}
          >
            <Icon className="h-3.5 w-3.5" />
            {nextLabel}
          </Button>
        )}
        {order.status === 'pending' && (
          <Button size="sm" variant="danger" onClick={onCancel} aria-label="Cancelar pedido">
            Cancelar
          </Button>
        )}
      </div>
    </article>
  )
}

type KdsTab = 'pending' | 'preparing' | 'ready'

export function KdsPage() {
  const {
    activeOrders,
    updateStatus,
    updatePaymentStatus,
    markHandedToCourier,
    loading,
    error,
  } = useOrders()
  const [now, setNow] = useState(() => Date.now())
  const [activeTab, setActiveTab] = useState<KdsTab>('pending')

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  // Cocina: pedidos activos que aún no se entregaron al domiciliario.
  const kitchenOrders = activeOrders.filter((order) => !order.handed_to_courier_at)

  const pending = kitchenOrders
    .filter((order) => order.status === 'pending')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const preparing = kitchenOrders
    .filter((order) => order.status === 'preparing')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const ready = kitchenOrders
    .filter((order) => order.status === 'ready')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

  const tabs = [
    {
      key: 'pending' as const,
      label: 'Por confirmar',
      orders: pending,
      icon: ChefHat,
      accent: 'bg-amber-400/15 text-amber-300',
      empty: 'Sin comandas nuevas',
    },
    {
      key: 'preparing' as const,
      label: 'En preparación',
      orders: preparing,
      icon: Flame,
      accent: 'bg-sky-400/15 text-sky-300',
      empty: 'Nada en el fuego',
    },
    {
      key: 'ready' as const,
      label: 'Listos',
      orders: ready,
      icon: PackageCheck,
      accent: 'bg-emerald-400/15 text-emerald-300',
      empty: 'Sin pedidos por entregar',
    },
  ]

  const selected = tabs.find((tab) => tab.key === activeTab) ?? tabs[0]

  const advance = (order: Order, status: OrderStatus) => {
    void updateStatus(order.id, status)
  }

  const confirmPayment = (order: Order) => {
    void updatePaymentStatus(order.id, 'confirmed')
  }

  const handoffToCourier = (order: Order) => {
    void markHandedToCourier(order.id)
  }

  const nextStatus = (status: OrderStatus): OrderStatus => {
    if (status === 'pending') return 'preparing'
    if (status === 'preparing') return 'ready'
    return 'delivered'
  }

  const oldest = [...kitchenOrders].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  )[0]
  const avgMinutes =
    kitchenOrders.length > 0
      ? Math.round(
          kitchenOrders.reduce((sum, order) => sum + minutesSince(order.created_at), 0) /
            kitchenOrders.length,
        )
      : 0

  return (
    <div className="mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-7xl flex-col gap-3 px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">
            Kitchen Display System
          </p>
          <h1 className="font-display text-2xl text-brand-400">COCINA EN VIVO</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-white/60">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <Timer className="h-3.5 w-3.5 text-brand-300" />
            Promedio {avgMinutes} min
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <CheckCheck className="h-3.5 w-3.5 text-emerald-400" />
            {kitchenOrders.length} activos
          </span>
          {oldest && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
              <Clock3 className="h-3.5 w-3.5 text-amber-300" />
              Más antiguo {minutesSince(oldest.created_at)} min
            </span>
          )}
        </div>
      </div>

      <p className="text-[11px] text-white/35">
        Selecciona una etapa para ver solo sus comandas. Confirma el pago de domicilios y para
        llevar antes de preparar; las mesas pagan al final.
      </p>

      {error && (
        <p className="rounded-xl border border-accent-400/30 bg-accent-500/10 px-3 py-2 text-xs text-accent-200">
          {error}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {tabs.map(({ key, label, orders, icon: Icon, accent }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={cn(
              'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition',
              activeTab === key
                ? 'border-brand-400/60 bg-brand-500/15'
                : 'border-white/10 bg-white/5 hover:bg-white/10',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className={cn('rounded-lg p-1', accent)}>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[10px] font-bold uppercase tracking-wide text-white/80 sm:text-xs">
                {label}
              </span>
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-bold',
                activeTab === key
                  ? 'bg-brand-500 text-ink-950'
                  : 'bg-white/10 text-white/70',
              )}
            >
              {orders.length}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-white/50">Cargando comandas…</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-white/10 bg-white/5 p-2">
          {selected.orders.length === 0 ? (
            <p className="py-16 text-center text-xs text-white/30">{selected.empty}</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {selected.orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  now={now}
                  onAdvance={() => advance(order, nextStatus(order.status))}
                  onConfirmPayment={() => confirmPayment(order)}
                  onHandoff={() => handoffToCourier(order)}
                  onCancel={() => advance(order, 'cancelled')}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
