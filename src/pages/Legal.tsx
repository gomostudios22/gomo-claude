import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { useStore } from '../data/store'
import { PageHeader } from '../components/ui'

export default function Legal() {
  const { doc } = useParams()
  const p = useStore((s) => s.profile)
  const titular = p?.business_name || '[Nombre de la consulta]'
  const privacidad = doc !== 'aviso'
  return (
    <article className="max-w-[68ch] pb-10">
      <PageHeader title={privacidad ? 'Política de privacidad' : 'Aviso legal'} back={<Link to="/ajustes" aria-label="Volver" className="size-11 grid place-items-center rounded-md hover:bg-surface-2"><ArrowLeft /></Link>} />
      <p className="rounded-md bg-warn-bg text-warn font-semibold p-3 text-sm mb-5">Plantilla básica orientativa. Revísala con un profesional y completa los datos entre corchetes antes de usarla con atletas reales.</p>
      <div className="space-y-4 leading-relaxed [&_h2]:font-extrabold [&_h2]:text-lg [&_h2]:mt-6">
        {privacidad ? (
          <>
            <h2>Responsable del tratamiento</h2>
            <p>{titular}, con NIF [NIF], domicilio en [dirección] y correo de contacto [email].</p>
            <h2>Qué datos tratamos</h2>
            <p>Datos identificativos y de contacto, y datos de salud (composición corporal, medidas antropométricas, fotografías, lesiones, alergias e intolerancias). Los datos de salud son una categoría especial (art. 9 RGPD) y solo se tratan con tu consentimiento explícito, firmado por escrito.</p>
            <h2>Para qué</h2>
            <p>Hacer el seguimiento de tu composición corporal, elaborar y ajustar tu plan nutricional, gestionar citas y cobros. No se toman decisiones automatizadas ni se elaboran perfiles con fines comerciales.</p>
            <h2>Cuánto tiempo</h2>
            <p>Mientras dure la relación profesional y, después, durante los plazos legales aplicables. Puedes pedir el borrado en cualquier momento.</p>
            <h2>Con quién se comparten</h2>
            <p>Con nadie, salvo obligación legal. Los datos se alojan en proveedores con garantías adecuadas (Supabase para base de datos y almacenamiento, Vercel para el alojamiento web), con cifrado en tránsito y en reposo. Las fotos se guardan en almacenamiento privado y solo se muestran mediante enlaces temporales.</p>
            <h2>Tus derechos</h2>
            <p>Acceso, rectificación, supresión, oposición, limitación y portabilidad, escribiendo a [email]. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
            <h2>Publicación de imágenes</h2>
            <p>Ninguna imagen tuya se publicará sin una autorización específica, aparte del consentimiento de tratamiento. Por defecto, las imágenes que se compartan llevan la cara difuminada.</p>
          </>
        ) : (
          <>
            <h2>Titular</h2>
            <p>{titular}, NIF [NIF], [dirección], [email]. Número de colegiado: [nº].</p>
            <h2>Objeto</h2>
            <p>Esta aplicación es una herramienta de uso profesional para la gestión de la consulta de nutrición deportiva. Su uso implica la aceptación de este aviso.</p>
            <h2>Responsabilidad</h2>
            <p>Las estimaciones de composición corporal (fórmulas de pliegues, bioimpedancia) tienen un margen de error y no sustituyen el juicio profesional.</p>
            <h2>Propiedad intelectual</h2>
            <p>Los contenidos, diseño y código son propiedad del titular o se usan con licencia.</p>
            <h2>Legislación aplicable</h2>
            <p>Legislación española. Para cualquier controversia, los juzgados del domicilio del titular, salvo que la normativa de consumidores disponga otra cosa.</p>
          </>
        )}
      </div>
    </article>
  )
}
