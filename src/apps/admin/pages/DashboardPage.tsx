import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock3,
  DollarSign,
  Receipt,
  TrendingUp,
} from 'lucide-react'
import { useOrders } from '@/modules/ordering/hooks/useOrders'
import { useCashClosure } from '@/modules/accounting/hooks/useCashClosure'
import { isSupabaseEnabled } from '@/shared/services/supabase'
import { estimatedNetProfit } from '@/shared/lib/finance'
import { formatCOP } from '@/shared/lib/format'
import { getBogotaTime } from '@/shared/lib/schedule'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { Field, Input } from '@/shared/ui/Input'
import { StatusBadge } from '@/shared/ui/OrderMeta'
import { PageHeader, SectionCard, StatCard } from '../components/AdminUi'
import { ExpenseBook } from '../components/ExpenseBook'
import { StartDayModal } from '../components/StartDayModal'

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
  const { orders, activeOrders } = useOrders()
  const { activeClosure, activeExpenses, openClosure, addExpense } = useCashClosure()
  const [openingCash, setOpeningCash] = useState('150000')
  const [startDayOpen, setStartDayOpen] = useState(false)

  useEffect(() => {
    if (sessionStorage.getItem('entusados-day-modal') !== '1') {
      setStartDayOpen(true)
    }
  }, [])

  const closeStartDay = () => {
    sessionStorage.setItem('entusados-day-modal', '1')
    setStartDayOpen(false)
  }

  const clock = getBogotaTime()
  const todayKey = bogotaDateKey(new Date())
  const todayOrders = orders.filter(
    (order) => bogotaDateKey(new Date(order.created_at)) === todayKey,
  )
  const confirmedToday = todayOrders.filter((order) => order.payment_status === 'confirmed')
  const salesToday = confirmedToday.reduce((sum, order) => sum + order.total, 0)
  const avgTicket = confirmedToday.length > 0 ? salesToday / confirmedToday.length : 0

  const frontOrders = activeOrders.filter((order) => order.channel === 'front_delivery')

  const cash = useMemo(() => {
    const since = activeClosure ? new Date(activeClosure.opened_at).getTime() : 0
    const inRange = orders.filter(
      (order) =>
        order.payment_status === 'confirmed' &&
        new Date(order.created_at).getTime() >= since,
    )
    const cashIncome = inRange
      .filter((order) => order.payment_method === 'cash')
      .reduce((sum, order) => sum + order.total, 0)
    const digitalIncome = inRange
      .filter((order) => order.payment_method !== 'cash')
      .reduce((sum, order) => sum + order.total, 0)
    const expenses = activeExpenses.reduce((sum, expense) => sum + expense.amount, 0)
    const opening = activeClosure?.opening_cash ?? 0
    return {
      cashIncome,
      digitalIncome,
      expenses,
      expected: opening + cashIncome - expenses,
      profit: estimatedNetProfit(cashIncome + digitalIncome, expenses),
    }
  }, [activeClosure, activeExpenses, orders])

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
        description="Ventas, pedidos y caja del turno. Cocina y Orden siempre disponibles en el menú superior."
        actions={
          <Badge variant="outline">
            <Clock3 className="h-3 w-3" />
            {clock.label} Bogotá
          </Badge>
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
            {frontOrders.map((order) => `${order.code} · ${order.delivery_address ?? ''}`).join(' — ')}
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
        <StatCard
          label="Pedidos de hoy"
          value={todayOrders.length}
          hint={`${activeOrders.length} activos`}
          icon={Receipt}
          tone="brand"
        />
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
          title="Caja del turno"
          action={
            <Badge variant={activeClosure ? 'success' : 'warning'}>
              {activeClosure ? 'Abierta' : 'Cerrada'}
            </Badge>
          }
        >
          {activeClosure ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-ink-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Efectivo esperado</p>
                  <p className="mt-1 font-extrabold text-ink-900">{formatCOP(cash.expected)}</p>
                </div>
                <div className="rounded-xl bg-ink-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Digital Bre-B</p>
                  <p className="mt-1 font-extrabold text-ink-900">
                    {formatCOP(cash.digitalIncome)}
                  </p>
                </div>
                <div className="rounded-xl bg-ink-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Gastos</p>
                  <p className="mt-1 font-extrabold text-ink-900">{formatCOP(cash.expenses)}</p>
                </div>
                <div className="rounded-xl bg-brand-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-brand-700">
                    Utilidad neta (50%)
                  </p>
                  <p className="mt-1 font-extrabold text-brand-800">{formatCOP(cash.profit)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/admin/contabilidad">
                  <Button size="sm">
                    Cerrar caja y arqueo
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/admin/checklists">
                  <Button size="sm" variant="outline">
                    Checklists de turno
                  </Button>
                </Link>
              </div>
              <p className="text-[11px] text-ink-400">
                Apertura: {formatCOP(activeClosure.opening_cash)} · efectivo{' '}
                {formatCOP(cash.cashIncome)}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-ink-500">
                No hay turno abierto. Registra la base inicial de efectivo.
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Efectivo inicial (COP)" className="w-44">
                  <Input
                    type="number"
                    value={openingCash}
                    onChange={(event) => setOpeningCash(event.target.value)}
                  />
                </Field>
                <Button
                  onClick={() => {
                    const value = Number(openingCash)
                    if (Number.isFinite(value)) void openClosure(value)
                  }}
                >
                  <Calculator className="h-4 w-4" />
                  Abrir caja
                </Button>
              </div>
              <Link
                to="/admin/checklists"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-500"
              >
                Checklist de apertura (opcional)
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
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
        action={
          <Badge variant={activeClosure ? 'success' : 'warning'}>
            {activeClosure ? 'Turno abierto' : 'Sin turno'}
          </Badge>
        }
      >
        <ExpenseBook
          closure={activeClosure}
          expenses={activeExpenses}
          onAdd={async (concept, amount, category) => {
            if (activeClosure) await addExpense(activeClosure.id, concept, amount, category)
          }}
        />
      </SectionCard>

      <SectionCard className="mt-4" title="Pedidos recientes">
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-ink-400">
                <th className="px-1 pb-2 font-semibold">Pedido</th>
                <th className="px-1 pb-2 font-semibold">Cliente</th>
                <th className="px-1 pb-2 font-semibold">Estado</th>
                <th className="px-1 pb-2 font-semibold">Pago</th>
                <th className="px-1 pb-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {orders.slice(0, 8).map((order) => (
                <tr key={order.id}>
                  <td className="px-1 py-2.5 text-xs font-bold text-ink-900">{order.code}</td>
                  <td className="px-1 py-2.5 text-xs text-ink-500">{order.customer_name}</td>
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
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-ink-400">
                    Aún no hay pedidos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <StartDayModal
        open={startDayOpen}
        activeClosure={activeClosure}
        onStart={async (cash) => {
          await openClosure(cash)
          sessionStorage.setItem('entusados-day-modal', '1')
        }}
        onClose={closeStartDay}
      />
    </div>
  )
}
