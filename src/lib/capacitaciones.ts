import { FileImage, FileText, FileVideo, Presentation, File as FileIcon, type LucideIcon } from "lucide-react";

export type TipoArchivo = "imagen" | "pdf" | "video" | "ppt" | "otro";

export interface ArchivoTema {
  url: string;
  nombre: string;
  tipo: TipoArchivo;
  mimeType: string;
}

export interface CapacitacionTema {
  id: string;
  nombre: string;
  descripcion: string;
  activo: boolean;
  archivos: ArchivoTema[];
  puntajeMinimo?: number;
  cantidadPreguntasExamen?: number;
  /** Textos que se imprimen en el certificado de este tema. Todo opcional. */
  certificado?: CertificadoTemaConfig;
  /** Último número de certificado emitido en el año (lo actualiza el servidor; se puede corregir a mano). */
  numeracionCertificado?: { anio: number; ultimo: number };
  createdAt?: any;
  updatedAt?: any;
}

export const DEFAULT_PUNTAJE_MINIMO = 70;

export type InstructorId = "facundo" | "ariel";

/**
 * Firmas de los socios de ARIFA (PNG con fondo transparente en /public/firmas).
 * Cada uno tiene dos sellos: el de licenciado (firma como instructor) y el de socio gerente (firma por ARIFA).
 * Si un archivo no está, el certificado sale igual, sin la imagen.
 */
export const FIRMANTES: Record<InstructorId, { nombre: string; licenciado: string; socioGerente: string }> = {
  facundo: { nombre: "Facundo G. Pedraza", licenciado: "/firmas/facundo-licenciado.png", socioGerente: "/firmas/facundo-socio-gerente.png" },
  ariel: { nombre: "Ariel Pérez", licenciado: "/firmas/ariel-licenciado.png", socioGerente: "/firmas/ariel-socio-gerente.png" },
};

export interface CertificadoTemaConfig {
  /** Prefijo de la numeración: MD → MD-2026-0001. */
  prefijo?: string;
  /** Título que va en el certificado (si está vacío, el nombre del tema). */
  titulo?: string;
  /** Cómo se nombra al participante: "conductor/a", "trabajador/a"… */
  rolParticipante?: string;
  contenidos?: string;
  /** Texto libre: "75 minutos", "2 horas". */
  cargaHoraria?: string;
  modalidad?: "virtual" | "presencial";
  lugar?: string;
  /** Uno o los dos. Con uno: su sello de licenciado + el de socio gerente del otro. Con los dos: los dos sellos de licenciado. */
  instructores?: InstructorId[];
  /** Pie izquierdo: normativa (ej. "Ley 24.449 · ISO 45001"). */
  normativa?: string;
  /** Pie derecho: aclaración legal. */
  aclaracion?: string;
}

export const PREFIJO_CERTIFICADO_DEFAULT = "CAP";

export function formatNumeroCertificado(prefijo: string, anio: number, n: number) {
  return `${(prefijo || PREFIJO_CERTIFICADO_DEFAULT).toUpperCase()}-${anio}-${String(n).padStart(4, "0")}`;
}

/** 35531169 → 35.531.169 (si no son solo números, lo deja como está). */
export function formatDni(dni: string) {
  const d = (dni || "").replace(/\D/g, "");
  return d.length >= 7 && d.length <= 9 ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : dni;
}

/** Datos que se imprimen en el certificado de aprobación (los devuelve /api/capacitaciones/certificado). */
export interface CertificadoCapacitacion {
  codigo: string; // id del intento aprobado, sirve como código de verificación
  numero: string; // MD-2026-0001
  nombre: string;
  apellido: string;
  dni: string;
  /** Línea opcional después del DNI: "Licencia clase E1". */
  datoExtra?: string;
  empresa: string;
  sede: string;
  tema: string;
  fecha: string; // ISO
  porcentaje?: number;
  config: CertificadoTemaConfig;
}
export const DEFAULT_CANTIDAD_PREGUNTAS_EXAMEN = 10;

export interface PersonalCapacitacion {
  id: string;
  empresaId: string;
  empresaNombre: string;
  nombre: string;
  apellido: string;
  dni: string;
  email?: string;
  sedeId?: string;
  sedeNombre?: string;
  /** Va en el certificado después del DNI, ej. "Licencia clase E1". */
  datoCertificado?: string;
  activo: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface OpcionPregunta {
  id: string;
  texto: string;
}

export interface PreguntaCapacitacion {
  id: string;
  temaId: string;
  enunciado: string;
  opciones: OpcionPregunta[];
  respuestaCorrectaId: string;
  puntaje: number;
  createdAt?: any;
  updatedAt?: any;
}

export function crearOpcionVacia(): OpcionPregunta {
  return { id: crypto.randomUUID(), texto: "" };
}

export interface IntentoExamen {
  id: string;
  personalId: string;
  empresaId: string;
  temaId: string;
  tipo: "previo" | "posterior";
  numeroIntento: number;
  preguntasIds: string[];
  opcionesOrden: Record<string, string[]>;
  estado: "en_progreso" | "finalizado";
  excluido?: boolean;
  respuestas?: Record<string, string>;
  puntajeObtenido?: number;
  puntajeMaximo?: number;
  porcentaje?: number;
  aprobado?: boolean;
  /** Solo en el examen previo: URLs del material del tema que la persona marcó como leído. */
  materialLeido?: string[];
  materialCompletoEn?: any;
  /** Solo en el examen final aprobado: número del certificado (MD-2026-0001). Editable desde el panel. */
  certificadoNumero?: string;
  iniciadoEn?: any;
  finalizadoEn?: any;
}

export type ProximoExamen =
  | { disponible: true; tipo: "previo" | "posterior"; numeroIntento: number }
  | { disponible: false; motivo: string };

export function determinarProximoExamen(intentos: IntentoExamen[]): ProximoExamen {
  const activos = intentos.filter(i => i.estado === "finalizado" && !i.excluido);
  const previo = activos.find(i => i.tipo === "previo");
  if (!previo) return { disponible: true, tipo: "previo", numeroIntento: 1 };

  const posteriores = activos.filter(i => i.tipo === "posterior").sort((a, b) => a.numeroIntento - b.numeroIntento);
  if (posteriores.some(i => i.aprobado)) return { disponible: false, motivo: "Ya aprobaste este tema." };
  if (posteriores.length === 0) return { disponible: true, tipo: "posterior", numeroIntento: 1 };
  if (posteriores.length === 1) return { disponible: true, tipo: "posterior", numeroIntento: 2 };
  return { disponible: false, motivo: "Debés recapacitarte antes de un nuevo intento. Contactá a tu empresa o al administrador." };
}

/** Fase en la que está una persona dentro del circuito de un tema. */
export type FaseCapacitacion = "previo" | "material" | "final" | "aprobado" | "recapacitar";

/** Material del tema que la persona todavía no marcó como leído. */
export function materialPendiente(archivos: { url: string }[], leidos: string[] = []): string[] {
  return archivos.map(a => a.url).filter(url => !leidos.includes(url));
}

/** El examen previo vigente (finalizado y no excluido), donde se guarda la lectura del material. */
export function previoVigente(intentos: IntentoExamen[]): IntentoExamen | undefined {
  return intentos.find(i => i.tipo === "previo" && i.estado === "finalizado" && !i.excluido);
}

export function detectarTipoArchivo(file: File): TipoArchivo {
  const mime = file.type || "";
  const name = file.name.toLowerCase();

  if (mime.startsWith("image/")) return "imagen";
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (
    mime === "application/vnd.ms-powerpoint" ||
    mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    name.endsWith(".ppt") || name.endsWith(".pptx")
  ) return "ppt";

  // Fallback por extensión: algunos navegadores/SO entregan File.type vacío
  if (/\.(jpe?g|png|gif|webp|bmp|svg)$/.test(name)) return "imagen";
  if (/\.(mp4|mov|avi|webm|mkv)$/.test(name)) return "video";
  return "otro";
}

export const TIPO_META: Record<TipoArchivo, { icon: LucideIcon; color: string; label: string }> = {
  imagen: { icon: FileImage, color: "#16a34a", label: "Imagen" },
  pdf: { icon: FileText, color: "#dc2626", label: "PDF" },
  video: { icon: FileVideo, color: "#7c3aed", label: "Video" },
  ppt: { icon: Presentation, color: "#ea580c", label: "PowerPoint" },
  otro: { icon: FileIcon, color: "#6b7280", label: "Archivo" },
};
