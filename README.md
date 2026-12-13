# Pliegue

Aplicación web (PWA) para un nutricionista deportivo: atletas, mediciones con pliegues ISAK y fórmulas de % de grasa, fotos comparables, comparativas antes/después con exportación a imagen y PDF, cobros y agenda.

> **Estado: demo.** Funciona entera en el navegador con 10 atletas ficticios guardados en IndexedDB. Supabase es opcional.

## Arrancar la demo

```bash
npm install
npm run dev
```

Abre http://localhost:5173 y pulsa **Entrar en la demo**. En Ajustes puedes restablecer los datos de ejemplo.

Otros comandos: `npm run build` (producción), `npm run preview` (servir la build), `npm test` (pruebas de fórmulas).

## Stack

React 19 + Vite + TypeScript, Tailwind CSS v4, React Router, Recharts, jsPDF, vite-plugin-pwa, Supabase (opcional).

## Estructura

```
src/
  data/       backend (demo IndexedDB / Supabase), almacén, datos de ejemplo
  lib/        tipos, métricas, fórmulas, selectores, formato, exportación
  components/ UI reutilizable: campo numérico, tarjeta de métrica, gráfica, comparador de fotos…
  pages/      Inicio, Atletas, Ficha (7 pestañas), Medición, Agenda, Cobros, Ajustes, Legal
supabase/migrations/  esquema SQL con Row Level Security
docs/diseno.md        arquitectura de información, flujos y sistema de diseño
```

## Conectar Supabase (opcional)

1. Crea un proyecto en supabase.com (región UE, p. ej. Frankfurt, por ser datos de salud).
2. **SQL Editor** → pega y ejecuta `supabase/migrations/0001_esquema.sql`. Crea las tablas, las políticas RLS (cada nutricionista solo ve sus filas) y el bucket privado `privado` para fotos.
3. **Authentication → Providers**: deja activo solo Email. Desactiva el registro público (**Allow new users to sign up**) y crea tu usuario desde **Authentication → Users → Add user**.
4. **Project Settings → API**: copia la *Project URL* y la *anon key* en un archivo `.env.local`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   La anon key es pública por diseño: la seguridad la ponen las políticas RLS.
5. Reinicia `npm run dev`. En la pantalla de acceso aparecerá el formulario de email y contraseña.
6. Copias de seguridad: los planes de pago de Supabase incluyen copias diarias. Además, Ajustes → *Descargar copia completa* exporta todo a JSON.

## Desplegar en Vercel

1. Sube el repositorio a GitHub.
2. En vercel.com → **Add New → Project** → importa el repositorio. Vercel detecta Vite (build `npm run build`, salida `dist`).
3. En **Environment Variables** añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (o nada, para publicar solo la demo).
4. Despliega. `vercel.json` ya incluye la reescritura para las rutas de la SPA y cabeceras de seguridad.
5. En Supabase → **Authentication → URL Configuration**, añade el dominio de Vercel.

## Privacidad (RGPD)

- Consentimiento escrito obligatorio con fecha (y documento firmado opcional) para dar de alta a un atleta; la base de datos lo exige (`consent_at not null`).
- Ajustes → *Datos de un atleta*: exportación (acceso/portabilidad) y borrado completo con fotos (supresión).
- Fotos en bucket privado, servidas con URL firmadas de 1 hora.
- Plantillas básicas de política de privacidad y aviso legal en `/legal/privacidad` y `/legal/aviso` (a revisar por un profesional).
