# Fase 1 · Flujo de WhatsApp y comprobantes

Esta fase no usa WhatsApp Cloud API ni automatiza mensajes entrantes. Usa el
flujo simple de WhatsApp con enlaces `wa.me` y validación manual del pago.

## Flujo operativo

1. El cliente arma el pedido en la web.
2. Si es domicilio, el checkout pide:
   - dirección y datos de conjunto/portería;
   - **número de WhatsApp** para que el domiciliario pueda contactarlo.
3. El pedido se guarda en Supabase en `public.orders`, incluyendo
   `customer_phone`.
4. En la pantalla de éxito el cliente abre WhatsApp con el mensaje de la orden
   y el total; envía el comprobante al número oficial del negocio.
5. El equipo confirma el pago manualmente en Cocina o en Validación de pagos.
6. El domiciliario ve el teléfono del cliente y usa los botones rápidos:
   - Voy en camino
   - Estoy llegando
   - Ya llegué
   - No encuentro
   - Escribir al cliente

## Variables de entorno

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Alternativa legada:
# VITE_SUPABASE_ANON_KEY=...

VITE_WHATSAPP_NUMBER=573502090036
VITE_PAYMENT_NUMBER=3144358430
```

Los números deben ir solo con dígitos e indicativo de país. Si no se definen,
el código usa los valores actuales como respaldo.

## Qué no hace esta fase

- No obtiene automáticamente el número de WhatsApp desde el clic en `wa.me`.
  El número se captura en el checkout.
- No recibe ni guarda automáticamente las imágenes del comprobante.
- No confirma pagos automáticamente: un humano valida la transferencia.

Para automatizar la recepción de mensajes y comprobantes se necesitaría la
**WhatsApp Cloud API oficial** con un webhook en Supabase Edge Functions. Eso
queda para la Fase 2.

## Verificación rápida en Supabase

```sql
select id, code, customer_name, customer_phone, channel,
       payment_status, status, total, created_at
from public.orders
order by created_at desc
limit 20;
```

## Prueba manual

1. Crear un pedido de domicilio con un número de WhatsApp de prueba.
2. Verificar que `customer_phone` quedó guardado.
3. Abrir la pantalla de éxito y enviar el comprobante por WhatsApp.
4. Confirmar el pago en el panel administrativo.
5. Iniciar sesión como domiciliario y comprobar que el teléfono y los botones
   de WhatsApp apuntan al número capturado.
