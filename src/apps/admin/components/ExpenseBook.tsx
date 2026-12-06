import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { CashClosure, Expense } from '@/shared/types'
import { formatCOP, formatDateTime } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { Field, Input, Select } from '@/shared/ui/Input'

export function ExpenseBook({
  closure,
  expenses,
  onAdd,
}: {
  closure: CashClosure | null
  expenses: Expense[]
  onAdd: (concept: string, amount: number, category: string) => Promise<void> | void
}) {
  const [concept, setConcept] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('operativo')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0)

  const submit = async () => {
    if (!closure) {
      setFeedback('La jornada aún no está lista para registrar gastos.')
      return
    }
    const value = Number(amount)
    if (!concept.trim() || !Number.isFinite(value) || value <= 0) {
      setFeedback('Describe el gasto y un monto válido.')
      return
    }
    setSaving(true)
    await onAdd(concept.trim(), value, category)
    setSaving(false)
    setConcept('')
    setAmount('')
    setFeedback('Gasto registrado en el libro diario.')
  }

  return (
    <div>
      {!closure && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
          La jornada aún no está lista para registrar gastos.
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-[1fr_120px_150px_auto] sm:items-end">
        <Field label="Concepto">
          <Input
            value={concept}
            onChange={(event) => setConcept(event.target.value)}
            placeholder="Ej: domicilio, hielo, aseo…"
          />
        </Field>
        <Field label="Monto">
          <Input
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0"
          />
        </Field>
        <Field label="Categoría">
          <Select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="operativo">Operativo</option>
            <option value="insumos">Insumos</option>
            <option value="domicilio">Domicilio</option>
            <option value="nomina">Nómina</option>
            <option value="otro">Otro</option>
          </Select>
        </Field>
        <Button
          variant="secondary"
          loading={saving}
          disabled={!closure}
          onClick={() => void submit()}
        >
          <Plus className="h-4 w-4" />
          Agregar
        </Button>
      </div>

      <div className="mt-3 divide-y divide-ink-100">
        {expenses.map((expense) => (
          <div key={expense.id} className="flex items-center justify-between py-2">
            <div>
              <p className="text-xs font-semibold text-ink-800">{expense.concept}</p>
              <p className="text-[10px] uppercase text-ink-400">
                {expense.category} · {formatDateTime(expense.created_at)}
              </p>
            </div>
            <span className="text-xs font-bold text-accent-600">
              −{formatCOP(expense.amount)}
            </span>
          </div>
        ))}
        {expenses.length === 0 && (
          <p className="py-4 text-center text-xs text-ink-400">
            Sin gastos registrados hoy.
          </p>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-dashed border-ink-200 pt-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-ink-400">
          Total gastos
        </span>
        <span className="text-sm font-extrabold text-accent-600">{formatCOP(total)}</span>
      </div>

      {feedback && (
        <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-700">{feedback}</p>
      )}
    </div>
  )
}
