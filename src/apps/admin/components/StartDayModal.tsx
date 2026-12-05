import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, ClipboardCheck, Sun } from 'lucide-react'
import type { CashClosure } from '@/shared/types'
import { formatCOP, formatDateTime } from '@/shared/lib/format'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Field, Input } from '@/shared/ui/Input'

export function StartDayModal({
  open,
  activeClosure,
  onStart,
  onClose,
}: {
  open: boolean
  activeClosure: CashClosure | null
  onStart: (openingCash: number) => Promise<void> | void
  onClose: () => void
}) {
  const [openingCash, setOpeningCash] = useState('150000')
  const [saving, setSaving] = useState(false)

  const today = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  const start = async () => {
    if (activeClosure) {
      onClose()
      return
    }
    const value = Number(openingCash)
    if (!Number.isFinite(value) || value < 0) return
    setSaving(true)
    await onStart(value)
    setSaving(false)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      tone="dark"
      size="sm"
      title="Iniciar jornada"
      description="Apertura del día en ENTUSADOS"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="text-xs font-semibold text-white/40 hover:text-white/70"
          >
            Ahora no
          </button>
          <Button
            className="bg-emerald-500 text-ink-950 hover:bg-emerald-400"
            loading={saving}
            onClick={() => void start()}
          >
            <Sun className="h-4 w-4" />
            {activeClosure ? 'Continuar jornada' : 'Iniciar día'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <span className="rounded-xl bg-brand-500/15 p-2.5 text-brand-300">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold capitalize text-white">{today}</p>
            <p className="text-[11px] text-white/40">
              {new Intl.DateTimeFormat('es-CO', {
                timeZone: 'America/Bogota',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date())}{' '}
              · Bogotá
            </p>
          </div>
        </div>

        {activeClosure ? (
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3">
            <p className="text-xs font-bold text-emerald-300">La jornada ya está abierta</p>
            <p className="mt-1 text-[11px] text-white/50">
              Efectivo inicial {formatCOP(activeClosure.opening_cash)} · desde{' '}
              {formatDateTime(activeClosure.opened_at)}
            </p>
          </div>
        ) : (
          <Field label="Efectivo inicial en caja (COP)">
            <Input
              type="number"
              value={openingCash}
              onChange={(event) => setOpeningCash(event.target.value)}
              placeholder="150000"
            />
          </Field>
        )}

        <Link
          to="/admin/checklists"
          onClick={onClose}
          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white/60 hover:bg-white/10 hover:text-white"
        >
          <span className="inline-flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand-300" />
            Checklist de apertura (opcional)
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>

        <p className="text-[10px] leading-relaxed text-white/30">
          El checklist ya no es obligatorio. Puedes iniciar la jornada y completarlo después si
          lo necesitas.
        </p>
      </div>
    </Modal>
  )
}
