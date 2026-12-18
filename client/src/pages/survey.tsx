import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { TrafficLightButton } from "@/components/ui/traffic-light-button";
import { ProgressHeader } from "@/components/layout/progress-header";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { INSTRUMENT, getActiveIndicatorsSafe } from "@/lib/instrument";
import { queryClient } from "@/lib/queryClient";
import { Loader2, ArrowRight, Target, ChevronRight } from "lucide-react";
import { generatePlanDesdeScores, getPrioridadesBloqueantes, calcularScores } from "@/lib/korai-logic";

// ─── Configuración Supabase ───────────────────────────────────────────────────
const SUPABASE_URL = "https://jgqqkgfppovkbwklctol.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpncXFrZ2ZwcG92a2J3a2xjdG9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3NjQ2MDAsImV4cCI6MjA4NTM0MDYwMH0.q95WEPClPWxpjKE53dLcewiaGC_FF2A17zvphJgYvq4";
const CAMPAIGN_ID = "53813f5a-3613-4faf-8ca1-b369e4e908cb";

async function submitToSupabase(payload: {
  dni: string;
  answers: Record<string, string>;
  territorio: { ciudad: string; barrio: string };
  texto_abierto: string;
  nombre?: string;
  apellido?: string;
  telefono?: string;
  profundizacion?: Record<string, any>;
  demographics?: Record<string, any>;
}) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/dsubmit_response`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({
      campaign_id: CAMPAIGN_ID,
      dni: payload.dni,
      answers: payload.answers,
      territorio: payload.territorio,
      telefono: payload.telefono || "",
      perfil_contextual: JSON.stringify({
        nombre: payload.nombre || "",
        apellido: payload.apellido || "",
        telefono: payload.telefono || "",
        comentario: payload.texto_abierto || "",
        profundizacion: payload.profundizacion || {},
        demographics: payload.demographics || {},
      }),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Error ${res.status}`);
  }

  return res.json();
}
// ─────────────────────────────────────────────────────────────────────────────

// ─── Definición de preguntas de profundización ────────────────────────────────
type Pregunta = {
  id: string;
  texto: string;
  tipo: "single" | "multi";
  opciones: { value: string; label: string }[];
};

const PROFUNDIZACION: Record<string, Pregunta[]> = {
  empleo: [
    { id: "emp_experiencia", texto: "¿Trabajaste alguna vez?", tipo: "single", opciones: [
      { value: "dependencia", label: "Sí, en trabajo en blanco (con recibo de sueldo)" },
      { value: "informal", label: "Sí, de manera informal" },
      { value: "nunca", label: "No, nunca trabajé" },
    ]},
    { id: "emp_tareas", texto: "¿En qué tipo de tareas tenés experiencia?", tipo: "multi", opciones: [
      { value: "limpieza", label: "Limpieza" },
      { value: "cuidado", label: "Cuidado de personas" },
      { value: "cocina", label: "Cocina" },
      { value: "ventas", label: "Ventas" },
      { value: "oficios", label: "Oficios / Construcción" },
      { value: "otro", label: "Otro" },
    ]},
    { id: "emp_disponibilidad", texto: "¿Podés empezar a trabajar ahora?", tipo: "single", opciones: [
      { value: "si_completo", label: "Sí, jornada completa" },
      { value: "si_medio", label: "Sí, media jornada" },
      { value: "si_horas", label: "Sí, por horas" },
      { value: "no", label: "No por el momento" },
    ]},
    { id: "emp_obstaculo", texto: "¿Qué te impide empezar a trabajar ahora?", tipo: "single", opciones: [
      { value: "personas_cargo", label: "Tengo personas a cargo" },
      { value: "salud", label: "Tengo un problema de salud" },
      { value: "documentacion", label: "Me falta documentacion" },
      { value: "hijos", label: "No tengo con quien dejar a mis hijos" },
      { value: "estudiando", label: "Estoy estudiando" },
      { value: "transporte", label: "No tengo movilidad o transporte" },
      { value: "otro", label: "Otro motivo" },
    ]},
  ],
  educacion: [
    { id: "edu_secundario", texto: "¿Completaste el secundario?", tipo: "single", opciones: [
      { value: "si", label: "Sí, lo completé" },
      { value: "no", label: "No, no lo terminé" },
      { value: "curso", label: "Estoy cursando" },
    ]},
    { id: "edu_retomar", texto: "¿Te gustaría terminarlo o capacitarte en algún oficio?", tipo: "single", opciones: [
      { value: "si_secundario", label: "Sí, quiero terminar el secundario" },
      { value: "si_oficio", label: "Sí, quiero capacitarme en un oficio" },
      { value: "ambos", label: "Ambas cosas" },
      { value: "no", label: "No por ahora" },
    ]},
    { id: "edu_disponibilidad", texto: "¿Tenés disponibilidad para estudiar?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo tiempo disponible" },
      { value: "limitada", label: "Poco tiempo, necesito horarios flexibles" },
      { value: "no", label: "No tengo disponibilidad ahora" },
    ]},
  ],
  salud: [
    { id: "sal_problema", texto: "¿Tenés algún problema de salud sin tratar?", tipo: "single", opciones: [
      { value: "si", label: "Sí" },
      { value: "no", label: "No" },
    ]},
    { id: "sal_tipo", texto: "¿Qué tipo de problema de salud tenés?", tipo: "multi", opciones: [
      { value: "cronica", label: "Enfermedad crónica" },
      { value: "mental", label: "Salud mental" },
      { value: "materna", label: "Embarazo / Salud materna" },
      { value: "consumo", label: "Consumo problemático" },
      { value: "discapacidad", label: "Discapacidad" },
      { value: "otro", label: "Otro" },
    ]},
    { id: "sal_cobertura", texto: "¿Tenés cobertura médica?", tipo: "single", opciones: [
      { value: "si", label: "Sí (obra social, PAMI u otra)" },
      { value: "no", label: "No tengo cobertura" },
    ]},
    { id: "sal_acceso", texto: "¿Podés acercarte a un centro de salud?", tipo: "single", opciones: [
      { value: "si", label: "Sí, puedo ir" },
      { value: "no", label: "No, tengo dificultades" },
    ]},
  ],
  vivienda_alquiler: [
    { id: "viv_riesgo", texto: "¿Tenés riesgo de no poder seguir pagando el alquiler?", tipo: "single", opciones: [
      { value: "si", label: "Sí, estoy en riesgo" },
      { value: "no", label: "No, estoy estable" },
    ]},
    { id: "viv_acuerdo", texto: "¿Tenés un contrato o acuerdo claro para vivir ahí?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo contrato o acuerdo" },
      { value: "no", label: "No, es informal" },
    ]},
    { id: "viv_arreglos", texto: "¿La vivienda necesita arreglos importantes (techo, humedad, paredes)?", tipo: "single", opciones: [
      { value: "si", label: "Sí, necesita arreglos" },
      { value: "no", label: "No, está bien" },
    ]},
  ],
  vivienda_propia: [
    { id: "viv_arreglos", texto: "¿La vivienda necesita arreglos importantes (techo, humedad, paredes)?", tipo: "single", opciones: [
      { value: "si", label: "Sí, necesita arreglos" },
      { value: "no", label: "No, está bien" },
    ]},
    { id: "viv_papeles", texto: "¿Tenés algún problema con los papeles o titularidad de la vivienda?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo problemas" },
      { value: "no", label: "No, está todo en orden" },
    ]},
  ],
  vivienda_prestada: [
    { id: "viv_riesgo", texto: "¿Tenés riesgo de tener que irte de ese lugar?", tipo: "single", opciones: [
      { value: "si", label: "Sí, estoy en riesgo" },
      { value: "no", label: "No, estoy estable" },
    ]},
    { id: "viv_alternativa", texto: "¿Tenés otro lugar donde ir si no podés seguir ahí?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo alternativa" },
      { value: "no", label: "No tengo a donde ir" },
    ]},
  ],
  vivienda_inestable: [
    { id: "viv_seguro", texto: "¿Tenés un lugar seguro para dormir esta noche?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo lugar" },
      { value: "no", label: "No, necesito ayuda urgente" },
    ]},
    { id: "viv_dias", texto: "¿Podés quedarte ahí los próximos días?", tipo: "single", opciones: [
      { value: "si", label: "Sí, por ahora sí" },
      { value: "no", label: "No, necesito ayuda" },
    ]},
    { id: "viv_urgente", texto: "¿Hay niños, adultos mayores o personas con discapacidad afectadas?", tipo: "single", opciones: [
      { value: "si", label: "Sí, hay personas vulnerables" },
      { value: "no", label: "No" },
    ]},
  ],
  vivienda: [
    { id: "viv_riesgo", texto: "¿Tenés riesgo de perder tu vivienda?", tipo: "single", opciones: [
      { value: "si", label: "Sí, estoy en riesgo" },
      { value: "no", label: "No, estoy estable" },
    ]},
    { id: "viv_arreglos", texto: "¿La vivienda necesita arreglos importantes (techo, humedad, paredes)?", tipo: "single", opciones: [
      { value: "si", label: "Sí, necesita arreglos" },
      { value: "no", label: "No, está bien" },
    ]},
  ],
  ingresos: [
    { id: "ing_tiene", texto: "¿Tenés ingresos actualmente?", tipo: "single", opciones: [
      { value: "si", label: "Sí" },
      { value: "no", label: "No" },
    ]},
    { id: "ing_programa", texto: "¿Recibís algún programa o ayuda del Estado?", tipo: "single", opciones: [
      { value: "si", label: "Sí" },
      { value: "no", label: "No" },
    ]},
    { id: "ing_alcanza", texto: "¿Tus ingresos alcanzan para cubrir los gastos básicos?", tipo: "single", opciones: [
      { value: "si", label: "Sí, me alcanzan" },
      { value: "justo", label: "Justo, con dificultad" },
      { value: "no", label: "No, no me alcanzan" },
    ]},
  ],
  red: [
    { id: "red_urgencia", texto: "¿Tenés alguien que pueda ayudarte en una urgencia?", tipo: "single", opciones: [
      { value: "si", label: "Sí, tengo red de apoyo" },
      { value: "poco", label: "Poco, muy limitado" },
      { value: "no", label: "No, estoy solo/a" },
    ]},
    { id: "red_comunidad", texto: "¿Participás en algún espacio comunitario?", tipo: "single", opciones: [
      { value: "si", label: "Sí, participo" },
      { value: "quiero", label: "No, pero me gustaría" },
      { value: "no", label: "No" },
    ]},
  ],
};

function ProfundizacionScreen({ dimensiones, onComplete, onBack, tipoVivienda }: { dimensiones: string[]; onComplete: (r: Record<string, any>) => void; onBack?: () => void; tipoVivienda?: string }) {
  const [respuestas, setRespuestas] = useState<Record<string, any>>({});
  const [dimIdx, setDimIdx] = useState(0);
  const [pregIdx, setPregIdx] = useState(0);
  
  const volver = () => {
    if (pregIdx > 0) {
      setPregIdx(p => p - 1);
    } else if (dimIdx > 0) {
      setDimIdx(d => d - 1);
      const prevDim = dimensiones[dimIdx - 1];
      setPregIdx((PROFUNDIZACION[prevDim]?.length || 1) - 1);
    } else if (onBack) {
      onBack();
    }
  };

  const dimActual = dimensiones[dimIdx];
  const getPreguntasVivienda = () => {
    if (dimActual !== "vivienda") return PROFUNDIZACION[dimActual] || [];
    if (tipoVivienda === "alquiler") return PROFUNDIZACION["vivienda_alquiler"] || PROFUNDIZACION["vivienda"] || [];
    if (tipoVivienda === "propia") return PROFUNDIZACION["vivienda_propia"] || PROFUNDIZACION["vivienda"] || [];
    if (tipoVivienda === "prestada") return PROFUNDIZACION["vivienda_prestada"] || PROFUNDIZACION["vivienda"] || [];
    if (tipoVivienda === "inestable") return PROFUNDIZACION["vivienda_inestable"] || PROFUNDIZACION["vivienda"] || [];
    return PROFUNDIZACION["vivienda"] || [];
  };
  const preguntas = getPreguntasVivienda();
  const preguntaActual = preguntas[pregIdx];
  const dimInfo = INSTRUMENT.dimensions.find(d => d.id === dimActual);

  const totalPregs = dimensiones.reduce((acc, d) => acc + (PROFUNDIZACION[d]?.length || 0), 0);
  const pregActualNum = dimensiones.slice(0, dimIdx).reduce((acc, d) => acc + (PROFUNDIZACION[d]?.length || 0), 0) + pregIdx + 1;

  const avanzar = () => {
    let nextPregIdx = pregIdx + 1;

    // Saltar emp_obstaculo si la disponibilidad no es "no"
    const pregSig = preguntas[nextPregIdx];
    if (pregSig?.id === "emp_obstaculo" && respuestas["emp_disponibilidad"] !== "no") {
      nextPregIdx++;
    }

    // Saltar sal_tipo si sal_problema es "no"
    const pregSig2 = preguntas[nextPregIdx];
    if (pregSig2?.id === "sal_tipo" && respuestas["sal_problema"] !== "si") {
      nextPregIdx++;
    }

    if (nextPregIdx < preguntas.length) {
      setPregIdx(nextPregIdx);
    } else {
      const nextDimIdx = dimIdx + 1;
      if (nextDimIdx < dimensiones.length) {
        setDimIdx(nextDimIdx);
        setPregIdx(0);
      } else {
        onComplete(respuestas);
      }
    }
  };

  const handleRespuesta = (pregId: string, value: string, tipo: string) => {
    if (tipo === "multi") {
      const actual = (respuestas[pregId] || []) as string[];
      setRespuestas(prev => ({ ...prev, [pregId]: actual.includes(value) ? actual.filter(v => v !== value) : [...actual, value] }));
    } else {
      setRespuestas(prev => ({ ...prev, [pregId]: value }));
      setTimeout(avanzar, 300);
    }
  };

  if (!preguntaActual) { onComplete(respuestas); return null; }

  const valorActual = respuestas[preguntaActual.id];

  return (
    <div className="min-h-screen pt-20 pb-10 px-4 flex flex-col items-center max-w-xl mx-auto bg-[#F4F0FF]">
      
      {/* Progress */}
      <div className="w-full mb-8">
        <div className="flex justify-between text-xs text-[#6B5FA0] mb-2">
          <span>{dimInfo?.emoji} Profundizando en {dimInfo?.name}</span>
          <span>{pregActualNum} / {totalPregs}</span>
        </div>
        <div className="h-1.5 bg-[#DDD6FE] rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${(pregActualNum / totalPregs) * 100}%` }} />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full mb-6 p-4 rounded-2xl bg-[#EDE9FE] border border-[#C4B5FD]"
      >
        <div className="text-sm font-black text-[#5B21B6]">{dimInfo?.emoji} Un poco más sobre {dimInfo?.name}</div>
        <p className="text-xs text-[#6B5FA0] mt-1">Estas preguntas nos ayudan a conectarte con los recursos correctos.</p>
      </motion.div>

      <motion.div key={preguntaActual.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="w-full space-y-5">
        <h2 className="text-2xl font-display font-bold leading-snug text-[#1E1040]">{preguntaActual.texto}</h2>

        <div className="grid gap-3">
          {preguntaActual.opciones.map(op => {
            const sel = preguntaActual.tipo === "multi" ? (valorActual || []).includes(op.value) : valorActual === op.value;
            return (
              <motion.button key={op.value} whileTap={{ scale: 0.97 }}
                onClick={() => handleRespuesta(preguntaActual.id, op.value, preguntaActual.tipo)}
                className={`w-full p-4 rounded-2xl border text-left transition-all ${sel ? "bg-primary/20 border-primary text-[#1E1040] font-bold" : "bg-white border-[#DDD6FE] text-[#3D2A8A] hover:bg-[#EDE9FE]"}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${sel ? "border-primary bg-primary" : "border-white/30"}`}>
                    {sel && <div className="w-2 h-2 bg-white rounded-full" />}
                  </div>
                  <span className="text-sm">{op.label}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {preguntaActual.tipo === "multi" && (valorActual || []).length > 0 && (
          <Button onClick={avanzar} className="w-full h-12 font-bold rounded-xl bg-[#5B21B6] flex items-center justify-center gap-2">
            Continuar <ChevronRight className="w-4 h-4" />
          </Button>
        )}
      </motion.div>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function Survey() {
  const [_, setLocation] = useLocation();
  const savedAnswers = (() => { try { const a = localStorage.getItem("korai_user_answers"); return a ? JSON.parse(a) : {}; } catch { return {}; } })();
  const hasSavedAnswers = Object.keys(savedAnswers).length > 0;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(savedAnswers);
  const [comment, setComment] = useState("");
  const [showCommentScreen, setShowCommentScreen] = useState(false);
  const [showResultsScreen, setShowResultsScreen] = useState(hasSavedAnswers);
  const [showLevelUp, setShowLevelUp] = useState<{show: boolean, dimension: string}>({show: false, dimension: ""});

  const [isPending, setIsPending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [diagnosticType, setDiagnosticType] = useState<string | null>(null);
  const [postStep, setPostStep] = useState<1 | 2 | 3>(1);

  // Chat UX state
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string; type: 'bot' | 'user'; text: string;
    dimName?: string; dimEmoji?: string;
  }>>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [chatReady, setChatReady] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ─── Estado profundización ────────────────────────────────────────────────────
  const [showProfundizacion, setShowProfundizacion] = useState(false);
  const [profundizacionDims, setProfundizacionDims] = useState<string[]>([]);
  const [profundizacionRespuestas, setProfundizacionRespuestas] = useState<Record<string, any>>({});

  const context = JSON.parse(localStorage.getItem("korai_context") || "{}");
  const situacionLaboral = context.demographics?.situacion_laboral;
  const tipoVivienda = context.demographics?.tipo_vivienda || "";
  const indicators = getActiveIndicatorsSafe(situacionLaboral);
  
  // Adaptar label de prevision_06 según tipo de vivienda
  const indicatorsAdaptados = indicators.map(ind => {
    if (ind.id === "prevision_06") {
      let label = "Puedo pagar o sostener los gastos del hogar";
      if (tipoVivienda === "alquiler") label = "Puedo pagar el alquiler y los gastos del hogar";
      else if (tipoVivienda === "propia") label = "Puedo sostener los gastos del hogar, como servicios, comida o transporte";
      else if (tipoVivienda === "prestado_cedida") label = "Puedo sostener los gastos del lugar donde vivo, como servicios, comida o transporte";
      else if (tipoVivienda === "inestable") label = "Hoy puedo cubrir necesidades basicas como comida, transporte o higiene";
      return { ...ind, label };
    }
    return ind;
  });

  // Redirect if no context AND no saved answers
  useEffect(() => {
    if (!context.city && !hasSavedAnswers) setLocation("/");
  }, [context, setLocation]);

  // Add bot bubble when indicator changes
  useEffect(() => {
    if (!currentIndicator || showCommentScreen || showResultsScreen || showProfundizacion) return;
    setIsTyping(true);
    setChatReady(false);
    const delay = chatMessages.length === 0 ? 500 : 900;
    const t = setTimeout(() => {
      setIsTyping(false);
      const dim = INSTRUMENT.dimensions.find(d => d.id === currentIndicator.dimension);
      setChatMessages(prev => [...prev, {
        id: `bot-${currentIdx}-${currentIndicator.id}`,
        type: 'bot',
        text: currentIndicator.label,
        dimName: dim?.name,
        dimEmoji: dim?.emoji,
      }]);
      setTimeout(() => setChatReady(true), 350);
    }, delay);
    return () => clearTimeout(t);
  }, [currentIdx, showCommentScreen, showResultsScreen, showProfundizacion]);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  const currentIndicator = indicators[currentIdx];
  const dimension = INSTRUMENT.dimensions.find(d => d.id === currentIndicator?.dimension);

  const results = useMemo(() => {
    if (!showResultsScreen) return null;
    const perDim: Record<string, any> = {};
    INSTRUMENT.dimensions.forEach(d => {
      const dimInds = indicators.filter(i => i.dimension === d.id);
      const dimAnswers = dimInds.map(i => ({
        id: i.id,
        label: i.label,
        value: answers[i.id]
      }));

      const r = dimAnswers.filter(ans => ans.value === 'rojo').length;
      const a = dimAnswers.filter(ans => ans.value === 'amarillo').length;
      const v = dimAnswers.filter(ans => ans.value === 'verde').length;
      const n = dimAnswers.length;

      if (n === 0) { perDim[d.id] = { r: 0, a: 0, v: 0, n: 0, color: 'verde', severity: 0, explanation: 'Sin datos.' }; return; }
      const color = (r / n >= 0.5) ? 'rojo' : (a / n >= 0.5 || (r+a)/n >= 0.5) ? 'amarillo' : 'verde';
      const severity = Math.round(((r * 1 + a * 0.5) / n) * 100);
      const worstInd = dimAnswers.find(a => a.value === 'rojo') || dimAnswers.find(a => a.value === 'amarillo');

      let explanation = "";
      if (color === 'rojo') {
        explanation = `Estado Crítico: El ${Math.round((r/n)*100)}% de los indicadores reporta niveles de riesgo alto, especialmente en "${worstInd?.label || 'acceso básico'}", lo que arrastra la dimensión a Rojo.`;
      } else if (color === 'amarillo') {
        explanation = `Riesgo Moderado: Se detectan alertas en un ${Math.round(((r+a)/n)*100)}% del área. La situación de "${worstInd?.label || 'ciertos servicios'}" requiere atención para evitar una transición a rojo.`;
      } else {
        explanation = `Estado Óptimo: La dimensión se mantiene en niveles saludables. El ${Math.round((v/n)*100)}% de las respuestas son positivas, reflejando estabilidad general.`;
      }

      perDim[d.id] = { r, a, v, n, color, severity, explanation };
    });

    const totalR = Object.values(perDim).reduce((acc, d) => acc + d.r, 0);
    const totalA = Object.values(perDim).reduce((acc, d) => acc + d.a, 0);
    const totalV = Object.values(perDim).reduce((acc, d) => acc + d.v, 0);
    const totalN = Object.values(perDim).reduce((acc, d) => acc + d.n, 0);

    const communityColor = (totalR / totalN >= 0.33) ? 'rojo' : (totalA / totalN >= 0.33) ? 'amarillo' : 'verde';

    return { perDim, overallColor: communityColor, totalR, totalA, totalV, totalN };
  }, [showResultsScreen, answers, indicators]);

  const playBip = (color: string) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      const freq = color === 'verde' ? 760 : color === 'amarillo' ? 560 : 360;
      oscillator.frequency.value = freq;
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.01);
      gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.1);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.12);
    } catch (e) {
      console.warn("Audio Context not supported or blocked", e);
    }
  };

  const handleAnswer = (value: "rojo" | "amarillo" | "verde") => {
    playBip(value);
    const newAnswers = { ...answers, [currentIndicator.id]: value };
    setAnswers(newAnswers);

    const nextIdx = currentIdx + 1;
    if (nextIdx < indicators.length) {
      const nextInd = indicators[nextIdx];
      if (nextInd.dimension !== currentIndicator.dimension) {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#7c5cff', '#22c55e', '#f59e0b']
        });
        setShowLevelUp({ show: true, dimension: dimension?.name || "" });

        setTimeout(() => {
          setShowLevelUp({ show: false, dimension: "" });
          setCurrentIdx(nextIdx);
        }, 2000);
      } else {
        setTimeout(() => setCurrentIdx(nextIdx), 250);
      }
    } else {
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.6 }
      });
      setShowCommentScreen(true);
    }
  };

  // ─── handleSubmit: envía a Supabase con profundización ───────────────────────
  const handleSubmit = async (profundizacion: Record<string, any> = {}) => {
    setIsPending(true);
    setSubmitError(null);

    try {
      const dni = context.dni || `anonimo-${Date.now()}`;

      const result = await submitToSupabase({
        dni,
        answers,
        territorio: {
          ciudad: context.city || "Desconocida",
          barrio: context.neighborhood || "",
        },
        texto_abierto: comment,
        nombre: context.nombre || "",
        apellido: context.apellido || "",
        telefono: context.telefono || "",
        profundizacion,
        demographics: context.demographics || {},
      });

      // Avisar si ya hizo el diagnóstico antes
      if (result?.diagnostic_type) {
        setDiagnosticType(result.diagnostic_type);
      }

      localStorage.setItem("korai_user_answers", JSON.stringify(answers));
      localStorage.setItem("korai_profundizacion", JSON.stringify(profundizacion));
      localStorage.removeItem("korai_user_plan_v1");

      const plan = generatePlanDesdeScores(answers, 5, situacionLaboral);
      localStorage.setItem("korai_user_plan_v1", JSON.stringify(plan));

      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });

      // ── OportunAI: enviar semáforo si el usuario viene de OportunAI ──────────
      const koraiOportunaiUser = (() => { try { return JSON.parse(localStorage.getItem("korai_oportunai_join_v1") || "null"); } catch { return null; } })();
      if (koraiOportunaiUser?.oportunai_user_id) {
        const scores = calcularScores(answers, situacionLaboral);
        const semaforo: Record<string, string> = {};
        scores.forEach(s => { semaforo[s.dimensionId] = s.color; });
        const demo = context.demographics || {};
        const payload: Record<string, any> = {
          oportunai_user_id: koraiOportunaiUser.oportunai_user_id,
          semaforo,
          ...(demo.situacion_laboral  && { situacion_laboral: demo.situacion_laboral }),
          ...(demo.ingreso_hogar      && { ingreso_hogar: demo.ingreso_hogar }),
          ...(demo.tipo_vivienda      && { tipo_vivienda: demo.tipo_vivienda }),
          ...(context.territorio?.barrio && { barrio: context.territorio.barrio }),
          ...(comment?.trim()         && { motivo: comment.trim() }),
        };
        fetch("https://oportunai.korai.lat/api/korai/semaforo-resultado", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).then(async r => {
          const body = await r.text();
          console.log("[OportunAI] status:", r.status, "body:", body);
          if (r.ok) localStorage.setItem("korai_oportunai_enviado", "true");
        }).catch(err => console.error("[OportunAI] error (probablemente CORS):", err));
      }
      // ─────────────────────────────────────────────────────────────────────────

      setShowResultsScreen(true);
    } catch (err: any) {
      console.error("Error al guardar en Supabase:", err);
      setSubmitError(err?.message || "Error al guardar. Intentá de nuevo.");
      setShowProfundizacion(false);
    } finally {
      setIsPending(false);
    }
  };

  // Detectar áreas rojas y amarillas — priorizar rojas primero
  const handleAfterComment = () => {
    const scores = calcularScores(answers, situacionLaboral);
    const prioritarias = getPrioridadesBloqueantes(scores);

    const dimsConProfundizacion = prioritarias
      .map(p => p.dimensionId)
      .filter(dimId => {
        const score = scores.find(s => s.dimensionId === dimId);
        return score && score.color !== "verde" && PROFUNDIZACION[dimId];
      });

    // Forzar profundización de empleo si el usuario está desempleado o buscando trabajo
    const sinTrabajo = ["buscando", "no_trabajo"].includes(situacionLaboral || "");
    if (sinTrabajo && !dimsConProfundizacion.includes("empleo") && PROFUNDIZACION["empleo"]) {
      dimsConProfundizacion.unshift("empleo");
    }

    if (dimsConProfundizacion.length > 0) {
      setProfundizacionDims(dimsConProfundizacion);
      setShowProfundizacion(true);
    } else {
      handleSubmit({});
    }
  };
  // ─────────────────────────────────────────────────────────────────────────────

  // ─── Pantalla de profundización ──────────────────────────────────────────────
  if (showProfundizacion) {
    return (
      <ProfundizacionScreen
        dimensiones={profundizacionDims}
        tipoVivienda={context.demographics?.tipo_vivienda}
        onComplete={(respuestas) => {
          setProfundizacionRespuestas(respuestas);
          setShowProfundizacion(false);
          handleSubmit(respuestas);
        }}
      />
    );
  }

  if (showResultsScreen && results) {
    const ctx = (() => { try { return JSON.parse(localStorage.getItem("korai_context") || "{}"); } catch { return {}; } })();
    const nombre = ctx.nombre || "";
    const esOportunai = (() => { try { return !!JSON.parse(localStorage.getItem("korai_oportunai_join_v1") || "null")?.oportunai_user_id; } catch { return false; } })();

    const dimsOrdenadas = [...INSTRUMENT.dimensions].sort((a, b) => {
      const orden = { rojo: 0, amarillo: 1, verde: 2 };
      return (orden[results.perDim[a.id]?.color] ?? 2) - (orden[results.perDim[b.id]?.color] ?? 2);
    });

    const plan = JSON.parse(localStorage.getItem("korai_user_plan_v1") || "[]");
    const primeraAccion = plan.find(p => p.nivelColor === "rojo") || plan.find(p => p.nivelColor === "amarillo") || plan[0];

    const nRojo = Object.values(results.perDim).filter(d => d.color === "rojo").length;
    const nAmarillo = Object.values(results.perDim).filter(d => d.color === "amarillo").length;
    const nVerde = Object.values(results.perDim).filter(d => d.color === "verde").length;

    const R = {
      screen: { minHeight: "100vh", background: "#0A1A18", display: "flex", flexDirection: "column" as const, fontFamily: "system-ui, sans-serif", overflowX: "hidden" as const },
      track: { height: "3px", background: "rgba(255,255,255,0.08)", margin: "14px 20px 0" },
      fill: (p: number) => ({ height: "100%", background: "#5FE0C0", borderRadius: "2px", width: `${p}%`, transition: "width 0.6s ease" }),
      title: { fontSize: "22px", fontWeight: 800, color: "#E8F5F3", lineHeight: 1.25 },
      sub: { fontSize: "13px", color: "#6BA8A0", lineHeight: 1.5, marginTop: "6px" },
      pill: (c: string) => ({ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 12px", borderRadius: "999px", fontSize: "13px", fontWeight: 700,
        background: c === "rojo" ? "rgba(239,68,68,0.15)" : c === "amarillo" ? "rgba(245,158,11,0.15)" : "rgba(34,169,122,0.15)",
        color: c === "rojo" ? "#FCA5A5" : c === "amarillo" ? "#FCD34D" : "#5FE0C0",
        border: `1px solid ${c === "rojo" ? "rgba(239,68,68,0.3)" : c === "amarillo" ? "rgba(245,158,11,0.3)" : "rgba(34,169,122,0.3)"}`,
      }),
      card: (c: string) => ({
        background: c === "rojo" ? "rgba(239,68,68,0.07)" : c === "amarillo" ? "rgba(245,158,11,0.07)" : "rgba(34,169,122,0.05)",
        border: `1px solid ${c === "rojo" ? "rgba(239,68,68,0.18)" : c === "amarillo" ? "rgba(245,158,11,0.18)" : "rgba(34,169,122,0.12)"}`,
        borderRadius: "16px", padding: "13px 15px", display: "flex", alignItems: "center", gap: "12px",
      }),
      btnGreen: { width: "100%", padding: "16px", background: "#1A6B5E", color: "white", border: "none", borderRadius: "16px", fontSize: "15px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" },
      btnWa: { width: "100%", padding: "16px", background: "#25D366", color: "white", border: "none", borderRadius: "16px", fontSize: "15px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" },
      btnPlan: { width: "100%", padding: "14px", background: "transparent", color: "#5FE0C0", border: "1.5px solid rgba(95,224,192,0.3)", borderRadius: "16px", fontSize: "14px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" },
    };

    // ── PASO 1: Tu diagnóstico ────────────────────────────────────────────────
    if (postStep === 1) return (
      <div style={R.screen}>
        <div style={R.track}><div style={R.fill(33)} /></div>

        {/* Hero summary */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ padding: "22px 20px 0" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "#5FE0C0", marginBottom: "8px" }}>
            Tu diagnóstico
          </div>
          <div style={R.title}>
            {nombre ? <>{nombre}, esto es <span style={{ color: "#5FE0C0" }}>lo que vemos hoy</span></> : <>Esto es <span style={{ color: "#5FE0C0" }}>lo que vemos hoy</span></>}
          </div>
          <p style={R.sub}>Analizamos 6 áreas de tu vida. Revisalas de mayor a menor urgencia.</p>

          {/* Semáforo resumen */}
          <div style={{ display: "flex", gap: "8px", marginTop: "16px", flexWrap: "wrap" as const }}>
            {nRojo > 0 && <div style={R.pill("rojo")}>🔴 {nRojo} {nRojo === 1 ? "urgente" : "urgentes"}</div>}
            {nAmarillo > 0 && <div style={R.pill("amarillo")}>🟡 {nAmarillo} {nAmarillo === 1 ? "requiere atención" : "requieren atención"}</div>}
            {nVerde > 0 && <div style={R.pill("verde")}>🟢 {nVerde} {nVerde === 1 ? "bien" : "bien"}</div>}
          </div>
        </motion.div>

        {/* Dimension cards with stagger */}
        <div style={{ padding: "16px 20px 0", display: "flex", flexDirection: "column", gap: "9px", flex: 1, overflowY: "auto" as const }}>
          {dimsOrdenadas.map((d, i) => {
            const color = results.perDim[d.id]?.color || "verde";
            const severity = results.perDim[d.id]?.severity || 0;
            const labelMap: Record<string, string> = { rojo: "Urgente", amarillo: "Atención", verde: "Bien" };
            const descMap: Record<string, string> = { rojo: "Necesitás apoyo en esta área", amarillo: "Puede mejorar con apoyo", verde: "Vas bien acá" };
            return (
              <motion.div key={d.id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }} style={R.card(color)}>
                <span style={{ fontSize: "22px", flexShrink: 0 }}>{d.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "#E8F5F3" }}>{d.name}</div>
                  <div style={{ marginTop: "5px", height: "4px", background: "rgba(255,255,255,0.1)", borderRadius: "2px", overflow: "hidden" }}>
                    <div style={{ height: "100%", borderRadius: "2px", width: `${severity}%`,
                      background: color === "rojo" ? "#EF4444" : color === "amarillo" ? "#F59E0B" : "#22A97A",
                      transition: "width 0.8s ease" }} />
                  </div>
                  <div style={{ fontSize: "11px", color: "#6BA8A0", marginTop: "4px" }}>{descMap[color]}</div>
                </div>
                <div style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.04em", padding: "3px 10px", borderRadius: "20px", flexShrink: 0,
                  background: color === "rojo" ? "rgba(239,68,68,0.15)" : color === "amarillo" ? "rgba(245,158,11,0.15)" : "rgba(34,169,122,0.15)",
                  color: color === "rojo" ? "#FCA5A5" : color === "amarillo" ? "#FCD34D" : "#5FE0C0" }}>
                  {labelMap[color]}
                </div>
              </motion.div>
            );
          })}
        </div>

        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <button style={R.btnGreen} onClick={() => setPostStep(2)}>Ver qué hacer primero →</button>
        </div>
      </div>
    );

    // ── PASO 2: Primer paso concreto ──────────────────────────────────────────
    if (postStep === 2) return (
      <div style={R.screen}>
        <div style={R.track}><div style={R.fill(66)} /></div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ padding: "22px 20px 0" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "#F59E0B", marginBottom: "8px" }}>Esta semana · Paso 1</div>
          <div style={R.title}>Lo más importante que podés hacer ahora</div>
          <p style={R.sub}>Empezar por acá puede cambiar bastante tu situación.</p>
        </motion.div>

        {primeraAccion && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            style={{ margin: "18px 20px 0", background: "#0F2820", border: "1px solid rgba(34,169,122,0.2)", borderRadius: "20px", overflow: "hidden" }}>
            {/* Card header */}
            <div style={{ padding: "14px 18px", background: "rgba(34,169,122,0.12)", borderBottom: "1px solid rgba(34,169,122,0.15)", display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "24px" }}>{primeraAccion.emoji}</span>
              <div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#5FE0C0", textTransform: "uppercase" as const, letterSpacing: "0.08em" }}>{primeraAccion.dimensionName}</div>
                <div style={{ fontSize: "15px", fontWeight: 800, color: "#E8F5F3", lineHeight: 1.2, marginTop: "2px" }}>{primeraAccion.accionesCorto?.[0]}</div>
              </div>
            </div>
            {/* Card body */}
            <div style={{ padding: "16px 18px" }}>
              <p style={{ fontSize: "13px", color: "#6BA8A0", lineHeight: 1.6, margin: "0 0 16px" }}>
                {primeraAccion.motivo || "Este es el primer paso recomendado para tu situación."}
              </p>
              {primeraAccion.recursos?.[0]?.url ? (
                <a href={primeraAccion.recursos[0].url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "12px", background: "#1A6B5E", color: "white", borderRadius: "12px", fontSize: "14px", fontWeight: 700, textDecoration: "none" }}>
                  🔗 {primeraAccion.recursos[0].nombre || "Ir al recurso"}
                </a>
              ) : (
                <button onClick={() => setLocation("/prioridades")}
                  style={{ width: "100%", padding: "12px", background: "#1A6B5E", color: "white", border: "none", borderRadius: "12px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>
                  Ver todos los pasos →
                </button>
              )}
            </div>
          </motion.div>
        )}

        <div style={{ padding: "20px", marginTop: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
          <button style={R.btnGreen} onClick={() => setPostStep(3)}>Seguir →</button>
          <button onClick={() => setPostStep(3)} style={{ background: "none", border: "none", color: "#6BA8A0", fontSize: "12px", cursor: "pointer", padding: "4px" }}>
            Saltear este paso
          </button>
        </div>
      </div>
    );

    // ── PASO 3: WhatsApp + plan ───────────────────────────────────────────────
    return (
      <div style={R.screen}>
        <div style={R.track}><div style={R.fill(100)} /></div>

        {/* Hero card */}
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.05 }}
          style={{ margin: "20px 20px 0", background: "linear-gradient(135deg, #0F3D33 0%, #1A6B5E 60%, #22A97A 100%)", borderRadius: "24px", padding: "26px 22px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: "-40px", right: "-40px", width: "160px", height: "160px", background: "rgba(255,255,255,0.04)", borderRadius: "50%" }} />
          <div style={{ position: "absolute", bottom: "-20px", left: "-20px", width: "100px", height: "100px", background: "rgba(255,255,255,0.03)", borderRadius: "50%" }} />
          <div style={{ width: "48px", height: "48px", background: "rgba(255,255,255,0.15)", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px", marginBottom: "14px" }}>🌱</div>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "white", lineHeight: 1.25, marginBottom: "8px" }}>
            {nombre ? `No estás sola en esto, ${nombre}` : "No estás solo/a en esto"}
          </div>
          <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.72)", lineHeight: 1.55 }}>
            Korai te va a acompañar con recursos concretos y seguimiento personalizado.
          </div>
        </motion.div>

        {/* Timeline */}
        <div style={{ padding: "20px 20px 0" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "#6BA8A0", marginBottom: "16px" }}>Qué pasa ahora</div>
          {[
            { when: "Hoy", icon: "💬", text: "Recibís tu plan personalizado por WhatsApp" },
            { when: "Esta semana", icon: "🤝", text: "Korai te escribe para ver cómo avanzás" },
            { when: "En 7 días", icon: "🎯", text: "Seguimiento de tus avances y nuevas oportunidades" },
          ].map((item, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.08 }}
              style={{ display: "flex", gap: "14px", marginBottom: i < 2 ? "18px" : 0, position: "relative" }}>
              {i < 2 && <div style={{ position: "absolute", left: "15px", top: "30px", bottom: "-18px", width: "1px", background: "rgba(95,224,192,0.1)" }} />}
              <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "rgba(34,169,122,0.12)", border: "1px solid rgba(34,169,122,0.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", flexShrink: 0, position: "relative", zIndex: 1 }}>{item.icon}</div>
              <div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#5FE0C0", textTransform: "uppercase" as const, letterSpacing: "0.08em", marginBottom: "3px" }}>{item.when}</div>
                <div style={{ fontSize: "13px", color: "#C8E8E4", lineHeight: 1.4 }}>{item.text}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* CTAs */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          style={{ padding: "20px", marginTop: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
          {esOportunai ? (
            <div style={{ padding: "14px 16px", borderRadius: "14px", background: "rgba(34,169,122,0.12)", border: "1.5px solid rgba(34,169,122,0.3)", display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "22px" }}>✅</span>
              <p style={{ margin: 0, color: "#5FE0C0", fontWeight: 700, fontSize: "14px" }}>Tu diagnóstico fue enviado a OportunAI</p>
            </div>
          ) : (
            <button style={R.btnWa} onClick={() => {
              const msg = `Hola Korai, terminé mi diagnóstico.\nMi nombre es ${nombre}\nDNI: ${ctx.dni || ""}\nQuiero recibir mi plan de acción y comenzar este proceso de acompañamiento con vos.`;
              const encoded = encodeURIComponent(msg);
              const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
              window.open(isMobile ? `https://wa.me/5491161210313?text=${encoded}` : `https://web.whatsapp.com/send?phone=5491161210313&text=${encoded}`, "_blank");
            }}>
              <span style={{ fontSize: "20px" }}>💬</span> Recibir mi plan por WhatsApp
            </button>
          )}
          <button style={R.btnPlan} onClick={() => setLocation("/prioridades")}>
            📋 Ver mi plan completo
          </button>
          <button onClick={() => { localStorage.removeItem("korai_user_answers"); localStorage.removeItem("korai_user_plan_v1"); localStorage.removeItem("korai_user_sello_v1"); localStorage.removeItem("korai_context"); setLocation("/"); }}
            style={{ background: "none", border: "none", color: "#4A7A74", fontSize: "12px", cursor: "pointer", padding: "4px" }}>
            Salir
          </button>
        </motion.div>
      </div>
    );
  }

  const handleAnswerChat = (value: "rojo" | "amarillo" | "verde") => {
    if (!chatReady) return;
    setChatReady(false);
    const labels = {
      verde: '✅ Estoy bien en esto',
      amarillo: '⚠️ Más o menos',
      rojo: '😔 Me está costando',
    };
    setChatMessages(prev => [...prev, {
      id: `user-${currentIdx}`,
      type: 'user',
      text: labels[value],
    }]);
    handleAnswer(value);
  };

  // ─── pantalla anterior (reemplazada - NO BORRAR el bloque if original) ───
  if (false && showResultsScreen && results) {
    return (
      <div className="min-h-screen pt-20 pb-10 px-4 max-w-6xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500 bg-[#F4F0FF]">
        <div className="flex flex-col md:flex-row gap-8">
          <div className="flex-1 space-y-6">
            <header className="space-y-2">
              <h1 className="text-4xl font-black text-[#1E1040]">{hasSavedAnswers ? "Mi Diagnóstico" : "Tu Diagnóstico"}</h1>
              <p className="text-[#6B5FA0] text-lg">
                Este es el resultado de tu autodiagnóstico. Tu mirada es fundamental para entender tu realidad.
              </p>
            </header>

            {/* Aviso diagnóstico repetido */}
            {diagnosticType === "follow_up_early" && (
              <div className="p-4 rounded-2xl bg-yellow-50 border border-yellow-300 flex items-start gap-3">
                <span className="text-xl">🔄</span>
                <div>
                  <p className="text-sm font-black text-yellow-800">Ya hiciste un diagnóstico recientemente</p>
                  <p className="text-xs text-yellow-700 mt-0.5">Este nuevo registro quedó guardado y se suma a tu historial de evolución.</p>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              {INSTRUMENT.dimensions.map(d => {
                const s = results.perDim[d.id];
                return (
                  <div key={d.id} className="p-6 rounded-3xl bg-white border border-[#DDD6FE] shadow-sm space-y-4 hover:bg-[#EDE9FE] transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{d.emoji}</span>
                        <div>
                          <div className="font-bold text-base text-[#1E1040]">{d.name}</div>
                          <div className="text-[10px] text-[#6B5FA0] uppercase">Nivel: {s.color}</div>
                        </div>
                      </div>
                      <div className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                        s.color === 'rojo' ? 'bg-red-100 text-red-600 border-red-300' :
                        s.color === 'amarillo' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' :
                        'bg-green-100 text-green-700 border-green-500/30'
                      }`}>
                        {s.color}
                      </div>
                    </div>

                    <div className="flex h-2 w-full bg-white/80 rounded-full overflow-hidden border border-[#EDE9FE]">
                      <div style={{ width: `${(s.v / s.n) * 100}%` }} className="bg-[#22c55e]" />
                      <div style={{ width: `${(s.a / s.n) * 100}%` }} className="bg-[#f59e0b]" />
                      <div style={{ width: `${(s.r / s.n) * 100}%` }} className="bg-[#ef4444]" />
                    </div>

                    <div className="pt-2">
                      <p className="text-[11px] leading-relaxed text-[#3D2A8A] italic bg-white/80 p-3 rounded-xl border border-[#EDE9FE]">
                        {s.color === 'rojo' ? 'Se detectan áreas de mejora urgente.' : s.color === 'amarillo' ? 'Existen aspectos que requieren atención.' : 'La situación es mayormente positiva.'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="w-full md:w-80 space-y-4">

            {/* CTA card */}
            <div className="rounded-2xl bg-[#EDE9FE] border border-[#C4B5FD] p-5 space-y-3">
              <div className="text-sm font-black text-[#1E1040] leading-snug">
                Identificamos qué está bloqueando tu bienestar.
              </div>
              <p className="text-xs text-[#6B5FA0] leading-relaxed">
                Tu plan de acción personalizado tiene los pasos concretos y los recursos disponibles para ayudarte a avanzar hoy.
              </p>
              <Button
                onClick={() => setLocation("/prioridades")}
                className="w-full h-12 font-bold rounded-xl bg-[#5B21B6] shadow-lg shadow-primary/25 flex items-center justify-center gap-2"
                data-testid="button-go-prioridades"
              >
                <Target className="w-5 h-5" /> Ver mi plan de acción
              </Button>
            </div>

            <Button
              onClick={() => { localStorage.removeItem("korai_user_answers"); localStorage.removeItem("korai_user_plan_v1"); localStorage.removeItem("korai_user_sello_v1"); localStorage.removeItem("korai_context"); setLocation("/"); }}
              variant="outline"
              className="w-full h-10 border-red-400 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100 text-sm"
            >
              Salir
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentIndicator && !showCommentScreen) return null;

  const pct = Math.round(((currentIdx) / indicators.length) * 100);
  const dimActualInfo = INSTRUMENT.dimensions.find(d => d.id === currentIndicator?.dimension);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#F0F4F8', maxWidth: '520px', margin: '0 auto', position: 'relative' }}>

      {/* Level-up toast */}
      <AnimatePresence>
        {showLevelUp.show && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            style={{ position: 'fixed', top: '80px', left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 50, pointerEvents: 'none' }}
          >
            <div style={{ background: 'linear-gradient(90deg, #1A6B5E, #22A97A)', color: '#fff', padding: '10px 24px', borderRadius: '999px', fontWeight: 700, fontSize: '15px', boxShadow: '0 8px 24px rgba(26,107,94,0.4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⭐ ¡Listo! {showLevelUp.dimension} completado
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div style={{ background: '#1A6B5E', color: '#fff', padding: '14px 16px 10px', flexShrink: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '14px', flexShrink: 0 }}>K</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '15px' }}>Korai · Diagnóstico</div>
            <div style={{ fontSize: '12px', opacity: 0.75, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#5FE0C0', display: 'inline-block' }} />
              {showCommentScreen ? 'Último paso' : `${dimActualInfo?.emoji} ${dimActualInfo?.name}`}
            </div>
          </div>
          <div style={{ fontSize: '12px', opacity: 0.65 }}>{currentIdx}/{indicators.length}</div>
        </div>
        <div style={{ height: '4px', background: 'rgba(255,255,255,0.2)', borderRadius: '2px', overflow: 'hidden' }}>
          <div style={{ height: '100%', background: '#5FE0C0', borderRadius: '2px', width: `${showCommentScreen ? 100 : pct}%`, transition: 'width 0.5s ease' }} />
        </div>
      </div>

      {/* Messages area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>

        {!showCommentScreen ? (
          <>
            {chatMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', alignSelf: msg.type === 'bot' ? 'flex-start' : 'flex-end', flexDirection: msg.type === 'user' ? 'row-reverse' : 'row', maxWidth: '85%' }}
              >
                {msg.type === 'bot' && (
                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#1A6B5E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '11px', color: '#fff', flexShrink: 0, marginBottom: '2px' }}>K</div>
                )}
                <div>
                  {msg.dimName && msg.type === 'bot' && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#D1FAE5', color: '#065F46', borderRadius: '20px', padding: '3px 10px', fontSize: '11px', fontWeight: 700, marginBottom: '5px' }}>
                      {msg.dimEmoji} {msg.dimName}
                    </div>
                  )}
                  <div style={{
                    background: msg.type === 'bot' ? '#FFFFFF' : '#1A6B5E',
                    color: msg.type === 'bot' ? '#1C2B2A' : '#fff',
                    padding: '10px 14px',
                    borderRadius: msg.type === 'bot' ? '18px 18px 18px 4px' : '18px 18px 4px 18px',
                    fontSize: '15px',
                    lineHeight: 1.5,
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                  }}>
                    {msg.text}
                  </div>
                </div>
              </motion.div>
            ))}

            {isTyping && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', alignSelf: 'flex-start' }}>
                <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#1A6B5E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '11px', color: '#fff', flexShrink: 0 }}>K</div>
                <div style={{ background: '#fff', borderRadius: '18px 18px 18px 4px', padding: '12px 16px', display: 'flex', gap: '5px', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                  {[0, 0.15, 0.3].map((delay, i) => (
                    <motion.div key={i} style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#6B8683' }}
                      animate={{ y: [0, -5, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay }} />
                  ))}
                </div>
              </motion.div>
            )}
          </>
        ) : (
          /* Comment screen as chat bubble */
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', maxWidth: '85%' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#1A6B5E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '11px', color: '#fff', flexShrink: 0 }}>K</div>
              <div style={{ background: '#fff', padding: '10px 14px', borderRadius: '18px 18px 18px 4px', fontSize: '15px', lineHeight: 1.5, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', color: '#1C2B2A' }}>
                🎉 ¡Diagnóstico completado! Antes de cerrar, ¿querés dejarnos algún comentario sobre tu barrio? (opcional)
              </div>
            </div>
            <Textarea
              placeholder="Contanos lo que quieras: necesidades, reclamos, sugerencias..."
              style={{ minHeight: '120px', border: '1.5px solid #D1E8E4', borderRadius: '14px', padding: '12px', fontSize: '15px', resize: 'none', background: '#fff', color: '#1C2B2A', outline: 'none' }}
              value={comment}
              onChange={e => setComment(e.target.value)}
            />
            {submitError && (
              <div style={{ color: '#DC2626', fontSize: '13px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '10px', padding: '10px 14px' }}>
                {submitError}
              </div>
            )}
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Answer buttons */}
      {!showCommentScreen && chatReady && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ background: '#fff', borderTop: '1px solid #E2ECEA', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}
        >
          {([
            { value: 'rojo' as const, label: 'Me está costando mucho', sub: 'Situación difícil o urgente', border: '#FF4E4E', bg: '#FFF0F0', dot: '#FF4E4E' },
            { value: 'amarillo' as const, label: 'Estoy más o menos', sub: 'Puede mejorar con apoyo', border: '#F5A623', bg: '#FFFBF0', dot: '#F5A623' },
            { value: 'verde' as const, label: 'Estoy bien en esto', sub: 'Sin problemas por ahora', border: '#22A97A', bg: '#F0FDF7', dot: '#22A97A' },
          ]).map(opt => (
            <button key={opt.value} onClick={() => handleAnswerChat(opt.value)}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', background: opt.bg, border: `1.5px solid ${opt.border}`, borderRadius: '14px', padding: '11px 14px', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'transform 0.15s ease' }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'translateX(4px)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'translateX(0)')}
            >
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: opt.dot, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#1C2B2A' }}>{opt.label}</div>
                <div style={{ fontSize: '12px', color: '#6B8683', marginTop: '1px' }}>{opt.sub}</div>
              </div>
            </button>
          ))}
        </motion.div>
      )}

      {/* Comment submit button */}
      {showCommentScreen && (
        <div style={{ padding: '12px 16px', background: '#fff', borderTop: '1px solid #E2ECEA', flexShrink: 0 }}>
          <Button
            onClick={handleAfterComment}
            disabled={isPending}
            style={{ width: '100%', height: '48px', fontSize: '15px', fontWeight: 700, borderRadius: '14px', background: '#1A6B5E', color: '#fff', border: 'none', cursor: isPending ? 'wait' : 'pointer' }}
          >
            {isPending ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Guardando...</>
            ) : (
              <>Ver mi diagnóstico →</>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
