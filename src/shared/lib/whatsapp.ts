function onlyDigits(value: string | undefined, fallback: string): string {
  return (value ?? fallback).replace(/\D/g, '')
}

export const WHATSAPP_NUMBER = onlyDigits(import.meta.env.VITE_WHATSAPP_NUMBER, '573502090036')
export const PAYMENT_NUMBER = onlyDigits(import.meta.env.VITE_PAYMENT_NUMBER, '3144358430')

export function buildReceiptMessage({
  orderNumber,
  modeLabel,
  amount,
}: {
  orderNumber: string
  modeLabel: string
  amount: string
}): string {
  return [
    `Hola ENTUSADOS, acabo de realizar el pedido #${orderNumber} (${modeLabel}).`,
    '',
    `Adjunto el comprobante de pago por ${amount} a Bre-B o Nequi al ${PAYMENT_NUMBER}.`,
  ].join('\n')
}

export function whatsAppLink(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
}
