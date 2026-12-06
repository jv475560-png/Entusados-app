import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import { useProducts } from '@/modules/ordering/hooks/useProducts'
import { useCreateOrder } from '@/modules/ordering/hooks/useCreateOrder'
import { useOrders } from '@/modules/ordering/hooks/useOrders'
import { usePosCart } from '@/modules/pos-terminal/hooks/usePosCart'
import { ProductTile } from '@/modules/pos-terminal/components/ProductTile'
import { CATEGORY_LABELS } from '@/modules/ordering/toppings'
import { useAuthStore } from '@/shared/services/auth'
import { cn, formatCOP } from '@/shared/lib/format'
import { orderNumberFromCode } from '@/shared/lib/orderCode'
import type { Order } from '@/shared/types'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'

export function WaiterPage() {
  const { products, loading } = useProducts()
  const cart = usePosCart()
  const { createOrder, submitting, error } = useCreateOrder()
  const { orders, updatePaymentStatus } = useOrders()
  const fullName = useAuthStore((state) => state.fullName)
  const [payingId, setPayingId] = useState<string | null>(null)

  const ordersToPay = orders.filter(
    (order) =>
      (order.channel === 'dine_in' || order.channel === 'pickup') &&
      order.payment_status === 'pending' &&
      order.status !== 'cancelled',
  )

  const chargeOrder = async (order: Order) => {
    setPayingId(order.id)
    await updatePaymentStatus(order.id, 'confirmed')
    setPayingId(null)
  }

  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [serviceType, setServiceType] = useState<'pickup' | 'dine_in'>('pickup')
  const [customerName, setCustomerName] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [created, setCreated] = useState<Order | null>(null)

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((product) => product.category)))
    return ['all', ...unique]
  }, [products])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return products.filter(
      (product) =>
        (category === 'all' || product.category === category) &&
        (!term || product.name.toLowerCase().includes(term)),
    )
  }, [products, category, query])

  const sendToKitchen = async () => {
    setLocalError(null)
    if (cart.lines.length === 0) {
      setLocalError('Agrega productos a la orden.')
      return
    }

    const order = await createOrder({
      customerName:
        customerName.trim() || (serviceType === 'dine_in' ? 'Mesa' : 'Para llevar'),
      customerPhone: '',
      channel: serviceType,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      items: cart.lines.map((line) => ({
        product: line.product,
        quantity: line.quantity,
        toppings: [],
      })),
    })

    if (!order) return
    setCreated(order)
    cart.clear()
    setCustomerName('')
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-4 lg:h-[calc(100dvh-3.5rem)] lg:flex-row lg:overflow-hidden">
      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">
              Servicio de órdenes
            </p>
            <h1 className="font-display text-2xl text-brand-400">ORDEN</h1>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-white/50">
            Operador: {fullName}
          </span>
        </div>

        {ordersToPay.length > 0 && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">
              Órdenes por cobrar · {ordersToPay.length}
            </p>
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {ordersToPay.map((order) => (
                <div
                  key={order.id}
                  className="flex shrink-0 items-center gap-2 rounded-lg bg-ink-950/40 px-2 py-1.5"
                >
                  <span className="text-[11px] font-semibold text-white/80">
                    {orderNumberFromCode(order.code)} ·{' '}
                    {order.channel === 'dine_in' ? 'Mesa' : 'Para llevar'} ·{' '}
                    {formatCOP(order.total)}
                  </span>
                  <Button
                    size="sm"
                    variant="success"
                    loading={payingId === order.id}
                    onClick={() => void chargeOrder(order)}
                  >
                    Cobrar
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar producto…"
              className="h-11 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white placeholder:text-white/40 focus:border-brand-400 focus:outline-none"
            />
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {categories.map((key) => (
              <button
                key={key}
                onClick={() => setCategory(key)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  category === key
                    ? 'bg-brand-500 text-ink-950'
                    : 'border border-white/10 bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                {CATEGORY_LABELS[key] ?? key}
              </button>
            ))}
          </div>
        </div>

        <div className="no-scrollbar grid flex-1 grid-cols-3 gap-2 overflow-y-auto pb-2 sm:grid-cols-4 xl:grid-cols-5">
          {loading && <p className="text-sm text-white/50">Cargando menú…</p>}
          {filtered.map((product) => (
            <ProductTile key={product.id} product={product} onClick={() => cart.add(product)} />
          ))}
        </div>
      </section>

      <aside className="flex w-full shrink-0 flex-col rounded-2xl border border-white/10 bg-white/5 lg:w-96">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
              Comanda
            </p>
            <p className="text-sm font-bold text-white">{cart.count} ítems</p>
          </div>
          {cart.lines.length > 0 && (
            <button
              onClick={cart.clear}
              className="rounded-lg p-2 text-white/40 hover:bg-white/10 hover:text-white"
              aria-label="Limpiar comanda"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-2 border-b border-white/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">Tipo</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setServiceType('pickup')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
                serviceType === 'pickup'
                  ? 'border-brand-400 bg-brand-500 text-ink-950'
                  : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10',
              )}
            >
              <ShoppingBag className="h-4 w-4" />
              Para llevar
            </button>
            <button
              onClick={() => setServiceType('dine_in')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
                serviceType === 'dine_in'
                  ? 'border-brand-400 bg-brand-500 text-ink-950'
                  : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10',
              )}
            >
              <UtensilsCrossed className="h-4 w-4" />
              Mesa
            </button>
          </div>
          <Input
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="Nombre del cliente (opcional)"
            className="h-9 border-white/10 bg-white/5 text-white"
          />
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {cart.lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <UtensilsCrossed className="h-8 w-8 text-white/20" />
              <p className="mt-2 text-xs text-white/40">Toca los productos para agregar.</p>
            </div>
          ) : (
            cart.lines.map((line) => (
              <div
                key={line.key}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{line.product.name}</p>
                  <p className="text-[10px] text-white/40">{formatCOP(line.product.price)}</p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-white/10 px-0.5">
                  <button
                    className="p-1.5 text-white/60 hover:text-white"
                    onClick={() => cart.decrement(line.key)}
                    aria-label="Disminuir"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-white">
                    {line.quantity}
                  </span>
                  <button
                    className="p-1.5 text-white/60 hover:text-white"
                    onClick={() => cart.add(line.product)}
                    aria-label="Aumentar"
                  >
                    +
                  </button>
                </div>
                <span className="w-16 text-right text-xs font-bold text-brand-300">
                  {formatCOP(line.product.price * line.quantity)}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2 border-t border-white/10 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/50">Total</span>
            <span className="text-2xl font-extrabold text-brand-300">
              {formatCOP(cart.subtotal)}
            </span>
          </div>
          {(localError || error) && (
            <p className="text-[11px] text-accent-300">{localError ?? error}</p>
          )}
          <Button
            size="lg"
            className="w-full bg-emerald-500 text-ink-950 hover:bg-emerald-400"
            loading={submitting}
            onClick={() => void sendToKitchen()}
          >
            <Send className="h-4 w-4" />
            Enviar a cocina
          </Button>
          <p className="text-center text-[10px] text-white/30">
            {serviceType === 'dine_in'
              ? 'Mesa · el pago se puede cobrar al final en esta pantalla.'
              : 'Para llevar · cocina confirma el pago antes de preparar.'}
          </p>
        </div>
      </aside>

      <Modal
        open={Boolean(created)}
        onClose={() => setCreated(null)}
        title="Orden enviada a cocina"
        description={created?.channel === 'dine_in' ? 'Mesa · pago al final' : 'Para llevar'}
        footer={
          <Button className="w-full" onClick={() => setCreated(null)}>
            Cerrar
          </Button>
        }
      >
        {created && (
          <div className="space-y-2 py-3 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <p className="font-display text-4xl text-ink-900">
              {orderNumberFromCode(created.code)}
            </p>
            <p className="text-sm text-ink-500">
              {created.channel === 'dine_in' ? 'Mesa' : 'Para llevar'} ·{' '}
              {formatCOP(created.total)}
            </p>
            <p className="text-xs text-ink-400">Ya aparece en el KDS para confirmar el pago y preparar.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
