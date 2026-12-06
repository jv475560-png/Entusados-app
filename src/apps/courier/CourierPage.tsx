import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  BellRing,
  Bike,
  CheckCircle2,
  Clock3,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Phone,
  Truck,
  X,
} from 'lucide-react'
import { useOrders } from '@/modules/ordering/hooks/useOrders'
import { useAuthStore } from '@/shared/services/auth'
import { useGeolocation } from '@/modules/delivery/hooks/useGeolocation'
import { BikeNavigationMap } from '@/modules/delivery/components/BikeNavigationMap'
import { distanceKm } from '@/shared/lib/geocoding'
import { formatCOP, formatDateTime, formatNumber } from '@/shared/lib/format'
import { orderNumberFromCode } from '@/shared/lib/orderCode'
import type { GeoPosition, Order } from '@/shared/types'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { EmptyState } from '@/shared/ui/Feedback'
import { Modal } from '@/shared/ui/Modal'
import { PaymentStatusBadge, StatusBadge } from '@/shared/ui/OrderMeta'
import { cn } from '@/shared/lib/format'

type DeliveryOrderStatus = 'waiting' | 'preparing' | 'ready'

function isInternalDelivery(order: Order): boolean {
  return order.channel === 'own_delivery' || order.channel === 'front_delivery'
}

function isActiveDelivery(order: Order): boolean {
  return (
    isInternalDelivery(order) &&
    order.payment_status === 'confirmed' &&
    order.status !== 'delivered' &&
    order.status !== 'cancelled'
  )
}

function statusOf(order: Order): DeliveryOrderStatus {
  if (order.status === 'ready') return 'ready'
  if (order.status === 'preparing') return 'preparing'
  return 'waiting'
}

const STATUS_LABEL: Record<DeliveryOrderStatus, string> = {
  waiting: 'Esperando cocina',
  preparing: 'En preparación',
  ready: 'Listo para salir',
}

const QUICK_MESSAGES = [
  {
    label: 'Voy en camino',
    text: (order: Order) =>
      `Hola, soy el domiciliario de ENTUSADOS. Tu pedido ${orderNumberFromCode(order.code)} ya va en camino. 🛵`,
  },
  {
    label: 'Estoy llegando',
    text: (order: Order) =>
      `Hola, estoy llegando con tu pedido ${orderNumberFromCode(order.code)} de ENTUSADOS. Por favor sal a recibirlo.`,
  },
  {
    label: 'Ya llegué',
    text: (order: Order) =>
      `Hola, ya llegué con tu pedido ${orderNumberFromCode(order.code)} de ENTUSADOS. Estoy afuera.`,
  },
  {
    label: 'No encuentro',
    text: (order: Order) =>
      `Hola, no encuentro la dirección para tu pedido ${orderNumberFromCode(order.code)} de ENTUSADOS. ¿Me confirmas por dónde entrar?`,
  },
] as const

function whatsAppPhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('57') && digits.length >= 12) return digits
  if (digits.length === 10) return `57${digits}`
  return digits
}

export function CourierPage() {
  const { orders, updateStatus, loading } = useOrders()
  const fullName = useAuthStore((state) => state.fullName)
  const geo = useGeolocation({ auto: true, watch: true })
  const [alert, setAlert] = useState<string | null>(null)
  const [navigationOrder, setNavigationOrder] = useState<Order | null>(null)
  const [activeTrip, setActiveTrip] = useState<Order | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )
  const knownRef = useRef<Map<string, { payment: string; status: string }>>(new Map())
  const initializedRef = useRef(false)

  const deliveries = orders.filter(isActiveDelivery)
  const waiting = deliveries.filter((order) => statusOf(order) === 'waiting')
  const preparing = deliveries.filter((order) => statusOf(order) === 'preparing')
  const ready = deliveries.filter((order) => statusOf(order) === 'ready')

  const notify = (title: string, body: string) => {
    setAlert(`${title} · ${body}`)
    if (permission === 'granted' && typeof Notification !== 'undefined') {
      try {
        new Notification(title, { body, icon: '/assets/logo-entusados.jpeg' })
      } catch {
        // ignore
      }
    }
  }

  useEffect(() => {
    const deliveryOrders = orders.filter(isInternalDelivery)
    if (!initializedRef.current) {
      for (const order of deliveryOrders) {
        knownRef.current.set(order.id, {
          payment: order.payment_status,
          status: order.status,
        })
      }
      initializedRef.current = true
      const pendingForCourier = deliveryOrders.filter(isActiveDelivery)
      if (pendingForCourier.length > 0) {
        setAlert(
          `${pendingForCourier.length} domicilio(s) pagado(s) por atender · ${pendingForCourier
            .slice(0, 3)
            .map((order) => orderNumberFromCode(order.code))
            .join(', ')}`,
        )
      }
      return
    }

    for (const order of deliveryOrders) {
      const previous = knownRef.current.get(order.id)
      if (order.status === 'delivered' || order.status === 'cancelled') {
        knownRef.current.set(order.id, {
          payment: order.payment_status,
          status: order.status,
        })
        continue
      }

      if (
        order.payment_status === 'confirmed' &&
        (!previous || previous.payment !== 'confirmed')
      ) {
        notify(
          `Domicilio pagado · ${orderNumberFromCode(order.code)}`,
          `${order.customer_name} · ${formatCOP(order.total)}`,
        )
      }

      if (
        order.payment_status === 'confirmed' &&
        order.status === 'ready' &&
        previous?.status !== 'ready'
      ) {
        notify(`Listo para salir · ${orderNumberFromCode(order.code)}`, order.delivery_address ?? 'Domicilio ENTUSADOS')
      }

      knownRef.current.set(order.id, {
        payment: order.payment_status,
        status: order.status,
      })
    }
  }, [orders, permission])

  useEffect(() => {
    if (!alert) return
    const timer = window.setTimeout(() => setAlert(null), 8000)
    return () => window.clearTimeout(timer)
  }, [alert])

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return
    const result = await Notification.requestPermission()
    setPermission(result)
  }

  const navigateTo = (order: Order) => {
    setNavigationOrder(order)
  }

  const startNavigation = () => {
    if (!navigationOrder) return
    setActiveTrip(navigationOrder)
    setNavigationOrder(null)
  }

  useEffect(() => {
    if (!activeTrip) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [activeTrip])

  const sendWhatsApp = (order: Order, message: string) => {
    const phone = whatsAppPhone(order.customer_phone)
    const text = encodeURIComponent(message)

    if (phone) {
      window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer')
      return
    }

    const userAgent = navigator.userAgent
    if (/Android/i.test(userAgent)) {
      window.location.href = `intent://send?text=${text}#Intent;package=com.whatsapp;scheme=whatsapp;end`
      return
    }
    if (/iPhone|iPad|iPod/i.test(userAgent)) {
      window.location.href = `whatsapp://send?text=${text}`
      return
    }
    window.open(`https://web.whatsapp.com/send?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">
            Domicilios
          </p>
          <h1 className="font-display text-2xl text-brand-400">PANEL DOMICILIARIO</h1>
          <p className="text-[11px] text-white/40">
            {fullName} · solo pedidos ENTUSADOS pagados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" />
            {ready.length} listos
          </Badge>
          <Badge variant="warning">
            <Clock3 className="h-3 w-3" />
            {preparing.length} en preparación
          </Badge>
          <Badge variant={geo.position ? 'success' : 'neutral'}>
            <Navigation className="h-3 w-3" />
            {geo.loading ? 'Ubicando…' : geo.position ? 'GPS activo' : 'Sin GPS'}
          </Badge>
          {permission !== 'granted' && permission !== 'unsupported' && (
            <Button
              size="sm"
              variant="outline"
              className="border-white/15 bg-transparent text-white/70 hover:bg-white/10 hover:text-white"
              onClick={() => void requestNotifications()}
            >
              <Bell className="h-4 w-4" />
              Activar notificaciones
            </Button>
          )}
        </div>
      </div>

      {alert && (
        <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-brand-400/40 bg-brand-500/15 px-4 py-3">
          <div className="flex items-start gap-2">
            <BellRing className="mt-0.5 h-5 w-5 text-brand-300" />
            <div>
              <p className="text-sm font-bold text-white">Nueva notificación</p>
              <p className="text-xs text-white/60">{alert}</p>
            </div>
          </div>
          <button
            onClick={() => setAlert(null)}
            className="rounded-lg p-1 text-white/40 hover:bg-white/10 hover:text-white"
            aria-label="Cerrar notificación"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-white/50">Cargando domicilios…</p>
      ) : deliveries.length === 0 ? (
        <EmptyState
          className="mt-6 border-white/10 bg-white/5 text-white"
          title="No hay domicilios asignados"
          description="Aparecerán aquí cuando el pago esté confirmado."
        />
      ) : (
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <DeliveryColumn
            title="Esperando cocina"
            orders={waiting}
            tone="amber"
            position={geo.position}
            onNavigate={navigateTo}
            onWhatsApp={sendWhatsApp}
          />
          <DeliveryColumn
            title="En preparación"
            orders={preparing}
            tone="sky"
            position={geo.position}
            onNavigate={navigateTo}
            onWhatsApp={sendWhatsApp}
            onDelivered={(order) => void updateStatus(order.id, 'delivered')}
          />
          <DeliveryColumn
            title="Listos para salir"
            orders={ready}
            tone="emerald"
            position={geo.position}
            onNavigate={navigateTo}
            onWhatsApp={sendWhatsApp}
            onDelivered={(order) => void updateStatus(order.id, 'delivered')}
          />
        </div>
      )}

      <Modal
        open={Boolean(navigationOrder)}
        onClose={() => setNavigationOrder(null)}
        tone="dark"
        size="lg"
        title={`Ruta · Orden ${
          navigationOrder ? orderNumberFromCode(navigationOrder.code) : ''
        }`}
        description={navigationOrder?.delivery_address ?? 'Dirección del cliente'}
        footer={
          <div className="flex gap-2">
            <Button
              className="flex-1"
              variant="secondary"
              onClick={() => setNavigationOrder(null)}
            >
              Cancelar
            </Button>
            <Button className="flex-1" onClick={startNavigation}>
              <Bike className="h-4 w-4" />
              Iniciar navegación
            </Button>
          </div>
        }
      >
        {navigationOrder && (
          <div className="h-[58vh] overflow-hidden rounded-2xl border border-white/10 bg-black">
            <BikeNavigationMap
              key={navigationOrder.id}
              order={navigationOrder}
              position={geo.position}
            />
          </div>
        )}
      </Modal>

      {activeTrip && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-ink-950 text-white">
          <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-ink-950/95 px-3 py-2.5">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-300">
                <Bike className="h-3.5 w-3.5" />
                Navegando en bicicleta
              </p>
              <p className="truncate text-sm font-bold text-white">
                Orden {orderNumberFromCode(activeTrip.code)} · {activeTrip.customer_name}
              </p>
            </div>
            <button
              onClick={() => setActiveTrip(null)}
              className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label="Finalizar navegación"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="relative flex-1 bg-black">
            <BikeNavigationMap
              key={activeTrip.id}
              order={activeTrip}
              position={geo.position}
              navigating
            />
          </div>

          <footer className="border-t border-white/10 bg-ink-950/95 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">
                Destino
              </p>
              <p className="truncate text-xs font-semibold text-white/80">
                {activeTrip.delivery_address ?? 'Sin dirección'}
              </p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                className="border border-white/10 bg-white/5 text-white hover:bg-white/10"
                onClick={() =>
                  sendWhatsApp(activeTrip, QUICK_MESSAGES[0].text(activeTrip))
                }
              >
                <MessageCircle className="h-4 w-4" />
                Escribir al cliente
              </Button>
              <Button variant="success" onClick={() => setActiveTrip(null)}>
                <CheckCircle2 className="h-4 w-4" />
                Finalizar
              </Button>
            </div>
          </footer>
        </div>
      )}
    </div>
  )
}

function DeliveryColumn({
  title,
  orders,
  tone,
  position,
  onNavigate,
  onWhatsApp,
  onDelivered,
}: {
  title: string
  orders: Order[]
  tone: 'amber' | 'sky' | 'emerald'
  position: GeoPosition | null
  onNavigate: (order: Order) => void
  onWhatsApp: (order: Order, message: string) => void
  onDelivered?: (order: Order) => void
}) {
  const toneClass = {
    amber: 'bg-amber-400/15 text-amber-300',
    sky: 'bg-sky-400/15 text-sky-300',
    emerald: 'bg-emerald-400/15 text-emerald-300',
  }[tone]

  const borderClass = {
    amber: 'border-amber-400/30',
    sky: 'border-sky-400/30',
    emerald: 'border-emerald-400/30',
  }[tone]

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5">
      <header className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={cn('rounded-lg p-1.5', toneClass)}>
            <Truck className="h-4 w-4" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-white/80">{title}</h2>
        </div>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/70">
          {orders.length}
        </span>
      </header>
      <div className="space-y-2 p-2">
        {orders.length === 0 && (
          <p className="py-8 text-center text-xs text-white/30">Sin pedidos en este estado.</p>
        )}
        {orders.map((order) => (
          <article
            key={order.id}
            className={cn('rounded-xl border bg-ink-900 p-3 text-white', borderClass)}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-brand-300">{orderNumberFromCode(order.code)}</p>
                <p className="text-[11px] text-white/50">{order.customer_name}</p>
              </div>
              <StatusBadge status={order.status} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1">
              <PaymentStatusBadge status={order.payment_status} />
              <Badge variant={order.channel === 'front_delivery' ? 'warning' : 'brand'}>
                {order.channel === 'front_delivery' ? 'Enfrente' : 'Domicilio propio'}
              </Badge>
            </div>

            <div className="mt-2 space-y-1 text-xs text-white/70">
              <p className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" />
                {order.delivery_address ?? 'Sin dirección'}
              </p>
              {order.customer_phone && (
                <a
                  href={`tel:${order.customer_phone}`}
                  className="flex items-center gap-1.5 font-semibold text-white/80 hover:text-brand-300"
                >
                  <Phone className="h-3.5 w-3.5 text-white/30" />
                  {order.customer_phone}
                </a>
              )}
              <p className="flex items-center gap-1.5 text-white/40">
                <Clock3 className="h-3.5 w-3.5" />
                {formatDateTime(order.created_at)}
              </p>
              {position && order.delivery_lat != null && order.delivery_lng != null && (
                <p className="flex items-center gap-1.5 text-emerald-300">
                  <Navigation className="h-3.5 w-3.5" />A{' '}
                  {formatNumber(
                    distanceKm(position, {
                      lat: order.delivery_lat,
                      lng: order.delivery_lng,
                    }),
                    1,
                  )}{' '}
                  km
                </p>
              )}
            </div>

            {order.notes && (
              <p className="mt-2 rounded-lg bg-amber-400/10 px-2 py-1 text-[10px] text-amber-200">
                {order.notes}
              </p>
            )}

            <div className="mt-2 rounded-xl border border-white/10 bg-black/20 p-2">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-white/40">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                WhatsApp rápido
              </p>
              <div className="flex flex-wrap gap-1">
                {QUICK_MESSAGES.map((quick) => (
                  <button
                    key={quick.label}
                    onClick={() => onWhatsApp(order, quick.text(order))}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
                  >
                    <MessageCircle className="h-3 w-3" />
                    {quick.label}
                  </button>
                ))}
              </div>
              {!order.customer_phone && (
                <p className="mt-1 text-[10px] text-amber-300/80">
                  Sin teléfono registrado: WhatsApp abrirá para elegir el contacto.
                </p>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-white">{formatCOP(order.total)}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/30">
                  {STATUS_LABEL[statusOf(order)]}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/15 bg-transparent text-white/80 hover:bg-white/10"
                  onClick={() => onNavigate(order)}
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Navegar
                </Button>
                {order.status === 'ready' && onDelivered && (
                  <Button size="sm" variant="success" onClick={() => onDelivered(order)}>
                    <PackageCheck className="h-3.5 w-3.5" />
                    Entregado
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
