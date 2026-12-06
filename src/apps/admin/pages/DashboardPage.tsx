import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Clock3,
  DollarSign,
  Receipt,
  RotateCcw,
  TrendingUp,
} from 'lucide-react'
import { useOrders } from '@/modules/ordering/hooks/useOrders'
import { useCashClosure } from '@/modules/accounting/hooks/useCashClosure'
import { isSupabaseEnabled } from '@/shared/services/supabase'
import { estimatedNetProfit } from '@/shared/lib/finance'
import { formatCOP } from '@/shared/lib/format'
import { orderNumberFromCode } from '@/shared/lib/orderCode'
import { getBogotaTime } from '@/shared/lib/schedule'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'
import { ChannelBadge, StatusBadge } from '@/shared/ui/OrderMeta'
import { PageHeader, SectionCard, StatCard } from '../components/AdminUi'
import { ExpenseBook } from '../components/ExpenseBook'

function bogotaDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function bogotaMonthKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
  }).format(date)
}

function bogotaDayLabel(date: Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'short',
    day: '2-digit',
  }).format(date)
}

export function DashboardPage() {
  const { orders, activeOrders, resetTodayOrders } = useOrders()
  const {
    activeClosure,
    activeExpenses,
    loading: cashLoading,
    openClosure,
    addExpense,
    resetShift,
  } = useCashClosure()
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    if (!cashLoading && !activeClosure) void openClosure(0)
  }, [cashLoading, activeClosure, openClosure])

  const clock = getBogotaTime()
  const todayKey = bogotaDateKey(new Date())
  const todayOrders = orders.filter(
    (order) => bogotaDateKey(new Date(order.created_at)) === todayKey,
  )
  const confirmedToday = todayOrders.filter((order) => order.payment_status === 'confirmed')
  const salesToday = confirmedToday.reduce((sum, order) => sum + order.total, 0)
  const avgTicket = confirmedToday.length > 0 ? salesToday / confirmedToday.length : 0
  const expensesToday = activeExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const profitToday = estimatedNetProfit(salesToday, expensesToday)

  const frontOrders = activeOrders.filter((order) => order.channel === 'front_delivery')

  const resetDay = async () => {
    setResetting(true)
    await resetTodayOrders()
    await resetShift()
    setResetting(false)
    setResetOpen(false)
  }

  const monthly = useMemo(() => {
    const confirmed = orders.filter((order) => order.payment_status === 'confirmed')
    const monthKey = bogotaMonthKey(new Date())
    const previousDate = new Date()
    previousDate.setMonth(previousDate.getMonth() - 1)
    const previousKey = bogotaMonthKey(previousDate)

    const current = confirmed.filter(
      (order) => bogotaMonthKey(new Date(order.created_at)) === monthKey,
    )
    const previous = confirmed.filter(
      (order) => bogotaMonthKey(new Date(order.created_at)) === previousKey,
    )
    const total = current.reduce((sum, order) => sum + order.total, 0)
    const previousTotal = previous.reduce((sum, order) => sum + order.total, 0)
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = bogotaDateKey(date)
      return {
        key,
        label: bogotaDayLabel(date),
        total: confirmed
          .filter((order) => bogotaDateKey(new Date(order.created_at)) === key)
          .reduce((sum, order) => sum + order.total, 0),
      }
    })
    return {
      monthKey,
      total,
      count: current.length,
      average: current.length > 0 ? total / current.length : 0,
      previousTotal,
      delta: previousTotal > 0 ? ((total - previousTotal) / previousTotal) * 100 : null,
      days,
      maxDay: Math.max(...days.map((day) => day.total), 1),
    }
  }, [orders])

  return (
    <div>
      <PageHeader
        eyebrow="Panel administrador"
        title="ADMIN"
        description="Ventas, pedidos y gastos del día. Cocina y Orden siempre disponibles en el menú superior."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              <Clock3 className="h-3 w-3" />
              {clock.label} Bogotá
            </Badge>
            <Button variant="outline" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-4 w-4" />
              Reiniciar jornada
            </Button>
          </div>
        }
      />

      {!isSupabaseEnabled && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4" />
          <strong>Modo demo local:</strong>
          <span>
            los pedidos solo se comparten en este navegador/dominio. Para ver en admin los
            pedidos hechos desde el dominio del cliente, conecta ambos a la misma base
            Supabase.
          </span>
        </div>
      )}

      {frontOrders.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4" />
          <strong>{frontOrders.length} pedido(s) para entregar en frente</strong>
          <span>
            {frontOrders
              .map(
                (order) =>
                  `${orderNumberFromCode(order.code)} · ${order.delivery_address ?? ''}`,
              )
              .join(' — ')}
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Ventas hoy"
          value={formatCOP(salesToday)}
          hint={`${confirmedToday.length} pedidos pagados`}
          icon={DollarSign}
          tone="green"
        />
        <a href="#pedidos-hoy" className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
          <StatCard
            label="Pedidos de hoy"
            value={todayOrders.length}
            hint={`${activeOrders.length} activos · ver lista`}
            icon={Receipt}
            tone="brand"
          />
        </a>
        <StatCard
          label="Ticket promedio"
          value={formatCOP(avgTicket)}
          hint="Sobre pedidos pagados hoy"
          icon={TrendingUp}
          tone="blue"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <SectionCard
          title="Resumen del día"
          action={<Badge variant="success">En vivo</Badge>}
        >
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-xl bg-ink-50 p-2.5">
              <p className="text-[10px] font-bold uppercase text-ink-400">Ventas</p>
              <p className="mt-1 font-extrabold text-ink-900">{formatCOP(salesToday)}</p>
            </div>
            <div className="rounded-xl bg-ink-50 p-2.5">
              <p className="text-[10px] font-bold uppercase text-ink-400">Gastos</p>
              <p className="mt-1 font-extrabold text-ink-900">{formatCOP(expensesToday)}</p>
            </div>
            <div className="rounded-xl bg-brand-50 p-2.5">
              <p className="text-[10px] font-bold uppercase text-brand-700">Utilidad (50%)</p>
              <p className="mt-1 font-extrabold text-brand-800">{formatCOP(profitToday)}</p>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-ink-400">
            Utilidad estimada con el 50% de las ventas confirmadas menos los gastos del día.
          </p>
        </SectionCard>

        <SectionCard
          title={`Análisis mensual · ${monthly.monthKey}`}
          action={
            <Badge variant={monthly.delta != null && monthly.delta >= 0 ? 'success' : 'neutral'}>
              {monthly.delta == null
                ? 'Sin mes anterior'
                : `${monthly.delta >= 0 ? '+' : ''}${monthly.delta.toFixed(1)}%`}
            </Badge>
          }
        >
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-display text-3xl text-ink-900">{formatCOP(monthly.total)}</p>
              <p className="text-[11px] text-ink-400">
                {monthly.count} pedidos · ticket {formatCOP(monthly.average)}
              </p>
            </div>
            <p className="text-[11px] text-ink-400">
              Mes anterior: {formatCOP(monthly.previousTotal)}
            </p>
          </div>
          <div className="flex h-24 items-end gap-2">
            {monthly.days.map((day) => (
              <div key={day.key} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end">
                  <div
                    className="w-full rounded-t-md bg-brand-500/80"
                    style={{
                      height: `${Math.max(6, (day.total / monthly.maxDay) * 100)}%`,
                    }}
                    title={formatCOP(day.total)}
                  />
                </div>
                <span className="text-[9px] text-ink-400">{day.label}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        className="mt-4"
        title="Libro diario de gastos"
        action={<Badge variant="neutral">Gastos de hoy</Badge>}
      >
        <ExpenseBook
          closure={activeClosure}
          expenses={activeExpenses}
          onAdd={async (concept, amount, category) => {
            if (activeClosure) await addExpense(activeClosure.id, concept, amount, category)
          }}
        />
      </SectionCard>

      <div id="pedidos-hoy" className="mt-4 scroll-mt-20">
        <SectionCard title={`Pedidos de hoy · ${todayOrders.length}`}>
          <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-ink-400">
                <th className="px-1 pb-2 font-semibold">Pedido</th>
                <th className="px-1 pb-2 font-semibold">Cliente</th>
                <th className="px-1 pb-2 font-semibold">Canal</th>
                <th className="px-1 pb-2 font-semibold">Estado</th>
                <th className="px-1 pb-2 font-semibold">Pago</th>
                <th className="px-1 pb-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {todayOrders.map((order) => (
                <tr key={order.id}>
                  <td className="px-1 py-2.5 text-xs font-bold text-ink-900">
                    {orderNumberFromCode(order.code)}
                  </td>
                  <td className="px-1 py-2.5 text-xs text-ink-500">{order.customer_name}</td>
                  <td className="px-1 py-2.5">
                    <ChannelBadge channel={order.channel} />
                  </td>
                  <td className="px-1 py-2.5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-1 py-2.5 text-xs text-ink-500">
                    {order.payment_status === 'confirmed' ? 'Pagado' : 'Pendiente'}
                  </td>
                  <td className="px-1 py-2.5 text-right text-xs font-bold">
                    {formatCOP(order.total)}
                  </td>
                </tr>
              ))}
              {todayOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-ink-400">
                    Aún no hay pedidos hoy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </SectionCard>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reiniciar jornada"
        description="Esta acción no se puede deshacer."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={resetting} onClick={() => void resetDay()}>
              <RotateCcw className="h-4 w-4" />
              Borrar pedidos de hoy y reiniciar
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-600">
          Se eliminarán todos los pedidos creados hoy y se reiniciará la jornada, aunque ya
          estuviera abierta. Úsalo solo para borrar pedidos de prueba.
        </p>
      </Modal>
    </div>
  )
}
