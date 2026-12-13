# Diseño de Pliegue

## Arquitectura de información

Navegación inferior en móvil (barra lateral en escritorio): **Inicio · Atletas · Agenda · Cobros · Ajustes**.

| Pantalla | Contenido, en orden de prioridad |
|---|---|
| Inicio | Citas de hoy (hora grande, acceso directo a la ficha) · Ingresos del mes vs previstos · Pagos pendientes · Atletas sin medir en X semanas (con «Medir ahora») · Últimos progresos |
| Atletas | Buscador fijo arriba · Filtros plegables (estado, objetivo, pago, próxima cita, guardados en la URL) · Tarjeta de atleta con estado de pago · Botón flotante «Nuevo atleta» |
| Ficha | Cabecera con objetivo, estado de pago, alergias/lesiones destacadas, WhatsApp y editar · Pestañas: Resumen, Mediciones, Fotos, Comparativas, Plan y pagos, Citas, Notas · Botón «Medir» siempre visible |
| Medición | Pantalla completa sin navegación, en pasos: Fecha y método → Pliegues (solo plicómetro) → Composición → Perímetros → Revisar |
| Agenda | Día / Semana / Mes · Recordatorio WhatsApp por cita · Aviso de atletas sin medición con botón «Citar» |
| Cobros | Este mes (cobrado / pendiente / vencido) · Morosos por antigüedad · Ingresos 6 meses · CSV |
| Ajustes | Consulta y logo · Tema · Datos de un atleta (RGPD) · Copia de seguridad · Legal |

## Flujos principales

1. **Registrar una medición (< 2 min):** Inicio → cita o tarjeta «Medir ahora» → *Copiar la última medición como base* → solo se cambian los valores que varían (Intro salta al siguiente campo; el valor anterior aparece debajo de cada campo y como placeholder) → el % de grasa se calcula en vivo con la fórmula elegida → Revisar (cambios ya coloreados según el objetivo) → Guardar → se abre la pestaña Comparativas. El borrador se guarda en cada pulsación: si se cierra la app, se recupera.
2. **Ver la evolución (2 toques):** Atletas → atleta. El Resumen abre con las 4 métricas clave del objetivo y la gráfica de % de grasa; tocar una tarjeta cambia la gráfica.
3. **Comparar y compartir:** Ficha → Comparativas → elegir dos fechas → tabla con cambio absoluto y relativo → deslizador de fotos → Imagen para redes (cara difuminada por defecto) o Informe PDF.
4. **Cobrar:** Cobros → «Cobrado» en la fila (un toque) o «Recordar» (WhatsApp con mensaje prellenado).
5. **Alta rápida:** nombre, fecha de nacimiento, sexo, objetivo, deporte, teléfono y consentimiento. El resto, plegado en «Más datos».

## Sistema de diseño

**Idea:** una herramienta de consulta, no un panel de marketing. La única licencia expresiva son las cifras: grandes, en Manrope 800 con números tabulares; todo lo demás es tranquilo.

- **Color (tokens semánticos en `src/index.css`):** fondo crema `#F5F3E7`, superficie `#FFFDF7`, tinta grafito `#1A1A1A`, tinta secundaria `#5E5B4F` (6,1:1), acento azul `#2D5FFF` (relleno con texto blanco, 5:1) y `#2450E0` para texto azul; `#7FA0FF` solo en modo oscuro. Bordes decorativos `#D9D5C0`; bordes de campos `#8F8A70` (3,1:1, WCAG 1.4.11). Estados: bien `#1A6B43`, aviso `#8A4F00`, mal `#B42318`, todos ≥ 5:1 sobre su fondo tintado.
- **Modo oscuro:** pasos propios, no inversión automática (fondo `#1A1A1A`, superficie `#242422`, acento `#7FA0FF`).
- **Tipografía:** Manrope 300/500/600/800, escala 1,25 (12 · 14 · 16 · 20 · 25 · 31 · 39 px).
- **Espaciado:** escala de 4 px (la de Tailwind). **Radios con jerarquía:** 6 (chips), 10 (campos, botones), 16 (tarjetas), 24 (hojas). **Sombras:** dos niveles.
- **Componentes:** tarjeta de atleta, tarjeta de métrica con tendencia, campo numérico grande (teclado decimal, coma o punto, unidad, valor anterior, error), selector segmentado, etiqueta de estado de pago (icono + texto + color), gráfica de evolución (con vista de tabla), comparador de fotos (input range accesible), guía de encuadre, hojas inferiores (`<dialog>` nativo), avisos, estados vacíos con acción.
- **Datos:** unidades siempre visibles; fecha y cambio respecto a la anterior en cada métrica; mejora/empeora según el objetivo del atleta con flecha + signo + texto oculto para lector de pantalla, nunca solo color.
- **Movimiento:** solo como respuesta a una acción (hoja que sube, aviso al guardar, cambio de paso). `prefers-reduced-motion` desactiva animaciones y la de las gráficas.
