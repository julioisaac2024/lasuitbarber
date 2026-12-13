# LA SUITE BARBER STUDIO — Estado del proyecto

Fecha del informe: 2026-12-12
Alcance cubierto hasta ahora: **HERO urbano** + **sección de SERVICIOS** (catálogo, selección, anuncio de servicios especiales) + **sistema de agendamiento FASE 1 con datos de demostración** (sección L, pendiente de aprobación) + footer mínimo.
Última iteración (2026-12-12, sesión 2): datos reales en `js/config.js`, logo de Nequi facilitado por el cliente y **fotografía original del barbero** integrada en el HERO (ver sección J).
Todo lo que aparece aquí como "verificado" se comprobó realmente; lo que no se pudo comprobar está marcado como tal.

---

## A. ESTADO GENERAL

### Implementado y terminado
| Bloque | Estado |
|---|---|
| Navbar (móvil: hamburguesa + menú a pantalla completa; escritorio: barra fija) | Terminado y probado (apertura, foco, Escape, cierre al pulsar enlace) |
| Logo LA SUITE reconstruido en SVG (estrellas, poste como "I", BARBER STUDIO) | Terminado |
| HERO urbano (titular CORTES / PROFESIONALES / PARA TU / ESTILO, barbero recortado, poste animado, 4 tarjetas de precio, promo enero, CTA "Reservar cita", contacto WhatsApp / Nequi / Ubicación) | Terminado y probado |
| Poste de barbería animado (solo se mueven las franjas, bucle exacto sin saltos) | Terminado; período medido en navegador = 0,8·ancho/cos30° |
| Sección SERVICIOS: encabezado, catálogo 2×2 / 4 columnas, selección, estado + enlace de WhatsApp, anuncio "Próximamente" | Terminado y probado en 9 resoluciones |
| Animaciones de entrada (una sola vez), salida discreta y microinteracciones de servicios | Terminado y probado |
| Movimiento reducido (prefers-reduced-motion) | Probado: todo visible y sin animaciones |
| Hoja de pago Nequi (número + "Copiar número") | Terminado; probado con un número de prueba temporal (ya revertido) |

| Datos reales de contacto (WhatsApp, Nequi, Maps) y logo de Nequi | Configurado y probado (sección J) |
| Fotografía original del barbero en el HERO | Integrada; capturas en `tools/capturas/` pendientes de revisión del cliente |
| Sistema de agendamiento (5 pasos, sección `#agenda`) | FASE 1 terminada y probada **solo con datos de demostración**; sin Supabase; pendiente de aprobación visual (sección L) |

### Pendiente
- **Aprobación visual del sistema de agendamiento** y datos reales de horario (sección L.8). No conectar Supabase hasta entonces.
- Confirmar con el cliente la ubicación a la que apunta el enlace de Maps (ver J.3). El formato de Nequi ya está decidido: 10 dígitos.
- Fotografías originales de los servicios (las 4 siguen saliendo de la referencia). Ver sección H.
- Aprobación de la integración del barbero (capturas antes/después).

### Decisiones tomadas
- Sitio **estático sin framework** (HTML + CSS + JS nativo en módulos ES). Sin dependencias en producción.
- Sin datos configurados, los botones **no redirigen a destinos inventados**: muestran el aviso "Disponible muy pronto." (toast) o llevan a `#servicios`.
- El logo de Nequi **no se dibujó**: hay un hueco preparado (`[data-brand-slot="nequi"]`) que se rellena con `NEQUI_LOGO`.
- Catálogo: **sin carruseles ni sliders**. Los 4 servicios caben a la vez en pantalla en todos los tamaños probados.
- En móvil se usa **2×2 compacto incluso en 320 px**; la descripción de cada servicio se mantiene (no se oculta contenido).
- La selección de servicio se guarda en `sessionStorage` (solo durante la visita) y se inyecta en el mensaje de WhatsApp. **No se confirman citas ni se inventa disponibilidad**: el mensaje dice "Hola, quiero reservar una cita… para: {servicio} ({precio} · {duración})".

---

## B. DISEÑO

### Identidad visual (aprobada: "URBANO IMPACTO")
Negro texturizado, amarillo intenso, blanco; papel rasgado, pinceladas, bordes amarillos luminosos, tipografía condensada agresiva. **No usar dorado, morado ni azul neón.**

### Colores (tokens en `:root` de `css/styles.css`)
| Token | Valor | Uso |
|---|---|---|
| `--black` | `#0a0a0a` | Fondo |
| `--ink` | `#0b0b0b` | Texto sobre amarillo/papel |
| `--yellow` | `#FFC917` | Acento principal |
| `--yellow-hi` | `#FFDA4D` | Brillos, bordes en hover/seleccionado |
| `--yellow-deep` | `#F0AE00` | Degradados de botones |
| `--white` | `#F6F4EF` | Texto |
| `--paper` | `#EDEBE6` | Papel rasgado |
| `--pole-red` / `--pole-blue` | `#D0222E` / `#1E47B5` | Solo el poste |

### Tipografías (auto-alojadas, licencia OFL, en `assets/fonts/`)
- **Bangers** → titulares y nombres de servicio (condensada urbana, inclinada).
- **Oswald 600/700** → precios, duraciones, etiquetas.
- **Sistema (Segoe UI / system-ui)** → texto corrido.
- Hay fuentes de respaldo con métricas ajustadas para reducir saltos de diseño.

### Referencias visuales (en `tools/`)
- `reference-urban.webp` → referencia aprobada del HERO.
- `reference-services.webp` → referencia de la sección de servicios (las 4 fotos de servicio salen de aquí).
- `reference.webp` → primera referencia (estilo dorado, **descartado**; se conserva solo como histórico).

### Composición y responsive
- **HERO móvil**: titular a la izquierda, barbero a la derecha, poste en el borde derecho, 4 tarjetas de papel en fila, promo, CTA y contacto.
- **HERO escritorio (≥1024)**: dos columnas (texto + CTA a la izquierda; barbero grande + poste a la derecha; tarjetas sobre el pecho del barbero).
- **Servicios**:
  - `< 600 px`: cuadrícula **2×2 de tarjetas verticales** (foto arriba, datos abajo). Altura de foto limitada por `--ph-max` (17svh; 16svh en pantallas ≤ 640 px de alto).
  - `600–1023 px`: **2×2 de tarjetas horizontales** (foto a la izquierda).
  - `≥ 1024 px`: **una fila de 4 tarjetas verticales** con foto amplia (máx. 34svh). Contenedor de 1360 px desde 1600 px de ancho.
  - Cada tarjeta tiene esquinas recortadas distintas, un trazo amarillo en otra posición y una inclinación propia en hover (coherente pero no idéntica).

---

## C. ARQUITECTURA

- **Framework**: ninguno. HTML estático + CSS + módulos ES.
- **Servidor de desarrollo**: `tools/serve.mjs` (Node, sin dependencias, compresión brotli/gzip; `PROD=1` activa caché larga).

### Estructura
```
index.html                 Página única (navbar, hero, #servicios, footer, hoja Nequi, toast)
css/styles.css             Todos los estilos, organizados por componente (≈1700 líneas)
js/
  main.js                  Arranque: inicializa módulos y limpia en pagehide
  config.js                SITE_CONFIG (datos del cliente, vacíos)
  navbar.js                Menú móvil/escritorio, inert, Escape, estado is-scrolled
  booking.js               Enlaces [data-book] → wa.me; setBookingService()/getBookingService()
  services.js              Catálogo: entrada, salida, selección, estado, enlace WhatsApp
  contact.js               WhatsApp, hoja Nequi, Maps, logo Nequi opcional
  toast.js                 Aviso accesible (role=status)
  parallax.js              Barbero: parallax por scroll (fallback rAF) + deriva con el puntero
  particles.js             6 (móvil) / 10 (escritorio) partículas CSS; ninguna con reduced motion
  reveal.js                Revelado genérico .reveal (usado por el footer)
assets/
  fonts/                   bangers, oswald-600/700 (.woff2) + licencias
  brands/nequi.png         Logo de Nequi (96×96, del archivo facilitado)
  img/                     barbero-{360,540,724}, svc-{corte,cejas,mascarilla,barba}-{321,428} (AVIF+WebP),
                           bg-grunge.webp, paper.webp
  svg/                     Máscaras: brush-1/2/3, swoosh, torn-card, torn-edge, torn-strip
tools/
  serve.mjs                Servidor estático
  process-barber.mjs       Recorte + etalonaje de la FOTO ORIGINAL del barbero → assets/img/barbero-*
  extract-barber.mjs       (histórico) recorte desde reference-urban.webp; ya no se usa en npm run images
  barbero-original.png     Fotografía original facilitada por el cliente (581×594, con marco oscuro)
  nequi-logo-original.png  Logo de Nequi facilitado por el cliente (400×400)
  capturas/                Capturas antes/después del HERO (móvil y escritorio)
  extract-services.mjs     Recorte de las 4 fotos de servicio desde reference-services.webp
  generate-textures.mjs    Genera textura grunge, papel y máscaras SVG
  barbero-master.png       Máster del recorte del barbero (724×768)
.claude/launch.json        Config de preview "la-suite" (puerto 4322; recreado el 2026-12-12 porque no existía)
README.md                  Guía breve de configuración y estructura
```

### Componentes de la sección de servicios (HTML en `index.html`, `section#servicios[data-services]`)
| Componente | Selector | Notas |
|---|---|---|
| Encabezado | `.svc-head[data-inview]` | Tag "SERVICIOS / 01", h2 NUESTROS/SERVICIOS, corona, pincelada, frase |
| Catálogo | `ul.svc-grid[data-inview]` | 4 × `li.svc.svc--N[data-svc]` |
| Tarjeta | `.svc__card > .svc__inner` | Borde = fondo amarillo de `.svc__card` + `clip-path`; contenido en `.svc__inner` |
| Partes | `.svc__slash`, `.svc__icon-wrap`, `picture.svc__photo`, `.svc__info` (`h3.svc__name`, `.svc__desc`, `.svc__price`, `.svc__time`), `.svc__badge`, `button.svc__select[aria-pressed]` (cubre toda la tarjeta; contiene `.svc__arrow`) | |
| Estado | `p.svc-status[data-svc-status][aria-live=polite]` | JS escribe servicio, precio, duración, enlace "Pedir esta cita por WhatsApp" (`[data-book][data-svc-book]`) y botón "Cambiar servicio" |
| Especiales | `aside.specials#novedades[data-inview]` | "Próximamente" / "Vuelven los servicios especiales" / Corte Relax / Corte Premium |

### Archivos modificados en la última iteración
`index.html` (sección #servicios), `css/styles.css` (bloque "SERVICIOS — catálogo urbano compacto"), `js/services.js` (reescrito), `js/booking.js` (API `setBookingService`), `js/main.js`, `package.json` (script `images`), `README.md`.

### Dependencias
- **Producción**: ninguna.
- **Desarrollo** (`devDependencies`): `sharp` (procesado de imágenes), `@fontsource/bangers`, `@fontsource/oswald` (origen de las fuentes).

---

## D. ANIMACIONES

### Entrada de servicios (una sola vez por bloque; IntersectionObserver)
Total ≈ 1,0–1,1 s desde que el catálogo entra en pantalla. **Las tarjetas son clicables desde el primer instante** (probado: clic a los 150 ms de iniciar la entrada → seleccionada).
1. Encabezado: opacidad (0,3 s) → tag baja desde arriba → "NUESTROS" y "SERVICIOS" se revelan con máscara (`clip-path`) → pincelada se pinta (0,4 s) → corona aparece con rebote → frase sube.
2. Catálogo: tarjetas escalonadas 80 ms (0 / 80 / 160 / 240 ms) con opacidad + desplazamiento; la foto entra con opacidad + desplazamiento de 14 px + escala; el precio aparece con escala (`ease-back`); trazos, icono y flecha completan la composición.
3. A los 1100 ms se añade `.is-settled` para que el hover no herede retardos.

### Salida (reversible, sin bloquear el scroll)
- Cuando un bloque `[data-inview]` sale por arriba y le queda < 35 % visible → `.is-past` (opacidad 0,35 + `translate: 0 -14px`, 0,6–0,7 s). Se quita al superar el 60 % visible (histéresis → sin parpadeos).
- Si el catálogo está pasado, `.services.is-leaving` desvanece pinceladas de fondo y trazos.
- **Nota verificada**: como después de servicios solo hay un footer corto, el catálogo nunca llega a salir del todo al final de la página (máx. 58 % fuera); la salida sí se observa en el encabezado. Cuando se añadan secciones posteriores, la salida del catálogo funcionará sin cambios.
- La entrada **no se repite** al subir y bajar (probado con 3 idas y vueltas).

### Microinteracciones
- Hover (solo dispositivos con puntero fino): elevación 6 px + inclinación propia, brillo ambiental, borde amarillo intensificado, zoom suave de la foto, precio iluminado, flecha desplazada, icono animado (tijeras cortan, ceja se arquea, gafas suben, barba crece).
- Táctil: `:active` reduce la tarjeta a 0,97 y enciende el borde al instante.
- Selección: borde amarillo pleno, brillo, insignia "✓ Elegido", flecha blanca, destello breve (`svcPulse`) y el resto de tarjetas se atenúa con una capa oscura (en hover se ilumina de nuevo).

### Tecnología
CSS (transiciones sobre `transform`, `opacity`, `clip-path`, `translate`) + IntersectionObserver. Sin listeners de scroll, sin `setInterval`, sin WebGL ni librerías. Sin animaciones infinitas en la sección de servicios. Observadores y listeners se liberan en `pagehide` (AbortController + `disconnect`).

### HERO (resumen)
Secuencia de entrada ≈ 2,4 s (fondo → estrellas → logo → titular → pinceladas → barbero → tarjetas → promo → CTA → contacto); poste con franjas en bucle (2,8 s, se pausa fuera de pantalla); reflejos ocasionales; partículas lentas; parallax con `animation-timeline: scroll()` y fallback rAF.

### prefers-reduced-motion
Bloque global que anula duraciones/bucles + bloque específico de servicios que fuerza todo visible. Verificado con Chrome emulando `reduce`: todos los elementos de servicios con opacidad 1.

---

## E. RESPONSIVE (servicios)

Pruebas automatizadas con Chrome headless (puppeteer-core), centrando el catálogo en pantalla y midiendo cada tarjeta:

| Viewport | 4 tarjetas visibles a la vez | Alto catálogo / pantalla | Scroll horizontal | Textos cortados/solapados | Nombre / precio (px) |
|---|---|---|---|---|---|
| 320×568 | Sí | 383 / 568 | No | No | 15,7 / 17,9 |
| 360×740 | Sí | 447 / 740 | No | No | 16,9 / 20,2 |
| 375×667 | Sí | 438 / 667 | No | No | 17,6 / 21,0 |
| 390×844 | Sí | 486 / 844 | No | No | 18,3 / 21,8 |
| 430×932 | Sí | 539 / 932 | No | No | 20,2 / 24,1 |
| 768×1024 | Sí | 426 / 1024 | No | No | 25,3 / 26,1 |
| 1024×768 | Sí | 349 / 768 | No | No | 23,2 / 24,0 |
| 1366×768 | Sí | 385 / 768 | No | No | 26,0 / 27,3 |
| 1920×1080 | Sí | 438 / 1080 | No | No | 32,0 / 33,6 |

Sin errores de consola en ninguna resolución. Se revisaron visualmente capturas de 320, 375, 390, 768, 1024, 1366 y 1920.

### Problemas encontrados y solución
- 768: la columna de datos se montaba sobre la foto (`flex: 1` anulaba el ancho) → `flex: none` en tarjetas horizontales.
- 320×568: fotos demasiado bajas mostraban solo pelo → `--ph-max: 16svh` + `object-position: 50% 40%`.
- 768: "SERVICIOS / 01" se colocaba al lado del título → elementos de bloque con `width: fit-content`.
- Etiquetas "Corte Relax/Premium" partidas en dos líneas → `white-space: nowrap`.
- Precio sobre pincelada fragmentada poco legible → máscara `brush-2.svg` (más sólida).
- Costuras visibles de la textura en 1366 → fondo de la sección con `cover`.
- Hover atenuado cuando había otra tarjeta elegida → la capa oscura se retira en hover.

### No verificado
- Dispositivos Android/iOS físicos (solo emulación de viewport en Chrome).
- Safari/Firefox (solo Chrome).
- El panel de navegador integrado de la app no pudo capturar en esta sesión (ventana tapada); las capturas se hicieron con Chrome headless (`--disable-gpu`).

---

## F. RENDIMIENTO

Lighthouse 12, servidor de producción (`PROD=1`), tras los últimos cambios:

| Ejecución | Performance | Accesibilidad | Buenas prácticas | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Móvil #1 | 99 | 100 | 100 | 100 | 1,8 s | 60 ms | 0 |
| Móvil #2 | 98 | 100 | 100 | 100 | 1,8 s | 140 ms | 0 |
| Móvil #3 | 98 | 100 | 100 | 100 | 1,8 s | 170 ms | 0 |
| Escritorio | 100 | 100 | 100 | 100 | 0,5 s | 0 ms | 0 |

En una iteración anterior una ejecución móvil aislada dio 74 por carga puntual de la máquina (el JS de la página nunca superó ~143 ms de scripting); las ejecuciones repetidas dan 98–100.

### Optimizaciones
- Imágenes AVIF + WebP con `srcset`/`sizes`; fotos de servicios 11–22 KB, `loading="lazy"`, `decoding="async"`, `width`/`height` explícitos (CLS 0).
- Precarga de fuentes críticas, del barbero (LCP en escritorio) y de `paper.webp` (LCP en móvil: la tira de papel de "CORTES").
- Animaciones en `transform`/`opacity`/`clip-path`; el brillo de tarjetas es un pseudo-elemento con `blur` estático cuya **opacidad** se anima.
- Animaciones del hero pausadas fuera de pantalla; partículas desactivadas con reduced motion o ahorro de datos.

### Posibles mejoras
- Minificar CSS (Lighthouse estima 2 KiB de ahorro).
- Sustituir las fotos por originales en mayor resolución (ver H) manteniendo el peso con AVIF.

---

## G. FUNCIONALIDADES

### Servicios (datos exactos, no modificar)
| Servicio | Descripción | Precio | Duración |
|---|---|---|---|
| Solo corte | Adultos y niños. | $17.000 | 30 minutos |
| Corte y cejas | — | $19.000 | 40 minutos |
| Corte + mascarilla | Incluye mascarilla de carbón activo o mascarilla Golden. | $20.000 | 45 minutos |
| Corte y barba | — | $22.000 | 1 hora |

Especiales: **Corte Relax** y **Corte Premium** vuelven "a partir de enero" (sin precios ni características: no se han facilitado).

### Selección y reserva (probado)
- Una tarjeta a la vez (`button[aria-pressed]`); volver a pulsar la deselecciona; funciona con teclado (Enter/Espacio) y lector de pantalla (`aria-live`).
- Se guarda durante la visita (`sessionStorage`, clave `la-suite:servicio`) y se restaura al recargar.
- Las tarjetas del HERO preseleccionan el mismo servicio en el catálogo.
- `setBookingService()` actualiza **todos** los botones de reserva genéricos (CTA del hero, navbar, footer, enlace del estado). Probado con un número de prueba temporal: el enlace queda `https://wa.me/<número>?text=Hola, quiero reservar una cita en La Suite Barber Studio para: Corte + mascarilla ($20.000 · 45 minutos).`; al quitar la selección vuelve al mensaje genérico.
- Evento `service:select` (CustomEvent, `detail = {service, price, duration} | null`) disponible para futuras secciones.

### Conexiones (configuradas el 2026-12-12)
- WhatsApp `573245750952`, Nequi `3245750952`, Maps `https://maps.app.goo.gl/cNTwZrvhzhhv5v2x9`, logo Nequi `assets/brands/nequi.png`. Resultados de las pruebas en la sección J.
- No existe sistema de agenda/disponibilidad (fuera de alcance; no inventar).

---

## H. ERRORES Y PENDIENTES

1. ~~Rellenar `js/config.js`~~ → hecho. Nequi ya se muestra con 10 dígitos (`3245750952`, decidido por el cliente). **Por confirmar** (J.3): si el enlace de Maps es el correcto (abre una vista de Street View etiquetada "Terpel", no una ficha "La Suite Barber Studio"). Si llega el SVG oficial de Nequi, cambiar `NEQUI_LOGO`.
2. **Fotografías de servicios**: las 4 son recortes de `tools/reference-services.webp` (imagen de referencia facilitada, resolución baja; probablemente no son clientes reales de La Suite). Sustituir por fotos propias del local (cada una mostrando su servicio) y regenerar con `npm run images` tras adaptar `tools/extract-services.mjs` o exportar directamente a `assets/img/svc-*-{321,428}.{avif,webp}`.
3. ~~Foto del barbero~~ → sustituida por la fotografía original facilitada (`tools/barbero-original.png`). Su resolución también es modesta (581×594 con marco; se amplía ×2,08). Si existe una versión más grande del mismo archivo, basta con reemplazarla y ejecutar `node tools/process-barber.mjs` (puede requerir ajustar `CROP`).
4. Un leve resto del icono de reloj de la referencia queda tapado por un parche oscuro en la esquina inferior derecha de las fotos de servicios; desaparecerá al usar fotos originales.
5. Pruebas en dispositivos reales (Android gama media, iPhone) y en Safari/Firefox.
6. El script `npm run dev` usa el puerto por defecto **4321**; la configuración de preview usa **4322** (`PORT=4322`). Ambos funcionan.
7. Opcional: minificación de CSS para producción.

---

## I. CONTEXTO PARA EL SIGUIENTE CHAT

**Estado exacto**: sistema de agendamiento FASE 1 (demo) añadido después de servicios y pendiente de aprobación (sección L); responsive de PC mejorado (sección K); datos reales cargados y foto original del barbero integrada (pendiente de visto bueno con las capturas de `tools/capturas/`). HERO urbano y sección de SERVICIOS terminados, probados en 9 resoluciones y con Lighthouse 98–100 (móvil) / 100 (escritorio). Después de servicios está la sección de agenda (demo) y un footer mínimo. Ninguna otra sección está autorizada todavía.

**Conservar (aprobado, no rediseñar)**:
- Estilo URBANO IMPACTO: negro texturizado, amarillo `#FFC917`, blanco, papel rasgado, pinceladas, tipografías Bangers + Oswald.
- Logo SVG reconstruido (no sustituir por imagen con texto).
- Poste animado (solo franjas en movimiento; cilindro y tapas fijos).
- Fotografía del barbero real (no generar otra persona ni alterar rasgos).
- Catálogo con los 4 servicios visibles a la vez, sin carruseles; 2×2 en móvil, 2×2 horizontal en tablet, 4 columnas en escritorio.
- Precios, duraciones y descripciones exactos de la tabla de la sección G.

**No modificar sin autorización**: el HERO, la navbar, el logo, el poste, los datos de servicios, el comportamiento de "no inventar datos".

**Cómo ejecutar**:
```
npm install            # solo para regenerar imágenes/fuentes (sharp)
npm run dev            # http://localhost:4321
# o: PORT=4322 node tools/serve.mjs .   (configuración "la-suite" de .claude/launch.json)
# producción para Lighthouse:
PROD=1 PORT=4330 node tools/serve.mjs .
```

**Leer primero** (en este orden):
1. `LA_SUITE_ESTADO_PROYECTO.md` (este archivo)
2. `js/config.js`
3. `index.html` (secciones `.nav`, `#inicio`, `#servicios`)
4. `css/styles.css` → tokens `:root` y bloque "SERVICIOS — catálogo urbano compacto"
5. `js/services.js` y `js/booking.js`

**Siguientes tareas sugeridas** (pedir autorización antes de empezar otras secciones):
1. Revisar con el cliente las capturas del barbero y el enlace de Maps (J.3).
2. Sustituir las fotos de servicios por originales.
3. (Opcional) SVG oficial de Nequi.
4. Probar en dispositivos reales.
5. Siguientes secciones (p. ej. ubicación/horarios, galería, opiniones) **solo cuando se autoricen** y con datos reales (no inventar horarios, direcciones ni reseñas).

**Decisiones creativas aprobadas**: dirección URBANO IMPACTO; titular del hero "CORTES PROFESIONALES PARA TU ESTILO"; encabezado de servicios "SERVICIOS / 01 · NUESTROS SERVICIOS · Elige tu próximo estilo. Nosotros nos encargamos del resto."; anuncio "PRÓXIMAMENTE · VUELVEN LOS SERVICIOS ESPECIALES · CORTE RELAX · CORTE PREMIUM"; entrada cinematográfica breve y salida discreta sin scroll hijacking.

---

## J. ITERACIÓN 2026-12-12 (sesión 2): DATOS REALES + FOTO ORIGINAL DEL BARBERO

### J.1 Configuración (`js/config.js`)
| Clave | Valor |
|---|---|
| `WHATSAPP_NUMBER` | `573245750952` |
| `NEQUI_NUMBER` | `3245750952`: 10 dígitos, sin el 57. El cliente lo facilitó como `573245750952` y luego decidió quitar el 57 porque la app de Nequi pide el número de 10 dígitos. |
| `NEQUI_LOGO` | `assets/brands/nequi.png`. En el proyecto no había ningún recurso de Nequi; se usó el logo **facilitado por el cliente** (`tools/nequi-logo-original.png`), solo reescalado a 96×96 (sin redibujar ni recortar). Para usar el SVG oficial basta con cambiar la ruta. |
| `MAPS_URL` | `https://maps.app.goo.gl/cNTwZrvhzhhv5v2x9` |

Para esto no se tocó ningún JS ni CSS: `contact.js` y `booking.js` ya leían estos valores.

### J.2 Pruebas de enlaces (navegador integrado, localhost:4323)
| Prueba | Resultado |
|---|---|
| Botones de reserva sin servicio elegido | `https://wa.me/573245750952?text=Hola, quiero reservar una cita en La Suite Barber Studio.` (8 enlaces `[data-book]`, todos con `target=_blank`) |
| Tarjetas del HERO | Cada una con su mensaje: Solo corte ($17.000 · 30 minutos), Corte y cejas ($19.000 · 40 minutos), Corte + mascarilla ($20.000 · 45 minutos), Corte y barba ($22.000 · 1 hora) |
| Elegir "Corte + mascarilla" en el catálogo | `aria-pressed=true`; estado "Elegiste CORTE + MASCARILLA · $20.000 · 45 minutos"; el CTA, la navbar, el footer y el enlace del estado pasan al mensaje del servicio |
| Abrir el enlace wa.me | WhatsApp muestra el chat **"La Suite Barber Studio"** con el texto "Hola, quiero reservar una cita en La Suite Barber Studio para: Corte + mascarilla ($20.000 · 45 minutos)." y los botones "Abrir aplicación" / "Continuar en WhatsApp Web" |
| WhatsApp (contacto) | `https://wa.me/573245750952?text=Hola, quiero reservar una cita en La Suite Barber Studio.` |
| Nequi | Abre la hoja "PAGAR CON NEQUI" con `3245750952`; "Copiar número" copia `3245750952` y muestra "Número copiado"; Escape la cierra. El logo se ve junto a "Nequi". |
| Ubicación | `href` = enlace facilitado, `target=_blank`. El enlace corto **lleva correctamente a Google Maps**, pero abre una vista de Street View cuyo lugar se llama **"Terpel"** (aprox. 9.2532, -74.7687), no una ficha de "La Suite Barber Studio". |
| Consola | Sin errores en la página (4 resoluciones, puppeteer) |

No se probó en un teléfono real (apertura de las apps de WhatsApp y Nequi).

### J.3 Dudas para el cliente (no se cambió nada por iniciativa propia)
1. ~~Número de Nequi~~: **resuelto**. El cliente decidió mostrarlo sin el 57 (`3245750952`); comprobado en la hoja de pago y al copiar. WhatsApp sigue usando `573245750952`, porque wa.me necesita el código de país.
2. **Maps**: confirmar que la vista "Terpel" es la ubicación correcta (por ejemplo, si la barbería está junto a esa estación) o facilitar el enlace de la ficha del negocio.

### J.4 Fotografía original del barbero
- Origen: `tools/barbero-original.png` (581×594, fondo de estudio degradado azul→magenta→naranja, marco oscuro de captura).
- Script: `tools/process-barber.mjs` (sustituye a `extract-barber.mjs` en `npm run images`). Solo procesado fotográfico clásico, **sin IA generativa y sin tocar rasgos**:
  1. detección y eliminación del marco;
  2. modelo del fondo con un polinomio 2D por canal (ajuste iterativo) → alfa según la distancia al fondo, con rampa suave; se conserva la región conectada a la persona, sin agujeros;
  3. borde sin halo: el color del borde se toma del interior y se eliminan las motas de compresión del borde de la camisa;
  4. etalonaje: se neutraliza el reflejo azul/magenta del estudio en piel y camisa, temperatura algo más cálida, curva de contraste con negros profundos y luces contenidas (techo 0,94);
  5. luz ambiental amarilla muy sutil en el borde interior de la silueta (más intensa arriba) y sombra de volumen hacia abajo; el contorno luminoso exterior y el halo siguen siendo los del CSS ya aprobado;
  6. mismo encuadre que el recorte anterior (cabeza en la misma posición; lienzo 724×768, ampliación ×2,08 con Lanczos + enfoque leve).
- Salidas: `assets/img/barbero-{360,540,724}.{avif,webp}`, **más ligeras que antes** (AVIF 7,4 / 11,8 / 16,6 KB frente a 10,5 / 17,2 / 22,1 KB). Mismas dimensiones → `index.html` y `css/styles.css` **sin cambios** (HERO intacto).
- Capturas (puppeteer + Chrome, tras la animación de entrada): `tools/capturas/hero-{antes,despues}-{movil-390x844,movil-360x740,escritorio-1440x900,escritorio-1920x1080}.png`.
- Limitación: la foto facilitada tiene una resolución modesta; en pantallas de alta densidad se nota algo de suavidad (igual que con el recorte anterior).
- Nota técnica: Chrome headless sin puppeteer no baja de ~500 px de ancho y el panel integrado no ejecuta las animaciones en segundo plano; para capturas móviles, usar puppeteer con `isMobile`.

---

## K. ITERACIÓN 2026-12-12 (sesión 2, parte 2): RESPONSIVE PARA PC

Pedido del cliente: "mejora el responsive para pc". El diseño aprobado no cambia: misma composición, colores, tipografías y animaciones. Solo se ajustan tamaños y espaciados en ≥ 1024 px. Móvil y tablet quedan intactos (comprobado: 390×844 y 360×740 iguales que antes).

### K.1 Problemas encontrados (capturas en `tools/capturas/pc-antes/`)
| Problema | Dónde |
|---|---|
| El HERO era más alto que la pantalla: en 1366×768 las tarjetas de precio quedaban cortadas y el contacto bajo el pliegue | 1280×720 (811 px), 1366×768 (837), 1440×900 (938), 1536×864 (969) |
| Rejilla de costuras visible en el fondo (la textura `bg-grunge.webp` no era repetible) | Todas las resoluciones de PC; muy visible en 2560 |
| Con la barra fija (al hacer scroll) el lema "ESTILO · CUIDADO · CONFIANZA" seguía visible y se salía por debajo de la barra. Causa: la animación de entrada con `fill-mode: both` anulaba `opacity: 0` | Todas |
| Al pulsar "Servicios" en el menú, la barra fija tapaba la etiqueta "SERVICIOS / 01" | Todas |
| En pantallas grandes la composición se quedaba en 1360 px y dejaba un tercio de la pantalla vacío | 2560×1440, 3840×2160 |

### K.2 Cambios
- `css/styles.css` (solo bloques ≥ 1024 px y nuevos bloques ≥ 2200 px):
  - El titular se limita también por el alto de pantalla: `--hl: clamp(3.1rem, min(7.4vw, 10.6·vh), 7.4rem)` y las 4 líneas en proporción fija (las mismas que antes).
  - Margen superior y separaciones verticales algo menores; barbero limitado a `66vh` de ancho. En pantallas de ≤ 820 px de alto, las tarjetas del HERO son más compactas y suben un poco (siguen sobre el pecho del barbero).
  - El indicador de scroll ya no ocupa una fila: va superpuesto abajo a la izquierda.
  - Lema de la barra fija: `animation: none` + `visibility: hidden` al hacer scroll.
  - `scroll-margin-top` en las secciones con ancla.
  - Pantallas grandes: la composición completa se escala con `zoom` (`--z` = 1,25 / 1,45 / 1,7 / 2,05 desde 2200×1200, 2500×1380, 3000×1650 y 3600×1950). Las medidas en `vh` del HERO pasan por `--vh` (= `1vh / --z`) para no escalarse dos veces. En navegadores sin `zoom` se ve el diseño de 1920 centrado (igual que antes).
- `tools/make-seamless.mjs` (nuevo, añadido a `npm run images`): convierte `assets/img/bg-grunge.webp` en textura sin costuras (desplazamiento + fundido que conserva el contraste). El original queda en `tools/bg-grunge-source.webp`. Esto también mejora móvil y tablet.

### K.3 Verificación (puppeteer + Chrome 159, tras la animación de entrada)
| Viewport | Alto HERO (antes → ahora) | Tarjetas y contacto visibles sin scroll | Scroll horizontal |
|---|---|---|---|
| 1024×768 | 768 → 768 | Sí | No |
| 1280×720 | 811 → **720** | Sí (antes no) | No |
| 1280×800 | — → 800 | Sí | No |
| 1366×768 | 837 → **768** | Sí (antes no) | No |
| 1440×900 | 938 → **900** | Sí | No |
| 1536×864 | 969 → **864** | Sí | No |
| 1600×900 | — → 900 | Sí | No |
| 1920×1080 | 1080 → 1080 | Sí | No |
| 2560×1440 | 1440 → 1440 (composición ×1,45) | Sí | No |
| 3840×2160 | — → 2160 (composición ×2,05) | Sí | No |

- Menú → Servicios: la etiqueta "SERVICIOS / 01" queda 16 px por debajo de la barra (en 2560 y 4K también) y el lema queda oculto.
- Sin errores de consola. Capturas finales en `tools/capturas/pc-despues/` (`*-hero.png`, `*-svc.png`).
- **No verificado**: Safari y Firefox (el `zoom` de pantallas grandes necesita Firefox ≥ 126); Lighthouse no se volvió a pasar en esta iteración.
- Fuera del alcance de "PC": entre 600 y 1023 px (tablet) el HERO sigue siendo más alto que la pantalla, como antes.

---

## L. ITERACIÓN 2026-12-12 (sesión 2, parte 3): SISTEMA DE AGENDAMIENTO — FASE 1 (DEMO)

**Estado: pendiente de aprobación visual del cliente.** Funciona solo con **datos de demostración**. No se guarda ninguna cita real, no hay Supabase, no se envía nada por WhatsApp, no hay claves ni conexiones ficticias. No se añadió ninguna dependencia.

### L.1 Qué se añadió (y qué NO se tocó)
- Nueva sección `<section class="agenda" id="agenda" data-agenda>` en `index.html`, **después de `#servicios`** y antes de `</main>`.
- Bloque CSS **"AGENDA — sistema de reservas"** al final de `css/styles.css`. Fuera de ese bloque solo cambió una línea: `.agenda > .container` se añadió a la regla de `zoom` de pantallas muy grandes (≥2200 px), igual que el resto de secciones.
- `js/main.js`: se registra `initAgenda()` en el array de `teardown`.
- **Sin cambios**: el HERO, la navbar, el logo, el catálogo de servicios, los botones `[data-book]` de WhatsApp y `js/booking.js`. Los botones "Reservar cita" existentes siguen abriendo WhatsApp. Enlazarlos a `#agenda` o añadir "Reservar" a la navbar **requiere autorización**.

### L.2 Estructura de archivos (`js/agenda/`)
| Capa | Archivo | Responsabilidad |
|---|---|---|
| Reglas | `config.js` | `AGENDA_RULES`: bloque de 60 min, 1 reserva por bloque, ventana de 45 días (DEMO), margen mínimo de 60 min (DEMO), `DATA_SOURCE: 'demo'` |
| Catálogo | `services.js` | Los 4 servicios exactos (mismos nombres que `data-service` del catálogo) |
| Datos demo | `demo-data.js` | Horario semanal de prueba y ocupación simulada determinista |
| Calendario | `calendar.js` | Fechas ISO locales, meses con lunes como primer día, estados de día, formatos `es-CO` |
| Horarios | `slots.js` | Bloques de 1 hora y estados disponible / ocupado / no disponible |
| Validación | `validation.js` | Nombre, celular colombiano, validación por paso, mensajes en español |
| Estado | `store.js` | Estado único con suscriptores; borrador en `sessionStorage` (solo servicio/fecha/hora, **nunca** nombre ni teléfono) |
| Acceso a datos | `data/repository.js` | **Único punto** que usa la interfaz: `isDayOpen`, `getBookedSlots`, `getAvailability`, `createBooking`, `getBooking` |
| | `data/demo-adapter.js` | Implementación de prueba (sesión del navegador, latencia simulada de 260 ms) |
| | `data/supabase-adapter.js` | **Plantilla vacía**: sin cliente, sin URL, sin claves. Cada función lanza "Supabase no está configurado todavía". Contiene el esquema SQL propuesto en comentarios |
| Interfaz | `ui/progress.js`, `ui/service-picker.js`, `ui/calendar-view.js`, `ui/slot-grid.js`, `ui/client-form.js`, `ui/summary.js`, `ui/icons.js`, `ui/dom.js` | Componentes visuales, uno por paso |
| Controlador | `agenda.js` | `initAgenda()`: conecta estado, componentes, transiciones y repositorio; devuelve su función de limpieza |

### L.3 Flujo
1. **Servicio**: tarjetas-radio con icono, duración y precio; la elegida se pinta en amarillo. Si el cliente ya eligió un servicio en el catálogo (evento `service:select` o `sessionStorage['la-suite:servicio']`), aparece preseleccionado sin cambiar de paso.
2. **Fecha**: calendario propio (no el nativo), navegación entre meses limitada a la ventana de reserva, lunes primero. Estados: disponible, elegido (amarillo, girado), hoy (subrayado amarillo), no disponible (rayado), pasado o fuera de rango (atenuado). Teclado: flechas, Inicio/Fin, RePág/AvPág.
3. **Hora**: rejilla de bloques de 1 hora con esqueleto de carga. Estados: Disponible, Elegida (amarillo), Ocupado (rayado y tachado, deshabilitado), No disponible (ya pasó o no respeta el margen mínimo; deshabilitado). Si la hora elegida deja de estar libre, se descarta con un aviso.
4. **Tus datos**: nombre completo y WhatsApp con prefijo +57. Validación al salir del campo y en vivo después del primer error; errores enlazados con `aria-describedby`; foco al primer error. El servicio, la fecha y la hora elegidos siguen visibles en las fichas superiores (móvil y tablet) o en el resumen lateral (escritorio).
5. **Confirmar**: ticket de papel rasgado con sello DEMO: servicio, duración, fecha, hora (inicio–fin del bloque), nombre, WhatsApp y precio. Enlaces "Cambiar servicio / fecha / hora / Editar datos". Botón **"Confirmar (demo)"**.
6. **Pantalla final**: círculo amarillo con check dibujado y rayos animados, "Simulación completada · ¡Todo listo, {nombre}!", aviso visible de que **no se reservó nada real**, ticket con código `DEMO-XXXX` y botón "Hacer otra reserva de prueba".

Además: indicador de progreso de 5 pasos (los ya alcanzados se pueden pulsar para volver), barra fija inferior Atrás / Continuar en móvil, transiciones entre pasos con Web Animations API, foco al título de cada paso y respeto de `prefers-reduced-motion`.

### L.4 Reglas de disponibilidad (en código)
- Cada reserva ocupa **un bloque de 1 hora**, sea cual sea la duración del servicio (`SLOT_MINUTES = 60`).
- **Una reserva por bloque** (`MAX_BOOKINGS_PER_SLOT = 1`). `createBooking` vuelve a consultar la disponibilidad justo antes de insertar y el adaptador rechaza duplicados con `SLOT_TAKEN`; la interfaz entonces vuelve al paso 3 con el mensaje "Esa hora acaba de ocuparse".
- Solo cuentan como ocupadas las reservas `pending` o `confirmed`.
- No se puede reservar en el pasado ni con menos de `MIN_LEAD_MINUTES` de antelación, ni más allá de `BOOKING_WINDOW_DAYS`.
- **Garantía real contra reservas simultáneas: pendiente para la base de datos** (índice único parcial `bookings_one_per_slot (date, slot_start) where status in ('pending','confirmed')`, propuesto en `supabase-adapter.js`). La comprobación en el navegador no basta por sí sola.

### L.5 Datos de demostración (todo marcado como DEMO)
- Horario de prueba: lunes a sábado, bloques de 8:00 a. m. a 5:00 p. m. (último bloque 5:00–6:00 p. m.); domingo sin atención solo para enseñar el estado "no disponible". **No es el horario real de La Suite.**
- Ocupación simulada: de 2 a 4 bloques por día, calculados a partir de la fecha (la misma fecha muestra siempre lo mismo).
- Reservas de prueba: se guardan solo en `sessionStorage['la-suite:agenda-demo-reservas']` (se borran al cerrar la pestaña) y marcan su bloque como Ocupado durante la sesión.
- Avisos visibles: franja "DEMO" encima del sistema, nota bajo los horarios, sello DEMO en el ticket y aviso en la pantalla final.
- Ventana de 45 días y margen de 60 min: valores de prueba, a confirmar con el cliente.

### L.6 Funciones preparadas para Supabase (siguiente fase, NO hechas)
| Función del repositorio | Qué hará con Supabase |
|---|---|
| `isDayOpen(fecha)` / `getDaySchedule` | Leer `business_hours` + `closures` (hoy síncrono; con Supabase convendrá precargar el horario del mes) |
| `getBookedSlots(fecha)` | Leer horas ocupadas mediante una **vista o RPC que no exponga datos personales** |
| `getAvailability(fecha)` | Igual que ahora: combina horario + ocupadas + reglas en `slots.js` |
| `createBooking(datos)` | Insertar en `bookings` con estado `pending`; si el índice único falla, devolver `SLOT_TAKEN` |
| `getBooking(id)` | Consultar una reserva (con políticas RLS) |
Cambiar de demo a Supabase = implementar `data/supabase-adapter.js` y añadirlo en `ADAPTERS` de `repository.js`; la interfaz no cambia.

### L.7 Pruebas realizadas (puppeteer-core + Chrome 159, servidor local 4322)
- **Lógica pura (Node)**: rango de 45 días, primer día del mes en lunes, estados pasado/hoy/cerrado/fuera de rango, formato de horas, margen mínimo, validación de nombre y teléfono, normalización de +57, ocupación determinista, reserva demo, duplicado rechazado (`SLOT_TAKEN`), hora ocupada rechazada, datos inválidos (`INVALID`) y consulta por código: **todo correcto**.
- **Recorrido completo en el navegador**, 24 comprobaciones en cada tamaño: aviso al continuar sin servicio; selección; domingo demo no seleccionable; meses pasados bloqueados; cambio de mes; 10 bloques con ocupados deshabilitados; aviso sin hora; errores con campos vacíos y con datos incorrectos; foco al primer error; teléfono "+57 300 123 4567" normalizado a "300 123 4567"; resumen con todos los datos; "Cambiar hora" desde el resumen; salto con la barra de progreso; pantalla final con código DEMO; el borrador no guarda datos personales; reinicio; **la hora reservada aparece Ocupada** al volver a ese día; navegación con flechas en el calendario.
- **Tamaños**: 320×640, 360×740, 375×667, 390×844, 430×932, 768×1024, 1024×768 y 1366×768 → **24/24 comprobaciones correctas en los 8 tamaños**, sin desbordamiento horizontal. También probado: `prefers-reduced-motion` (cambio de paso inmediato con foco en el título) y preselección del servicio elegido en el catálogo.
- **Consola**: 0 errores, 0 avisos, 0 peticiones fallidas en todos los tamaños.
- **Errores encontrados y corregidos durante las pruebas**:
  - Un cambio de paso podía quedarse en el anterior si el navegador no terminaba la animación de salida (ahora hay un respaldo a los 200 ms).
  - El atributo de paso del contenedor coincidía con el selector de pasos (se renombró a `data-bk-step`).
  - Tras una reserva de prueba, el mismo día mostraba la ocupación anterior en caché.
  - En 320–390 px, el texto del botón principal se cortaba.
  - En 1024 px, las horas se partían en dos líneas.
  - El resumen de "Tu selección" del paso 4 duplicaba las fichas superiores (se quitó).
- Capturas: `tools/capturas/agenda/` (por tamaño y por paso).
- **No verificado**: Safari/iOS, Firefox, dispositivos reales, lector de pantalla real (solo se revisaron atributos ARIA) y Lighthouse con la nueva sección.

### L.8 Pendiente para la siguiente fase (requiere aprobación)
1. **Aprobación visual** de este sistema por parte del cliente.
2. Horario real, días de cierre, ventana de reserva y margen mínimo (los actuales son de prueba).
3. Decidir si los botones "Reservar cita" del HERO y del catálogo pasan a llevar a `#agenda` y si la navbar tiene un enlace "Reservar".
4. Supabase: crear el proyecto, las tablas, el índice único, RLS y la vista/RPC de ocupación sin datos personales; implementar `supabase-adapter.js`.
5. Confirmación de citas (por ejemplo aviso por WhatsApp al barbero) y política de cancelación: **no implementado**, por decidir.
6. Aviso de tratamiento de datos personales (Ley 1581 de 2012 en Colombia) antes de guardar nombres y teléfonos reales.

---

## M. ITERACIÓN 2026-12-12 (sesión 2, parte 4): HORARIO 9–19, SUPABASE REAL, IMAGEN DE RESERVA, WHATSAPP, MENÚ ACTIVO Y UBICACIÓN

### M.1 Horario de reservas
- Bloques de 1 hora: **9:00, 10:00, … 19:00 → 11 bloques**. El último empieza a las 7:00 p. m. y termina a las 8:00 p. m.; **nunca se ofrece 8:00 p. m. como inicio**.
- Constante única en `js/agenda/config.js` → `DEFAULT_HOURS`. En la base de datos: tabla `business_hours` (09:00–19:00).
- ✔ **Confirmado por el cliente (2026-12-12): se atiende los 7 días**, incluido el domingo, con el mismo horario. Para cerrar un día en el futuro: eliminar su fila de `business_hours`; la web lo lee al cargar.
- Texto visible: «Horario de reservas: 9:00 a. m. – 8:00 p. m. El último turno empieza a las 7:00 p. m.».

### M.2 Supabase (inspección y conexión)
- Al inspeccionar **no existía ningún proyecto ni credencial** en la cuenta conectada ni en el código. Se preguntó y el cliente eligió **crear un proyecto nuevo**.
- Proyecto `la-suite-barber` (ref `myharjntizgsjzypsgwa`, región São Paulo `sa-east-1`, plan gratuito, organización "Barber Giovanni").
- En el cliente solo está la **clave publicable** (`sb_publishable_…`, pública por diseño) en `js/agenda/config.js` → `SUPABASE`. **Nunca** se usa la clave secreta / `service_role` en la web.
- Sin dependencias: se llama a la API REST con `fetch` (`js/agenda/data/supabase-adapter.js`), con tiempo límite de 12 s.
- Modo demo forzado para pruebas: `?agenda=demo` (no toca la base de datos).

**Esquema (migración `agenda_inicial`, 3 tablas, ninguna innecesaria)**
| Tabla | Contenido |
|---|---|
| `services` | Los 4 servicios aprobados con sus precios y duraciones exactas (sin cambios) |
| `business_hours` | Día de la semana 0–6, primer y último bloque |
| `bookings` | Código `LS-XXXXX`, servicio, precio, fecha, hora (minuto 0), nombre, teléfono, estado `pending/confirmed/cancelled`, fecha de creación |

**Protección contra duplicados en la base de datos**: índice único parcial `bookings_one_per_slot (date, slot_start) where status in ('pending','confirmed')`. Dos clientes que reservan el mismo bloque a la vez → solo uno entra.

**Seguridad (RLS)**
- RLS activado en las 3 tablas. `services` y `business_hours`: solo lectura pública.
- `bookings`: **sin acceso directo** para `anon`/`authenticated` (ni leer ni insertar). Solo se usa a través de dos funciones:
  - `get_booked_slots(fecha)` → devuelve **solo horas ocupadas** ("19:00"), sin nombres ni teléfonos.
  - `create_booking(servicio, fecha, hora, nombre, teléfono)` → valida en el servidor (zona `America/Bogota`): servicio activo, nombre, teléfono colombiano (quita el 57), fecha entre hoy y +45 días, hora dentro del horario y en punto, que el bloque no haya empezado, **máximo 2 reservas activas por teléfono**. Respuestas: `ok`, `SLOT_TAKEN`, `SLOT_PAST`, `LIMIT`, `INVALID` (+ campo).
- Avisos del asesor de seguridad de Supabase, revisados:
  - INFO "RLS sin políticas en bookings": **intencionado** (todo pasa por las funciones).
  - WARN "anon puede ejecutar funciones SECURITY DEFINER": **intencionado**; son la única interfaz pública y no devuelven datos personales.

**Pruebas reales contra la base de datos** (clave publicable, como un visitante):
- Leer o insertar directamente en `bookings` → rechazado (42501). ✔
- Reserva válida → ok. Mismo bloque otra vez → `SLOT_TAKEN`. ✔
- 20:00 y 08:00 → `INVALID`. 19:00 → ok. Fecha pasada, teléfono incorrecto, servicio falso → `INVALID`. Tercera reserva del mismo teléfono → `LIMIT`. ✔
- **6 peticiones simultáneas al mismo bloque → exactamente 1 ok y 5 `SLOT_TAKEN`.** ✔
- Recorrido completo en la web (390×844, modo real): 11 bloques leídos de Supabase → reserva `LS-XTKAJ` creada → al consultar de nuevo ese día, las 7:00 p. m. aparecen **Ocupadas** y un segundo intento devuelve `SLOT_TAKEN`. ✔
- Todas las reservas de prueba se **borraron** después (la tabla queda vacía).

### M.3 Imagen de la reserva (`js/agenda/ui/booking-card.js`)
- Se genera en el navegador (canvas) **con los datos reales** devueltos por la reserva: **solo NOMBRE, SERVICIO, FECHA y HORA**. Sin teléfono, precio, duración, dirección ni textos largos.
- Vertical 1080×1350 (4:5), JPEG (~220 KB). Fondo negro con textura urbana, brillo amarillo, marco con esquinas cortadas, logo original (clonado del SVG de la página), «TU RESERVA» sobre pincelada amarilla, tijeras y peine, franja tipo poste al pie.
- Textos largos: la letra se reduce y, si hace falta, pasa a 2 líneas; nunca se corta (probado con «María José Rodríguez de las Mercedes Villalobos»).
- Nombre del archivo: `reserva-la-suite-AAAA-MM-DD-HHMM.jpg`. Muestra: `tools/capturas/reserva-imagen/`.

### M.4 Compartir por WhatsApp (`js/agenda/ui/share.js`)
- Pantalla final: vista previa de la imagen + botón grande **«COMPARTIR RESERVA POR WHATSAPP»** + «Descargar imagen» + «Abrir WhatsApp».
- Mensaje: «Hola, quiero confirmar mi reserva en LA SUITE BARBER STUDIO».
- Si el navegador permite compartir archivos (Web Share API nivel 2, normalmente móviles): se abre el menú de compartir del sistema con **la imagen + el mensaje**; el cliente elige WhatsApp.
- Si no (PC y navegadores sin soporte): se **descarga** la imagen y se abre `wa.me/573245750952` con el mensaje; un aviso le pide **adjuntar la imagen descargada**. No se afirma que se adjuntó sola.
- Probado (Chrome headless): ruta Web Share (archivo `image/jpeg` real + texto), ruta alternativa (descarga del .jpg + ventana a `api.whatsapp.com/send/?phone=573245750952&text=…`). **No probado** en WhatsApp de un teléfono real.

### M.5 Menú: sección activa al hacer scroll (`js/navbar.js`)
- **Causa real**: no existía ninguna lógica que lo actualizara; «Inicio» tenía `aria-current="page"` fijo en el HTML.
- Solución: `IntersectionObserver` con una franja fina en el 40 % superior de la pantalla (sin escuchar `scroll`); gana la última sección que cruza la franja; un segundo observador marca la última sección al llegar al final de la página. Al hacer clic se marca el destino y se ignora el observador hasta `scrollend` (o 1,5 s). Siempre hay **un solo** enlace activo. Se añadieron **Reservas** (`#agenda`) y **Ubicación** (`#ubicacion`) al menú.
- Probado en 390×844 (móvil, con el menú hamburguesa), 1024×700 y 1366×768: scroll hacia abajo y hacia arriba por las 5 secciones, final de página y 4 clics con desplazamiento suave → **14/14 correctas en cada tamaño**, nunca 2 activos a la vez, 0 errores. En 1024 px los 5 enlaces caben sin solaparse.

### M.6 Sección UBICACIÓN (`#ubicacion`, antes del pie)
- Ilustración original en **SVG por capas** (sin fotos ni librerías): cielo nocturno con luna, ciudad lejana, edificios laterales con andamio y grafiti amarillo, farola con cono de luz, **fachada de ladrillo de La Suite** con letrero (letras del logotipo original + «BARBER STUDIO»), toldo amarillo/negro, escaparate con espejo de bombillas, **silla de barbero**, repisa de productos, tijeras, puerta, **poste de barbería** y acera con reflejos.
- Llegada (≈2,2 s, **una sola vez** al entrar, `js/location.js`): barras de cine que se abren + trazo amarillo de máquina → ciudad y edificios entran con profundidad → fachada → toldo se despliega → **las luces se encienden con parpadeo** (escaparate, ventanas, letrero, farola) → aparece el poste y **empiezan a moverse solo sus franjas** (el cilindro no gira) → pinceladas amarillas y destellos → «ENCUÉNTRANOS» con revelado por máscara sobre pincelada → tarjeta de ubicación con el botón **«Abrir en Google Maps»** (`SITE_CONFIG.MAPS_URL`).
- Rendimiento: solo `transform`, `opacity`, `clip-path` y `stroke-dashoffset`; las animaciones continuas (franjas, destellos) se pausan fuera de pantalla.
- `prefers-reduced-motion`: la escena aparece completa y quieta (luces encendidas, sin barras ni parpadeos).
- **No se inventó dirección ni horario de atención**; la tarjeta solo invita a abrir la ruta en Maps.
- Probado en 320, 390, 768, 1024 y 1366 px: sin desbordamiento horizontal, 0 errores de consola. Capturas: `tools/capturas/ubicacion/`.

### M.7 Archivos tocados
- Nuevos: `js/agenda/ui/booking-card.js`, `js/agenda/ui/share.js`, `js/location.js`, `js/agenda/data/supabase-adapter.js` (reescrito).
- Modificados: `js/agenda/config.js`, `js/agenda/agenda.js`, `js/agenda/demo-data.js`, `js/agenda/data/repository.js`, `js/agenda/data/demo-adapter.js`, `js/agenda/ui/summary.js`, `js/agenda/ui/slot-grid.js`, `js/navbar.js`, `js/main.js`, `index.html` (menú, pantalla final de la agenda, sección Ubicación), `css/styles.css` (bloques nuevos al final + regla del enlace activo).
- **No se tocaron**: HERO, servicios, novedades, logo, precios ni servicios.

### M.8 Pendientes (requieren decisión del cliente)
1. ~~Domingos~~ → confirmado: abierto los 7 días. Falta decidir **festivos/cierres puntuales** (requeriría una tabla `closures`).
2. Ventana de reserva (45 días) y margen mínimo (hoy 0 min: se puede reservar un bloque que aún no ha empezado) → provisionales.
3. **Aviso al barbero y gestión de reservas**: hoy las reservas solo se ven en el panel de Supabase (Table Editor → `bookings`). No hay panel de administración ni confirmación/cancelación desde la web.
4. **Aviso de tratamiento de datos** (Ley 1581 de 2012) antes de publicar, porque ya se guardan nombres y teléfonos reales.
5. Confirmar el enlace de Google Maps (sigue abriendo una vista etiquetada "Terpel").
6. Pruebas en teléfonos reales (Android/iPhone) del menú de compartir y de WhatsApp.
7. El proyecto gratuito de Supabase se **pausa tras 7 días sin actividad**; si se pausa, la agenda muestra «No pudimos cargar los horarios…» con botón de reintentar.

---

## N. FASE FINAL (2026-12-12): PANEL ADMINISTRATIVO + ANTI-SPAM + GITHUB

### N.1 Repositorio
- Antes de esta fase la carpeta **no era un repositorio Git** (sin remoto, sin `.gitignore`) y `gh` no está instalado.
- Se creó `.gitignore` (excluye `node_modules/`, `.env*`, claves, `.claude/` y `tools/capturas/`) y `.env.example` (solo nombres y valores de ejemplo).
- Revisión de secretos: en el código solo está la clave **publicable** de Supabase (pública por diseño). No hay `service_role`, `sb_secret_`, tokens ni contraseñas.
- Repositorio remoto y commit publicado: ver N.10.

### N.2 Arquitectura
```
Web pública (estática)                       Panel /admin (estático, noindex, sin enlaces públicos)
  └─ paso 5: Turnstile → token                  └─ login Supabase Auth (correo + contraseña)
        │                                              │ token del usuario (JWT)
        ▼                                              ▼
Edge Function create-booking               REST /rest/v1 + RPC (RLS + is_admin())
  · verifica CAPTCHA en servidor             · bookings, booking_events: SELECT solo admins
  · IP real (cf-connecting-ip)               · admin_stats(), admin_set_status(): comprueban admin
  · llama create_booking_secure (service_role)
        ▼
Postgres: límites + validación + bloqueo atómico + índice único + historial
```
Archivos: `admin/index.html`, `admin/admin.css`, `admin/js/api.js` (auth y REST sin dependencias), `admin/js/app.js` (interfaz), `js/agenda/ui/captcha.js`, `supabase/functions/create-booking/index.ts`, `supabase/migrations/20261212200000_panel_admin_antispam.sql`.

### N.3 Autenticación y permisos
- Supabase Auth con correo y contraseña. **No hay registro de administradores en la web.**
- Un usuario solo es administrador si su id está en `public.admins`. Ni un visitante ni un usuario autenticado pueden insertarse ahí (sin permisos de escritura).
- Todas las comprobaciones están **en la base de datos**: si alguien abre `/admin` y manipula el JavaScript, igualmente no puede leer ni cambiar nada.
- La clave secreta solo existe dentro de la Edge Function (variable de entorno de Supabase).

### N.4 Cambios en Supabase (migración `panel_admin_antispam`)
| Objeto | Qué es |
|---|---|
| `bookings` (+ columnas) | `expires_at`, `phone_verified_at`, `ip_hash`, `cancel_reason`, `updated_at`; estados nuevos |
| `bookings_one_per_slot` | índice único (fecha, hora) para `pending, confirmed, completed, no_show` → **cancelada y vencida liberan el bloque** |
| `public.admins` | administradores autorizados |
| `public.booking_events` | historial: acción, estado anterior/nuevo, quién (id y correo), nota, fecha |
| `private.settings` | ajustes (fuera de la API pública): caducidad, límites, clave secreta del CAPTCHA, sal de IP |
| `private.booking_attempts` | intentos de reserva por IP (cifrada con hash + sal) y teléfono; se borran a los 30 días |
| `create_booking_secure()` | única forma de crear reservas; solo la ejecuta `service_role` (la Edge Function) |
| `get_booked_slots()` | pública: horas ocupadas, sin datos personales; ignora pendientes vencidas |
| `admin_set_status()`, `admin_stats()`, `is_admin()` | panel; comprueban administrador en el servidor |
| `pg_cron` | cada minuto marca como vencidas las pendientes caducadas; a diario limpia intentos viejos |
| **Eliminado** | `create_booking()` (permitía reservar sin CAPTCHA con la clave pública) |

### N.5 RLS y permisos
- `bookings`, `booking_events`: anónimos sin ningún permiso; autenticados solo `SELECT` y solo si `is_admin()`. Nadie puede `UPDATE/DELETE` directamente (ni el administrador): los cambios pasan por `admin_set_status()`, que deja historial. **Las reservas no se borran.**
- `admins`: cada usuario solo ve su propia fila; nadie puede escribir.
- `services`, `business_hours`: solo lectura pública (sin cambios).

### N.6 Estados de reserva
| Estado | Significado | Ocupa el bloque |
|---|---|---|
| `pending` | creada desde la web, **pendiente de confirmación**; vence a la hora | sí, hasta vencer |
| `confirmed` | confirmada por el barbero | sí |
| `completed` | atendida (solo cuando la cita ya empezó) | sí |
| `no_show` | el cliente no asistió (solo cuando ya empezó) | sí |
| `cancelled` | cancelada por el barbero (pide confirmación) | **no** |
| `expired` | pendiente que no se confirmó a tiempo | **no** |

Cambiar la caducidad (ejemplo 30 min): `update private.settings set pending_ttl_minutes = 30;` (SQL Editor de Supabase).
⚠️ Desde 2026-12-12 el plazo es de **60 minutos**: el barbero debe confirmar dentro de esa hora o la reserva vence y el horario se libera. Las reservas `LS-ZWCD8` y `LS-J29XQ` (pruebas del cliente, hechas antes de este cambio) no tienen caducidad: cancelarlas desde el panel.

### N.7 Anti-spam
1. **CAPTCHA (Cloudflare Turnstile)**: token verificado en el servidor (Edge Function → `siteverify`). ⚠️ **Ahora está con las claves OFICIALES DE PRUEBA** (dejan pasar a cualquiera; el widget muestra "Solo para pruebas" y el panel muestra un aviso). Para activarlo de verdad:
   1. dash.cloudflare.com → Turnstile → *Add widget* con el dominio donde se publique la web.
   2. Poner la *Site Key* en `js/agenda/config.js` → `CAPTCHA.SITE_KEY`.
   3. En Supabase → SQL Editor: `update private.settings set captcha_secret = 'LA_SECRET_KEY';`
2. **Límites en la base de datos** (modificables en `private.settings`):
   - por IP: 6 intentos cada 10 min y 20 al día;
   - por teléfono: 5 intentos por hora y **2 reservas activas**;
   - por IP: **3 reservas activas**.
   La IP se toma de `cf-connecting-ip` (comprobado: Cloudflare impide falsificarla y sobrescribe `X-Forwarded-For`) y se guarda solo como hash con sal.
3. **Verificación del teléfono (OTP)**: **NO implementada; ningún número figura como verificado.** Preparado: columna `phone_verified_at` y ajuste `require_phone_verification` (false). Opciones:
   - Supabase Auth por teléfono: requiere un proveedor SMS de pago (Twilio, MessageBird, Vonage o Textlocal) configurado en Authentication → Providers → Phone.
   - OTP por WhatsApp: requiere **Twilio Verify (canal WhatsApp)** o la API de WhatsApp Business (Meta) con plantilla de autenticación aprobada. Un enlace `wa.me` **no verifica** un número.

### N.8 Pruebas realizadas
- **API real con la clave pública** (como un visitante): reservar sin CAPTCHA → `CAPTCHA`; con token → ok; llamar a `create_booking_secure`, leer `bookings`/`booking_events`, leer el secreto, `admin_stats` → **todos rechazados (42501)**; la función vieja ya no existe.
- **Base de datos con usuarios simulados** (transacción revertida, sin cuentas reales):
  - usuario sin permiso: ve 0 reservas, 0 historial y 0 admins; no puede confirmar, editar, ni hacerse admin;
  - administrador: ve las reservas, confirma, marca atendida/no asistió (solo tras la hora), cancela; no puede editar ni borrar directamente; historial con su correo;
  - cancelar libera el bloque y se puede volver a reservar;
  - pendiente vencida: deja de ocupar, otra persona reserva encima y la vieja pasa a `expired` con evento;
  - límites: 3.ª reserva del mismo teléfono → `LIMIT`; 4.ª de la misma IP → `IP_LIMIT`; 7.º intento seguido → `RATE_LIMIT`; 20:00 y 08:00 → rechazadas; ninguna IP guardada en claro.
- **Concurrencia real** (8 peticiones simultáneas al mismo bloque contra la Edge Function): **1 sola reserva creada**; el resto rechazadas (límite por IP / bloque ocupado). En la fase anterior: 6 simultáneas → 1 ok y 5 `SLOT_TAKEN`.
- **Caducidad automática**: tarea `pg_cron` ejecutándose cada minuto (comprobado en `cron.job_run_details`).
- **Web pública** (390×844, modo real): sin completar el CAPTCHA no envía; con él crea la reserva y muestra «apartado por 10 minutos»; imagen y WhatsApp siguen funcionando; 0 errores de consola.
- **Interfaz del panel** con respuestas de Supabase **simuladas** (no se usaron contraseñas reales): sin sesión → acceso; credenciales malas → error; cuenta sin permiso → «Sin permiso»; administrador → estadísticas, filtros, búsqueda por nombre/teléfono, confirmar, cancelar con diálogo y motivo, historial, salir; 390, 1024 y 1366 px sin errores. La pasada final en 320/768 px se interrumpió por petición del cliente.
- **No probado**: inicio de sesión con una cuenta real de administrador (no existe todavía), CAPTCHA con claves reales, dispositivos reales.
- Reservas de prueba que quedan en la base (vencidas, se conservan por historial): `LS-HDCQ9`, `LS-8AS8L`, `LS-ULSMY`.

### N.9 Cómo administrar las citas
1. **Crear la cuenta del barbero** (una vez): Supabase → Authentication → Users → *Add user* → correo + contraseña (marcar *Auto Confirm*).
2. **Autorizarla** en SQL Editor: `insert into public.admins (user_id, email) select id, email from auth.users where email = 'CORREO';`
3. **Desactivar el registro público**: Authentication → Sign In / Providers → desactivar *Allow new users to sign up* (aunque alguien se registrara, no vería nada, pero así queda cerrado).
4. Entrar en `https://<dominio>/admin/`. Al llegar una reserva: revisar el WhatsApp del cliente y pulsar **Confirmar** antes de que venza. Después de la cita: **Atendida** o **No asistió**. Para anular: **Cancelar** (pide confirmación y libera el horario).
5. Quitar un administrador: `delete from public.admins where email = 'CORREO';`

### N.10 Publicación
- Pendiente de completar con el enlace del repositorio y el commit (ver abajo).

## O. AVISO DE DATOS (2026-12-12)
- `privacidad.html` (política Ley 1581, enlazada desde el pie y el formulario) y casilla de autorización obligatoria en el paso 4 de la agenda. La Edge Function rechaza reservas sin `consent: true`.
- La autorización no se guarda en una columna propia: se deduce de que la función la exige.
- El texto es una base: falta que el dueño confirme el nombre legal o NIT del responsable, un correo de contacto y el plazo de conservación.

## P. PANEL CON DISPONIBILIDAD (2026-12-12)
- Migración `20261212230000_bloqueos_disponibilidad.sql` (aplicada): tabla `blocks` (día completo u hora), `get_blocks`, `admin_set_availability`, `admin_delete_booking`; `get_booked_slots`, `create_booking_secure` (código `BLOCKED`) y `admin_stats` respetan los bloqueos.
- Panel `/admin`: pestañas Reservas y Disponibilidad, actualización cada 8 s, eliminar canceladas o vencidas.
- Bloquear no cancela reservas ya hechas: el panel avisa cuántas quedan.
- Administrador autorizado: la cuenta creada por el dueño en Supabase Auth.
- Probado: reglas en la base (transacción revertida), reserva real desde la web + confirmar/cancelar/eliminar (datos de prueba borrados), interfaz del panel con respuestas simuladas. No probado: inicio de sesión real (no se usó la contraseña).
- CAPTCHA: sigue con las claves de prueba de Cloudflare (`captcha_secret` 1x000…).
