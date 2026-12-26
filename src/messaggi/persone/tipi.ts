/* Un messaggio coi suoi dati tecnici, un dispositivo, una persona. */
import type { ConSlide } from "../slide";

/** Chi non ha un nome. La persona e il dispositivo sono due cose diverse. */
export const NON_IDENTIFICATO = "Non identificato";

type Testo = string | number;
/* I messaggi vecchi hanno le chiavi corte, quelli nuovi le chiavi intere. */
export interface Contesto {
  deviceModel?: string;
  physicalRes?: string;
  igTailId?: string;
}
export interface Hardware {
  gpu?: string;
  g?: string;
  screen?: string;
  s?: string;
  cores?: Testo;
  c?: Testo;
  memory?: Testo;
  m?: Testo;
  ram?: Testo;
  pixelRatio?: Testo;
  colorDepth?: Testo;
  maxTouchPoints?: Testo;
  mediaDeviceCount?: Testo;
  extraSensors?: string;
  inputDeviceCount?: number;
  inputDeviceIds?: string[];
  battery?: { level?: Testo; charging?: boolean };
  detailedWebGL?: { vendor?: string; renderer?: string; maxTextureSize?: Testo; extensionsCount?: Testo };
  igContext?: Contesto;
}
export interface Software {
  canvasSample?: string;
  c?: string;
  audioSample?: string;
  a?: string;
  mathSample?: { pi?: unknown };
  webglSceneSample?: string;
  fontMetricsSample?: string;
  clockResolution?: Testo;
  layoutRectsSample?: string;
  userAgent?: string;
  platform?: string;
  historyLength?: number;
  automationSignal?: string;
  incognito?: string | boolean;
  storage?: string;
  plugins?: string;
  fontsDetected?: string[];
  pdfViewerEnabled?: boolean;
  doNotTrack?: Testo;
  permissions?: Record<string, string>;
  performanceMemory?: string | { usedJSHeapSize?: Testo; totalJSHeapSize?: Testo; jsHeapSizeLimit?: Testo };
  advancedMedia?: { darkMode?: boolean; highContrast?: boolean; reducedMotion?: boolean; colorGamut?: string };
}
export interface Rete {
  ip?: string;
  country?: string;
  city?: string;
  region?: string;
  userAgent?: string;
  ua?: string;
  netHint?: string;
  netProvider?: string;
  referer?: string;
  connectionType?: string;
  downlink?: Testo;
  rtt?: Testo;
  saveData?: boolean;
}
export interface Comportamento {
  cmk?: string;
  clientMark?: string;
  sessionTimeSeconds?: number;
  maxScrollDepth?: number;
  clicks?: number;
  repeatClicks?: number;
  pointerDistance?: number;
  keyEvents?: number;
  keyPaceMs?: number;
  corrections?: number;
  blurCount?: number;
  pastes?: number;
  copies?: number;
  cuts?: number;
  fieldAutoFilled?: boolean;
  fieldDurations?: Record<string, number>;
  orientationSample?: { alpha?: number; beta?: number; gamma?: number };
}
export interface Avanzati {
  hardware?: Hardware;
  h?: Hardware;
  software?: Software;
  s?: Software;
  network?: Rete;
  n?: Rete;
  behavior?: Comportamento;
  b?: Comportamento;
  browser?: { userAgent?: string };
}
export interface Dispositivo {
  userAgent?: string;
  language?: string;
  platform?: string;
  screenResolution?: string;
  timezone?: string;
  location?: { city?: string; country?: string };
}
/** L'ora come la da' il database. */
export interface Istante {
  toDate: () => Date;
  toMillis: () => number;
  seconds: number;
}

/** Un messaggio letto dal database, coi dati tecnici gia' aperti. */
export interface Messaggio extends ConSlide {
  createdAt?: Istante | null;
  deviceInfo?: Dispositivo;
  parsedAdvanced?: Avanzati | null;
  /** Messo a mano in un gruppo. */
  profileGroupId?: string;
}
/** Cio' che si sa di un dispositivo, scritto da chi usa la dashboard. */
export interface Profilo {
  name?: string;
  possibleAliases?: string[];
  instagram?: string;
  customInstagrams?: string[];
  removedInstagrams?: string[];
  excludeFromAutoGrouping?: boolean;
  linkedToProfileId?: string;
  ignoredFromAnalytics?: boolean;
  /** Le proposte di unione respinte: il primo dispositivo del gruppo proposto. */
  dismissedMatches?: string[];
}
export type Profili = Record<string, Profilo>;

export interface Impronta {
  canvas: string;
  audio: string;
  gpu: string;
  screen: string;
  cores: Testo;
  rects: string;
  math: string;
  hwSeed: string;
  hwSeedExtended: string;
  seed: string;
  token: string;
  pixelRatio: string;
  colorDepth: string;
  webglVendor: string;
  maxTexture: string;
  webglScene: string;
  fontMetrics: string;
  timerRes: string;
  igContext: Contesto | null;
  userAgent: string;
  clientMark: string;
  isApple: boolean;
}
export interface Proposta {
  macroId: string;
  dismissKey: string;
  confidence: number;
  reasons: string[];
}
export interface Persona {
  id: string;
  profileIds: string[];
  name: string;
  possibleAliases: string[];
  instagrams: string[];
  msgCount: number;
  totalTime: number;
  lastIp: string;
  mostRecentMsg?: Messaggio;
  linkReasons: Record<string, string[]>;
  compFootprints: Record<string, Impronta>;
  suggestions: Proposta[];
  isLegacyIdentity: boolean;
}

export interface Coppia {
  /** Quella che resta: ha piu' messaggi. */ a: Persona;
  b: Persona;
  proposta: Proposta;
}
