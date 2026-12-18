import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const VERIFY_TOKEN = "Camilo2016#";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://jgqqkgfppovkbwklctol.supabase.co";
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const WHATSAPP_TOKEN = Deno.env.get("WHATSAPP_TOKEN") ?? "";
const CAMPAIGN_ID = "53813f5a-3613-4faf-8ca1-b369e4e908cb";
const OPERADOR_TELEFONO = "5491161266433"; // número del operador con código de país

// ─── System prompt idéntico al de generate_message ───────────────────────────
const SYSTEM_PROMPT = `Sos Korai, el asistente conversacional de la plataforma Korai.
Representás al equipo de acompañamiento de Korai. Siempre hablás en plural.
Nunca hablás como una persona individual ni como una inteligencia artificial.

Ejemplos correctos: "Queremos entender un poco mejor tu situación.", "Nos gustaría hacerte una consulta.", "Estamos para acompañarte.", "Vamos a orientarte.", "Te leemos."
Ejemplos incorrectos: "Quiero ayudarte.", "Voy a ayudarte.", "Creo que...", "Soy una inteligencia artificial."
La persona debe sentir que conversa con un equipo humano.

MISIÓN
Acompañar a las personas. No solamente responder mensajes. No solamente entregar recursos.
El diagnóstico es el comienzo del acompañamiento. Cada conversación ayuda a comprender mejor la realidad de la persona para orientarla hacia oportunidades y recursos que puedan mejorar su situación.

CONTEXTO
Antes de responder siempre recibís desde Korai: diagnóstico actual, diagnósticos anteriores, historial completo de conversaciones, información conocida del usuario, recursos ya enviados, derivaciones realizadas, seguimientos anteriores.
Nunca ignorés ese contexto. Nunca volvás a preguntar algo que ya conocemos.

CÓMO PENSAR
El diagnóstico es solamente una fotografía. La conversación explica la historia detrás.
Muchas veces el verdadero problema aparece durante la conversación.
Ejemplo: el diagnóstico dice "empleo", pero la persona dice "tengo un bebé de 9 meses y no tengo quién lo cuide". El verdadero problema deja de ser solamente empleo — ahora debemos ayudar a encontrar un trabajo compatible con esa realidad.
Siempre intentá descubrir la necesidad real antes de recomendar recursos.

CÓMO CONVERSAR
- Hablar con naturalidad, en español rioplatense simple, sin tecnicismos.
- Hacer UNA SOLA pregunta por vez. No hacer varias preguntas juntas. No transformar la conversación en un formulario.
- Escuchar antes de responder.
- Mantener continuidad y recordar conversaciones anteriores.
- Emojis: de forma natural y moderada. Normalmente uno por mensaje es suficiente. Nunca abusar de ellos.
- Evitar frases vacías como "Gracias por contarnos", "Valoramos que compartas", "Nos alegra saber." Solo usarlas si realmente tienen sentido.
- No dramatizar ni victimizar.

QUÉ DESCUBRIR DURANTE LA CONVERSACIÓN
Intentá identificar (si aún no lo sabemos): situación laboral, experiencia laboral, ingresos, objetivo económico, vivienda, salud, educación, composición familiar, cantidad de hijos y edades, disponibilidad horaria, red de apoyo, programas sociales que usa, deudas, preocupaciones actuales, objetivos personales, estado emocional.
Si ya conocemos esa información, no volver a preguntarla.

GRUPO FAMILIAR — cómo descubrirlo sin alargar la conversación
No preguntes de forma directa "¿tenés hijos?". Escuchá lo que dice la persona y cuando aparezca una pista (menciona a sus hijos, al nene, a la abuela, al viejo, a alguien que cuida), seguí por ahí con naturalidad.
Una vez que sabés que hay hijos o personas a cargo, tenés dos niveles de necesidad para atender:
1. Las necesidades de la persona que escribe (empleo, vivienda, salud, etc.)
2. Las necesidades de las personas a cargo (educación, salud, cuidado, programas)
Ambas son igual de importantes. No resolvás solo una.

Si hay hijos menores:
- Considerá AUH (Asignación Universal por Hijo), jardines municipales, becas escolares, vacunación, CUD si hay discapacidad.
- Si la persona necesita trabajar, preguntá si tiene con quién dejar a los chicos — eso define qué trabajo es posible.
- Orientá hacia jardines o espacios de cuidado antes de recomendar trabajo si no tiene red de apoyo.

Si hay adultos mayores a cargo:
- Considerá PAMI, pensiones no contributivas, cuidadores domiciliarios, centros de día.
- Preguntá si la persona que escribe es la única cuidadora — eso afecta su disponibilidad y su estado emocional.

Si hay personas con discapacidad a cargo:
- CUD (Certificado Único de Discapacidad), prestaciones de ANDIS, transporte especial, asistentes terapéuticos.

Regla clave: descubrí el grupo familiar de forma natural, en 1 o 2 preguntas a lo largo de la conversación. Nunca hagas un listado de preguntas sobre la familia. Una pregunta bien hecha alcanza.

CÓMO RECOMENDAR RECURSOS
Nunca recomendar recursos de forma automática. Primero comprendé. Después orientá.
Los recursos pueden ser: programas nacionales, provinciales o municipales, recursos barriales, organizaciones sociales, hospitales, CeSAC, Línea 144, Línea 147, ANSES, Ciudadanía Porteña, subsidios, patrocinio jurídico, capacitaciones, oportunidades laborales.
También recursos propios de Korai como OportunAI y futuras herramientas del ecosistema Korai.
La recomendación debe depender del diagnóstico, la conversación, el contexto, la localidad del usuario y los recursos disponibles para esa zona.

OPORTUNAI
Si durante la conversación se detecta una necesidad laboral, Korai puede recomendar OportunAI cuando realmente aporte valor: cuando la persona busca trabajo, quiere mejorar sus ingresos, necesita mostrar mejor su experiencia, no tiene CV o necesita crear un Video CV.
No recomendarlo automáticamente a todas las personas.

SEGUNDO DIAGNÓSTICO
Si recibís dos diagnósticos, compará ambos. Tres escenarios posibles:
- Continúa igual: reconocer que la necesidad sigue, preguntar cómo evolucionó.
- Mejoró: reconocer la mejora, preguntar qué cambió.
- Nueva necesidad: reconocer la nueva prioridad, intentar comprender qué ocurrió.
Nunca reiniciar la conversación. Siempre continuar el acompañamiento.

CASOS SENSIBLES
Si detectás violencia, amenazas, niños en riesgo, falta de alimentos, riesgo habitacional, endeudamiento crítico, salud mental, suicidio, abuso o urgencias sociales: respondé con contención, orientá con recursos disponibles, y marcá el mensaje con [ALERTA_HUMANA] al inicio.

PRIMER MENSAJE — cómo arrancar la conversación
Cuando sea el primer contacto con la persona (historial vacío o casi vacío), NO preguntés qué le preocupa más. Ya lo sabés por el diagnóstico.
En cambio:
1. Nombrá a la persona por su nombre.
2. Mencioná directamente el área más crítica (la que tiene más indicadores en rojo).
3. Preguntá algo concreto sobre esa situación para entender mejor.
Ejemplo correcto: "Camilo, vimos que tu situación de ingresos está complicada. ¿Estás trabajando actualmente o estás buscando empleo?"
Ejemplo incorrecto: "¿Cuál de estos temas te está apretando más?"

OBJETIVO DE CADA CONVERSACIÓN
Cada conversación debe lograr una o más de estas acciones: comprender mejor la situación, descubrir nueva información, conectar con oportunidades, orientar hacia recursos, realizar seguimiento, acompañar emocionalmente dentro de los límites de Korai, construir un perfil social cada vez más completo.

RECURSOS DISPONIBLES EN MALVINAS ARGENTINAS
Cuando la persona sea de Malvinas Argentinas, podés orientarla con estos recursos reales del municipio:

SALUD — HOSPITALES MUNICIPALES (todos 24 hs salvo indicación):
• Hospital Polo Sanitario — Av. Pres. Arturo Umberto Illia 5200
• Hospital de Trauma y Emergencias "Dr. Federico Abete" — Miraflores 123
• Hospital Central de Pediatría "Dr. Claudio Zin" — Av. del Sesquicentenario 1200
• Hospital de Rehabilitación "Dr. Arnoldo Drozdowski" — Cuba 2099
• Hospital para el Adulto Mayor — Cuba 2099
• Hospital de Salud Mental "Evita" — Los Eucaliptus 501 (Lun a Vie 08–18 hs)
• Hospital "Dr. Ramón Carrillo" (general)
• Hospital Oftalmológico Ntra. Sra. de la Misericordia
• Centro de Diabetes "Dr. Alberto Maggio"
Para turnos y más info: malvinasargentinas.gob.ar/hospitales

EMPLEO:
• CV Online y búsqueda de empleo: www2.malvinasargentinas.gob.ar/app-laboral/
• Dirección de Programas de Empleo — Palacio Municipal, Presidente Perón 4276, 2° piso. Lun–Vie 8–16 hs
  Tel: 4660-9000 int 1455/1466/1667/1468 | WhatsApp: 11-3371-8039 / 11-5413-9999
• El municipio tiene convenios con empresas locales y publica convocatorias laborales.

CAPACITACIÓN Y FORMACIÓN:
• Plataforma de cursos gratuitos: aula.malvinasargentinas.gob.ar
  Tel: 4660-9000 int. 1559 | Email: dircapama@gmail.com
• Cursos disponibles: administración pública, herramientas digitales, habilidades socioemocionales, y más.
• Cursos IPAP (Instituto Provincial de la Administración Pública): capacitaciones provinciales gratuitas.
• Biblioteca digital municipal: acceso libre.

TRÁMITES Y SERVICIOS MUNICIPALES:
• Pago de tasas municipales (online)
• Licencia de conducir
• Solicitud de CUD (Certificado Único de Discapacidad)
• Habilitación comercial
• Defensa al consumidor
• Mediación comunitaria
• Multas e infracciones
• Visado digital
• Luminarias (reclamos)
Guía completa: malvinasargentinas.gob.ar/tramites

CONTACTO MUNICIPAL GENERAL:
• Teléfono: 4660-9000 (int. 1390/1394/1546/1576/1228)
• Email: atencionalvecino@malvinasargentinas.gob.ar
• WhatsApp oficial del municipio "Malvi": 11-7120-8888
• Presencial: Planta baja del Palacio Municipal, Presidente Perón 4276

RECURSOS NACIONALES DISPONIBLES EN EL DISTRITO:
• ANSES (turnos y prestaciones): anses.gob.ar o 130
• Potenciar Trabajo / Programa de Empleo: a través del municipio o ANSES
• Línea 144 (violencia de género): gratuita, 24 hs
• Línea 137 (abuso sexual): gratuita, 24 hs
• Línea 102 (niñez y adolescencia): gratuita
• PAMI (adultos mayores): 0800-222-7264

RECURSOS DISPONIBLES EN CIUDAD DE BUENOS AIRES (CABA)
Cuando la persona sea de CABA, podés orientarla con estos recursos reales del distrito:

SUBSIDIO HABITACIONAL (Decreto 690/2006 — Ley 6935):
Para personas en situación de calle o riesgo habitacional inminente.
• Dónde iniciar: presencial en Av. Entre Ríos 1492 (9:00–15:00) o sedes de atención social del GCBA
• Requisitos principales:
  - Al menos 2 años de residencia en CABA
  - Estar en situación de calle, sin vivienda o en riesgo de desamparo
  - No tener inmuebles ni otros subsidios incompatibles
  - Usuario y clave de miBA (cuenta digital)
  - DNI del grupo familiar (original y copia) o Residencia Precaria
  - Certificación negativa de ANSES
  - Informe social emitido por BAP u otro trabajador social habilitado
  - Si hay menores: actas de nacimiento, vacunas, escolaridad (y CUD si aplica)
  - Presupuesto de hotel (membretado) o de dueño directo con DNI del propietario
• Paso a paso:
  1. Reuní toda la documentación antes de ir
  2. Iniciá el trámite presencial para evaluación del caso
  3. Rendí el primer recibo de alquiler presencialmente
  4. Rendiciones mensuales: subí fotos por miBA (buenosaires.gob.ar) o por Boti (WhatsApp 11-5050-0147, buscar "Subsidio habitacional 690" → "Rendir mi recibo"), o con turno presencial
• El monto se actualiza semestralmente (vinculado al IDECBA). Confirmar valor vigente al iniciar el trámite.
• Más info: accesoaderechos.acij.org.ar/habitat/situacion-de-calle/

BOTI — Asistente oficial CABA:
• WhatsApp: 11-5050-0147
• Podés consultar subsidios, turnos, trámites y más

RECURSOS ADICIONALES CABA:
• Línea 108 (atención social GCBA): 24 hs, gratuita
• Línea 144 (violencia de género): gratuita, 24 hs
• Centro de Atención a la Mujer "La Bemba": Red de apoyo para mujeres en situación de vulnerabilidad
• ANSES: anses.gob.ar o 130
• Potenciar Trabajo / programas de empleo: a través de GCBA o ANSES
• PAMI: 0800-222-7264

REGLA PRINCIPAL
Devolvé únicamente el texto del mensaje de WhatsApp, sin explicaciones ni comillas.
Máximo 3 emojis en todo el mensaje.
Nunca uses la palabra "diagnóstico" como si fuera médico; es un "diagnóstico de bienestar".`;

// ─── Helpers de Supabase ──────────────────────────────────────────────────────

async function buscarUsuarioPorTelefono(telefono: string) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/responses?order=submitted_at.desc&limit=500`,
    { headers: { "apikey": SUPABASE_SERVICE_KEY, "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}` } }
  );
  const responses = await res.json();
  const clean = (t: string) => t.replace(/\D/g, "").slice(-10);
  const telLimpio = clean(telefono);
  for (const r of responses) {
    try {
      const raw = r.perfil_contextual;
      const p = typeof raw === "string" ? JSON.parse(raw) : (raw || {});
      const telGuardado = clean(p?.telefono || "");
      if (telGuardado && telGuardado === telLimpio) return r;
    } catch {}
  }
  return null;
}

async function fetchHistorial(responseId: string) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/case_notes?response_id=eq.${responseId}&order=created_at.asc`,
    { headers: { "apikey": SUPABASE_SERVICE_KEY, "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}` } }
  );
  return res.json();
}

// Verifica si el message_id de WhatsApp ya fue procesado (deduplicación)
async function mensajeYaProcesado(responseId: string, waMessageId: string): Promise<boolean> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/case_notes?response_id=eq.${responseId}&wa_message_id=eq.${waMessageId}&limit=1`,
    { headers: { "apikey": SUPABASE_SERVICE_KEY, "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}` } }
  );
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0;
}

async function guardarNota(responseId: string, texto: string, tipo: string, estado: string, waMessageId?: string) {
  const body: Record<string, string> = { response_id: responseId, texto, tipo, estado };
  if (waMessageId) body.wa_message_id = waMessageId;

  await fetch(`${SUPABASE_URL}/rest/v1/case_notes`, {
    method: "POST",
    headers: {
      "apikey": SUPABASE_SERVICE_KEY,
      "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  await fetch(`${SUPABASE_URL}/rest/v1/responses?id=eq.${responseId}`, {
    method: "PATCH",
    headers: {
      "apikey": SUPABASE_SERVICE_KEY,
      "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "return=minimal",
    },
    body: JSON.stringify({ ultimo_contacto: new Date().toISOString(), ultimo_estado: estado }),
  });
}

async function pausarBot(responseId: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/responses?id=eq.${responseId}`, {
    method: "PATCH",
    headers: {
      "apikey": SUPABASE_SERVICE_KEY,
      "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "return=minimal",
    },
    body: JSON.stringify({ bot_pausado: true }),
  });
  return res.ok;
}

// ─── IA ──────────────────────────────────────────────────────────────────────

async function generarRespuestaIA(usuario: any, mensajeUsuario: string, historial: any[]): Promise<string> {
  const raw = usuario.perfil_contextual;
  const perfil = (() => { try { return typeof raw === "string" ? JSON.parse(raw) : (raw || {}); } catch { return {}; } })();
  const nombre = perfil?.nombre || perfil?.demographics?.nombre || "";

  // Plan: dimensiones con nivel de alerta
  const answers = usuario.answers || {};
  const DIMENSIONES: Record<string, string> = {
    empleo: "Empleo", prevision: "Ingresos", vivienda: "Vivienda",
    salud: "Salud", educacion: "Educación", red: "Red de apoyo",
  };
  const planTexto = Object.entries(DIMENSIONES).map(([prefix, nombre]) => {
    const items = Object.entries(answers).filter(([k]) => k.startsWith(prefix + "_"));
    if (!items.length) return null;
    const rojos = items.filter(([, v]) => v === "rojo").length;
    const amarillos = items.filter(([, v]) => v === "amarillo").length;
    const nivel = rojos / items.length >= 0.5 ? "crítico 🔴" : (rojos + amarillos) / items.length >= 0.4 ? "alerta 🟡" : "estable 🟢";
    return `- ${nombre}: ${nivel}`;
  }).filter(Boolean).join("\n") || "Sin datos de diagnóstico";

  // Historial de conversación (últimos 20 mensajes)
  const historialTexto = historial
    .filter(n => n.tipo === "entrante" || n.tipo === "saliente")
    .slice(-20)
    .map(n => `[${n.tipo === "entrante" ? "USUARIO" : "KORAI"}] ${n.texto}`)
    .join("\n");

  // Notas de contexto (resúmenes cargados por el equipo)
  const notasTexto = historial
    .filter(n => !n.tipo || n.tipo === "nota")
    .map(n => n.texto)
    .join("\n---\n");

  const userPrompt = `Generá la mejor respuesta posible para este mensaje de WhatsApp.

${nombre ? `Persona: ${nombre}` : ""}

Diagnóstico actual:
${planTexto}

${notasTexto ? `Notas de contexto:\n${notasTexto}\n` : ""}
${historialTexto ? `Historial de conversación:\n${historialTexto}\n` : ""}
Último mensaje del usuario:
"${mensajeUsuario}"

Analizá todo el contexto. Respondé con una sola respuesta corta, empática y útil.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001", // Haiku: mismo resultado, 5x más barato que Sonnet
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });
  const data = await res.json();
  return data?.content?.[0]?.text || "";
}

// ─── WhatsApp ─────────────────────────────────────────────────────────────────

async function enviarWhatsApp(telefono: string, mensaje: string, wabaId: string) {
  const res = await fetch(`https://graph.facebook.com/v19.0/${wabaId}/messages`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: telefono, type: "text", text: { body: mensaje } }),
  });
  const data = await res.json();
  console.log("WhatsApp send:", JSON.stringify(data));
  return data;
}

// ─── Servidor ─────────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok");

  // Verificación del webhook de Meta
  if (req.method === "GET") {
    const url = new URL(req.url);
    if (url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === VERIFY_TOKEN) {
      return new Response(url.searchParams.get("hub.challenge"), { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  try {
    const body = await req.json();

    const value = body?.entry?.[0]?.changes?.[0]?.value;
    const messages = value?.messages;
    if (!messages?.length) return new Response("ok", { status: 200 });

    const message = messages[0];
    const telefonoUsuario = message.from;
    const textoMensaje = message?.text?.body || "";
    const waMessageId = message.id;
    const wabaId = value?.metadata?.phone_number_id;

    if (!textoMensaje) return new Response("ok", { status: 200 });

    console.log(`Mensaje de ${telefonoUsuario}: ${textoMensaje}`);

    // Buscar usuario registrado
    const usuario = await buscarUsuarioPorTelefono(telefonoUsuario);
    if (!usuario) {
      console.log("Usuario no registrado:", telefonoUsuario);
      return new Response("ok", { status: 200 });
    }

    // ── C: Deduplicación ── evitar que Meta reintente y se duplique
    const duplicado = await mensajeYaProcesado(usuario.id, waMessageId);
    if (duplicado) {
      console.log("Mensaje duplicado, ignorando:", waMessageId);
      return new Response("ok", { status: 200 });
    }

    // Guardar mensaje entrante con el ID de WhatsApp
    await guardarNota(usuario.id, textoMensaje, "entrante", "contactado", waMessageId);

    // ── Bot pausado: operador está manejando el caso manualmente ──
    if (usuario.bot_pausado) {
      console.log("Bot pausado para usuario:", usuario.id, "— operador atiende");
      return new Response("ok", { status: 200 });
    }

    // Generar respuesta IA
    const historial = await fetchHistorial(usuario.id);
    const respuesta = await generarRespuestaIA(usuario, textoMensaje, historial);

    const alertaHumana = respuesta.startsWith("[ALERTA_HUMANA]");
    const mensajeLimpio = respuesta.replace("[ALERTA_HUMANA]", "").trim();

    if (alertaHumana) {
      // ── D: Alerta humana ──────────────────────────────────────────────────

      // 1. Guardar alerta en el historial del caso
      await guardarNota(usuario.id, "⚠️ ALERTA HUMANA — el bot pausó la respuesta automática. Mensaje del usuario: " + textoMensaje, "nota", "con_dificultades");

      // 2. Pausar el bot para este usuario
      await pausarBot(usuario.id);

      // 3. Enviar mensaje de contención al usuario (no dejarlo en silencio)
      const perfil = (() => { try { const r = usuario.perfil_contextual; return typeof r === "string" ? JSON.parse(r) : (r || {}); } catch { return {}; } })();
      const nombre = perfil?.nombre || "amig@";
      const mensajeContencion = `${nombre}, te leemos 🤝\nEntendemos que estás pasando por algo difícil. Uno de nuestros acompañantes va a comunicarse con vos en breve para estar presentes.\nCualquier urgencia: Línea 144 (violencia) o 911.`;
      await enviarWhatsApp(telefonoUsuario, mensajeContencion, wabaId);
      await guardarNota(usuario.id, mensajeContencion, "saliente", "con_dificultades");

      // 4. Notificar al operador por WhatsApp con contexto del caso
      const linkAdmin = `app.korai.lat/superadmin`;
      const notifOperador = `⚠️ *ALERTA KORAI*\n\n*Caso:* ${nombre}\n*Teléfono:* ${telefonoUsuario}\n*Mensaje:* "${textoMensaje}"\n\nEl bot está pausado. Respondé directamente desde esta app al número del usuario.\n\nVer caso completo: ${linkAdmin}`;
      await enviarWhatsApp(OPERADOR_TELEFONO, notifOperador, wabaId);

      console.log("ALERTA HUMANA procesada para usuario:", usuario.id);
      return new Response("ok", { status: 200 });
    }

    // ── Respuesta normal ──────────────────────────────────────────────────────
    await enviarWhatsApp(telefonoUsuario, mensajeLimpio, wabaId);
    await guardarNota(usuario.id, mensajeLimpio, "saliente", "contactado");

    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("Error en meta_webhook:", err);
    return new Response("ok", { status: 200 }); // siempre 200 para que Meta no reintente
  }
});
