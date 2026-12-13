# La Suite Barber Studio — Hero urbano

Sitio estático (HTML + CSS + JS nativo, sin framework ni librerías en producción).

## Ejecutar

```
npm install        # solo para regenerar imágenes/texturas (sharp) y fuentes
npm run dev        # http://localhost:4322  (PORT=xxxx para cambiar)
```

Lighthouse en condiciones de producción (caché larga + compresión):
`PROD=1 PORT=4330 node tools/serve.mjs .`

## Datos por configurar — `js/config.js`

| Clave             | Qué poner                                                        |
|-------------------|------------------------------------------------------------------|
| `WHATSAPP_NUMBER` | Solo dígitos con código de país. Activa «Reservar cita», las tarjetas y WhatsApp (wa.me con mensaje del servicio). |
| `NEQUI_NUMBER`    | Número para pagar. Abre una hoja con el número y «Copiar número». |
| `NEQUI_LOGO`      | Ruta al **logo oficial** de Nequi (p. ej. `assets/brands/nequi.svg`). Se inserta en el espacio reservado junto a «Nequi». |
| `MAPS_URL`        | Enlace de Google Maps de la barbería.                            |

Mientras un dato esté vacío, su botón muestra el aviso «Disponible muy pronto.» y no se inventa nada.

## Estructura

| Componente     | Dónde                                                            |
|----------------|------------------------------------------------------------------|
| Navbar         | `.nav` · `js/navbar.js`                                          |
| BrandLogo      | SVG inline en `.brand` (reconstrucción vectorial del logotipo)   |
| Fondo          | `.hero__bg` (grunge, papel, pinceladas, luz amarilla) · `js/particles.js` |
| BarberPole     | `.pole` — franjas `repeating-linear-gradient` a 30° desplazadas exactamente un período (`--period`) → bucle sin saltos; tapas metálicas estáticas |
| Barbero        | `.barber` · `js/parallax.js` (deriva con el puntero + parallax por scroll) |
| Titular        | `.headline`                                                      |
| ServiceCards   | `.cards`                                                         |
| Promo          | `.promo`                                                         |
| BookingCTA     | `.btn-cta--hero` · `js/booking.js`                               |
| Servicios      | `#servicios` (.svc-head, .svc-grid 2×2 / 4 columnas, .svc-status, .specials) · `js/services.js` — elegir un servicio lo marca, lo guarda en sessionStorage y lo pasa a los botones de reserva (`setBookingService` en `js/booking.js`) |
| Contacto       | `.contact` · `js/contact.js` · hoja `.sheet` · `js/toast.js`     |

## Recursos

- Fuentes auto-alojadas (OFL): Bangers (titulares) y Oswald 600/700 (texto condensado).
- `tools/process-barber.mjs`: recorta y etalona la fotografía original del barbero (`tools/barbero-original.png`)
  y exporta AVIF/WebP 360/540/724 (sin IA generativa; ver LA_SUITE_ESTADO_PROYECTO.md, sección J).
- `tools/extract-services.mjs`: recorta las 4 fotos de servicio de `tools/reference-services.webp` (AVIF/WebP 321/428). También son de baja resolución: conviene sustituirlas por las fotos originales.
- `tools/generate-textures.mjs`: genera textura grunge, papel y máscaras SVG (pinceladas, papel rasgado).
- `npm run images` ejecuta los tres.
Estado detallado: ver LA_SUITE_ESTADO_PROYECTO.md
