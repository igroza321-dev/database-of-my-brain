import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import {
  Search,
  Plus,
  Trash2,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Download,
  Upload,
  BookOpen,
  Network,
  CheckCircle2,
  Clock,
  X,
  Edit3,
  Eye,
  Undo2,
  ChevronRight,
  FileText,
  PlayCircle,
  Film,
  BookMarked,
  Link2,
  Cloud,
  Image,
  Loader2,
  AlertCircle,
  Layers,
  History,
  Unlink,
  Minimize2,
  Maximize,
  Sparkles,
  Copy,
  Check,
  FolderPlus,
  Pencil,
  MousePointer2,
  Hand,
  BarChart3,
  Menu,
  Flame,
  ArrowLeft,
  Shuffle,
  RotateCcw,
  Archive,
  RefreshCw,
  Moon,
  Wand2,
  GitBranch,
  MoreVertical,
  Play,
  Frame,
} from 'lucide-react';

// ============================================================================
// Типы данных: spaces, nodes, edges, cards, review_logs (SM-2)
// ============================================================================

export interface Space {
  id: string;
  name: string;
  color: string;
  enableTimeline?: boolean;
  archived?: boolean;
  created_at: string;
}

export type SourceType = 'article' | 'video' | 'film' | 'book' | 'other';

export interface NodeSource {
  id: string;
  url: string;
  label?: string;
  type?: SourceType;
}

export interface KnowledgeNode {
  id: string;
  space_id: string;
  title: string;
  content: string;
  tags?: string[];
  dateStart?: string;
  dateEnd?: string;
  timelineDate?: string;
  sources?: NodeSource[];
  x: number;
  y: number;
  color: string;
  created_at: string;
  updated_at: string;
}

const RU_MONTH_MAP: Record<string, number> = {
  'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'ма': 5, 'июн': 6,
  'июл': 7, 'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12,
};

interface TimelinePoint {
  year: number;
  month?: number;
  day?: number;
  sortKey: number;
  decimalYear: number;
}

interface ResolvedTimeline {
  start: TimelinePoint;
  end?: TimelinePoint;
  isPeriod: boolean;
  label: string;
  durationLabel?: string;
  fromExplicit: boolean;
}

function formatDateRuShort(pt: TimelinePoint): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  if (pt.month && pt.day) return `${pad2(pt.day)}.${pad2(pt.month)}.${pt.year}`;
  if (pt.month) return `${pad2(pt.month)}.${pt.year}`;
  return String(pt.year);
}

function ruDurationLabel(start: TimelinePoint, end: TimelinePoint): string {
  const years = end.year - start.year;
  if (years >= 1) {
    const mod10 = years % 10;
    const mod100 = years % 100;
    const word =
      mod100 >= 11 && mod100 <= 14
        ? 'лет'
        : mod10 === 1
        ? 'год'
        : mod10 >= 2 && mod10 <= 4
        ? 'года'
        : 'лет';
    return `${years} ${word}`;
  }
  const months = (end.month || 1) - (start.month || 1);
  if (months >= 1) return `${months} мес.`;
  const days = (end.day || 1) - (start.day || 1);
  if (days >= 1) return `${days} дн.`;
  return '';
}

function parseSingleTimelinePoint(raw?: string | null): TimelinePoint | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  const mIso = s.match(/^(\d{3,4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  if (mIso) {
    const year = Number(mIso[1]);
    const month = Math.min(12, Math.max(1, Number(mIso[2])));
    const day = mIso[3] ? Math.min(31, Math.max(1, Number(mIso[3]))) : undefined;
    return {
      year,
      month,
      day,
      sortKey: year * 10000 + month * 100 + (day || 0),
      decimalYear: year + (month - 1) / 12 + ((day || 1) - 1) / 365,
    };
  }

  const mDot = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{3,4})$/);
  if (mDot) {
    const day = Math.min(31, Math.max(1, Number(mDot[1])));
    const month = Math.min(12, Math.max(1, Number(mDot[2])));
    const year = Number(mDot[3]);
    return {
      year,
      month,
      day,
      sortKey: year * 10000 + month * 100 + day,
      decimalYear: year + (month - 1) / 12 + (day - 1) / 365,
    };
  }

  const mRu = s.match(/(\d{1,2})\s+(январ[ьяе]?|феврал[ьяе]?|март[ае]?|апрел[ьяе]?|ма[йяе]|июн[ьяе]?|июл[ьяе]?|август[ае]?|сентябр[ьяе]?|октябр[ьяе]?|ноябр[ьяе]?|декабр[ьяе]?)\s+(\d{3,4})/i);
  if (mRu) {
    const day = Math.min(31, Math.max(1, Number(mRu[1])));
    const monthWord = mRu[2].toLowerCase();
    let month = 1;
    for (const [prefix, num] of Object.entries(RU_MONTH_MAP)) {
      if (monthWord.startsWith(prefix)) { month = num; break; }
    }
    const year = Number(mRu[3]);
    return {
      year,
      month,
      day,
      sortKey: year * 10000 + month * 100 + day,
      decimalYear: year + (month - 1) / 12 + (day - 1) / 365,
    };
  }

  const mExactYear = s.match(/^(\d{3,4})$/);
  if (mExactYear) {
    const year = Number(mExactYear[1]);
    if (year >= 100 && year <= 2200) {
      return { year, sortKey: year * 10000, decimalYear: year };
    }
  }

  const mEmbIso = s.match(/(\d{3,4})-(\d{1,2})(?:-(\d{1,2}))?/);
  if (mEmbIso) {
    const year = Number(mEmbIso[1]);
    const month = Math.min(12, Math.max(1, Number(mEmbIso[2])));
    const day = mEmbIso[3] ? Math.min(31, Math.max(1, Number(mEmbIso[3]))) : undefined;
    return {
      year,
      month,
      day,
      sortKey: year * 10000 + month * 100 + (day || 0),
      decimalYear: year + (month - 1) / 12 + ((day || 1) - 1) / 365,
    };
  }

  const mYear = s.match(/(?:^|\D)(\d{3,4})(?:\D|$)/);
  if (mYear) {
    const year = Number(mYear[1]);
    if (year >= 100 && year <= 2200) {
      return { year, sortKey: year * 10000, decimalYear: year };
    }
  }
  return null;
}

function splitDateRange(raw?: string | null): { dateStart?: string; dateEnd?: string } {
  if (!raw) return {};
  const s = raw.trim();
  if (!s) return {};
  const mRange = s.match(/^(.+?)\s*[–—]\s*(.+)$/) || s.match(/^(\d{3,4})\s*-\s*(\d{3,4})$/);
  if (mRange) {
    const p1 = mRange[1].trim();
    const p2 = mRange[2].trim();
    if (parseSingleTimelinePoint(p1) && parseSingleTimelinePoint(p2)) {
      return { dateStart: p1, dateEnd: p2 };
    }
  }
  return { dateStart: s };
}

function normalizeDateField(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim();
  return s ? s : undefined;
}

function resolveEntityTimeline(
  title: string,
  dateStart?: string,
  dateEnd?: string,
  legacyTimelineDate?: string
): ResolvedTimeline | null {
  const ds = normalizeDateField(dateStart);
  const de = normalizeDateField(dateEnd);
  if (ds) {
    const startPt = parseSingleTimelinePoint(ds);
    if (!startPt) return null;
    const endPtRaw = de ? parseSingleTimelinePoint(de) : null;
    if (endPtRaw && endPtRaw.decimalYear >= startPt.decimalYear) {
      const isPeriod = endPtRaw.sortKey > startPt.sortKey;
      const label = isPeriod
        ? `${formatDateRuShort(startPt)}–${formatDateRuShort(endPtRaw)}`
        : formatDateRuShort(startPt);
      const durationLabel = isPeriod ? ruDurationLabel(startPt, endPtRaw) : undefined;
      return {
        start: startPt,
        end: isPeriod ? endPtRaw : undefined,
        isPeriod,
        label,
        durationLabel: durationLabel || undefined,
        fromExplicit: true,
      };
    }
    return {
      start: startPt,
      isPeriod: false,
      label: formatDateRuShort(startPt),
      fromExplicit: true,
    };
  }

  const source = normalizeDateField(legacyTimelineDate) || title;
  if (!source) return null;

  const mRange = source.match(/(?:^|\D)(\d{3,4})\s*[–—-]\s*(\d{3,4})(?:\D|$)/);
  if (mRange) {
    const y1 = Number(mRange[1]);
    const y2 = Number(mRange[2]);
    if (y1 >= 100 && y1 <= 2200 && y2 >= y1 && y2 <= 2200) {
      const start: TimelinePoint = { year: y1, sortKey: y1 * 10000, decimalYear: y1 };
      const end: TimelinePoint = { year: y2, sortKey: y2 * 10000, decimalYear: y2 };
      const isPeriod = y2 > y1;
      return {
        start,
        end: isPeriod ? end : undefined,
        isPeriod,
        label: isPeriod ? `${y1}–${y2}` : String(y1),
        durationLabel: isPeriod ? ruDurationLabel(start, end) : undefined,
        fromExplicit: Boolean(legacyTimelineDate),
      };
    }
  }

  const single = parseSingleTimelinePoint(source);
  if (!single) return null;
  return {
    start: single,
    isPeriod: false,
    label: formatDateRuShort(single),
    fromExplicit: Boolean(legacyTimelineDate),
  };
}

export interface CanvasZone {
  id: string;
  space_id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  content: string;
  tags?: string[];
  dateStart?: string;
  dateEnd?: string;
  timelineDate?: string;
  sources?: NodeSource[];
  created_at: string;
  updated_at: string;
}

function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
}

function normalizeTags(input?: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const clean = normalizeTag(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export interface KnowledgeEdge {
  id: string;
  source_id: string;
  target_id: string;
  created_at: string;
}

export interface Flashcard {
  id: string;
  node_id: string;
  front: string;
  back: string;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  due_at: string;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SM2Quality = 1 | 3 | 4 | 5;

export interface ReviewLog {
  id: string;
  card_id: string;
  node_id: string;
  quality: SM2Quality;
  previous_ease_factor: number;
  new_ease_factor: number;
  previous_interval_days: number;
  new_interval_days: number;
  previous_repetitions: number;
  new_repetitions: number;
  previous_due_at: string;
  previous_last_reviewed_at: string | null;
  reviewed_at: string;
}

export interface LearningDatabase {
  version: number;
  spaces: Space[];
  nodes: KnowledgeNode[];
  zones?: CanvasZone[];
  edges: KnowledgeEdge[];
  cards: Flashcard[];
  review_logs: ReviewLog[];
}

interface SM2Result {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  due_at: string;
  label: string;
}

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'info' | 'error';
}

interface ParsedImportCard {
  nodeTitle: string;
  front: string;
  back: string;
  sources?: NodeSource[];
  content?: string;
}

interface ParsedImportGroup {
  nodeTitle: string;
  sources?: NodeSource[];
  content?: string;
  dateStart?: string;
  dateEnd?: string;
  cards: { front: string; back: string }[];
}

// ============================================================================
// Константы и палитра (12 цветов)
// ============================================================================

const STORAGE_KEY = 'neurograph_v2_db';
const DOT_RADIUS_BASE = 7;
const DOT_RADIUS_MAX = 11;
const LOD_FAR_THRESHOLD = 0.65;
const DEFAULT_ACCENT = '#8b5cf6';

export const NODE_COLORS = [
  { id: '#8b5cf6', label: 'Фиолетовый' },
  { id: '#6366f1', label: 'Индиго' },
  { id: '#06b6d4', label: 'Циан' },
  { id: '#14b8a6', label: 'Бирюзовый' },
  { id: '#10b981', label: 'Изумрудный' },
  { id: '#84cc16', label: 'Лаймовый' },
  { id: '#eab308', label: 'Золотой' },
  { id: '#f59e0b', label: 'Янтарный' },
  { id: '#f97316', label: 'Оранжевый' },
  { id: '#f43f5e', label: 'Коралловый' },
  { id: '#ec4899', label: 'Розовый' },
  { id: '#94a3b8', label: 'Сланцевый' },
];

const SOURCE_TYPES: { id: SourceType; label: string }[] = [
  { id: 'article', label: 'Статья' },
  { id: 'video', label: 'Видео' },
  { id: 'film', label: 'Фильм' },
  { id: 'book', label: 'Книга' },
  { id: 'other', label: 'Другое' },
];

function SourceTypeIcon({ type, className = 'w-3 h-3 shrink-0' }: { type?: SourceType; className?: string }) {
  switch (type) {
    case 'video':
      return <PlayCircle className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'book':
      return <BookMarked className={className} />;
    case 'other':
      return <Link2 className={className} />;
    case 'article':
    default:
      return <FileText className={className} />;
  }
}

function normalizeSourceType(raw: unknown): SourceType {
  if (raw === 'video' || raw === 'film' || raw === 'book' || raw === 'other' || raw === 'article') {
    return raw;
  }
  return 'article';
}

function parseSourcesField(item: Record<string, unknown>): NodeSource[] {
  const result: NodeSource[] = [];
  if (Array.isArray(item.sources)) {
    for (const s of item.sources) {
      if (!s || typeof s !== 'object') continue;
      const rec = s as Record<string, unknown>;
      const url = normalizeUrl(typeof rec.url === 'string' ? rec.url : undefined);
      if (!url) continue;
      result.push({
        id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : generateId('src'),
        url,
        label: typeof rec.label === 'string' && rec.label.trim() ? rec.label.trim() : undefined,
        type: normalizeSourceType(rec.type),
      });
    }
  }
  const singleUrl = normalizeUrl(
    typeof item.sourceUrl === 'string'
      ? item.sourceUrl
      : typeof item.url === 'string'
      ? item.url
      : undefined
  );
  if (singleUrl && !result.some((r) => r.url === singleUrl)) {
    result.push({
      id: generateId('src'),
      url: singleUrl,
      label: typeof item.sourceLabel === 'string' && item.sourceLabel.trim() ? item.sourceLabel.trim() : undefined,
      type: 'article',
    });
  }
  return result;
}

type AISourcesMode = 'none' | 'optional' | 'required';
type AIOriginMode = 'topic' | 'material';
type AINotesMode = 'single' | 'multiple';
type AINoteLength = 'short' | 'medium' | 'detailed';

function ruPlural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

function buildAINotePrompt(opts: {
  noteLength: AINoteLength;
  sourcesMode: AISourcesMode;
  originMode: AIOriginMode;
  topicHint: string;
  notesMode: AINotesMode;
  includeDates?: boolean;
}): string {
  const subject = opts.topicHint.trim()
    ? opts.topicHint.trim()
    : opts.originMode === 'topic'
    ? '[УКАЖИТЕ ТЕМУ]'
    : '[ВСТАВЬТЕ ВАШ МАТЕРИАЛ ИЛИ ТЕКСТ]';

  const lengthRule =
    opts.noteLength === 'short'
      ? '- Длина заметки: короткая (ёмкое резюме, 3–6 тезисов, без воды).'
      : opts.noteLength === 'medium'
      ? '- Длина заметки: средняя (сбалансированный конспект с заголовками ## и примерами).'
      : '- Длина заметки: подробная (глубокий структурированный разбор с разделами ##, деталями, примерами и блоками кода там, где уместно).';

  const intro =
    opts.notesMode === 'single'
      ? 'Создай 1 качественную заметку'
      : 'Создай несколько отдельных качественных заметок';

  const originLine =
    opts.originMode === 'topic'
      ? `по теме: ${subject}.`
      : `строго на основе следующего материала:\n${subject}`;

  const sourcesRule =
    opts.sourcesMode === 'none'
      ? '- Источники: не добавляй — оставь "sources": [].'
      : opts.sourcesMode === 'optional'
      ? '- Источники: добавляй только реально существующие и проверенные ссылки (type: "article" | "video" | "film" | "book" | "other"). Если не уверен в точности URL, оставь "sources": []. Никогда не выдумывай ссылки.'
      : '- Источники: обязательно укажи реальные, проверенные источники (type: "article" | "video" | "film" | "book" | "other"). НИКОГДА не выдумывай URL — если ссылку невозможно проверить, не подставляй вымышленную.';

  const sourcesExample =
    opts.sourcesMode === 'none'
      ? '[]'
      : `[\n    { "url": "https://...", "label": "Название источника", "type": "article" }\n  ]`;

  const datesLines = opts.includeDates
    ? `\n  "dateStart": "YYYY или YYYY-MM-DD",\n  "dateEnd": "YYYY или YYYY-MM-DD (или null для события одного дня/года)",`
    : '';

  const datesRule = opts.includeDates
    ? '\n- Заголовок и даты: пиши чистое название БЕЗ годов в скобках (например, "Война за независимость США", а НЕ "Война за независимость (1775–1783)"). Даты выноси в поля "dateStart" и необязательное "dateEnd" (формат YYYY, YYYY-MM или YYYY-MM-DD). Для события одного дня/года оставь "dateEnd": null или опусти. Если точная дата неизвестна или не подтверждена — не выдумывай её.'
    : '';

  const singleSchema = `{
  "node": "${opts.includeDates ? 'Война за независимость США' : 'Название заметки'}",${datesLines}
  "content": "## Краткое введение\\n\\nКороткий понятный абзац.\\n\\n## Ключевые идеи\\n- **Пункт 1:** пояснение\\n- **Пункт 2:** пояснение",
  "sources": ${sourcesExample},
  "cards": []
}`;

  const schemaBlock =
    opts.notesMode === 'single'
      ? `Верни ТОЛЬКО валидный JSON-объект (внутри блока \`\`\`json или чистым JSON) строго в таком формате:\n${singleSchema}`
      : `Верни ТОЛЬКО валидный JSON-массив заметок (внутри блока \`\`\`json или чистым JSON) строго в таком формате:\n[\n${singleSchema
          .split('\n')
          .map((l) => '  ' + l)
          .join('\n')}\n]`;

  return `${intro} ${originLine}

Требования к качеству и точности:
- Оформи заметку в чистом, понятном Markdown: заголовки ##, списки, короткие читаемые абзацы, жирные акценты и блоки кода там, где они уместны.
${lengthRule}
- Строгая фактическая точность: используй ТОЛЬКО проверенные факты. НИКОГДА не выдумывай даты, числа, цитаты или URL. Если какой-то факт нельзя подтвердить, опусти его или явно отметь как неподтверждённый.${datesRule}
${sourcesRule}
- Не добавляй поле tags и лишние комментарии вне JSON.

${schemaBlock}`;
}

function buildAICardsPrompt(opts: {
  nodeTitle: string;
  nodeContent: string;
  cardCount: number;
  useNodeContent: boolean;
}): string {
  const count = Math.max(1, Math.min(100, Math.floor(Number.isFinite(opts.cardCount) ? opts.cardCount : 5)));
  const title = opts.nodeTitle.trim() || 'Заметка';
  const hasContent = opts.useNodeContent && opts.nodeContent.trim().length > 0;
  const materialBlock = hasContent
    ? `\n\nОпирайся строго на текст этой заметки:\n"""\n${opts.nodeContent.trim()}\n"""`
    : '';

  return `Создай ровно ${count} ${ruPlural(count, 'карточку', 'карточки', 'карточек')} для интервального повторения (SM-2) по теме заметки «${title}».${materialBlock}

Требования:
- Строгая фактическая точность: используй ТОЛЬКО проверенные факты. НИКОГДА не выдумывай даты, числа, цитаты или ссылки.
- Каждая карточка — один чёткий вопрос ("front") и краткий точный ответ ("back") без воды.
- Верни ТОЛЬКО валидный JSON-массив (внутри блока \`\`\`json или чистым JSON) либо строки вида Вопрос | Ответ:
[
  {
    "front": "Чёткий вопрос для запоминания",
    "back": "Краткий и точный ответ"
  }
]`;
}

const RATING_OPTIONS: {
  quality: SM2Quality;
  label: string;
  keyHint: string;
  colorClass: string;
}[] = [
  {
    quality: 1,
    label: 'Снова',
    keyHint: '1',
    colorClass:
      'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 hover:border-rose-400/60',
  },
  {
    quality: 3,
    label: 'Трудно',
    keyHint: '2',
    colorClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-400/60',
  },
  {
    quality: 4,
    label: 'Хорошо',
    keyHint: '3',
    colorClass:
      'border-violet-500/35 bg-violet-500/12 text-violet-200 hover:bg-violet-500/25 hover:border-violet-400/70',
  },
  {
    quality: 5,
    label: 'Легко',
    keyHint: '4',
    colorClass:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400/60',
  },
];

// ============================================================================
// Утилиты, SM-2 и парсер импорта от ИИ
// ============================================================================

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function normalizeUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return undefined;
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Материал';
  }
}

function copyTextFallback(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyTextFallback(text);
    }
  }
  return copyTextFallback(text);
}

function buildImportGroups(cards: ParsedImportCard[]): ParsedImportGroup[] {
  const map = new Map<string, ParsedImportGroup>();
  for (const c of cards) {
    const key = c.nodeTitle.trim().toLowerCase() || 'новая заметка';
    if (!map.has(key)) {
      map.set(key, {
        nodeTitle: c.nodeTitle.trim() || 'Новая заметка',
        sources: [],
        content: c.content,
        cards: [],
      });
    }
    const g = map.get(key)!;
    if (c.sources && c.sources.length > 0) {
      if (!g.sources) g.sources = [];
      for (const s of c.sources) {
        if (!g.sources.some((x) => x.url === s.url)) g.sources.push(s);
      }
    }
    if (!g.content && c.content) g.content = c.content;
    g.cards.push({ front: c.front, back: c.back });
  }
  return Array.from(map.values());
}

function parseAIImportInput(raw: string): {
  cards: ParsedImportCard[];
  groups: ParsedImportGroup[];
  mode: 'json' | 'lines' | 'empty' | 'error';
  error?: string;
} {
  const text = raw.trim();
  if (!text) return { cards: [], groups: [], mode: 'empty' };

  const jsonCandidates: string[] = [text];
  // 1) Снимаем ТОЛЬКО внешнюю обёртку ```json ... ``` (якоря ^ и $), не обрезая ``` внутри "content"
  const outerStripped = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  if (outerStripped && outerStripped !== text) {
    jsonCandidates.push(outerStripped);
  }
  // 2) Извлекаем от первой { / [ до ПОСЛЕДНЕЙ } / ], если вокруг JSON есть обычный текст
  for (const source of [outerStripped || text, text]) {
    const firstObj = source.indexOf('{');
    const lastObj = source.lastIndexOf('}');
    const firstArr = source.indexOf('[');
    const lastArr = source.lastIndexOf(']');
    const slices: { pos: number; str: string }[] = [];
    if (firstObj !== -1 && lastObj > firstObj) {
      slices.push({ pos: firstObj, str: source.slice(firstObj, lastObj + 1).trim() });
    }
    if (firstArr !== -1 && lastArr > firstArr) {
      slices.push({ pos: firstArr, str: source.slice(firstArr, lastArr + 1).trim() });
    }
    slices.sort((a, b) => a.pos - b.pos);
    for (const sl of slices) {
      if (!jsonCandidates.includes(sl.str)) {
        jsonCandidates.push(sl.str);
      }
    }
  }

  let parsedJson: unknown = undefined;
  let hasParsedJson = false;
  let lastJsonError: string | null = null;
  let looksLikeJson = false;

  for (const cand of jsonCandidates) {
    if (!cand.startsWith('{') && !cand.startsWith('[')) continue;
    looksLikeJson = true;
    try {
      parsedJson = JSON.parse(cand);
      hasParsedJson = true;
      break;
    } catch (err) {
      if (err instanceof Error) lastJsonError = err.message;
    }
  }

  if (hasParsedJson) {
    try {
      const parsed = parsedJson;
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const cards: ParsedImportCard[] = [];
      const groupMap = new Map<string, ParsedImportGroup>();

      const ensureGroup = (
        title: string,
        content?: string,
        sources?: NoteSource[],
        dateStart?: string,
        dateEnd?: string
      ): ParsedImportGroup => {
        const cleanTitle = title.trim() || 'Новая заметка';
        const key = cleanTitle.toLowerCase();
        if (!groupMap.has(key)) {
          groupMap.set(key, {
            nodeTitle: cleanTitle,
            sources: [],
            content,
            dateStart,
            dateEnd,
            cards: [],
          });
        }
        const g = groupMap.get(key)!;
        if (content && !g.content) g.content = content;
        if (dateStart && !g.dateStart) g.dateStart = dateStart;
        if (dateEnd && !g.dateEnd) g.dateEnd = dateEnd;
        if (sources && sources.length > 0) {
          if (!g.sources) g.sources = [];
          for (const s of sources) {
            if (!g.sources.some((x) => x.url === s.url)) g.sources.push(s);
          }
        }
        return g;
      };

      for (const item of arr) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const rawTitle = rec.node ?? rec.title ?? rec.topic ?? rec.category;
        const hasNodeTitle = typeof rawTitle === 'string' && rawTitle.trim().length > 0;
        const nodeTitle = hasNodeTitle ? rawTitle.trim() : 'Новая заметка';
        const sources = parseSourcesField(rec);
        const content =
          typeof rec.content === 'string' && rec.content.trim()
            ? rec.content.trim()
            : undefined;

        const rawDateStart = normalizeDateField(rec.dateStart ?? rec.date_start);
        const rawDateEnd = normalizeDateField(rec.dateEnd ?? rec.date_end);
        let parsedDateStart = rawDateStart;
        let parsedDateEnd = rawDateEnd;
        if (!parsedDateStart) {
          const legacyRaw = normalizeDateField(rec.timelineDate ?? rec.timeline_date ?? rec.date);
          if (legacyRaw) {
            const split = splitDateRange(legacyRaw);
            parsedDateStart = split.dateStart;
            if (!parsedDateEnd) parsedDateEnd = split.dateEnd;
          }
        }

        if (Array.isArray(rec.cards)) {
          const g = ensureGroup(nodeTitle, content, sources, parsedDateStart, parsedDateEnd);
          for (const sub of rec.cards) {
            if (!sub || typeof sub !== 'object') continue;
            const srec = sub as Record<string, unknown>;
            const front = String(srec.front ?? srec.question ?? srec.q ?? '').trim();
            const back = String(srec.back ?? srec.answer ?? srec.a ?? '').trim();
            if (!front || !back) continue;
            g.cards.push({ front, back });
            cards.push({
              nodeTitle: g.nodeTitle,
              front,
              back,
              sources,
              content,
            });
          }
          continue;
        }

        const front = String(rec.front ?? rec.question ?? rec.q ?? '').trim();
        const back = String(rec.back ?? rec.answer ?? rec.a ?? '').trim();
        if (front && back) {
          const g = ensureGroup(nodeTitle, content, sources, parsedDateStart, parsedDateEnd);
          g.cards.push({ front, back });
          cards.push({
            nodeTitle: g.nodeTitle,
            front,
            back,
            sources,
            content,
          });
          continue;
        }

        // Чистая заметка без карточек (node/title + content или sources)
        if (hasNodeTitle || content || (sources && sources.length > 0)) {
          ensureGroup(nodeTitle, content, sources, parsedDateStart, parsedDateEnd);
        }
      }

      const groups = Array.from(groupMap.values());
      if (groups.length > 0 || cards.length > 0) {
        return { cards, groups, mode: 'json' };
      }
      return {
        cards: [],
        groups: [],
        mode: 'error',
        error: 'JSON найден, но в нём нет ни заметок (node/content), ни карточек (front/back).',
      };
    } catch (err) {
      if (err instanceof Error) lastJsonError = err.message;
    }
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const cards: ParsedImportCard[] = [];
  for (const line of lines) {
    if (!line.includes('|')) continue;
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length >= 2 && parts[0] && parts[1]) {
      const url = parts[2] ? normalizeUrl(parts[2]) : undefined;
      cards.push({
        nodeTitle: 'Импортированная заметка',
        front: parts[0],
        back: parts[1],
        sources: url ? [{ id: generateId('src'), url, type: 'article' }] : [],
      });
    }
  }

  if (cards.length > 0) {
    return { cards, groups: buildImportGroups(cards), mode: 'lines' };
  }
  return {
    cards: [],
    groups: [],
    mode: 'error',
    error:
      looksLikeJson && lastJsonError
        ? `Ошибка разбора JSON: ${lastJsonError}. Проверьте кавычки, запятые и экранирование переносов строк.`
        : 'Формат не распознан. Вставьте JSON ({ "node", "sources", "cards": [...] }) либо строки вида: Вопрос | Ответ.',
  };
}

interface BacklinkItem {
  node: KnowledgeNode;
  spaceName: string;
  spaceColor: string;
  isOtherSpace: boolean;
}

function findBacklinks(
  targetNode: KnowledgeNode | null,
  allNodes: KnowledgeNode[],
  spaces: Space[]
): BacklinkItem[] {
  if (!targetNode) return [];
  const targetTitleLower = targetNode.title.trim().toLowerCase();
  if (!targetTitleLower) return [];
  const spaceMap = new Map(spaces.map((s) => [s.id, s]));
  const wikiRe = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  const results: BacklinkItem[] = [];

  for (const n of allNodes) {
    if (n.id === targetNode.id || !n.content) continue;
    wikiRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    let matched = false;
    while ((m = wikiRe.exec(n.content)) !== null) {
      if (m[1].trim().toLowerCase() === targetTitleLower) {
        matched = true;
        break;
      }
    }
    if (matched) {
      const sp = spaceMap.get(n.space_id);
      results.push({
        node: n,
        spaceName: sp?.name || 'Пространство',
        spaceColor: sp?.color || '#8b5cf6',
        isOtherSpace: n.space_id !== targetNode.space_id,
      });
    }
  }
  return results;
}

function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIntervalLabel(days: number, isRelearn = false): string {
  if (isRelearn || days === 0) return '10 мин';
  if (days === 1) return '1 дн.';
  if (days < 30) return `${days} дн.`;
  const months = days / 30;
  if (months < 12) {
    return `${Number.isInteger(months) ? months : months.toFixed(1)} мес.`;
  }
  const years = days / 365;
  return `${Number.isInteger(years) ? years : years.toFixed(1)} г.`;
}

function formatDueDate(isoDate: string): string {
  const now = Date.now();
  const target = new Date(isoDate).getTime();
  const diffMs = target - now;
  const diffMin = Math.round(diffMs / 60000);
  const diffHours = Math.round(diffMs / 3600000);
  const diffDays = Math.round(diffMs / 86400000);

  if (diffMs <= 0) {
    if (diffMin > -60) return 'Сейчас';
    if (diffHours > -24) return `Просроч. ${Math.abs(diffHours)} ч`;
    return `Просроч. ${Math.abs(diffDays)} дн.`;
  }
  if (diffMin < 60) return `Через ${diffMin} мин`;
  if (diffHours < 24) return `Через ${diffHours} ч`;
  if (diffDays === 1) return 'Завтра';
  return `Через ${diffDays} дн.`;
}

function isCardDue(card: Flashcard, nowMs: number = Date.now()): boolean {
  return new Date(card.due_at).getTime() <= nowMs;
}

function computeSM2(
  card: Pick<Flashcard, 'ease_factor' | 'interval_days' | 'repetitions'>,
  quality: SM2Quality,
  nowDate: Date = new Date()
): SM2Result {
  const ef = Number.isFinite(card.ease_factor) ? card.ease_factor : 2.5;
  const reps = Math.max(0, card.repetitions || 0);
  const interval = Math.max(0, card.interval_days || 0);

  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  const newEf = Math.max(1.3, Number((ef + delta).toFixed(2)));

  if (quality < 3) {
    const dueAt = new Date(nowDate.getTime() + 10 * 60 * 1000).toISOString();
    return {
      ease_factor: newEf,
      interval_days: 0,
      repetitions: 0,
      due_at: dueAt,
      label: formatIntervalLabel(0, true),
    };
  }

  let newInterval: number;
  if (reps === 0) {
    newInterval = quality === 5 ? 4 : 1;
  } else if (reps === 1) {
    newInterval = quality === 3 ? 4 : quality === 4 ? 6 : 8;
  } else {
    const base = Math.round(interval * newEf);
    if (quality === 3) {
      newInterval = Math.max(interval + 1, Math.round(interval * 1.2));
    } else if (quality === 4) {
      newInterval = Math.max(interval + 1, base);
    } else {
      newInterval = Math.max(interval + 2, Math.round(base * 1.3));
    }
  }

  const newReps = reps + 1;
  const dueAt = new Date(
    nowDate.getTime() + newInterval * 24 * 60 * 60 * 1000
  ).toISOString();

  return {
    ease_factor: newEf,
    interval_days: newInterval,
    repetitions: newReps,
    due_at: dueAt,
    label: formatIntervalLabel(newInterval),
  };
}

// ============================================================================
// Начальные демо-данные (Программирование + История США)
// ============================================================================

function createSeedDatabase(): LearningDatabase {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number) =>
    new Date(now - d * 24 * 3600 * 1000).toISOString();
  const daysFromNow = (d: number) =>
    new Date(now + d * 24 * 3600 * 1000).toISOString();

  const spaces: Space[] = [
    {
      id: 'sp_dev',
      name: 'Программирование',
      color: '#8b5cf6',
      enableTimeline: false,
      created_at: daysAgo(14),
    },
    {
      id: 'sp_us_history',
      name: 'История США',
      color: '#f59e0b',
      enableTimeline: true,
      created_at: daysAgo(10),
    },
  ];

  const nodes: KnowledgeNode[] = [
    // Программирование (обратите внимание: часть узлов с 0 карточек — это нормально)
    {
      id: 'n_ts',
      space_id: 'sp_dev',
      title: 'TypeScript',
      sources: [
        { id: 'src_ts_1', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', label: 'TypeScript Handbook', type: 'article' },
        { id: 'src_ts_2', url: 'https://www.youtube.com/results?search_query=typescript+full+course', label: 'Видеокурс по TS', type: 'video' },
      ],
      content:
        'Статически типизированное надмножество JavaScript.\n\n- Раннее обнаружение ошибок до запуска\n- Автодополнение и безопасный рефакторинг\n- Живая документация контрактов (`interface`, `type`)\n\nКомпилируется в обычный JS и стирает типы в рантайме.',
      x: 340,
      y: 230,
      color: '#6366f1',
      created_at: daysAgo(12),
      updated_at: daysAgo(2),
    },
    {
      id: 'n_generics',
      space_id: 'sp_dev',
      title: 'Generics и утилиты типов',
      content:
        'Обобщённые типы (`<T>`) для переиспользуемого кода.\n- `Partial<T>`, `Pick<T, K>`, `Omit<T, K>`\n- Ограничения `T extends Constraint`',
      x: 185,
      y: 125,
      color: '#8b5cf6',
      created_at: daysAgo(10),
      updated_at: daysAgo(3),
    },
    {
      id: 'n_async',
      space_id: 'sp_dev',
      title: 'Асинхронность и Promise',
      sources: [
        { id: 'src_async_1', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise', label: 'MDN Promise', type: 'article' },
      ],
      content:
        'Модель работы с отложенными операциями в **Event Loop**.\n- `pending`, `fulfilled`, `rejected`',
      x: 195,
      y: 335,
      color: '#06b6d4',
      created_at: daysAgo(9),
      updated_at: daysAgo(1),
    },
    {
      id: 'n_react',
      space_id: 'sp_dev',
      title: 'React и состояние',
      content:
        'Декларативные интерфейсы: `UI = f(state)`.\n- `useState`, `useReducer`, `useEffect`',
      x: 345,
      y: 95,
      color: '#ec4899',
      created_at: daysAgo(8),
      updated_at: daysAgo(1),
    },
    {
      id: 'n_http',
      space_id: 'sp_dev',
      title: 'HTTP и REST API',
      content:
        'Сетевой протокол клиент–сервер.\n- Методы `GET`, `POST`, `PUT`, `PATCH`, `DELETE`\n- Коды `2xx`, `4xx`, `5xx`',
      x: 355,
      y: 365,
      color: '#f97316',
      created_at: daysAgo(7),
      updated_at: daysAgo(2),
    },
    {
      id: 'n_sql',
      space_id: 'sp_dev',
      title: 'Реляционные БД и SQL',
      sources: [
        { id: 'src_sql_1', url: 'https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-WHERE', label: 'PostgreSQL Docs', type: 'article' },
      ],
      content:
        'Таблицы со строгой схемой и внешними ключами.\n- `WHERE`, `HAVING`, `JOIN`, `GROUP BY`',
      x: 525,
      y: 235,
      color: '#10b981',
      created_at: daysAgo(6),
      updated_at: daysAgo(1),
    },
    {
      id: 'n_btree',
      space_id: 'sp_dev',
      title: 'Индексы B-Tree',
      content:
        'Сбалансированное дерево, ускоряющее поиск с `O(N)` до **`O(log N)`**.',
      x: 675,
      y: 145,
      color: '#84cc16',
      created_at: daysAgo(5),
      updated_at: daysAgo(2),
    },
    {
      id: 'n_acid',
      space_id: 'sp_dev',
      title: 'Транзакции и ACID',
      content:
        'Atomicity, Consistency, Isolation, Durability.',
      x: 675,
      y: 325,
      color: '#14b8a6',
      created_at: daysAgo(4),
      updated_at: daysAgo(1),
    },

    // История США
    {
      id: 'u_rev',
      space_id: 'sp_us_history',
      title: 'Американская революция',
      sources: [
        { id: 'src_rev_1', url: 'https://www.britannica.com/event/American-Revolution', label: 'Britannica', type: 'article' },
        { id: 'src_rev_2', url: 'https://www.imdb.com/title/tt0472027/', label: 'John Adams (сериал)', type: 'film' },
      ],
      content:
        'Война 13 колоний за независимость (1775–1783).\n- **1776** — Декларация независимости\n- **1783** — Парижский мир',
      x: 230,
      y: 195,
      color: '#f43f5e',
      created_at: daysAgo(10),
      updated_at: daysAgo(2),
    },
    {
      id: 'u_const',
      space_id: 'sp_us_history',
      title: 'Конституция 1787',
      content:
        'Основной закон США и Билль о правах (первые 10 поправок, 1791).',
      x: 410,
      y: 165,
      color: '#eab308',
      created_at: daysAgo(9),
      updated_at: daysAgo(2),
    },
    {
      id: 'u_civil',
      space_id: 'sp_us_history',
      title: 'Гражданская война',
      content: 'Конфликт Севера и Юга (1861–1865). 13-я поправка отменила рабство.',
      x: 575,
      y: 230,
      color: '#f97316',
      created_at: daysAgo(8),
      updated_at: daysAgo(1),
    },
    {
      id: 'u_newdeal',
      space_id: 'sp_us_history',
      title: 'Новый курс Рузвельта',
      content: 'Программа выхода из Великой депрессии (1933–1939).',
      x: 420,
      y: 330,
      color: '#10b981',
      created_at: daysAgo(7),
      updated_at: daysAgo(1),
    },
    {
      id: 'u_coldwar',
      space_id: 'sp_us_history',
      title: 'Холодная война',
      content: 'Противостояние США и СССР (1947–1991).',
      x: 615,
      y: 365,
      color: '#06b6d4',
      created_at: daysAgo(6),
      updated_at: daysAgo(1),
    },
    {
      id: 'u_rights',
      space_id: 'sp_us_history',
      title: 'Гражданские права',
      content: 'Движение 1950–1960-х гг. Закон о гражданских правах 1964.',
      x: 245,
      y: 350,
      color: '#8b5cf6',
      created_at: daysAgo(5),
      updated_at: daysAgo(1),
    },
  ];

  const edges: KnowledgeEdge[] = [
    { id: 'e_1', source_id: 'n_generics', target_id: 'n_ts', created_at: daysAgo(10) },
    { id: 'e_2', source_id: 'n_react', target_id: 'n_ts', created_at: daysAgo(8) },
    { id: 'e_3', source_id: 'n_ts', target_id: 'n_async', created_at: daysAgo(8) },
    { id: 'e_4', source_id: 'n_http', target_id: 'n_async', created_at: daysAgo(7) },
    { id: 'e_5', source_id: 'n_http', target_id: 'n_sql', created_at: daysAgo(6) },
    { id: 'e_6', source_id: 'n_btree', target_id: 'n_sql', created_at: daysAgo(5) },
    { id: 'e_7', source_id: 'n_acid', target_id: 'n_sql', created_at: daysAgo(4) },
    { id: 'e_8', source_id: 'n_react', target_id: 'n_http', created_at: daysAgo(3) },
    { id: 'eu_1', source_id: 'u_rev', target_id: 'u_const', created_at: daysAgo(9) },
    { id: 'eu_2', source_id: 'u_const', target_id: 'u_civil', created_at: daysAgo(8) },
    { id: 'eu_3', source_id: 'u_civil', target_id: 'u_rights', created_at: daysAgo(7) },
    { id: 'eu_4', source_id: 'u_const', target_id: 'u_newdeal', created_at: daysAgo(6) },
    { id: 'eu_5', source_id: 'u_newdeal', target_id: 'u_coldwar', created_at: daysAgo(5) },
    { id: 'eu_6', source_id: 'u_civil', target_id: 'u_coldwar', created_at: daysAgo(5) },
  ];

  const cards: Flashcard[] = [
    {
      id: 'c_1',
      node_id: 'n_ts',
      front: 'Существуют ли интерфейсы и типы TypeScript в рантайме?',
      back: 'Нет. При компиляции в JavaScript все типы и аннотации стираются.',
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      due_at: hoursAgo(2),
      last_reviewed_at: null,
      created_at: daysAgo(12),
      updated_at: daysAgo(12),
    },
    {
      id: 'c_2',
      node_id: 'n_ts',
      front: 'Чем отличается `unknown` от `any`?',
      back: '`any` отключает проверку типов; `unknown` требует сузить тип перед использованием.',
      ease_factor: 2.36,
      interval_days: 1,
      repetitions: 1,
      due_at: hoursAgo(5),
      last_reviewed_at: daysAgo(1),
      created_at: daysAgo(10),
      updated_at: daysAgo(1),
    },
    {
      id: 'c_3',
      node_id: 'n_async',
      front: 'В чём разница между `Promise.all` и `Promise.allSettled`?',
      back: '`Promise.all` отклоняется при первой ошибке. `Promise.allSettled` ждёт все промисы.',
      ease_factor: 2.6,
      interval_days: 6,
      repetitions: 2,
      due_at: hoursAgo(3),
      last_reviewed_at: daysAgo(6),
      created_at: daysAgo(9),
      updated_at: daysAgo(6),
    },
    {
      id: 'c_4',
      node_id: 'n_sql',
      front: 'В чём отличие `WHERE` от `HAVING` в SQL?',
      back: '`WHERE` фильтрует строки до `GROUP BY`, `HAVING` — уже агрегированные группы.',
      ease_factor: 2.7,
      interval_days: 12,
      repetitions: 3,
      due_at: daysFromNow(9),
      last_reviewed_at: daysAgo(3),
      created_at: daysAgo(15),
      updated_at: daysAgo(3),
    },
    {
      id: 'cu_1',
      node_id: 'u_rev',
      front: 'Когда была принята Декларация независимости США?',
      back: '4 июля 1776 года в Филадельфии.',
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      due_at: hoursAgo(3),
      last_reviewed_at: null,
      created_at: daysAgo(10),
      updated_at: daysAgo(10),
    },
    {
      id: 'cu_2',
      node_id: 'u_civil',
      front: 'Какая поправка отменила рабство в США?',
      back: '13-я поправка (декабрь 1865 года).',
      ease_factor: 2.5,
      interval_days: 1,
      repetitions: 1,
      due_at: hoursAgo(4),
      last_reviewed_at: daysAgo(1),
      created_at: daysAgo(8),
      updated_at: daysAgo(1),
    },
  ];

  const review_logs: ReviewLog[] = [
    {
      id: 'log_seed_1',
      card_id: 'c_4',
      node_id: 'n_sql',
      quality: 5,
      previous_ease_factor: 2.6,
      new_ease_factor: 2.7,
      previous_interval_days: 6,
      new_interval_days: 12,
      previous_repetitions: 2,
      new_repetitions: 3,
      previous_due_at: daysAgo(3),
      previous_last_reviewed_at: daysAgo(9),
      reviewed_at: daysAgo(3),
    },
  ];

  return { version: 2, spaces, nodes, edges, cards, review_logs };
}

function normalizeCard(raw: unknown, fallbackNow?: string): Flashcard | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const nowIso = fallbackNow || new Date().toISOString();
  const nodeId =
    typeof r.node_id === 'string' && r.node_id.trim()
      ? r.node_id.trim()
      : typeof r.zone_id === 'string' && r.zone_id.trim()
      ? r.zone_id.trim()
      : '';
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
  if (!id || !nodeId) return null;
  const easeRaw = Number(r.ease_factor);
  const easeFactor = Number.isFinite(easeRaw) && easeRaw >= 1.3 ? easeRaw : 2.5;
  const intervalRaw = Number(r.interval_days ?? r.interval);
  const intervalDays = Number.isFinite(intervalRaw) && intervalRaw >= 0 ? Math.round(intervalRaw) : 0;
  const repsRaw = Number(r.repetitions ?? r.repetition);
  const repetitions = Number.isFinite(repsRaw) && repsRaw >= 0 ? Math.round(repsRaw) : 0;
  const dueCandidate =
    typeof r.due_at === 'string' && r.due_at.trim()
      ? r.due_at.trim()
      : typeof r.due_date === 'string' && r.due_date.trim()
      ? r.due_date.trim()
      : nowIso;
  const dueAt = Number.isFinite(new Date(dueCandidate).getTime()) ? dueCandidate : nowIso;
  const lastReviewed =
    typeof r.last_reviewed_at === 'string' && r.last_reviewed_at.trim() && Number.isFinite(new Date(r.last_reviewed_at).getTime())
      ? r.last_reviewed_at.trim()
      : null;
  const createdAt =
    typeof r.created_at === 'string' && r.created_at.trim() && Number.isFinite(new Date(r.created_at).getTime())
      ? r.created_at.trim()
      : nowIso;
  const updatedAt =
    typeof r.updated_at === 'string' && r.updated_at.trim() && Number.isFinite(new Date(r.updated_at).getTime())
      ? r.updated_at.trim()
      : createdAt;
  return {
    id,
    node_id: nodeId,
    front: typeof r.front === 'string' ? r.front : String(r.front ?? ''),
    back: typeof r.back === 'string' ? r.back : String(r.back ?? ''),
    ease_factor: easeFactor,
    interval_days: intervalDays,
    repetitions,
    due_at: dueAt,
    last_reviewed_at: lastReviewed,
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

function normalizeBatchKeys<T extends Record<string, unknown>>(rows: T[]): Record<string, unknown>[] {
  if (rows.length <= 1) return rows;
  const keySet = new Set<string>();
  for (const row of rows) {
    if (row && typeof row === 'object') {
      for (const k of Object.keys(row)) keySet.add(k);
    }
  }
  const allKeys = Array.from(keySet);
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const k of allKeys) {
      out[k] = row[k] === undefined ? null : row[k];
    }
    return out;
  });
}

function loadDatabase(): LearningDatabase {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('kg_sm2_learning_db_v2') ||
      localStorage.getItem('kg_sm2_learning_db_v1');
    if (!raw) return createSeedDatabase();
    const parsed = JSON.parse(raw) as Partial<LearningDatabase>;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.cards)) {
      return createSeedDatabase();
    }
    const spaces: Space[] =
      Array.isArray(parsed.spaces) && parsed.spaces.length > 0
        ? parsed.spaces
        : [
            {
              id: 'sp_default',
              name: 'Основное',
              color: DEFAULT_ACCENT,
              created_at: new Date().toISOString(),
            },
          ];
    const fallbackSpaceId = spaces[0].id;
    const legacySourcesByNode = new Map<string, NodeSource[]>();
    const cleanedCards: Flashcard[] = parsed.cards.map((rawCard: Flashcard & { sourceUrl?: string; sourceLabel?: string }) => {
      if (rawCard.sourceUrl) {
        const normalized = normalizeUrl(rawCard.sourceUrl);
        if (normalized) {
          const list = legacySourcesByNode.get(rawCard.node_id) || [];
          if (!list.some((s) => s.url === normalized)) {
            list.push({
              id: generateId('src'),
              url: normalized,
              label: rawCard.sourceLabel,
              type: 'article',
            });
            legacySourcesByNode.set(rawCard.node_id, list);
          }
        }
      }
      const { sourceUrl: _u, sourceLabel: _l, ...rest } = rawCard;
      return rest;
    });
    const nodes: KnowledgeNode[] = parsed.nodes.map((rawNode: KnowledgeNode & { sourceUrl?: string; sourceLabel?: string; tags?: unknown }) => {
      const { sourceUrl: legacyUrl, sourceLabel: legacyLabel, ...restNode } = rawNode;
      const merged: NodeSource[] = Array.isArray(restNode.sources)
        ? restNode.sources
            .filter((s) => s && typeof s.url === 'string' && normalizeUrl(s.url))
            .map((s) => ({
              id: s.id || generateId('src'),
              url: normalizeUrl(s.url)!,
              label: s.label,
              type: normalizeSourceType(s.type),
            }))
        : [];
      if (legacyUrl) {
        const norm = normalizeUrl(legacyUrl);
        if (norm && !merged.some((s) => s.url === norm)) {
          merged.push({ id: generateId('src'), url: norm, label: legacyLabel, type: 'article' });
        }
      }
      for (const ls of legacySourcesByNode.get(restNode.id) || []) {
        if (!merged.some((s) => s.url === ls.url)) merged.push(ls);
      }
      const explicitStart = normalizeDateField((restNode as KnowledgeNode).dateStart);
      const explicitEnd = normalizeDateField((restNode as KnowledgeNode).dateEnd);
      const legacyTd = normalizeDateField((restNode as KnowledgeNode).timelineDate);
      const migrated = !explicitStart && legacyTd ? splitDateRange(legacyTd) : {};
      const finalDateStart = explicitStart || migrated.dateStart;
      const finalDateEnd = explicitEnd || migrated.dateEnd;
      return {
        ...restNode,
        space_id: restNode.space_id || fallbackSpaceId,
        color: restNode.color || DEFAULT_ACCENT,
        tags: normalizeTags(rawNode.tags),
        ...(finalDateStart ? { dateStart: finalDateStart } : {}),
        ...(finalDateEnd ? { dateEnd: finalDateEnd } : {}),
        sources: merged.length > 0 ? merged : undefined,
      };
    });
    const zones: CanvasZone[] = Array.isArray(parsed.zones)
      ? parsed.zones.map((z) => {
          const zStart = normalizeDateField(z.dateStart);
          const zEnd = normalizeDateField(z.dateEnd);
          const zLegacy = normalizeDateField(z.timelineDate);
          const zMig = !zStart && zLegacy ? splitDateRange(zLegacy) : {};
          const finalZStart = zStart || zMig.dateStart;
          const finalZEnd = zEnd || zMig.dateEnd;
          return {
            ...z,
            tags: normalizeTags(z.tags),
            ...(finalZStart ? { dateStart: finalZStart } : {}),
            ...(finalZEnd ? { dateEnd: finalZEnd } : {}),
          };
        })
      : [];
    return {
      version: 2,
      spaces,
      nodes,
      zones,
      edges: Array.isArray(parsed.edges)
        ? parsed.edges
            .map((rawEdge: unknown) => {
              const e = rawEdge as Record<string, unknown>;
              const srcId = typeof e.source_id === 'string' ? e.source_id : typeof e.source === 'string' ? e.source : '';
              const tgtId = typeof e.target_id === 'string' ? e.target_id : typeof e.target === 'string' ? e.target : '';
              if (!e.id || !srcId || !tgtId) return null;
              return {
                id: String(e.id),
                source_id: srcId,
                target_id: tgtId,
                created_at: typeof e.created_at === 'string' && e.created_at ? e.created_at : new Date().toISOString(),
              };
            })
            .filter((e): e is KnowledgeEdge => e !== null)
        : [],
      cards: cleanedCards.map((c) => normalizeCard(c)).filter((c): c is Flashcard => c !== null),
      review_logs: Array.isArray(parsed.review_logs) ? parsed.review_logs : [],
    };
  } catch {
    return createSeedDatabase();
  }
}

function saveDatabase(db: LearningDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

// ============================================================================
// Опциональная синхронизация Supabase (Offline-First, REST API без доп. пакетов)
// ============================================================================

const SUPABASE_CONFIG_KEY = 'neurograph_v2_supabase';

type DeletedQueueTable = 'spaces' | 'nodes' | 'zones' | 'edges' | 'cards';

interface DeletedQueue {
  spaces: string[];
  nodes: string[];
  zones: string[];
  edges: string[];
  cards: string[];
}

const DELETED_QUEUE_KEY = 'neurograph_v2_deleted_queue';

function emptyDeletedQueue(): DeletedQueue {
  return { spaces: [], nodes: [], zones: [], edges: [], cards: [] };
}

function dedupeIds(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  const out = new Set<string>();
  for (const item of arr) {
    if (typeof item === 'string' && item.trim()) out.add(item.trim());
  }
  return Array.from(out);
}

function loadDeletedQueue(): DeletedQueue {
  try {
    const raw = localStorage.getItem(DELETED_QUEUE_KEY);
    if (!raw) return emptyDeletedQueue();
    const parsed = JSON.parse(raw) as Partial<DeletedQueue>;
    return {
      spaces: dedupeIds(parsed.spaces),
      nodes: dedupeIds(parsed.nodes),
      zones: dedupeIds(parsed.zones),
      edges: dedupeIds(parsed.edges),
      cards: dedupeIds(parsed.cards),
    };
  } catch {
    return emptyDeletedQueue();
  }
}

function saveDeletedQueue(q: DeletedQueue): void {
  try {
    localStorage.setItem(DELETED_QUEUE_KEY, JSON.stringify(q));
  } catch {
    // ignore storage quota errors
  }
}

function mergeDeletedQueue(
  base: DeletedQueue,
  patch: Partial<DeletedQueue>
): DeletedQueue {
  return {
    spaces: dedupeIds([...base.spaces, ...(patch.spaces || [])]),
    nodes: dedupeIds([...base.nodes, ...(patch.nodes || [])]),
    zones: dedupeIds([...(base.zones || []), ...(patch.zones || [])]),
    edges: dedupeIds([...base.edges, ...(patch.edges || [])]),
    cards: dedupeIds([...base.cards, ...(patch.cards || [])]),
  };
}

function removeFromDeletedQueue(
  base: DeletedQueue,
  table: DeletedQueueTable,
  ids: string[]
): DeletedQueue {
  if (ids.length === 0) return base;
  const rm = new Set(ids);
  return {
    ...base,
    [table]: base[table].filter((id) => !rm.has(id)),
  };
}

function filterOutDeletedItems(
  db: LearningDatabase,
  q: DeletedQueue
): LearningDatabase {
  const ds = new Set(q.spaces);
  const dn = new Set(q.nodes);
  const dz = new Set(q.zones || []);
  const de = new Set(q.edges);
  const dc = new Set(q.cards);
  return {
    ...db,
    spaces: db.spaces.filter((s) => !ds.has(s.id)),
    nodes: db.nodes.filter((n) => !dn.has(n.id) && !ds.has(n.space_id)),
    zones: (db.zones || []).filter((z) => !dz.has(z.id) && !ds.has(z.space_id)),
    edges: db.edges.filter(
      (e) => !de.has(e.id) && !dn.has(e.source_id) && !dn.has(e.target_id)
    ),
    cards: db.cards.filter((c) => !dc.has(c.id) && !dn.has(c.node_id) && !dz.has(c.node_id)),
    review_logs: db.review_logs.filter(
      (l) => !dc.has(l.card_id) && !dn.has(l.node_id) && !dz.has(l.node_id)
    ),
  };
}

function hasPendingDeletes(q: DeletedQueue): boolean {
  return (
    q.spaces.length > 0 ||
    q.nodes.length > 0 ||
    (q.zones || []).length > 0 ||
    q.edges.length > 0 ||
    q.cards.length > 0
  );
}

interface SupabaseConfig {
  url: string;
  anonKey: string;
  accessToken?: string;
  refreshToken?: string;
  userId?: string;
  userEmail?: string;
  autoSync?: boolean;
  lastSyncedAt?: string;
}

const SUPABASE_SCHEMA_SQL = `-- Database of My Brain — Supabase Schema (Полная облачная синхронизация + RLS)
-- Безопасно запускать повторно в Supabase SQL Editor (Project -> SQL Editor -> New query)

create table if not exists public.spaces (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#8b5cf6',
  enable_timeline boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.spaces add column if not exists enable_timeline boolean not null default false;
alter table public.spaces add column if not exists archived boolean not null default false;

create table if not exists public.nodes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id text not null,
  title text not null,
  content text not null default '',
  sources jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  date_start text,
  date_end text,
  x double precision not null default 0,
  y double precision not null default 0,
  color text not null default '#8b5cf6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.nodes add column if not exists tags jsonb not null default '[]'::jsonb;
alter table public.nodes add column if not exists date_start text;
alter table public.nodes add column if not exists date_end text;
alter table public.edges add column if not exists updated_at timestamptz not null default now();

create table if not exists public.zones (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id text not null,
  title text not null,
  color text not null default '#8b5cf6',
  x double precision not null default 0,
  y double precision not null default 0,
  width double precision not null default 380,
  height double precision not null default 260,
  content text not null default '',
  sources jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  date_start text,
  date_end text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.edges (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null,
  target_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.cards (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  node_id text not null,
  front text not null,
  back text not null,
  ease_factor double precision not null default 2.5,
  interval_days integer not null default 0,
  repetitions integer not null default 0,
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.review_logs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  node_id text not null,
  quality integer not null,
  previous_ease_factor double precision not null,
  new_ease_factor double precision not null,
  previous_interval_days integer not null,
  new_interval_days integer not null,
  previous_repetitions integer not null,
  new_repetitions integer not null,
  previous_due_at timestamptz not null,
  previous_last_reviewed_at timestamptz,
  reviewed_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.spaces enable row level security;
alter table public.nodes enable row level security;
alter table public.zones enable row level security;
alter table public.edges enable row level security;
alter table public.cards enable row level security;
alter table public.review_logs enable row level security;

drop policy if exists "spaces_own" on public.spaces;
drop policy if exists "nodes_own" on public.nodes;
drop policy if exists "zones_own" on public.zones;
drop policy if exists "edges_own" on public.edges;
drop policy if exists "cards_own" on public.cards;
drop policy if exists "review_logs_own" on public.review_logs;

create policy "spaces_own" on public.spaces for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nodes_own" on public.nodes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "zones_own" on public.zones for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "edges_own" on public.edges for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "cards_own" on public.cards for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "review_logs_own" on public.review_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.spaces, public.nodes, public.zones, public.edges, public.cards, public.review_logs to authenticated;
`;

function loadSupabaseConfig(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return { url: '', anonKey: '' };
    const parsed = JSON.parse(raw);
    return {
      url: typeof parsed.url === 'string' ? parsed.url : '',
      anonKey: typeof parsed.anonKey === 'string' ? parsed.anonKey : '',
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      userId: parsed.userId,
      userEmail: parsed.userEmail,
      autoSync: parsed.autoSync === undefined ? true : Boolean(parsed.autoSync),
      lastSyncedAt: parsed.lastSyncedAt,
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

function saveSupabaseConfig(cfg: SupabaseConfig): void {
  try {
    localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

function mergeByUpdatedAt<T extends { id: string; updated_at?: string; created_at?: string }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  for (const r of remoteItems) {
    const l = map.get(r.id);
    if (!l) {
      map.set(r.id, r);
    } else {
      const lTime = new Date(l.updated_at || l.created_at || 0).getTime();
      const rTime = new Date(r.updated_at || r.created_at || 0).getTime();
      if (rTime > lTime) map.set(r.id, r);
    }
  }
  return Array.from(map.values());
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('img_failed'));
      img.onload = () => {
        const maxW = 1000;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// Лёгкий безопасный рендер Markdown
// ============================================================================

function MarkdownImage({
  alt,
  src,
  onPreview,
}: {
  alt: string;
  src: string;
  onPreview?: (img: { src: string; alt: string }) => void;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = src.startsWith('data:image/') ? src : normalizeUrl(src);
  if (!safeSrc || failed) {
    return (
      <div className="my-2 px-3 py-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/60 text-xs text-zinc-500">
        Не удалось загрузить изображение{alt ? `: ${alt}` : ''}
      </div>
    );
  }
  return (
    <figure className="my-3">
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        onClick={(e) => {
          e.stopPropagation();
          onPreview?.({ src: safeSrc, alt });
        }}
        className="max-w-full max-h-[420px] rounded-lg border border-zinc-800 object-contain cursor-zoom-in bg-[#0c0c0e]"
      />
      {alt && (
        <figcaption className="text-[11px] text-zinc-500 mt-1 text-center">
          {alt}
        </figcaption>
      )}
    </figure>
  );
}

interface MarkdownRenderCallbacks {
  onWikiLinkClick?: (targetTitle: string) => void;
  wikiTargetExists?: (targetTitle: string) => boolean;
  onImageClick?: (img: { src: string; alt: string }) => void;
}

function renderInlineMarkdown(
  text: string,
  callbacks?: MarkdownRenderCallbacks
): React.ReactNode[] {
  const tokens = text.split(/(\[\[[^\]]+\]\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('[[') && part.endsWith(']]') && part.length > 4) {
      const inner = part.slice(2, -2);
      const [rawTarget, rawAlias] = inner.split('|');
      const target = (rawTarget || '').trim();
      const label = (rawAlias || target).trim();
      const exists = callbacks?.wikiTargetExists ? callbacks.wikiTargetExists(target) : false;
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            callbacks?.onWikiLinkClick?.(target);
          }}
          title={
            exists
              ? `Открыть заметку «${target}»`
              : `Заметка «${target}» не найдена — нажмите, чтобы создать`
          }
          className={
            exists
              ? 'inline px-1 rounded text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 border-b border-violet-400/50 transition-colors'
              : 'inline px-1 rounded text-zinc-400 hover:text-zinc-200 border-b border-dashed border-zinc-600 transition-colors'
          }
        >
          {label}
        </button>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md text-[0.85em] font-mono bg-zinc-800/85 text-violet-300 border border-zinc-700/70"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-zinc-300">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function extractMarkdownHeadings(content: string): { id: string; level: number; text: string }[] {
  const headings: { id: string; level: number; text: string }[] = [];
  let inCode = false;
  content.split('\n').forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    if (trimmed.startsWith('### ')) {
      headings.push({ id: `md-h-${idx}`, level: 3, text: trimmed.slice(4).trim() });
    } else if (trimmed.startsWith('## ')) {
      headings.push({ id: `md-h-${idx}`, level: 2, text: trimmed.slice(3).trim() });
    } else if (trimmed.startsWith('# ')) {
      headings.push({ id: `md-h-${idx}`, level: 1, text: trimmed.slice(2).trim() });
    }
  });
  return headings;
}

function SimpleMarkdown({
  content,
  readerMode = false,
  onWikiLinkClick,
  wikiTargetExists,
  onImageClick,
}: {
  content: string;
  readerMode?: boolean;
  onWikiLinkClick?: (targetTitle: string) => void;
  wikiTargetExists?: (targetTitle: string) => boolean;
  onImageClick?: (img: { src: string; alt: string }) => void;
}) {
  const mdCallbacks: MarkdownRenderCallbacks = {
    onWikiLinkClick,
    wikiTargetExists,
    onImageClick,
  };
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-zinc-500">
        Заметка пока пуста. Нажмите «Редактировать».
      </p>
    );
  }
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length > 0) {
      elements.push(
        <ul
          key={`${keyPrefix}_ul`}
          className="list-disc list-inside space-y-1 text-sm text-zinc-300 leading-relaxed my-1.5 pl-1"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item, mdCallbacks)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        elements.push(
          <pre
            key={`code_${idx}`}
            className="my-2 p-3 rounded-lg text-xs font-mono overflow-x-auto bg-[#0c0c0e] border border-zinc-800 text-zinc-200"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        flushList(`pre_${idx}`);
        inCodeBlock = true;
      }
      return;
    }
    if (inCodeBlock) {
      codeLines.push(line);
      return;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2));
      return;
    }
    flushList(`l_${idx}`);
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      elements.push(
        <MarkdownImage
          key={`img_${idx}`}
          alt={imgMatch[1]}
          src={imgMatch[2].trim()}
          onPreview={onImageClick}
        />
      );
      return;
    }
    if (trimmed === '') elements.push(<div key={`sp_${idx}`} className="h-1.5" />);
    else if (trimmed.startsWith('### '))
      elements.push(
        <h4
          key={`h3_${idx}`}
          id={`md-h-${idx}`}
          className={
            readerMode
              ? 'text-sm font-semibold uppercase tracking-wider mt-6 mb-1.5 text-zinc-300 scroll-mt-4'
              : 'text-xs font-semibold uppercase tracking-wider mt-3 text-zinc-400 scroll-mt-4'
          }
        >
          {renderInlineMarkdown(trimmed.slice(4), mdCallbacks)}
        </h4>
      );
    else if (trimmed.startsWith('## '))
      elements.push(
        <h3
          key={`h2_${idx}`}
          id={`md-h-${idx}`}
          className={
            readerMode
              ? 'text-lg font-semibold mt-7 mb-2 text-zinc-100 scroll-mt-4'
              : 'text-sm font-semibold mt-3 text-zinc-100 scroll-mt-4'
          }
        >
          {renderInlineMarkdown(trimmed.slice(3), mdCallbacks)}
        </h3>
      );
    else if (trimmed.startsWith('# '))
      elements.push(
        <h2
          key={`h1_${idx}`}
          id={`md-h-${idx}`}
          className={
            readerMode
              ? 'text-xl sm:text-2xl font-semibold mt-8 mb-3 text-zinc-50 scroll-mt-4'
              : 'text-base font-semibold mt-3 text-zinc-100 scroll-mt-4'
          }
        >
          {renderInlineMarkdown(trimmed.slice(2), mdCallbacks)}
        </h2>
      );
    else if (trimmed.startsWith('> '))
      elements.push(
        <blockquote
          key={`bq_${idx}`}
          className={
            readerMode
              ? 'border-l-2 border-violet-400/65 pl-4 py-1.5 text-[15px] italic text-zinc-300 my-4 bg-violet-500/[0.05] rounded-r-lg'
              : 'border-l-2 border-zinc-600 pl-3 py-0.5 text-sm italic text-zinc-400 my-1'
          }
        >
          {renderInlineMarkdown(trimmed.slice(2), mdCallbacks)}
        </blockquote>
      );
    else
      elements.push(
        <p
          key={`p_${idx}`}
          className={
            readerMode
              ? 'text-[15px] sm:text-base text-zinc-200 leading-[1.75] my-2.5'
              : 'text-sm text-zinc-300 leading-relaxed'
          }
        >
          {renderInlineMarkdown(line, mdCallbacks)}
        </p>
      );
  });

  flushList('end');
  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <pre
        key="code_end"
        className="my-2 p-3 rounded-lg text-xs font-mono overflow-x-auto bg-[#0c0c0e] border border-zinc-800 text-zinc-200"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }
  return <div className="space-y-1">{elements}</div>;
}

function smartTruncateLabel(text: string, maxLen = 26): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = Math.max(slice.lastIndexOf(' '), slice.lastIndexOf('—'), slice.lastIndexOf('–'), slice.lastIndexOf('-'));
  if (lastSpace >= Math.floor(maxLen * 0.55)) {
    return slice.slice(0, lastSpace).replace(/[\s,.;:!?–—-]+$/, '') + '…';
  }
  return slice.replace(/[\s,.;:!?–—-]+$/, '') + '…';
}

const AI_CONFIG_KEY = 'domb_ai_config';

type AIProviderMode = 'worker' | 'custom';

interface AIConfig {
  mode: AIProviderMode;
  customBaseUrl: string;
  customApiKey: string;
  customModel: string;
}

const DEFAULT_AI_CONFIG: AIConfig = {
  mode: 'worker',
  customBaseUrl: 'https://api.groq.com/openai/v1',
  customApiKey: '',
  customModel: 'llama-3.3-70b-versatile',
};

function loadAIConfig(): AIConfig {
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const p = JSON.parse(raw) as Partial<AIConfig>;
    return {
      mode: p.mode === 'custom' ? 'custom' : 'worker',
      customBaseUrl: typeof p.customBaseUrl === 'string' && p.customBaseUrl.trim() ? p.customBaseUrl : DEFAULT_AI_CONFIG.customBaseUrl,
      customApiKey: typeof p.customApiKey === 'string' ? p.customApiKey : '',
      customModel: typeof p.customModel === 'string' && p.customModel.trim() ? p.customModel : DEFAULT_AI_CONFIG.customModel,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

function saveAIConfig(cfg: AIConfig) {
  try {
    window.localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function extractJsonFromAI(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstObj = trimmed.indexOf('{');
  const firstArr = trimmed.indexOf('[');
  const start =
    firstObj === -1 ? firstArr : firstArr === -1 ? firstObj : Math.min(firstObj, firstArr);
  if (start === -1) return trimmed;
  const lastObj = trimmed.lastIndexOf('}');
  const lastArr = trimmed.lastIndexOf(']');
  const end = Math.max(lastObj, lastArr);
  return end > start ? trimmed.slice(start, end + 1) : trimmed.slice(start);
}

interface AICallResult {
  text: string;
  model: string;
  fallbackFrom?: string;
}

function formatAIModelLabel(model?: string, fallbackFrom?: string): string {
  if (!model) return '';
  return fallbackFrom ? `${model} (вместо ${fallbackFrom})` : model;
}

interface GroomSuggestion {
  cardId: string;
  action: 'delete' | 'replace' | 'keep';
  reason: string;
  oldFront: string;
  oldBack: string;
  newFront?: string;
  newBack?: string;
  checked: boolean;
}

interface EnrichLinkProposal {
  targetId: string;
  title: string;
  matchedText: string;
  checked: boolean;
}

interface EnrichProposal {
  targetId: string;
  targetTitle: string;
  isZone: boolean;
  tags: Array<{ value: string; checked: boolean }>;
  dateStart?: string;
  dateEnd?: string;
  applyDates: boolean;
  cards: Array<{ front: string; back: string; checked: boolean }>;
  links: EnrichLinkProposal[];
}

interface EdgeProposal {
  fromId: string;
  toId: string;
  fromTitle: string;
  toTitle: string;
  reason: string;
  overrideChain?: boolean;
  viaPath?: string[];
  checked: boolean;
}

function bfsShortestPath(
  adj: Map<string, string[]>,
  startId: string,
  goalId: string,
  maxDepth = 5
): string[] | null {
  if (startId === goalId) return [startId];
  const visited = new Set<string>([startId]);
  const queue: Array<{ id: string; path: string[] }> = [{ id: startId, path: [startId] }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.path.length > maxDepth) continue;
    for (const next of adj.get(cur.id) || []) {
      if (next === goalId) return [...cur.path, next];
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ id: next, path: [...cur.path, next] });
      }
    }
  }
  return null;
}

const THEME_STORAGE_KEY = 'domb_theme_mode';
type ThemeMode = 'obsidian' | 'amoled' | 'slate' | 'paper';
const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Obsidian', swatch: '#111113' },
  { id: 'amoled', label: 'AMOLED', swatch: '#000000' },
  { id: 'slate', label: 'Slate', swatch: '#0f171a' },
  { id: 'paper', label: 'Paper', swatch: '#f4f3ef' },
];
function normalizeThemeMode(val: string | null): ThemeMode {
  if (val === 'amoled' || val === 'slate' || val === 'paper' || val === 'obsidian') return val;
  return 'obsidian';
}


// ============================================================================
// Главный компонент — Database of My Brain
// ============================================================================

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let activeBackdropPointerDownTarget: EventTarget | null = null;

function backdropHandlers(onClose: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      activeBackdropPointerDownTarget =
        e.target === e.currentTarget ? e.currentTarget : null;
    },
    onMouseDown: (e: React.MouseEvent<HTMLElement>) => {
      activeBackdropPointerDownTarget =
        e.target === e.currentTarget ? e.currentTarget : null;
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const startedOnBackdrop =
        activeBackdropPointerDownTarget === e.currentTarget;
      activeBackdropPointerDownTarget = null;
      if (startedOnBackdrop && e.target === e.currentTarget) {
        onClose();
      }
    },
  };
}

export default function App() {
  const [db, setDb] = useState<LearningDatabase>(() => loadDatabase());
  const [activeSpaceId, setActiveSpaceId] = useState<string>(
    () => loadDatabase().spaces[0]?.id || 'sp_dev'
  );
  const [view, setView] = useState<'graph' | 'timeline' | 'review' | 'stats'>('graph');
  const [showUndatedTimeline, setShowUndatedTimeline] = useState<boolean>(false);
  const [showMobileMenu, setShowMobileMenu] = useState<boolean>(false);
  const [showWikiPicker, setShowWikiPicker] = useState<boolean>(false);
  const [wikiPickerQuery, setWikiPickerQuery] = useState<string>('');
  const [navHistory, setNavHistory] = useState<{ nodeId: string; spaceId: string; title: string }[]>([]);
  const [noteSelection, setNoteSelection] = useState<{ start: number; end: number; text: string } | null>(null);

  // Режим взаимодействия на холсте: Курсор (marquee выбор) или Рука (панорамирование)
  const [toolMode, setToolMode] = useState<'select' | 'pan'>('select');
  const [spacePressed, setSpacePressed] = useState<boolean>(false);

  // Множественный выбор узлов
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [inspectorNodeId, setInspectorNodeId] = useState<string | null>(null);
  const [inspectorZoneId, setInspectorZoneId] = useState<string | null>(null);
  const [activeTagFilters, setActiveTagFilters] = useState<string[]>([]);
  const [tagFilterMode, setTagFilterMode] = useState<'or' | 'and'>('or');
  const [tagInput, setTagInput] = useState<string>('');
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [inspectorMode, setInspectorMode] = useState<'drawer' | 'modal'>('drawer');
  const [inspectorTab, setInspectorTab] = useState<'notes' | 'cards' | 'links'>('notes');
  const [isEditingNotes, setIsEditingNotes] = useState<boolean>(false);

  // Поиск, фильтры и локальный фокус
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [focusDepth, setFocusDepth] = useState<0 | 1 | 2>(0);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  // Холст (pan / zoom)
  const [viewport, setViewport] = useState({ x: 80, y: 60, zoom: 1 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dbRef = useRef<LearningDatabase>(db);
  dbRef.current = db;

  // Групповое перетаскивание узлов
  const [isDraggingGroup, setIsDraggingGroup] = useState<boolean>(false);
  const groupDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    origins: Map<string, { x: number; y: number }>;
    clickedNodeId: string;
    moved: boolean;
  } | null>(null);

  // Панорамирование полотна
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panRef = useRef({
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
  });
  const zoneInteractionRef = useRef<
    | null
    | {
        mode: 'drag';
        zoneId: string;
        startClientX: number;
        startClientY: number;
        originX: number;
        originY: number;
        innerNodeOrigins: Array<{ id: string; x: number; y: number }>;
        moved: boolean;
      }
    | {
        mode: 'resize';
        zoneId: string;
        edge: 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
        startClientX: number;
        startClientY: number;
        originX: number;
        originY: number;
        originW: number;
        originH: number;
      }
  >(null);

  // Marquee-выделение прямоугольником
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  // Drag-to-connect (мгновенное создание чистой линии)
  const [linkDrag, setLinkDrag] = useState<{
    sourceId: string;
    cursorX: number;
    cursorY: number;
  } | null>(null);

  // Режим повторения (SM-2)
  const [reviewSpaceScope, setReviewSpaceScope] = useState<'active' | 'all'>('active');
  const [reviewScopeNodeId, setReviewScopeNodeId] = useState<string | null>(null);
  const [reviewAllMode, setReviewAllMode] = useState<boolean>(false);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      return normalizeThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'obsidian';
    }
  });
  const setTheme = useCallback((next: ThemeMode) => {
    setThemeMode(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);
  const toggleThemeMode = useCallback(() => {
    setThemeMode((prev) => {
      const order: ThemeMode[] = ['obsidian', 'amoled', 'slate', 'paper'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const isAmoled = themeMode === 'amoled';
  const isSlate = themeMode === 'slate';
  const isPaper = themeMode === 'paper';
  const canvasBgHex = isAmoled ? '#000000' : isSlate ? '#0f171a' : isPaper ? '#f4f3ef' : '#111113';
  const themeBgClass = isAmoled
    ? 'bg-[#000000]'
    : isSlate
    ? 'bg-[#0f171a]'
    : isPaper
    ? 'bg-[#f4f3ef] text-zinc-900'
    : 'bg-[#111113]';
  const themeHeaderBgClass = isAmoled
    ? 'bg-[#000000]/95'
    : isSlate
    ? 'bg-[#0f171a]/95'
    : isPaper
    ? 'bg-[#f4f3ef]/95 border-[#d7d3c8]'
    : 'bg-[#111113]/95';
  const themeLabel = THEME_OPTIONS.find((t) => t.id === themeMode)?.label || 'Obsidian';
  const [mobileHeaderHidden, setMobileHeaderHidden] = useState<boolean>(false);
  const lastScrollTopRef = useRef<number>(0);
  const handleMobileScroll = useCallback((scrollTop: number) => {
    const prev = lastScrollTopRef.current;
    lastScrollTopRef.current = scrollTop;
    if (scrollTop <= 24) {
      setMobileHeaderHidden(false);
    } else if (scrollTop > 48 && scrollTop > prev + 6) {
      setMobileHeaderHidden(true);
    } else if (scrollTop < prev - 6) {
      setMobileHeaderHidden(false);
    }
  }, []);
  useEffect(() => {
    setMobileHeaderHidden(false);
    lastScrollTopRef.current = 0;
  }, [view]);
  const [showNodePeek, setShowNodePeek] = useState<boolean>(false);
  const [showReviewLogs, setShowReviewLogs] = useState<boolean>(false);
  const [sessionReviewedCount, setSessionReviewedCount] = useState<number>(0);

  // Свободное повторение (без учёта SM-2 и статистики)
  const [practiceMode, setPracticeMode] = useState<'sm2' | 'free'>('sm2');
  const [freeQueueIds, setFreeQueueIds] = useState<string[]>([]);
  const [freeMasteredIds, setFreeMasteredIds] = useState<string[]>([]);

  // Модалки
  const [showAddNodeModal, setShowAddNodeModal] = useState<boolean>(false);
  const [newNodeForm, setNewNodeForm] = useState({
    title: '',
    content: '',
    color: NODE_COLORS[0].id,
  });
  const [showSpaceModal, setShowSpaceModal] = useState<
    null | { mode: 'create' } | { mode: 'rename'; spaceId: string; name: string; color: string }
  >(null);
  const [spaceForm, setSpaceForm] = useState({ name: '', color: NODE_COLORS[2].id, enableTimeline: false });
  const [confirmModal, setConfirmModal] = useState<
    | null
    | { type: 'delete_nodes'; nodeIds: string[]; label: string }
    | { type: 'delete_space'; spaceId: string; name: string }
    | { type: 'delete_zone'; zoneId: string; label: string }
  >(null);

  // Модалка «Импорт от ИИ»
  const [showAIImportModal, setShowAIImportModal] = useState<boolean>(false);
  const [aiRawText, setAiRawText] = useState<string>('');
  const [aiModalKind, setAiModalKind] = useState<'notes' | 'cards'>('notes');
  const [aiTargetNodeId, setAiTargetNodeId] = useState<string>('');
  const [promptCopied, setPromptCopied] = useState<boolean>(false);
  const [aiNoteLength, setAiNoteLength] = useState<AINoteLength>('medium');
  const [aiIncludeDates, setAiIncludeDates] = useState<boolean>(false);
  const [aiSourcesMode, setAiSourcesMode] = useState<AISourcesMode>('optional');
  const [aiOriginMode, setAiOriginMode] = useState<AIOriginMode>('topic');
  const [aiTopicHint, setAiTopicHint] = useState<string>('');
  const [aiNotesMode, setAiNotesMode] = useState<AINotesMode>('single');
  const [aiCardCount, setAiCardCount] = useState<number>(5);
  const [aiUseNodeContent, setAiUseNodeContent] = useState<boolean>(true);
  const [showAIPromptPreview, setShowAIPromptPreview] = useState<boolean>(false);

  // Формы внутри инспектора (быстрое добавление 10+ карточек подряд)
  const [cardForm, setCardForm] = useState<{
    editingId: string | null;
    front: string;
    back: string;
  }>({ editingId: null, front: '', back: '' });
  const [readerFullscreen, setReaderFullscreen] = useState<boolean>(false);
  const [readerProgress, setReaderProgress] = useState<number>(0);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [wikiAutocomplete, setWikiAutocomplete] = useState<{ query: string; startIdx: number; cursorIdx: number } | null>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [showArchiveModal, setShowArchiveModal] = useState<boolean>(false);
  const [sbConfig, setSbConfig] = useState<SupabaseConfig>(() => loadSupabaseConfig());
  const [sbEmail, setSbEmail] = useState<string>('');
  const [sbPassword, setSbPassword] = useState<string>('');
  const [sbStatus, setSbStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>(() =>
    loadSupabaseConfig().lastSyncedAt ? 'synced' : 'local'
  );
  const [sbError, setSbError] = useState<string>('');
  const [sbPending, setSbPending] = useState<boolean>(() => {
    const cfg = loadSupabaseConfig();
    return Boolean(cfg.accessToken && hasPendingDeletes(loadDeletedQueue()));
  });
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState<boolean>(() => {
    const cfg = loadSupabaseConfig();
    return Boolean(cfg.accessToken && hasPendingDeletes(loadDeletedQueue()));
  });
  const hasUnsyncedChangesRef = useRef<boolean>(hasUnsyncedChanges);
  hasUnsyncedChangesRef.current = hasUnsyncedChanges;
  // Встроенный ИИ-помощник (конфиг хранится только локально, никогда не пушится в Supabase/JSON)
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());
  const updateAiConfig = useCallback((patch: Partial<AIConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAIConfig(next);
      return next;
    });
  }, []);
  const [aiConnStatus, setAiConnStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [aiConnMessage, setAiConnMessage] = useState<string>('');
  const [aiGeneratingImport, setAiGeneratingImport] = useState<boolean>(false);
  const [aiImportModelLabel, setAiImportModelLabel] = useState<string>('');
  const [aiGroomModelLabel, setAiGroomModelLabel] = useState<string>('');
  const [aiEnrichModelLabel, setAiEnrichModelLabel] = useState<string>('');
  const [aiEdgesModelLabel, setAiEdgesModelLabel] = useState<string>('');
  const [desktopMoreOpen, setDesktopMoreOpen] = useState<boolean>(false);
  const [aiActionBusy, setAiActionBusy] = useState<'groom' | 'enrich' | 'edges' | null>(null);
  const [groomSuggestions, setGroomSuggestions] = useState<GroomSuggestion[] | null>(null);
  const [enrichProposal, setEnrichProposal] = useState<EnrichProposal | null>(null);
  const [edgeProposals, setEdgeProposals] = useState<EdgeProposal[] | null>(null);

  const callAI = useCallback(
    async (opts: { system?: string; prompt: string; json?: boolean; temperature?: number }): Promise<AICallResult> => {
      if (aiConfig.mode === 'custom') {
        const base = aiConfig.customBaseUrl.trim().replace(/\/$/, '');
        const key = aiConfig.customApiKey.trim();
        const model = aiConfig.customModel.trim();
        if (!base || !key || !model) {
          throw new Error('Укажите URL, API-ключ и модель в настройках ИИ-помощника.');
        }
        const messages: Array<{ role: string; content: string }> = [];
        if (opts.system) messages.push({ role: 'system', content: opts.system });
        messages.push({ role: 'user', content: opts.prompt });
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: opts.temperature ?? 0.3,
          }),
        });
        const raw = await res.text();
        if (!res.ok) {
          let detail = raw.slice(0, 200);
          try {
            const p = JSON.parse(raw);
            detail = p?.error?.message || detail;
          } catch {
            // keep slice
          }
          throw new Error(`Ошибка OpenAI-совместимого API (${res.status}): ${detail}`);
        }
        const parsed = JSON.parse(raw);
        const content = parsed?.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) {
          throw new Error('ИИ вернул пустой ответ.');
        }
        return { text: content.trim(), model };
      }
      // По умолчанию — прокси Cloudflare Worker (/api/ai)
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: opts.system,
          prompt: opts.prompt,
          json: Boolean(opts.json),
          temperature: opts.temperature ?? 0.3,
        }),
      });
      const raw = await res.text();
      let data: { text?: string; model?: string; fallbackFrom?: string; error?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(data.error || `Ошибка прокси ИИ (${res.status}). Проверьте Cloudflare Worker и GEMINI_API_KEY.`);
      }
      if (typeof data.text !== 'string' || !data.text.trim()) {
        throw new Error('Прокси ИИ вернул пустой ответ.');
      }
      return {
        text: data.text.trim(),
        model: typeof data.model === 'string' && data.model.trim() ? data.model.trim() : 'gemini-3.5-flash-lite',
        fallbackFrom: typeof data.fallbackFrom === 'string' && data.fallbackFrom.trim() ? data.fallbackFrom.trim() : undefined,
      };
    },
    [aiConfig]
  );

  const handleCheckAIConnection = async () => {
    setAiConnStatus('checking');
    setAiConnMessage('Проверяю подключение…');
    try {
      if (aiConfig.mode === 'worker') {
        const res = await fetch('/api/ai/status', { method: 'GET' });
        const raw = await res.text();
        let data: { configured?: boolean; model?: string; fallbackModels?: string[]; error?: string } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          data = {};
        }
        if (!res.ok) {
          setAiConnStatus('error');
          setAiConnMessage(data.error || `Прокси /api/ai недоступен (${res.status}).`);
          return;
        }
        if (data.configured) {
          setAiConnStatus('ok');
          const primaryModel = data.model || 'gemini-3.5-flash-lite';
          const fbText = Array.isArray(data.fallbackModels) && data.fallbackModels.length > 0
            ? ` (резерв: ${data.fallbackModels.join(', ')})`
            : '';
          setAiConnMessage(`Подключено: ${primaryModel}${fbText}`);
        } else {
          setAiConnStatus('error');
          setAiConnMessage('Ключ GEMINI_API_KEY не задан в Cloudflare Secrets.');
        }
      } else {
        await callAI({ prompt: 'Ответь одним словом: ОК', temperature: 0 });
        setAiConnStatus('ok');
        setAiConnMessage(`Подключено: ${aiConfig.customModel}`);
      }
    } catch (err) {
      setAiConnStatus('error');
      setAiConnMessage(err instanceof Error ? err.message : 'Ошибка проверки подключения');
    }
  };

  const handleGenerateImportWithAI = async () => {
    setAiGeneratingImport(true);
    try {
      const reply = await callAI({
        system: 'Ты строгий помощник для базы знаний Database of My Brain. Отвечай строго валидным JSON без комментариев и лишнего текста.',
        prompt: generatedAIPrompt,
        json: true,
        temperature: 0.35,
      });
      setAiImportModelLabel(formatAIModelLabel(reply.model, reply.fallbackFrom));
      setAiRawText(extractJsonFromAI(reply.text));
      pushToast('Ответ ИИ получен — проверьте предпросмотр и нажмите «Импортировать»', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Ошибка генерации с ИИ', 'error');
    } finally {
      setAiGeneratingImport(false);
    }
  };

  const handleGroomCardsAI = async () => {
    if (!inspectorNode) return;
    const nodeCards = db.cards.filter((c) => c.node_id === inspectorNode.id);
    if (nodeCards.length === 0) {
      pushToast('У этой заметки пока нет карточек', 'info');
      return;
    }
    setAiActionBusy('groom');
    try {
      const cardList = nodeCards.map((c) => ({ id: c.id, front: c.front, back: c.back }));
      const prompt = [
        'Проанализируй карточки для интервального повторения SM-2 ниже.',
        'Найди: (1) слабые мета-карточки (например «Какая дата у лекции 5?»), (2) дубли, (3) неточные или громоздкие формулировки, которые стоит улучшить.',
        'Верни СТРОГО JSON-массив объектов вида:',
        '[{ "cardId": "...", "action": "delete" | "replace" | "keep", "reason": "короткая причина", "newFront": "...", "newBack": "..." }]',
        'Не выдумывай новые факты. Включай в массив только карточки с action="delete" или action="replace". Если всё отлично, верни [].',
        `Карточки: ${JSON.stringify(cardList)}`,
      ].join('\n');
      const reply = await callAI({
        system: 'Ты редактор флеш-карточек SM-2. Не выдумывай факты. Отвечай строго JSON-массивом.',
        prompt,
        json: true,
        temperature: 0.2,
      });
      setAiGroomModelLabel(formatAIModelLabel(reply.model, reply.fallbackFrom));
      const parsed = JSON.parse(extractJsonFromAI(reply.text)) as Array<{
        cardId?: string;
        action?: string;
        reason?: string;
        newFront?: string;
        newBack?: string;
      }>;
      if (!Array.isArray(parsed)) throw new Error('Некорректный формат ответа ИИ');
      const byId = new Map(nodeCards.map((c) => [c.id, c]));
      const items: GroomSuggestion[] = parsed
        .filter((item) => item && item.cardId && byId.has(item.cardId) && (item.action === 'delete' || item.action === 'replace'))
        .map((item) => {
          const orig = byId.get(item.cardId!)!;
          return {
            cardId: orig.id,
            action: item.action as 'delete' | 'replace',
            reason: (item.reason || '').trim() || (item.action === 'delete' ? 'Дубль или слабая карточка' : 'Улучшить формулировку'),
            oldFront: orig.front,
            oldBack: orig.back,
            newFront: item.newFront?.trim(),
            newBack: item.newBack?.trim(),
            checked: true,
          };
        });
      if (items.length === 0) {
        pushToast('ИИ не нашёл дублей или слабых карточек', 'success');
      } else {
        setGroomSuggestions(items);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Ошибка анализа карточек', 'error');
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleApplyGroomSuggestions = () => {
    if (!groomSuggestions) return;
    const active = groomSuggestions.filter((g) => g.checked);
    if (active.length === 0) {
      setGroomSuggestions(null);
      return;
    }
    const nowIso = new Date().toISOString();
    const deleteIds = new Set(active.filter((g) => g.action === 'delete').map((g) => g.cardId));
    const replaceMap = new Map(
      active
        .filter((g) => g.action === 'replace' && (g.newFront || g.newBack))
        .map((g) => [g.cardId, g])
    );
    if (deleteIds.size > 0) {
      enqueueDeleted('cards', Array.from(deleteIds));
    }
    setDb((prev) => {
      const nextDb: LearningDatabase = {
        ...prev,
        cards: prev.cards
          .filter((c) => !deleteIds.has(c.id))
          .map((c) => {
            const rep = replaceMap.get(c.id);
            if (!rep) return c;
            return {
              ...c,
              front: rep.newFront || c.front,
              back: rep.newBack || c.back,
              updated_at: nowIso,
            };
          }),
      };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
    setGroomSuggestions(null);
    pushToast(`Применено правок: ${active.length}`, 'success');
  };

  const handleEnrichNoteAI = async () => {
    if (!inspectorNode) return;
    const text = (inspectorNode.content || '').trim();
    if (!text) {
      pushToast('Сначала добавьте текст заметки для анализа', 'info');
      return;
    }
    setAiActionBusy('enrich');
    try {
      const existingTags = spaceAllTags.map((t) => t.label);
      const existingCards = db.cards
        .filter((c) => c.node_id === inspectorNode.id)
        .map((c) => c.front);
      const timelineEnabled = Boolean(activeSpace?.enableTimeline);
      const prompt = [
        'Проанализируй СТРОГО ТОЛЬКО приведённый текст заметки. Ничего не выдумывай и не добавляй факты извне!',
        `Заголовок: ${inspectorNode.title}`,
        `Существующие теги пространства: ${existingTags.join(', ') || '(нет)'}`,
        `Уже существующие вопросы карточек: ${existingCards.join(' | ') || '(нет)'}`,
        timelineEnabled
          ? 'Если в тексте явно указаны даты или период, верни dateStart и опционально dateEnd (YYYY, YYYY-MM или YYYY-MM-DD). Если дат нет — не выдумывай, оставь null.'
          : 'Поля dateStart и dateEnd оставь null.',
        `Другие существующие узлы пространства (для поиска упоминаний): ${db.nodes.filter((n) => n.space_id === activeSpaceId && n.id !== inspectorNode.id).slice(0, 60).map((n) => n.title).join(' | ') || '(нет)'}`,
        'Верни СТРОГО JSON-объект вида:',
        '{ "tags": [], "dateStart": null, "dateEnd": null, "cards": [], "links": [{ "title": "Точное название существующего узла" }] }',
        'ЖЁСТКИЕ ПРАВИЛА:',
        '- Теги: СТРОГО 0–3 максимум! Только действительно содержательные, НЕ дублируй и НЕ перефразируй существующие теги пространства. Никакого спама общими мусорными тегами — если не уверены, верни [].',
        '- Карточки: 0–3 недостающие карточки строго по фактам из текста (не дублируй существующие).',
        '- Ссылки (links): включай только те существующие узлы из списка выше, чьи названия/термины ЯВНО упоминаются в тексте заметки.',
        '',
        'ТЕКСТ ЗАМЕТКИ:',
        text.slice(0, 6000),
      ].join('\n');
      const reply = await callAI({
        system: 'Ты строгий редактор без галлюцинаций. Используй только факты из переданного текста. Отвечай строго JSON.',
        prompt,
        json: true,
        temperature: 0.2,
      });
      setAiEnrichModelLabel(formatAIModelLabel(reply.model, reply.fallbackFrom));
      const parsed = JSON.parse(extractJsonFromAI(reply.text)) as {
        tags?: string[];
        dateStart?: string | null;
        dateEnd?: string | null;
        cards?: Array<{ front?: string; back?: string }>;
      };
      const currentTagKeys = new Set(normalizeTags(inspectorNode.tags).map((t) => t.toLowerCase()));
      const existingSpaceTagKeys = new Set(existingTags.map((t) => t.toLowerCase()));
      const newTags = normalizeTags(parsed.tags)
        .filter((t) => !currentTagKeys.has(t.toLowerCase()))
        .sort((a, b) => Number(existingSpaceTagKeys.has(b.toLowerCase())) - Number(existingSpaceTagKeys.has(a.toLowerCase())))
        .slice(0, 3);
      const ds = timelineEnabled ? normalizeDateField(parsed.dateStart || undefined) : undefined;
      const de = timelineEnabled ? normalizeDateField(parsed.dateEnd || undefined) : undefined;
      const newCards = Array.isArray(parsed.cards)
        ? parsed.cards
            .filter((c) => c && c.front?.trim() && c.back?.trim())
            .slice(0, 4)
            .map((c) => ({ front: c.front!.trim(), back: c.back!.trim(), checked: true }))
        : [];
      // Поиск упоминаний уже существующих узлов пространства (локально + от ИИ), без авто-изменения текста!
      const otherNodes = db.nodes.filter((n) => n.space_id === activeSpaceId && n.id !== inspectorNode.id);
      const lowerContent = text.toLowerCase();
      const seenLinkIds = new Set<string>();
      const linkProposals: EnrichLinkProposal[] = [];
      const tryAddLink = (node: KnowledgeNode, matchedText: string) => {
        if (seenLinkIds.has(node.id)) return;
        const tLower = node.title.trim().toLowerCase();
        if (tLower.length < 3) return;
        if (lowerContent.includes(`[[${tLower}]]`)) return;
        seenLinkIds.add(node.id);
        linkProposals.push({ targetId: node.id, title: node.title, matchedText, checked: false });
      };
      // Локальное точное совпадение
      for (const other of otherNodes) {
        if (other.title.trim().length >= 4 && lowerContent.includes(other.title.trim().toLowerCase())) {
          tryAddLink(other, other.title.trim());
        }
      }
      // Предложения от ИИ
      const aiLinks = (parsed as { links?: Array<{ title?: string }> }).links;
      if (Array.isArray(aiLinks)) {
        const byLowerTitle = new Map(otherNodes.map((n) => [n.title.trim().toLowerCase(), n]));
        for (const l of aiLinks) {
          const t = (l?.title || '').trim();
          const hit = byLowerTitle.get(t.toLowerCase());
          if (hit) tryAddLink(hit, t);
        }
      }
      if (newTags.length === 0 && !ds && !de && newCards.length === 0 && linkProposals.length === 0) {
        pushToast('ИИ не нашёл новых тегов, дат, карточек или ссылок', 'info');
        return;
      }
      setEnrichProposal({
        targetId: inspectorNode.id,
        targetTitle: inspectorNode.title,
        isZone: isInspectingZone,
        tags: newTags.map((v) => ({ value: v, checked: true })),
        dateStart: ds,
        dateEnd: de,
        applyDates: Boolean(ds || de),
        cards: newCards,
        links: linkProposals.slice(0, 6),
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Ошибка анализа заметки', 'error');
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleApplyEnrichProposal = () => {
    if (!enrichProposal) return;
    const nowIso = new Date().toISOString();
    const chosenTags = enrichProposal.tags.filter((t) => t.checked).map((t) => t.value);
    const chosenCards = enrichProposal.cards.filter((c) => c.checked);
    const chosenLinks = (enrichProposal.links || []).filter((l) => l.checked);
    const applyDates = enrichProposal.applyDates && (enrichProposal.dateStart || enrichProposal.dateEnd);
    const appendLinksToContent = (raw: string) => {
      if (chosenLinks.length === 0) return raw;
      const toAdd = chosenLinks
        .map((l) => `[[${l.title}]]`)
        .filter((wiki) => !raw.toLowerCase().includes(wiki.toLowerCase()));
      if (toAdd.length === 0) return raw;
      const suffix = `См. также: ${toAdd.join(', ')}`;
      return raw.trim() ? `${raw.trim()}

${suffix}` : suffix;
    };

    setDb((prev) => {
      const targetId = enrichProposal.targetId;
      const nextZones = enrichProposal.isZone
        ? (prev.zones || []).map((z) => {
            if (z.id !== targetId) return z;
            const mergedTags = normalizeTags([...(z.tags || []), ...chosenTags]);
            return {
              ...z,
              content: appendLinksToContent(z.content || ''),
              tags: mergedTags,
              ...(applyDates && enrichProposal.dateStart ? { dateStart: enrichProposal.dateStart } : {}),
              ...(applyDates && enrichProposal.dateEnd ? { dateEnd: enrichProposal.dateEnd } : {}),
              updated_at: nowIso,
            };
          })
        : prev.zones || [];
      const nextNodes = !enrichProposal.isZone
        ? prev.nodes.map((n) => {
            if (n.id !== targetId) return n;
            const mergedTags = normalizeTags([...(n.tags || []), ...chosenTags]);
            return {
              ...n,
              content: appendLinksToContent(n.content || ''),
              tags: mergedTags,
              ...(applyDates && enrichProposal.dateStart ? { dateStart: enrichProposal.dateStart } : {}),
              ...(applyDates && enrichProposal.dateEnd ? { dateEnd: enrichProposal.dateEnd } : {}),
              updated_at: nowIso,
            };
          })
        : prev.nodes;
      const addedCards: Flashcard[] = chosenCards.map((c) => ({
        id: generateId('c'),
        node_id: targetId,
        front: c.front,
        back: c.back,
        ease_factor: 2.5,
        interval_days: 0,
        repetitions: 0,
        due_at: nowIso,
        last_reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      }));
      const nextDb: LearningDatabase = {
        ...prev,
        nodes: nextNodes,
        zones: nextZones,
        cards: [...prev.cards, ...addedCards],
      };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
    setEnrichProposal(null);
    pushToast('Выбранные дополнения применены', 'success');
  };

  const handleSuggestEdgesAI = async () => {
    const spaceNodes = db.nodes.filter((n) => n.space_id === activeSpaceId);
    if (spaceNodes.length < 2) {
      pushToast('Для поиска связей нужно минимум 2 узла в пространстве', 'info');
      return;
    }
    setAiActionBusy('edges');
    try {
      const nodeSummaries = spaceNodes.map((n) => ({
        id: n.id,
        title: n.title,
        tags: normalizeTags(n.tags),
      }));
      const existingEdgePairs = new Set(
        db.edges.map((e) => [e.source_id, e.target_id].sort().join('::'))
      );
      const prompt = [
        'Предложи ТОЛЬКО 3–5 действительно СИЛЬНЫХ, ПРЯМЫХ и осмысленных НЕНАПРАВЛЕННЫХ связей между существующими узлами.',
        'ЗАПРЕЩЕНО связывать «всё со всеми» ради количества. Если сильных связей нет — верни [].',
        'ТРАНЗИТИВНОСТЬ: если между A и C уже есть цепочка A → B → C через существующие рёбра, НЕ предлагай прямую связь A — C, кроме редкого исключения с независимой критической прямой связью (в этом случае ставь overrideChain: true и confidence >= 0.9).',
        'Для каждой связи дай конкретное короткое объяснение в 1 строку (reason), ПОЧЕМУ она нужна.',
        'Верни СТРОГО JSON-массив: [{ "fromId": "...", "toId": "...", "reason": "1 строка: почему именно эта прямая связь", "confidence": 0.9, "overrideChain": false }]',
        `Узлы: ${JSON.stringify(nodeSummaries)}`,
        `Уже существующие пары: ${JSON.stringify(Array.from(existingEdgePairs))}`,
      ].join('\n');
      const reply = await callAI({
        system: 'Ты строгий архитектор графа знаний. Избегай спама связями и избыточных транзитивных рёбер. Используй только переданные ID. Отвечай строго JSON-массивом.',
        prompt,
        json: true,
        temperature: 0.2,
      });
      setAiEdgesModelLabel(formatAIModelLabel(reply.model, reply.fallbackFrom));
      const parsed = JSON.parse(extractJsonFromAI(reply.text)) as Array<{
        fromId?: string;
        toId?: string;
        reason?: string;
        confidence?: number;
        overrideChain?: boolean;
      }>;
      if (!Array.isArray(parsed)) throw new Error('Некорректный формат ответа ИИ');
      const byId = new Map(spaceNodes.map((n) => [n.id, n]));
      // Строим граф смежности для проверки транзитивности (BFS A -> B -> C)
      const adj = new Map<string, string[]>();
      for (const e of db.edges) {
        if (!byId.has(e.source_id) || !byId.has(e.target_id)) continue;
        if (!adj.has(e.source_id)) adj.set(e.source_id, []);
        if (!adj.has(e.target_id)) adj.set(e.target_id, []);
        adj.get(e.source_id)!.push(e.target_id);
        adj.get(e.target_id)!.push(e.source_id);
      }
      const seen = new Set(existingEdgePairs);
      const proposals: EdgeProposal[] = [];
      for (const item of parsed) {
        if (!item?.fromId || !item?.toId || item.fromId === item.toId) continue;
        if (!byId.has(item.fromId) || !byId.has(item.toId)) continue;
        const pairKey = [item.fromId, item.toId].sort().join('::');
        if (seen.has(pairKey)) continue;
        const path = bfsShortestPath(adj, item.fromId, item.toId, 5);
        const isTransitive = Boolean(path && path.length >= 3);
        const conf = typeof item.confidence === 'number' ? item.confidence : 0;
        if (isTransitive && !(item.overrideChain && conf >= 0.9)) {
          // Подавляем избыточную прямую связь поверх существующей цепочки A -> B -> C
          continue;
        }
        seen.add(pairKey);
        proposals.push({
          fromId: item.fromId,
          toId: item.toId,
          fromTitle: byId.get(item.fromId)!.title,
          toTitle: byId.get(item.toId)!.title,
          reason: (item.reason || '').trim() || 'Прямая смысловая связь',
          overrideChain: isTransitive,
          viaPath: isTransitive && path ? path.map((id) => byId.get(id)?.title || id) : undefined,
          checked: !isTransitive,
        });
        if (proposals.length >= 5) break;
      }
      if (proposals.length === 0) {
        pushToast('Новых осмысленных связей не найдено', 'info');
      } else {
        setEdgeProposals(proposals);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Ошибка поиска связей', 'error');
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleApplyEdgeProposals = () => {
    if (!edgeProposals) return;
    const chosen = edgeProposals.filter((e) => e.checked);
    if (chosen.length === 0) {
      setEdgeProposals(null);
      return;
    }
    const nowIso = new Date().toISOString();
    setDb((prev) => {
      const existing = new Set(prev.edges.map((e) => [e.source_id, e.target_id].sort().join('::')));
      const toAdd: KnowledgeEdge[] = [];
      for (const item of chosen) {
        const key = [item.fromId, item.toId].sort().join('::');
        if (existing.has(key)) continue;
        existing.add(key);
        toAdd.push({
          id: generateId('e'),
          source_id: item.fromId,
          target_id: item.toId,
          created_at: nowIso,
        });
      }
      const nextDb: LearningDatabase = { ...prev, edges: [...prev.edges, ...toAdd] };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
    setEdgeProposals(null);
    pushToast(`Добавлено связей: ${chosen.length}`, 'success');
  };


  const sbConfigRef = useRef<SupabaseConfig>(sbConfig);
  sbConfigRef.current = sbConfig;
  const syncInFlightRef = useRef<boolean>(false);
  const pendingFollowUpPushRef = useRef<boolean>(false);
  const lastPulledDbRef = useRef<LearningDatabase | null>(null);
  const hasHydratedDbRef = useRef<boolean>(false);
  const autoPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastBgPullAtRef = useRef<number>(0);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);
  const [showSqlPreview, setShowSqlPreview] = useState<boolean>(false);
  const sqlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [deletedQueue, setDeletedQueue] = useState<DeletedQueue>(() => loadDeletedQueue());
  const deletedQueueRef = useRef<DeletedQueue>(deletedQueue);
  useEffect(() => {
    deletedQueueRef.current = deletedQueue;
  }, [deletedQueue]);

  const enqueueDeleted = useCallback((patch: Partial<DeletedQueue>) => {
    const next = mergeDeletedQueue(deletedQueueRef.current, patch);
    deletedQueueRef.current = next;
    saveDeletedQueue(next);
    setDeletedQueue(next);
    if (sbConfigRef.current.accessToken && sbConfigRef.current.autoSync !== false) {
      hasUnsyncedChangesRef.current = true;
      setHasUnsyncedChanges(true);
    }
  }, []);

  const unqueueDeleted = useCallback((table: DeletedQueueTable, ids: string[]) => {
    if (ids.length === 0) return;
    const next = removeFromDeletedQueue(deletedQueueRef.current, table, ids);
    deletedQueueRef.current = next;
    saveDeletedQueue(next);
    setDeletedQueue(next);
  }, []);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    zoom: number;
    x: number;
    y: number;
  } | null>(null);
  const [showQuickCardForm, setShowQuickCardForm] = useState<boolean>(false);
  const cardFrontInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [edgeDraft, setEdgeDraft] = useState<{
    targetId: string;
  }>({ targetId: '' });
  const [showAddSourceForm, setShowAddSourceForm] = useState<boolean>(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [sourceDraft, setSourceDraft] = useState<{
    url: string;
    label: string;
    type: SourceType;
  }>({ url: '', label: '', type: 'article' });

  // Тосты
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback(
    (text: string, type: ToastMessage['type'] = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    []
  );

  useEffect(() => {
    document.title = 'Database of My Brain';
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      document.head.appendChild(link);
    }
    link.href = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2064%2064%22%3E%3Crect%20x=%222%22%20y=%222%22%20width=%2260%22%20height=%2260%22%20rx=%2214%22%20fill=%22%23111113%22%20stroke=%22%2327272a%22%20stroke-width=%222%22/%3E%3Cline%20x1=%2219%22%20y1=%2220%22%20x2=%2236%22%20y2=%2217%22%20stroke=%22%238b5cf6%22%20stroke-width=%222.6%22%20stroke-linecap=%22round%22%20opacity=%220.85%22/%3E%3Cline%20x1=%2219%22%20y1=%2220%22%20x2=%2225%22%20y2=%2243%22%20stroke=%22%23a78bfa%22%20stroke-width=%222.4%22%20stroke-linecap=%22round%22%20opacity=%220.7%22/%3E%3Cline%20x1=%2236%22%20y1=%2217%22%20x2=%2246%22%20y2=%2239%22%20stroke=%22%238b5cf6%22%20stroke-width=%222.6%22%20stroke-linecap=%22round%22%20opacity=%220.85%22/%3E%3Cline%20x1=%2225%22%20y1=%2243%22%20x2=%2246%22%20y2=%2239%22%20stroke=%22%23a78bfa%22%20stroke-width=%222.4%22%20stroke-linecap=%22round%22%20opacity=%220.75%22/%3E%3Cline%20x1=%2236%22%20y1=%2217%22%20x2=%2225%22%20y2=%2243%22%20stroke=%22%238b5cf6%22%20stroke-width=%222%22%20stroke-linecap=%22round%22%20opacity=%220.45%22/%3E%3Ccircle%20cx=%2219%22%20cy=%2220%22%20r=%225%22%20fill=%22%23e4e4e7%22/%3E%3Ccircle%20cx=%2236%22%20cy=%2217%22%20r=%226%22%20fill=%22%238b5cf6%22/%3E%3Ccircle%20cx=%2236%22%20cy=%2217%22%20r=%222.6%22%20fill=%22%23f5f3ff%22/%3E%3Ccircle%20cx=%2225%22%20cy=%2243%22%20r=%224.6%22%20fill=%22%23a78bfa%22/%3E%3Ccircle%20cx=%2246%22%20cy=%2239%22%20r=%225.2%22%20fill=%22%23e4e4e7%22/%3E%3C/svg%3E';
  }, []);

  // Автосохранение в localStorage
  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    if (!db.spaces.some((s) => s.id === activeSpaceId) && db.spaces.length > 0) {
      setActiveSpaceId(db.spaces[0].id);
    }
  }, [db.spaces, activeSpaceId]);

  // Вычисляемые структуры
  const spaceNodes = useMemo(
    () => db.nodes.filter((n) => n.space_id === activeSpaceId),
    [db.nodes, activeSpaceId]
  );

  const spaceNodeIds = useMemo(
    () => new Set(spaceNodes.map((n) => n.id)),
    [spaceNodes]
  );

  const spaceEdges = useMemo(
    () =>
      db.edges.filter(
        (e) => spaceNodeIds.has(e.source_id) && spaceNodeIds.has(e.target_id)
      ),
    [db.edges, spaceNodeIds]
  );

  const spaceZones = useMemo(
    () => (db.zones || []).filter((z) => z.space_id === activeSpaceId),
    [db.zones, activeSpaceId]
  );

  const spaceZoneIds = useMemo(
    () => new Set(spaceZones.map((z) => z.id)),
    [spaceZones]
  );

  const zoneMap = useMemo(() => {
    const map = new Map<string, CanvasZone>();
    (db.zones || []).forEach((z) => map.set(z.id, z));
    return map;
  }, [db.zones]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, KnowledgeNode>();
    db.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [db.nodes]);

  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const activeSpace = useMemo(
    () => db.spaces.find((s) => s.id === activeSpaceId) || db.spaces[0],
    [db.spaces, activeSpaceId]
  );

  const nowTick = useMemo(() => Date.now(), [db.cards, view, sessionReviewedCount]);

  const dueCountByNode = useMemo(() => {
    const counts = new Map<string, number>();
    db.cards.forEach((c) => {
      if (isCardDue(c, nowTick)) {
        counts.set(c.node_id, (counts.get(c.node_id) || 0) + 1);
      }
    });
    return counts;
  }, [db.cards, nowTick]);

  const totalDueBySpace = useMemo(() => {
    const counts = new Map<string, number>();
    db.cards.forEach((c) => {
      if (!isCardDue(c, nowTick)) return;
      const owner = nodeMap.get(c.node_id) || zoneMap.get(c.node_id);
      if (owner) counts.set(owner.space_id, (counts.get(owner.space_id) || 0) + 1);
    });
    return counts;
  }, [db.cards, nodeMap, zoneMap, nowTick]);

  const activeSpaces = useMemo(() => {
    const list = db.spaces.filter((s) => !s.archived);
    return list.length > 0 ? list : db.spaces;
  }, [db.spaces]);

  const archivedSpaces = useMemo(
    () => db.spaces.filter((s) => Boolean(s.archived)),
    [db.spaces]
  );

  const archivedSpaceIds = useMemo(
    () => new Set(archivedSpaces.map((s) => s.id)),
    [archivedSpaces]
  );

  const totalDueAllSpaces = useMemo(
    () =>
      db.cards.filter((c) => {
        if (!isCardDue(c, nowTick)) return false;
        const owner = nodeMap.get(c.node_id) || zoneMap.get(c.node_id);
        if (!owner) return false;
        return !archivedSpaceIds.has(owner.space_id);
      }).length,
    [db.cards, nodeMap, zoneMap, archivedSpaceIds, nowTick]
  );

  const totalDueActiveSpace = totalDueBySpace.get(activeSpaceId) || 0;
  const totalCardsAllSpaces = db.cards.length;
  const totalCardsActiveSpace = useMemo(
    () =>
      db.cards.filter(
        (c) => spaceNodeIds.has(c.node_id) || spaceZoneIds.has(c.node_id)
      ).length,
    [db.cards, spaceNodeIds, spaceZoneIds]
  );

  const degreeByNode = useMemo(() => {
    const map = new Map<string, number>();
    spaceEdges.forEach((e) => {
      map.set(e.source_id, (map.get(e.source_id) || 0) + 1);
      map.set(e.target_id, (map.get(e.target_id) || 0) + 1);
    });
    return map;
  }, [spaceEdges]);

  const getDotRadius = useCallback(
    (nodeId: string) => {
      const deg = degreeByNode.get(nodeId) || 0;
      return Math.min(DOT_RADIUS_MAX, DOT_RADIUS_BASE + Math.min(deg, 5) * 0.7);
    },
    [degreeByNode]
  );

  const isInspectingZone = Boolean(inspectorZoneId && zoneMap.has(inspectorZoneId));

  const inspectorNode = useMemo(() => {
    if (inspectorZoneId) {
      const z = zoneMap.get(inspectorZoneId);
      if (z) {
        return {
          id: z.id,
          space_id: z.space_id,
          title: z.title,
          content: z.content,
          tags: z.tags,
          dateStart: z.dateStart,
          dateEnd: z.dateEnd,
          sources: z.sources,
          x: z.x,
          y: z.y,
          color: z.color,
          created_at: z.created_at,
          updated_at: z.updated_at,
        } as KnowledgeNode;
      }
    }
    return inspectorNodeId ? nodeMap.get(inspectorNodeId) || null : null;
  }, [inspectorZoneId, zoneMap, inspectorNodeId, nodeMap]);

  const activeInspectorId = inspectorZoneId && zoneMap.has(inspectorZoneId)
    ? inspectorZoneId
    : inspectorNodeId;

  const inspectorNodeCards = useMemo(() => {
    if (!activeInspectorId) return [];
    return db.cards
      .filter((c) => c.node_id === activeInspectorId)
      .sort(
        (a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
      );
  }, [db.cards, activeInspectorId]);

  const inspectorNodeEdges = useMemo(() => {
    if (!inspectorNodeId) return { outgoing: [], incoming: [] };
    return {
      outgoing: spaceEdges.filter((e) => e.source_id === inspectorNodeId),
      incoming: spaceEdges.filter((e) => e.target_id === inspectorNodeId),
    };
  }, [spaceEdges, inspectorNodeId]);

  const matchingNodeIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    spaceNodes.forEach((n) => {
      const matchesSearch =
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q);
      if (matchesSearch) set.add(n.id);
    });
    return set;
  }, [spaceNodes, searchQuery]);

  // Локальный эго-граф «Фокус (1–2 шага)» вокруг последнего выбранного/инспектируемого узла
  const focusAnchorId = inspectorNodeId || selectedNodeIds[0] || null;
  const focusVisibleNodeIds = useMemo(() => {
    if (focusDepth === 0 || !focusAnchorId || !spaceNodeIds.has(focusAnchorId)) {
      return null;
    }
    const adj = new Map<string, string[]>();
    spaceEdges.forEach((e) => {
      if (!adj.has(e.source_id)) adj.set(e.source_id, []);
      if (!adj.has(e.target_id)) adj.set(e.target_id, []);
      adj.get(e.source_id)!.push(e.target_id);
      adj.get(e.target_id)!.push(e.source_id);
    });
    const visited = new Set<string>([focusAnchorId]);
    const queue: { id: string; depth: number }[] = [
      { id: focusAnchorId, depth: 0 },
    ];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.depth >= focusDepth) continue;
      for (const nxt of adj.get(cur.id) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push({ id: nxt, depth: cur.depth + 1 });
        }
      }
    }
    return visited;
  }, [focusDepth, focusAnchorId, spaceNodeIds, spaceEdges]);

  const spaceAllTags = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    const addTags = (tags?: string[]) => {
      normalizeTags(tags).forEach((t) => {
        const key = t.toLowerCase();
        const existing = map.get(key);
        if (existing) existing.count += 1;
        else map.set(key, { label: t, count: 1 });
      });
    };
    spaceNodes.forEach((n) => addTags(n.tags));
    spaceZones.forEach((z) => addTags(z.tags));
    return Array.from(map.entries())
      .map(([key, val]) => ({ key, ...val }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ru'));
  }, [spaceNodes, spaceZones]);

  const activeTagFilterSet = useMemo(
    () => new Set(activeTagFilters.map((t) => t.toLowerCase())),
    [activeTagFilters]
  );

  const matchesTagFilter = useCallback(
    (tags?: string[]) => {
      if (activeTagFilterSet.size === 0) return true;
      const itemKeys = new Set(normalizeTags(tags).map((t) => t.toLowerCase()));
      if (tagFilterMode === 'and') {
        for (const k of activeTagFilterSet) {
          if (!itemKeys.has(k)) return false;
        }
        return true;
      }
      for (const k of activeTagFilterSet) {
        if (itemKeys.has(k)) return true;
      }
      return false;
    },
    [activeTagFilterSet, tagFilterMode]
  );

  const visibleNodes = useMemo(() => {
    let list = focusVisibleNodeIds
      ? spaceNodes.filter((n) => focusVisibleNodeIds.has(n.id))
      : spaceNodes;
    if (activeTagFilterSet.size > 0) {
      list = list.filter((n) => matchesTagFilter(n.tags));
    }
    return list;
  }, [spaceNodes, focusVisibleNodeIds, activeTagFilterSet, matchesTagFilter]);

  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleEdges = useMemo(
    () =>
      spaceEdges.filter(
        (e) => visibleNodeIdSet.has(e.source_id) && visibleNodeIdSet.has(e.target_id)
      ),
    [spaceEdges, visibleNodeIdSet]
  );

  const visibleZones = useMemo(() => {
    if (activeTagFilterSet.size === 0) return spaceZones;
    return spaceZones.filter((z) => {
      if (matchesTagFilter(z.tags)) return true;
      return visibleNodes.some(
        (n) =>
          n.x >= z.x && n.x <= z.x + z.width && n.y >= z.y && n.y <= z.y + z.height
      );
    });
  }, [spaceZones, activeTagFilterSet, matchesTagFilter, visibleNodes]);

  const lodFar = viewport.zoom < LOD_FAR_THRESHOLD;

  // Очередь повторения (SM-2)
  const reviewQueue = useMemo(() => {
    let pool = db.cards;
    if (reviewScopeNodeId) {
      pool = pool.filter((c) => c.node_id === reviewScopeNodeId);
    } else if (reviewSpaceScope === 'active') {
      pool = pool.filter(
        (c) => spaceNodeIds.has(c.node_id) || spaceZoneIds.has(c.node_id)
      );
    }
    if (!reviewAllMode) {
      pool = pool.filter((c) => isCardDue(c, nowTick));
    }
    return [...pool].sort(
      (a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
    );
  }, [db.cards, reviewScopeNodeId, reviewSpaceScope, spaceNodeIds, reviewAllMode, nowTick]);

  // Очередь свободного повторения (без фильтрации по due_at и без изменений SM-2)
  const freeQueueCards = useMemo(() => {
    const cardMap = new Map(db.cards.map((c) => [c.id, c]));
    return freeQueueIds
      .map((id) => cardMap.get(id))
      .filter((c): c is Flashcard => Boolean(c));
  }, [db.cards, freeQueueIds]);

  const currentFreeCard = freeQueueCards[0] || null;
  const freeSessionTotal = freeMasteredIds.length + freeQueueCards.length;

  const inspectorBacklinks = useMemo(
    () => findBacklinks(inspectorNode, db.nodes, db.spaces),
    [inspectorNode, db.nodes, db.spaces]
  );

  const wikiPickerNodes = useMemo(() => {
    const q = wikiPickerQuery.trim().toLowerCase();
    const list = db.nodes
      .filter((n) => n.id !== inspectorNodeId)
      .filter((n) => (!q ? true : n.title.toLowerCase().includes(q)));
    return list.sort((a, b) => {
      const aCur = a.space_id === activeSpaceId ? 0 : 1;
      const bCur = b.space_id === activeSpaceId ? 0 : 1;
      if (aCur !== bCur) return aCur - bCur;
      return a.title.localeCompare(b.title, 'ru');
    });
  }, [db.nodes, inspectorNodeId, wikiPickerQuery, activeSpaceId]);

  const handleInsertWikiLink = (title: string) => {
    if (!inspectorNode) return;
    const sel = noteSelection;
    const trimmedSel = sel ? sel.text.trim() : '';
    const token =
      trimmedSel && trimmedSel.toLowerCase() !== title.trim().toLowerCase()
        ? `[[${title}|${sel!.text}]]`
        : `[[${title}]]`;
    const el = noteTextareaRef.current;
    if (sel && sel.end > sel.start) {
      const next =
        inspectorNode.content.slice(0, sel.start) +
        token +
        inspectorNode.content.slice(sel.end);
      handleUpdateInspectorNode({ content: next });
      setTimeout(() => {
        if (noteTextareaRef.current) {
          noteTextareaRef.current.focus();
          const pos = sel.start + token.length;
          noteTextareaRef.current.setSelectionRange(pos, pos);
        }
      }, 0);
    } else if (el && isEditingNotes) {
      const start = el.selectionStart ?? inspectorNode.content.length;
      const end = el.selectionEnd ?? start;
      const next =
        inspectorNode.content.slice(0, start) +
        token +
        inspectorNode.content.slice(end);
      handleUpdateInspectorNode({ content: next });
      setTimeout(() => {
        el.focus();
        const pos = start + token.length;
        el.setSelectionRange(pos, pos);
      }, 0);
    } else {
      const sep =
        inspectorNode.content && !inspectorNode.content.endsWith('\n')
          ? ' '
          : '';
      handleUpdateInspectorNode({
        content: inspectorNode.content + sep + token,
      });
    }
    setShowWikiPicker(false);
    setWikiPickerQuery('');
    setNoteSelection(null);
    pushToast(`Вставлена ссылка ${token}`, 'success');
  };

  const handleSyncNoteSelection = (el: HTMLTextAreaElement) => {
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end > start) {
      const selected = el.value.slice(start, end);
      if (selected.trim().length > 0 && !selected.includes('\n')) {
        setNoteSelection({ start, end, text: selected });
        return;
      }
    }
    if (!showWikiPicker) {
      setNoteSelection(null);
    }
  };

  const handleNavBack = useCallback(() => {
    setNavHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const target = db.nodes.find((n) => n.id === last.nodeId);
      if (target) {
        if (target.space_id !== activeSpaceId) {
          setActiveSpaceId(target.space_id);
        }
        setSelectedNodeIds([target.id]);
        setInspectorZoneId(null);
        setInspectorNodeId(target.id);
        setInspectorOpen(true);
        setInspectorTab('notes');
        setIsEditingNotes(false);
        setReaderProgress(0);
      }
      return prev.slice(0, -1);
    });
  }, [db.nodes, activeSpaceId]);

  const statsData = useMemo(() => {
    const now = new Date();
    const todayKey = localDayKey(now);
    const dayCounts = new Map<string, number>();
    const againByNode = new Map<string, number>();

    for (const log of db.review_logs) {
      const d = new Date(log.reviewed_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = localDayKey(d);
      dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
      if (log.quality <= 2) {
        againByNode.set(log.node_id, (againByNode.get(log.node_id) || 0) + 1);
      }
    }

    const reviewedToday = dayCounts.get(todayKey) || 0;

    let streakDays = 0;
    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if ((dayCounts.get(localDayKey(cursor)) || 0) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while ((dayCounts.get(localDayKey(cursor)) || 0) > 0) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    }

    const totalDays = 84;
    const heatmapDays: { key: string; count: number; label: string }[] = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      d.setDate(d.getDate() - i);
      const key = localDayKey(d);
      heatmapDays.push({
        key,
        count: dayCounts.get(key) || 0,
        label: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      });
    }
    const maxDayCount = Math.max(1, ...heatmapDays.map((x) => x.count));

    const nowMs = now.getTime();
    const dueTotal = db.cards.filter((c) => new Date(c.due_at).getTime() <= nowMs).length;

    const cardsByNode = new Map<string, Flashcard[]>();
    for (const c of db.cards) {
      if (!cardsByNode.has(c.node_id)) cardsByNode.set(c.node_id, []);
      cardsByNode.get(c.node_id)!.push(c);
    }
    const spaceMap = new Map(db.spaces.map((s) => [s.id, s]));
    const weakNodes = db.nodes
      .map((n) => {
        const nCards = cardsByNode.get(n.id) || [];
        const againCount = againByNode.get(n.id) || 0;
        const avgEase =
          nCards.length > 0
            ? nCards.reduce((sum, c) => sum + c.ease_factor, 0) / nCards.length
            : 2.5;
        return {
          node: n,
          spaceName: spaceMap.get(n.space_id)?.name || '',
          spaceColor: spaceMap.get(n.space_id)?.color || '#8b5cf6',
          cardCount: nCards.length,
          againCount,
          avgEase,
        };
      })
      .filter((x) => x.againCount > 0 || (x.cardCount > 0 && x.avgEase < 2.45))
      .sort((a, b) => {
        if (b.againCount !== a.againCount) return b.againCount - a.againCount;
        return a.avgEase - b.avgEase;
      })
      .slice(0, 6);

    const spaceBreakdown = db.spaces.map((sp) => {
      const spNodes = db.nodes.filter((n) => n.space_id === sp.id);
      const nodeIds = new Set(spNodes.map((n) => n.id));
      const spCards = db.cards.filter((c) => nodeIds.has(c.node_id));
      return {
        space: sp,
        nodeCount: spNodes.length,
        cardCount: spCards.length,
      };
    });
    const maxSpaceTotal = Math.max(
      1,
      ...spaceBreakdown.map((s) => s.nodeCount + s.cardCount)
    );

    return {
      totalNodes: db.nodes.length,
      totalCards: db.cards.length,
      reviewedToday,
      streakDays,
      dueTotal,
      heatmapDays,
      maxDayCount,
      weakNodes,
      spaceBreakdown,
      maxSpaceTotal,
    };
  }, [db.spaces, db.nodes, db.cards, db.review_logs]);

  const currentReviewCard = reviewQueue[0] || null;
  const currentReviewNode = currentReviewCard
    ? (nodeMap.get(currentReviewCard.node_id) ||
        (zoneMap.get(currentReviewCard.node_id) as unknown as KnowledgeNode) ||
        null)
    : null;

  const sm2Previews = useMemo(() => {
    if (!currentReviewCard) return null;
    return {
      1: computeSM2(currentReviewCard, 1),
      3: computeSM2(currentReviewCard, 3),
      4: computeSM2(currentReviewCard, 4),
      5: computeSM2(currentReviewCard, 5),
    } as Record<SM2Quality, SM2Result>;
  }, [currentReviewCard]);

  const parsedAI = useMemo(() => parseAIImportInput(aiRawText), [aiRawText]);
  const aiTargetNode = useMemo(
    () => db.nodes.find((n) => n.id === aiTargetNodeId) || null,
    [db.nodes, aiTargetNodeId]
  );
  const generatedAIPrompt = useMemo(
    () =>
      aiModalKind === 'cards'
        ? buildAICardsPrompt({
            nodeTitle: aiTargetNode?.title || '',
            nodeContent: aiTargetNode?.content || '',
            cardCount: aiCardCount,
            useNodeContent: aiUseNodeContent,
          })
        : buildAINotePrompt({
            noteLength: aiNoteLength,
            sourcesMode: aiSourcesMode,
            originMode: aiOriginMode,
            topicHint: aiTopicHint,
            notesMode: aiNotesMode,
            includeDates: aiIncludeDates,
          }),
    [
      aiModalKind,
      aiTargetNode,
      aiCardCount,
      aiUseNodeContent,
      aiNoteLength,
      aiSourcesMode,
      aiOriginMode,
      aiTopicHint,
      aiNotesMode,
      aiIncludeDates,
    ]
  );
  const parsedSourcesCount = useMemo(
    () =>
      parsedAI.groups.reduce(
        (acc, g) => acc + (g.sources ? g.sources.length : 0),
        0
      ),
    [parsedAI.groups]
  );

  // Вписать видимый граф (только по кнопке «Вписать» или при переключении пространства)
  const handleFitView = useCallback(() => {
    const nodesToFit = visibleNodes.length > 0 ? visibleNodes : spaceNodes;
    if (!containerRef.current || nodesToFit.length === 0) {
      setViewport({ x: 80, y: 60, zoom: 1 });
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodesToFit.forEach((n) => {
      minX = Math.min(minX, n.x - 50);
      minY = Math.min(minY, n.y - 40);
      maxX = Math.max(maxX, n.x + 50);
      maxY = Math.max(maxY, n.y + 44);
    });

    const padding = 82;
    const contentW = Math.max(1, maxX - minX + padding * 2);
    const contentH = Math.max(1, maxY - minY + padding * 2);
    const zoom = Math.min(
      1.35,
      Math.max(0.28, Math.min(rect.width / contentW, rect.height / contentH))
    );
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setViewport({
      x: rect.width / 2 - centerX * zoom,
      y: rect.height / 2 - centerY * zoom,
      zoom,
    });
  }, [visibleNodes, spaceNodes]);

  useEffect(() => {
    if (view === 'graph') {
      const timer = setTimeout(handleFitView, 50);
      return () => clearTimeout(timer);
    }
  }, [view, activeSpaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Координаты SVG
  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  const findNodeAtWorld = useCallback(
    (wx: number, wy: number, excludeId?: string): KnowledgeNode | null => {
      for (const n of visibleNodes) {
        if (n.id === excludeId) continue;
        const hitR = getDotRadius(n.id) + 18;
        if (Math.hypot(wx - n.x, wy - n.y) <= hitR) return n;
      }
      return null;
    },
    [visibleNodes, getDotRadius]
  );

  // Зум колёсиком мыши
  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const scaleFactor = e.deltaY < 0 ? 1.1 : 0.91;

    setViewport((prev) => {
      const nextZoom = Math.min(2.8, Math.max(0.2, prev.zoom * scaleFactor));
      const worldX = (mouseX - prev.x) / prev.zoom;
      const worldY = (mouseY - prev.y) / prev.zoom;
      return {
        x: mouseX - worldX * nextZoom,
        y: mouseY - worldY * nextZoom,
        zoom: nextZoom,
      };
    });
  };

  // Нажатие на пустой холст: marquee-выделение (в режиме Курсор) ИЛИ панорамирование
  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        pinchRef.current = {
          dist: Math.max(10, dist),
          midX,
          midY,
          zoom: viewport.zoom,
          x: viewport.x,
          y: viewport.y,
        };
        setIsPanning(false);
        setMarquee(null);
        setIsDraggingGroup(false);
        groupDragRef.current = null;
        return;
      }
    }

    const isMiddle = e.button === 1;
    const isBg = (e.target as Element).getAttribute('data-canvas-bg') === 'true';
    if (!isBg && !isMiddle) return;

    const shouldPan =
      isMiddle || toolMode === 'pan' || spacePressed || e.pointerType === 'touch';
    if (shouldPan) {
      e.preventDefault();
      setIsPanning(true);
      panRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX: viewport.x,
        originY: viewport.y,
      };
      return;
    }

    if (e.button === 0 && (toolMode === 'select' || e.shiftKey)) {
      const w = clientToWorld(e.clientX, e.clientY);
      setMarquee({
        startX: w.x,
        startY: w.y,
        currentX: w.x,
        currentY: w.y,
      });
      if (!e.shiftKey && !e.metaKey && !e.ctrlKey) {
        setSelectedNodeIds([]);
      }
    }
  };

  // Начало drag-to-connect с маленького `+`
  const handleLinkHandleDown = (
    e: React.PointerEvent<SVGGElement>,
    nodeId: string
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const w = clientToWorld(e.clientX, e.clientY);
    setLinkDrag({ sourceId: nodeId, cursorX: w.x, cursorY: w.y });
  };

  // Нажатие на узел: Shift+drag = связь, Ctrl/Cmd/Shift+click = мультивыбор, обычный drag = перемещение группы
  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    node: KnowledgeNode
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    if (spacePressed || toolMode === 'pan') {
      setIsPanning(true);
      panRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX: viewport.x,
        originY: viewport.y,
      };
      return;
    }

    // Модификатор Shift/Ctrl/Cmd при клике -> переключение выбора, или Shift+drag -> связь
    const toggleMod = e.metaKey || e.ctrlKey || e.shiftKey;
    let dragIds: string[];
    if (selectedSet.has(node.id)) {
      dragIds = selectedNodeIds;
    } else if (toggleMod) {
      dragIds = [...selectedNodeIds, node.id];
    } else {
      dragIds = [node.id];
      // Сразу выделяем узел при нажатии, чтобы подсветка связей срабатывала мгновенно
      setSelectedNodeIds([node.id]);
    }

    const origins = new Map<string, { x: number; y: number }>();
    db.nodes.forEach((n) => {
      if (dragIds.includes(n.id)) origins.set(n.id, { x: n.x, y: n.y });
    });

    groupDragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origins,
      clickedNodeId: node.id,
      moved: false,
    };
    setIsDraggingGroup(true);

    // Если нажато Shift — при значительном движении переключаемся на drag-to-connect
    if (e.shiftKey && !e.metaKey && !e.ctrlKey) {
      // Обработается в handlePointerMove если это именно перетаскивание
      groupDragRef.current.origins.set('__SHIFT__', { x: 1, y: 1 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2 && pinchRef.current && containerRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const rect = containerRef.current.getBoundingClientRect();
        const scale = dist / pinchRef.current.dist;
        const nextZoom = Math.min(2.8, Math.max(0.2, pinchRef.current.zoom * scale));
        const startMidLocalX = pinchRef.current.midX - rect.left;
        const startMidLocalY = pinchRef.current.midY - rect.top;
        const curMidLocalX = midX - rect.left;
        const curMidLocalY = midY - rect.top;
        const worldX = (startMidLocalX - pinchRef.current.x) / pinchRef.current.zoom;
        const worldY = (startMidLocalY - pinchRef.current.y) / pinchRef.current.zoom;
        setViewport({
          x: curMidLocalX - worldX * nextZoom,
          y: curMidLocalY - worldY * nextZoom,
          zoom: nextZoom,
        });
        return;
      }
    }

    if (linkDrag) {
      const w = clientToWorld(e.clientX, e.clientY);
      setLinkDrag((prev) => (prev ? { ...prev, cursorX: w.x, cursorY: w.y } : null));
      return;
    }

    if (isDraggingGroup && groupDragRef.current) {
      const gd = groupDragRef.current;
      const dxScreen = e.clientX - gd.startClientX;
      const dyScreen = e.clientY - gd.startClientY;
      const movedDist = Math.hypot(dxScreen, dyScreen);

      if (movedDist > 6) {
        // Если зажат Shift и движение началось с одного узла — рисуем связь
        if (gd.origins.has('__SHIFT__') && gd.origins.size === 2) {
          const w = clientToWorld(e.clientX, e.clientY);
          setLinkDrag({ sourceId: gd.clickedNodeId, cursorX: w.x, cursorY: w.y });
          groupDragRef.current = null;
          setIsDraggingGroup(false);
          return;
        }

        gd.moved = true;
        const dx = dxScreen / viewport.zoom;
        const dy = dyScreen / viewport.zoom;
        setDb((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => {
            const orig = gd.origins.get(n.id);
            if (!orig) return n;
            return {
              ...n,
              x: Math.round(orig.x + dx),
              y: Math.round(orig.y + dy),
            };
          }),
        }));
      }
      return;
    }

    if (zoneInteractionRef.current) {
      const zi = zoneInteractionRef.current;
      const dxScreen = e.clientX - zi.startClientX;
      const dyScreen = e.clientY - zi.startClientY;
      const dx = dxScreen / viewport.zoom;
      const dy = dyScreen / viewport.zoom;
      if (zi.mode === 'resize') {
        const minW = 180;
        const minH = 120;
        let nextX = zi.originX;
        let nextY = zi.originY;
        let nextW = zi.originW;
        let nextH = zi.originH;
        if (zi.edge.includes('e')) {
          nextW = Math.max(minW, zi.originW + dx);
        }
        if (zi.edge.includes('s')) {
          nextH = Math.max(minH, zi.originH + dy);
        }
        if (zi.edge.includes('w')) {
          const right = zi.originX + zi.originW;
          nextW = Math.max(minW, zi.originW - dx);
          nextX = right - nextW;
        }
        if (zi.edge.includes('n')) {
          const bottom = zi.originY + zi.originH;
          nextH = Math.max(minH, zi.originH - dy);
          nextY = bottom - nextH;
        }
        setDb((prev) => ({
          ...prev,
          zones: (prev.zones || []).map((z) =>
            z.id === zi.zoneId
              ? {
                  ...z,
                  x: Math.round(nextX),
                  y: Math.round(nextY),
                  width: Math.round(nextW),
                  height: Math.round(nextH),
                  updated_at: new Date().toISOString(),
                }
              : z
          ),
        }));
        return;
      }
      if (zi.mode === 'drag' && Math.hypot(dxScreen, dyScreen) > 6) {
        zi.moved = true;
        const innerMap = new Map(zi.innerNodeOrigins.map((o) => [o.id, o]));
        setDb((prev) => ({
          ...prev,
          zones: (prev.zones || []).map((z) =>
            z.id === zi.zoneId
              ? {
                  ...z,
                  x: Math.round(zi.originX + dx),
                  y: Math.round(zi.originY + dy),
                  updated_at: new Date().toISOString(),
                }
              : z
          ),
          nodes: prev.nodes.map((n) => {
            const orig = innerMap.get(n.id);
            if (!orig) return n;
            return {
              ...n,
              x: Math.round(orig.x + dx),
              y: Math.round(orig.y + dy),
            };
          }),
        }));
      }
      return;
    }

    if (marquee) {
      const w = clientToWorld(e.clientX, e.clientY);
      setMarquee((prev) => (prev ? { ...prev, currentX: w.x, currentY: w.y } : null));
      return;
    }

    if (isPanning) {
      const dx = e.clientX - panRef.current.startClientX;
      const dy = e.clientY - panRef.current.startClientY;
      setViewport((prev) => ({
        ...prev,
        x: panRef.current.originX + dx,
        y: panRef.current.originY + dy,
      }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoneInteractionRef.current) {
      const zi = zoneInteractionRef.current;
      zoneInteractionRef.current = null;
      if (zi.mode === 'drag' && !zi.moved) {
        setInspectorNodeId(null);
        setInspectorZoneId(zi.zoneId);
        setSelectedNodeIds([]);
        setIsEditingNotes(false);
        setInspectorTab('notes');
        setInspectorOpen(true);
        setNavHistory([]);
      }
      return;
    }
    if (e.pointerType === 'touch') {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2 && pinchRef.current) {
        pinchRef.current = null;
        return;
      }
    }

    // 1. Завершение drag-to-connect (без поповера!)
    if (linkDrag) {
      const w = clientToWorld(e.clientX, e.clientY);
      const target = findNodeAtWorld(w.x, w.y, linkDrag.sourceId);
      if (target) {
        const exists = db.edges.some(
          (ed) =>
            (ed.source_id === linkDrag.sourceId && ed.target_id === target.id) ||
            (ed.source_id === target.id && ed.target_id === linkDrag.sourceId)
        );
        if (exists) {
          pushToast('Связь уже существует', 'info');
        } else {
          const newEdge: KnowledgeEdge = {
            id: generateId('e'),
            source_id: linkDrag.sourceId,
            target_id: target.id,
            created_at: new Date().toISOString(),
          };
          setDb((prev) => ({ ...prev, edges: [...prev.edges, newEdge] }));
          pushToast('Связь создана', 'success');
        }
      }
      setLinkDrag(null);
      return;
    }

    // 2. Завершение marquee-выделения
    if (marquee) {
      const minX = Math.min(marquee.startX, marquee.currentX);
      const maxX = Math.max(marquee.startX, marquee.currentX);
      const minY = Math.min(marquee.startY, marquee.currentY);
      const maxY = Math.max(marquee.startY, marquee.currentY);

      if (maxX - minX > 4 || maxY - minY > 4) {
        const inside = visibleNodes
          .filter((n) => n.x >= minX && n.x <= maxX && n.y >= minY && n.y <= maxY)
          .map((n) => n.id);
        setSelectedNodeIds((prev) =>
          e.shiftKey || e.metaKey || e.ctrlKey
            ? Array.from(new Set([...prev, ...inside]))
            : inside
        );
        if (inside.length > 1) {
          setInspectorOpen(false);
        }
      } else if (!e.shiftKey && !e.metaKey && !e.ctrlKey) {
        setSelectedNodeIds([]);
      }
      setMarquee(null);
      return;
    }

    // 3. Завершение клика/перетаскивания узла или группы
    if (isDraggingGroup && groupDragRef.current) {
      const gd = groupDragRef.current;
      const toggleMod = e.metaKey || e.ctrlKey || e.shiftKey;

      if (!gd.moved) {
        if (toggleMod) {
          setSelectedNodeIds((prev) =>
            prev.includes(gd.clickedNodeId)
              ? prev.filter((id) => id !== gd.clickedNodeId)
              : [...prev, gd.clickedNodeId]
          );
        } else {
          setSelectedNodeIds([gd.clickedNodeId]);
          setInspectorZoneId(null);
          setInspectorNodeId(gd.clickedNodeId);
          setInspectorOpen(true);
          setIsEditingNotes(false);
          setNavHistory([]);
          setNoteSelection(null);
          setShowWikiPicker(false);
        }
      } else {
        saveDatabase(dbRef.current);
      }

      groupDragRef.current = null;
      setIsDraggingGroup(false);
      return;
    }

    setIsPanning(false);
  };

  // Групповые действия над выбранными узлами
  const handleGroupRecolor = (color: string) => {
    if (selectedNodeIds.length === 0) return;
    const set = new Set(selectedNodeIds);
    setDb((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (set.has(n.id) ? { ...n, color } : n)),
    }));
  };

  // CRUD пространств
  const handleSwitchSpace = (spaceId: string) => {
    setActiveSpaceId(spaceId);
    setSelectedNodeIds([]);
    setInspectorNodeId(null);
    setInspectorOpen(false);
    setFocusDepth(0);
    setSearchQuery('');
    const nextSp = db.spaces.find((s) => s.id === spaceId);
    if (view === 'timeline' && !nextSp?.enableTimeline) {
      setView('graph');
    }
  };

  const handleSaveSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const name = spaceForm.name.trim();
    if (!name) return;
    if (showSpaceModal?.mode === 'rename') {
      setDb((prev) => ({
        ...prev,
        spaces: prev.spaces.map((s) =>
          s.id === showSpaceModal.spaceId
            ? { ...s, name, color: spaceForm.color, enableTimeline: spaceForm.enableTimeline }
            : s
        ),
      }));
      if (showSpaceModal.spaceId === activeSpaceId && !spaceForm.enableTimeline && view === 'timeline') {
        setView('graph');
      }
      pushToast('Пространство обновлено', 'success');
    } else {
      const newSpace: Space = {
        id: generateId('sp'),
        name,
        color: spaceForm.color,
        enableTimeline: spaceForm.enableTimeline,
        created_at: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, spaces: [...prev.spaces, newSpace] }));
      handleSwitchSpace(newSpace.id);
      pushToast(`Создано «${name}»`, 'success');
    }
    setShowSpaceModal(null);
  };

  const handleDeleteSpaceConfirmed = (spaceId: string) => {
    const cur = dbRef.current || db;
    if (cur.spaces.length <= 1) return;
    const removedNodeIds = new Set(
      cur.nodes.filter((n) => n.space_id === spaceId).map((n) => n.id)
    );
    const removedZoneIds = new Set(
      (cur.zones || []).filter((z) => z.space_id === spaceId).map((z) => z.id)
    );
    const removedEdgeIds = cur.edges
      .filter((e) => removedNodeIds.has(e.source_id) || removedNodeIds.has(e.target_id))
      .map((e) => e.id);
    const removedCardIds = cur.cards
      .filter((c) => removedNodeIds.has(c.node_id) || removedZoneIds.has(c.node_id))
      .map((c) => c.id);
    enqueueDeleted({
      spaces: [spaceId],
      nodes: Array.from(removedNodeIds),
      zones: Array.from(removedZoneIds),
      edges: removedEdgeIds,
      cards: removedCardIds,
    });
    const remainingSpaces = cur.spaces.filter((s) => s.id !== spaceId);
    const nextDb: LearningDatabase = {
      ...cur,
      spaces: remainingSpaces,
      nodes: cur.nodes.filter((n) => n.space_id !== spaceId),
      zones: (cur.zones || []).filter((z) => z.space_id !== spaceId),
      edges: cur.edges.filter(
        (e) =>
          !removedNodeIds.has(e.source_id) && !removedNodeIds.has(e.target_id)
      ),
      cards: cur.cards.filter(
        (c) => !removedNodeIds.has(c.node_id) && !removedZoneIds.has(c.node_id)
      ),
      review_logs: cur.review_logs.filter(
        (l) => !removedNodeIds.has(l.node_id) && !removedZoneIds.has(l.node_id)
      ),
    };
    saveDatabase(nextDb);
    dbRef.current = nextDb;
    setDb(nextDb);
    if (activeSpaceId === spaceId) handleSwitchSpace(remainingSpaces[0].id);
    setConfirmModal(null);
    pushToast('Пространство удалено', 'info');
  };

  const handleToggleArchiveSpace = (spaceId: string, archive: boolean) => {
    const target = db.spaces.find((s) => s.id === spaceId);
    if (!target) return;
    if (archive && activeSpaces.length <= 1 && !target.archived) {
      pushToast('Нельзя архивировать единственное активное пространство', 'info');
      return;
    }
    const nextSpaces = db.spaces.map((s) =>
      s.id === spaceId ? { ...s, archived: archive } : s
    );
    setDb((prev) => {
      const nextDb: LearningDatabase = {
        ...prev,
        spaces: nextSpaces,
      };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
    if (archive && activeSpaceId === spaceId) {
      const fallback = nextSpaces.find((s) => !s.archived && s.id !== spaceId);
      if (fallback) handleSwitchSpace(fallback.id);
    }
    pushToast(
      archive ? `«${target.name}» отправлено в архив` : `«${target.name}» восстановлено`,
      'success'
    );
  };

  const handleForceRefreshPWA = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  };

  // CRUD узлов (БЕЗ авто-раскладки)
  const handleCreateNode = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNodeForm.title.trim();
    if (!title) return;
    const centerWorldX = containerRef.current
      ? (containerRef.current.clientWidth / 2 - viewport.x) / viewport.zoom
      : 380;
    const centerWorldY = containerRef.current
      ? (containerRef.current.clientHeight / 2 - viewport.y) / viewport.zoom
      : 230;
    const now = new Date().toISOString();
    const newNode: KnowledgeNode = {
      id: generateId('n'),
      space_id: activeSpaceId,
      title,
      content: newNodeForm.content.trim(),
      x: Math.round(centerWorldX),
      y: Math.round(centerWorldY),
      color: newNodeForm.color,
      created_at: now,
      updated_at: now,
    };
    unqueueDeleted('nodes', [newNode.id]);
    setDb((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeIds([newNode.id]);
    setInspectorZoneId(null);
    setInspectorNodeId(newNode.id);
    setInspectorOpen(true);
    setInspectorTab('notes');
    setIsEditingNotes(!newNode.content.trim());
    setNavHistory([]);
    setShowAddNodeModal(false);
    setNewNodeForm({ title: '', content: '', color: NODE_COLORS[0].id });
    pushToast(`Узел «${newNode.title}» создан`, 'success');
  };

  const handleUpdateInspectorNode = (patch: Partial<KnowledgeNode>) => {
    const nowIso = new Date().toISOString();
    if (inspectorZoneId && zoneMap.has(inspectorZoneId)) {
      setDb((prev) => {
        const nextDb: LearningDatabase = {
          ...prev,
          zones: (prev.zones || []).map((z) =>
            z.id === inspectorZoneId
              ? { ...z, ...patch, updated_at: nowIso }
              : z
          ),
        };
        saveDatabase(nextDb);
        dbRef.current = nextDb;
        return nextDb;
      });
      return;
    }
    if (!inspectorNodeId) return;
    setDb((prev) => {
      const nextDb: LearningDatabase = {
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === inspectorNodeId
            ? { ...n, ...patch, updated_at: nowIso }
            : n
        ),
      };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
  };

  const handleToggleTagFilter = (tagKey: string) => {
    const key = tagKey.toLowerCase();
    setActiveTagFilters((prev) =>
      prev.includes(key) ? prev.filter((t) => t !== key) : [...prev, key]
    );
  };

  const handleAddInspectorTag = (rawTag: string) => {
    if (!inspectorNode) return;
    const clean = normalizeTag(rawTag);
    if (!clean) return;
    const current = normalizeTags(inspectorNode.tags);
    if (current.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput('');
      return;
    }
    handleUpdateInspectorNode({ tags: [...current, clean] });
    setTagInput('');
  };

  const handleRemoveInspectorTag = (tagToRemove: string) => {
    if (!inspectorNode) return;
    const key = tagToRemove.toLowerCase();
    const next = normalizeTags(inspectorNode.tags).filter(
      (t) => t.toLowerCase() !== key
    );
    handleUpdateInspectorNode({ tags: next });
  };

  const handleCreateZone = (fromSelected = false) => {
    const now = new Date().toISOString();
    let x = 220;
    let y = 140;
    let width = 380;
    let height = 260;
    let color = activeSpace?.color || NODE_COLORS[0].id;
    const title = 'Новая зона';

    if (fromSelected && selectedNodeIds.length > 0) {
      const selected = db.nodes.filter((n) => selectedNodeIds.includes(n.id));
      if (selected.length > 0) {
        const padX = 95;
        const padTop = 78;
        const padBottom = 68;
        const minX = Math.min(...selected.map((n) => n.x));
        const maxX = Math.max(...selected.map((n) => n.x));
        const minY = Math.min(...selected.map((n) => n.y));
        const maxY = Math.max(...selected.map((n) => n.y));
        x = Math.round(minX - padX);
        y = Math.round(minY - padTop);
        width = Math.max(260, Math.round(maxX - minX + padX * 2));
        height = Math.max(180, Math.round(maxY - minY + padTop + padBottom));
        color = selected[0].color || color;
      }
    } else if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const center = clientToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      x = Math.round(center.x - width / 2);
      y = Math.round(center.y - height / 2);
    }

    const newZone: CanvasZone = {
      id: generateId('zone'),
      space_id: activeSpaceId,
      title,
      color,
      x,
      y,
      width,
      height,
      content: '',
      sources: [],
      created_at: now,
      updated_at: now,
    };
    setDb((prev) => ({ ...prev, zones: [...(prev.zones || []), newZone] }));
    setSelectedNodeIds([]);
    setInspectorNodeId(null);
    setInspectorZoneId(newZone.id);
    setInspectorTab('notes');
    setIsEditingNotes(true);
    setInspectorOpen(true);
    setNavHistory([]);
    pushToast('Зона создана', 'success');
  };

  const handleDeleteZoneConfirmed = (zoneId: string) => {
    const removedCardIds = db.cards
      .filter((c) => c.node_id === zoneId)
      .map((c) => c.id);
    enqueueDeleted({
      zones: [zoneId],
      cards: removedCardIds,
    });
    setDb((prev) => {
      const nextDb: LearningDatabase = {
        ...prev,
        zones: (prev.zones || []).filter((z) => z.id !== zoneId),
        cards: prev.cards.filter((c) => c.node_id !== zoneId),
        review_logs: prev.review_logs.filter((l) => l.node_id !== zoneId),
      };
      saveDatabase(nextDb);
      dbRef.current = nextDb;
      return nextDb;
    });
    if (inspectorZoneId === zoneId) {
      setInspectorZoneId(null);
      setInspectorOpen(false);
    }
    setConfirmModal(null);
    pushToast('Зона удалена (узлы сохранены)', 'info');
  };

  const handleDeleteNodesConfirmed = (nodeIds: string[]) => {
    const cur = dbRef.current || db;
    const idSet = new Set(nodeIds);
    const removedEdgeIds = cur.edges
      .filter((e) => idSet.has(e.source_id) || idSet.has(e.target_id))
      .map((e) => e.id);
    const removedCardIds = cur.cards
      .filter((c) => idSet.has(c.node_id))
      .map((c) => c.id);
    enqueueDeleted({
      nodes: nodeIds,
      edges: removedEdgeIds,
      cards: removedCardIds,
    });
    const nextDb: LearningDatabase = {
      ...cur,
      nodes: cur.nodes.filter((n) => !idSet.has(n.id)),
      edges: cur.edges.filter(
        (e) => !idSet.has(e.source_id) && !idSet.has(e.target_id)
      ),
      cards: cur.cards.filter((c) => !idSet.has(c.node_id)),
      review_logs: cur.review_logs.filter((l) => !idSet.has(l.node_id)),
    };
    saveDatabase(nextDb);
    dbRef.current = nextDb;
    setDb(nextDb);
    setSelectedNodeIds((prev) => prev.filter((id) => !idSet.has(id)));
    if (inspectorNodeId && idSet.has(inspectorNodeId)) {
      setInspectorNodeId(null);
      setInspectorOpen(false);
    }
    if (reviewScopeNodeId && idSet.has(reviewScopeNodeId)) {
      setReviewScopeNodeId(null);
    }
    setConfirmModal(null);
    pushToast(
      nodeIds.length === 1
        ? 'Узел удалён'
        : `Удалено узлов: ${nodeIds.length}`,
      'info'
    );
  };

  const handleSaveSourceToNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectorNode) return;
    const url = normalizeUrl(sourceDraft.url);
    if (!url) {
      pushToast('Введите корректную ссылку (https://...)', 'error');
      return;
    }
    const existing = inspectorNode.sources || [];
    if (editingSourceId) {
      const updated = existing.map((s) =>
        s.id === editingSourceId
          ? {
              ...s,
              url,
              label: sourceDraft.label.trim() || undefined,
              type: sourceDraft.type,
            }
          : s
      );
      handleUpdateInspectorNode({ sources: updated });
      setEditingSourceId(null);
      setSourceDraft({ url: '', label: '', type: 'article' });
      pushToast('Источник обновлён', 'success');
    } else {
      const next: NodeSource = {
        id: generateId('src'),
        url,
        label: sourceDraft.label.trim() || undefined,
        type: sourceDraft.type,
      };
      handleUpdateInspectorNode({ sources: [...existing, next] });
      setSourceDraft({ url: '', label: '', type: 'article' });
      setShowAddSourceForm(false);
      pushToast('Источник добавлен', 'success');
    }
  };

  const handleStartEditSource = (srcItem: NodeSource) => {
    setShowAddSourceForm(false);
    setEditingSourceId(srcItem.id);
    setSourceDraft({
      url: srcItem.url,
      label: srcItem.label || '',
      type: srcItem.type || 'article',
    });
  };

  const handleCancelSourceForm = () => {
    setShowAddSourceForm(false);
    setEditingSourceId(null);
    setSourceDraft({ url: '', label: '', type: 'article' });
  };

  const handleRemoveSourceFromNode = (sourceId: string) => {
    if (!inspectorNode) return;
    if (editingSourceId === sourceId) handleCancelSourceForm();
    const next = (inspectorNode.sources || []).filter((s) => s.id !== sourceId);
    handleUpdateInspectorNode({ sources: next.length > 0 ? next : undefined });
  };

  const handleAddEdgeFromInspector = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectorNodeId || !edgeDraft.targetId) return;
    const source_id = inspectorNodeId;
    const target_id = edgeDraft.targetId;
    if (source_id === target_id) return;
    const exists = db.edges.some(
      (ed) =>
        (ed.source_id === source_id && ed.target_id === target_id) ||
        (ed.source_id === target_id && ed.target_id === source_id)
    );
    if (exists) {
      pushToast('Связь уже существует', 'info');
      return;
    }
    setDb((prev) => ({
      ...prev,
      edges: [
        ...prev.edges,
        {
          id: generateId('e'),
          source_id,
          target_id,
          created_at: new Date().toISOString(),
        },
      ],
    }));
    setEdgeDraft((prev) => ({ ...prev, targetId: '' }));
    pushToast('Связь добавлена', 'success');
  };

  const handleDeleteEdge = (edgeId: string) => {
    if (!edgeId) return;
    enqueueDeleted({ edges: [edgeId] });
    const cur = dbRef.current || db;
    const nextDb: LearningDatabase = {
      ...cur,
      edges: cur.edges.filter((e) => e.id !== edgeId),
    };
    saveDatabase(nextDb);
    dbRef.current = nextDb;
    setDb(nextDb);
    pushToast('Связь удалена', 'info');
    // Немедленно пытаемся удалить связь в Supabase (ID остаётся в deletedQueue до подтверждения 2xx)
    const cfg = sbConfigRef.current;
    const baseUrl = cfg.url.trim().replace(/\/$/, '');
    if (
      baseUrl &&
      cfg.anonKey.trim() &&
      cfg.accessToken &&
      cfg.autoSync !== false &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      void (async () => {
        const userFilter = cfg.userId ? `&user_id=eq.${encodeURIComponent(cfg.userId)}` : '';
        const url = `${baseUrl}/rest/v1/edges?id=eq.${encodeURIComponent(edgeId)}${userFilter}`;
        try {
          const result = await sbFetchWithRefresh(
            url,
            { method: 'DELETE' },
            cfg,
            { Prefer: 'return=minimal' }
          );
          if (result.res.ok) {
            unqueueDeleted('edges', [edgeId]);
          }
        } catch {
          // Оставляем edgeId в deletedQueue — повторная попытка при следующем push/sync
        }
      })();
    }
  };

  // Быстрое добавление карточек (форма остаётся открытой для ввода 10+ карточек подряд)
  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectorNodeId) return;
    const front = cardForm.front.trim();
    const back = cardForm.back.trim();
    if (!front || !back) {
      pushToast('Заполните вопрос и ответ', 'error');
      return;
    }
    const now = new Date().toISOString();

    if (cardForm.editingId) {
      setDb((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === cardForm.editingId
            ? { ...c, front, back, updated_at: now }
            : c
        ),
      }));
      setCardForm({ editingId: null, front: '', back: '' });
      pushToast('Карточка обновлена', 'success');
    } else {
      const newCard: Flashcard = {
        id: generateId('c'),
        node_id: inspectorNodeId,
        front,
        back,
        ease_factor: 2.5,
        interval_days: 0,
        repetitions: 0,
        due_at: now,
        last_reviewed_at: null,
        created_at: now,
        updated_at: now,
      };
      unqueueDeleted('cards', [newCard.id]);
      setDb((prev) => ({ ...prev, cards: [...prev.cards, newCard] }));
      // Очищаем поля, но оставляем форму открытой для быстрого ввода следующей!
      setCardForm({ editingId: null, front: '', back: '' });
      setTimeout(() => cardFrontInputRef.current?.focus(), 20);
      pushToast('Карточка добавлена', 'success');
    }
  };

  const handleDeleteCard = (cardId: string) => {
    enqueueDeleted({ cards: [cardId] });
    setDb((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      review_logs: prev.review_logs.filter((l) => l.card_id !== cardId),
    }));
    pushToast('Карточка удалена', 'info');
  };

  // Импорт от ИИ (размещает новые узлы аккуратной сеткой БЕЗ авто-физики)
  const handleCopyAIPrompt = async () => {
    const ok = await copyTextSafe(generatedAIPrompt);
    if (ok) {
      setPromptCopied(true);
      pushToast('Промпт скопирован', 'success');
      setTimeout(() => setPromptCopied(false), 2000);
    } else {
      setShowAIPromptPreview(true);
      pushToast('Буфер обмена недоступен — скопируйте промпт ниже', 'info');
    }
  };

  const handleExecuteAIImport = () => {
    if (aiModalKind === 'cards' ? parsedAI.cards.length === 0 : (parsedAI.groups.length === 0 && parsedAI.cards.length === 0)) return;
    if (aiModalKind === 'cards' && !aiTargetNodeId) {
      pushToast('Выберите целевой узел', 'error');
      return;
    }

    const now = new Date().toISOString();
    let createdNodesCount = 0;
    const updatedNodes = [...db.nodes];
    const newCards: Flashcard[] = [];

    const existingByTitle = new Map<string, KnowledgeNode>();
    updatedNodes
      .filter((n) => n.space_id === activeSpaceId)
      .forEach((n) => existingByTitle.set(n.title.toLowerCase(), n));

    let colorIdx = updatedNodes.length;
    const baseStartX = 240;
    const baseStartY = 460;

    const getOrCreateNode = (
      title: string,
      content?: string,
      sources?: NoteSource[],
      dateStart?: string,
      dateEnd?: string
    ): string => {
      if (aiModalKind === 'cards' && aiTargetNodeId) {
        const targetIdx = updatedNodes.findIndex((n) => n.id === aiTargetNodeId);
        if (targetIdx >= 0) {
          const curNode = updatedNodes[targetIdx];
          const curSources = curNode.sources || [];
          const addedSources = (sources || [])
            .filter((s) => !curSources.some((x) => x.url === s.url))
            .map((s) => ({ ...s, id: generateId('src') }));
          const nextContent = !curNode.content && content ? content : curNode.content;
          const nextStart = curNode.dateStart || dateStart;
          const nextEnd = curNode.dateEnd || dateEnd;
          if (addedSources.length > 0 || nextContent !== curNode.content || nextStart !== curNode.dateStart || nextEnd !== curNode.dateEnd) {
            updatedNodes[targetIdx] = {
              ...curNode,
              content: nextContent,
              ...(nextStart ? { dateStart: nextStart } : {}),
              ...(nextEnd ? { dateEnd: nextEnd } : {}),
              sources: addedSources.length > 0 ? [...curSources, ...addedSources] : curNode.sources,
              updated_at: now,
            };
          }
        }
        return aiTargetNodeId;
      }

      const key = title.trim().toLowerCase();
      const found = existingByTitle.get(key);
      if (found) {
        const idx = updatedNodes.findIndex((n) => n.id === found.id);
        if (idx >= 0) {
          const curNode = updatedNodes[idx];
          const curSources = curNode.sources || [];
          const addedSources = (sources || [])
            .filter((s) => !curSources.some((x) => x.url === s.url))
            .map((s) => ({ ...s, id: generateId('src') }));
          const nextContent = !curNode.content && content ? content : curNode.content;
          const nextStart = curNode.dateStart || dateStart;
          const nextEnd = curNode.dateEnd || dateEnd;
          if (addedSources.length > 0 || nextContent !== curNode.content || nextStart !== curNode.dateStart || nextEnd !== curNode.dateEnd) {
            updatedNodes[idx] = {
              ...curNode,
              content: nextContent,
              ...(nextStart ? { dateStart: nextStart } : {}),
              ...(nextEnd ? { dateEnd: nextEnd } : {}),
              sources: addedSources.length > 0 ? [...curSources, ...addedSources] : curNode.sources,
              updated_at: now,
            };
          }
        }
        return found.id;
      }

      const col = createdNodesCount % 4;
      const row = Math.floor(createdNodesCount / 4);
      const newNode: KnowledgeNode = {
        id: generateId('n'),
        space_id: activeSpaceId,
        title: title.trim() || 'Новая заметка',
        content: content || '',
        ...(dateStart ? { dateStart } : {}),
        ...(dateEnd ? { dateEnd } : {}),
        sources:
          sources && sources.length > 0
            ? sources.map((s) => ({ ...s, id: generateId('src') }))
            : undefined,
        x: baseStartX + col * 150,
        y: baseStartY + row * 95,
        color: NODE_COLORS[colorIdx % NODE_COLORS.length].id,
        created_at: now,
        updated_at: now,
      };
      colorIdx++;
      createdNodesCount++;
      updatedNodes.push(newNode);
      existingByTitle.set(key, newNode);
      return newNode.id;
    };

    parsedAI.groups.forEach((group) => {
      const nodeId = getOrCreateNode(group.nodeTitle, group.content, group.sources, group.dateStart, group.dateEnd);
      group.cards.forEach((c) => {
        newCards.push({
          id: generateId('c'),
          node_id: nodeId,
          front: c.front,
          back: c.back,
          ease_factor: 2.5,
          interval_days: 0,
          repetitions: 0,
          due_at: now,
          last_reviewed_at: null,
          created_at: now,
          updated_at: now,
        });
      });
    });

    setDb((prev) => ({
      ...prev,
      nodes: updatedNodes,
      cards: [...prev.cards, ...newCards],
    }));

    setShowAIImportModal(false);
    setAiRawText('');
    const parts: string[] = [];
    if (createdNodesCount > 0) {
      parts.push(`заметок: ${createdNodesCount}`);
    }
    if (newCards.length > 0) {
      parts.push(`карточек: ${newCards.length}`);
    }
    pushToast(
      parts.length > 0 ? `Импортировано — ${parts.join(', ')}` : 'Заметки обновлены',
      'success'
    );
  };

  // SM-2 оценка и отмена
  const handleRateCard = useCallback(
    (quality: SM2Quality) => {
      if (!currentReviewCard) return;
      const now = new Date();
      const nowIso = now.toISOString();
      const result = computeSM2(currentReviewCard, quality, now);

      const log: ReviewLog = {
        id: generateId('log'),
        card_id: currentReviewCard.id,
        node_id: currentReviewCard.node_id,
        quality,
        previous_ease_factor: currentReviewCard.ease_factor,
        new_ease_factor: result.ease_factor,
        previous_interval_days: currentReviewCard.interval_days,
        new_interval_days: result.interval_days,
        previous_repetitions: currentReviewCard.repetitions,
        new_repetitions: result.repetitions,
        previous_due_at: currentReviewCard.due_at,
        previous_last_reviewed_at: currentReviewCard.last_reviewed_at,
        reviewed_at: nowIso,
      };

      setDb((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === currentReviewCard.id
            ? {
                ...c,
                ease_factor: result.ease_factor,
                interval_days: result.interval_days,
                repetitions: result.repetitions,
                due_at: result.due_at,
                last_reviewed_at: nowIso,
                updated_at: nowIso,
              }
            : c
        ),
        review_logs: [log, ...prev.review_logs].slice(0, 150),
      }));

      setIsFlipped(false);
      setShowNodePeek(false);
      setSessionReviewedCount((c) => c + 1);
    },
    [currentReviewCard]
  );

  const handleUndoLastReview = useCallback(() => {
    const lastLog = db.review_logs[0];
    if (!lastLog) {
      pushToast('Нет повторений для отмены', 'info');
      return;
    }
    setDb((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === lastLog.card_id
          ? {
              ...c,
              ease_factor: lastLog.previous_ease_factor,
              interval_days: lastLog.previous_interval_days,
              repetitions: lastLog.previous_repetitions,
              due_at: lastLog.previous_due_at,
              last_reviewed_at: lastLog.previous_last_reviewed_at,
              updated_at: new Date().toISOString(),
            }
          : c
      ),
      review_logs: prev.review_logs.slice(1),
    }));
    setIsFlipped(false);
    setSessionReviewedCount((c) => Math.max(0, c - 1));
    pushToast('Последнее повторение отменено', 'info');
  }, [db.review_logs, pushToast]);

  // Горячие клавиши
  const startFreeSession = useCallback(
    (opts?: {
      nodeId?: string | null;
      spaceScope?: 'active' | 'all';
      shuffle?: boolean;
    }) => {
      const targetNodeId =
        opts && 'nodeId' in opts ? opts.nodeId ?? null : reviewScopeNodeId;
      const targetSpaceScope = opts?.spaceScope ?? reviewSpaceScope;
      let pool = db.cards;
      if (targetNodeId) {
        pool = pool.filter((c) => c.node_id === targetNodeId);
      } else if (targetSpaceScope === 'active') {
        pool = pool.filter(
          (c) => spaceNodeIds.has(c.node_id) || spaceZoneIds.has(c.node_id)
        );
      }
      const ids = opts?.shuffle
        ? shuffleArray(pool.map((c) => c.id))
        : pool.map((c) => c.id);
      setFreeQueueIds(ids);
      setFreeMasteredIds([]);
      setIsFlipped(false);
      setShowNodePeek(false);
    },
    [db.cards, reviewScopeNodeId, reviewSpaceScope, spaceNodeIds, spaceZoneIds]
  );

  const handleStartNodeFreePractice = (nodeId: string) => {
    setPracticeMode('free');
    setReviewScopeNodeId(nodeId);
    setInspectorOpen(false);
    startFreeSession({ nodeId, shuffle: false });
    setView('review');
  };

  const handleShuffleFreeQueue = useCallback(() => {
    setFreeQueueIds((prev) => shuffleArray(prev));
    setIsFlipped(false);
  }, []);

  const handleFreeAgain = useCallback(() => {
    setFreeQueueIds((prev) => {
      if (prev.length <= 1) return prev;
      const [first, ...rest] = prev;
      return [...rest, first];
    });
    setIsFlipped(false);
    setShowNodePeek(false);
  }, []);

  const handleFreeKnow = useCallback(() => {
    setFreeQueueIds((prev) => {
      if (prev.length === 0) return prev;
      const [first, ...rest] = prev;
      setFreeMasteredIds((m) => (m.includes(first) ? m : [...m, first]));
      return rest;
    });
    setIsFlipped(false);
    setShowNodePeek(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setLinkDrag(null);
        setMarquee(null);
        setConfirmModal(null);
        setShowAddNodeModal(false);
        setShowSpaceModal(null);
        setShowAIImportModal(false);
        if (inspectorOpen) setInspectorOpen(false);
        return;
      }

      if (isInput) return;

      if (e.code === 'Space' && view === 'graph') {
        e.preventDefault();
        setSpacePressed(true);
      }

      if (view === 'graph' && (e.key === 'Delete' || e.key === 'Backspace')) {
        if (selectedNodeIds.length > 0 && !inspectorOpen) {
          e.preventDefault();
          const label =
            selectedNodeIds.length === 1
              ? `«${nodeMap.get(selectedNodeIds[0])?.title || ''}»`
              : `${selectedNodeIds.length} узл.`;
          setConfirmModal({
            type: 'delete_nodes',
            nodeIds: selectedNodeIds,
            label,
          });
        }
      }

      if (view === 'review' && practiceMode === 'free' && currentFreeCard) {
        if (e.key === ' ' || e.key === 'Enter') {
          if (!isFlipped) {
            e.preventDefault();
            setIsFlipped(true);
          }
        } else if (isFlipped) {
          if (e.key === '1') handleFreeAgain();
          else if (e.key === '2') handleFreeKnow();
        }
      } else if (view === 'review' && practiceMode === 'sm2' && currentReviewCard) {
        if (e.key === ' ' || e.key === 'Enter') {
          if (!isFlipped) {
            e.preventDefault();
            setIsFlipped(true);
          }
        } else if (isFlipped) {
          if (e.key === '1') handleRateCard(1);
          else if (e.key === '2') handleRateCard(3);
          else if (e.key === '3') handleRateCard(4);
          else if (e.key === '4') handleRateCard(5);
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndoLastReview();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    view,
    currentReviewCard,
    currentFreeCard,
    practiceMode,
    isFlipped,
    inspectorOpen,
    selectedNodeIds,
    nodeMap,
    handleRateCard,
    handleUndoLastReview,
    handleFreeAgain,
    handleFreeKnow,
  ]);

  // Экспорт / импорт / сброс JSON
  const handleExportJSON = () => {
    try {
      const payload = JSON.stringify(db, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `database-of-my-brain-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast('JSON-бэкап сохранён', 'success');
    } catch {
      pushToast('Ошибка экспорта', 'error');
    }
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<LearningDatabase>;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.cards)) {
          throw new Error('Неверный формат');
        }
        const spaces: Space[] =
          Array.isArray(parsed.spaces) && parsed.spaces.length > 0
            ? parsed.spaces
            : [
                {
                  id: 'sp_imported',
                  name: 'Импортировано',
                  color: DEFAULT_ACCENT,
                  created_at: new Date().toISOString(),
                },
              ];
        const fallbackSpaceId = spaces[0].id;
        setDb({
          version: 2,
          spaces,
          nodes: parsed.nodes.map((n) => ({
            ...n,
            space_id: n.space_id || fallbackSpaceId,
            color: n.color || DEFAULT_ACCENT,
            tags: normalizeTags(n.tags),
          })),
          zones: Array.isArray(parsed.zones)
            ? parsed.zones.map((z) => ({ ...z, tags: normalizeTags(z.tags) }))
            : [],
          edges: Array.isArray(parsed.edges)
        ? parsed.edges
            .map((rawEdge: unknown) => {
              const e = rawEdge as Record<string, unknown>;
              const srcId = typeof e.source_id === 'string' ? e.source_id : typeof e.source === 'string' ? e.source : '';
              const tgtId = typeof e.target_id === 'string' ? e.target_id : typeof e.target === 'string' ? e.target : '';
              if (!e.id || !srcId || !tgtId) return null;
              return {
                id: String(e.id),
                source_id: srcId,
                target_id: tgtId,
                created_at: typeof e.created_at === 'string' && e.created_at ? e.created_at : new Date().toISOString(),
              };
            })
            .filter((e): e is KnowledgeEdge => e !== null)
        : [],
          cards: Array.isArray(parsed.cards) ? parsed.cards.map((c) => normalizeCard(c)).filter((c): c is Flashcard => c !== null) : [],
          review_logs: Array.isArray(parsed.review_logs)
            ? parsed.review_logs
            : [],
        });
        setActiveSpaceId(spaces[0].id);
        setSelectedNodeIds([]);
        setInspectorOpen(false);
        setTimeout(handleFitView, 60);
        pushToast(
          `Загружено: ${spaces.length} простр., ${parsed.nodes.length} узлов`,
          'success'
        );
      } catch {
        pushToast('Ошибка чтения JSON', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Wiki-ссылки [[Название заметки]] (БЕЗ автоматических рёбер!)
  const findNodeByTitle = useCallback(
    (title: string): KnowledgeNode | undefined => {
      const needle = title.trim().toLowerCase();
      if (!needle) return undefined;
      return (
        db.nodes.find(
          (n) => n.space_id === activeSpaceId && n.title.trim().toLowerCase() === needle
        ) || db.nodes.find((n) => n.title.trim().toLowerCase() === needle)
      );
    },
    [db.nodes, activeSpaceId]
  );

  const handleWikiLinkClick = useCallback(
    (title: string) => {
      const match = findNodeByTitle(title);
      if (match) {
        if (inspectorNode && inspectorNode.id !== match.id) {
          setNavHistory((prev) => [
            ...prev.slice(-19),
            { nodeId: inspectorNode.id, spaceId: inspectorNode.space_id, title: inspectorNode.title },
          ]);
        }
        if (match.space_id !== activeSpaceId) {
          setActiveSpaceId(match.space_id);
        }
        setSelectedNodeIds([match.id]);
        setInspectorZoneId(null);
        setInspectorNodeId(match.id);
        setInspectorOpen(true);
        setInspectorTab('notes');
        setIsEditingNotes(false);
        setNoteSelection(null);
        setShowWikiPicker(false);
        return;
      }
      // Если заметка не найдена — открываем создание с предзаполненным названием
      setNewNodeForm({ title: title.trim(), content: '', color: NODE_COLORS[0].id });
      setShowAddNodeModal(true);
      pushToast(`Заметка «${title}» не найдена — создайте её одним кликом`, 'info');
    },
    [findNodeByTitle, activeSpaceId, inspectorNode, pushToast]
  );

  const wikiTargetExists = useCallback(
    (title: string) => !!findNodeByTitle(title),
    [findNodeByTitle]
  );

  const handleNoteTextChange = (value: string, cursorPos: number) => {
    handleUpdateInspectorNode({ content: value });
    const before = value.slice(0, cursorPos);
    const match = before.match(/\[\[([^\]\n]*)$/);
    if (match) {
      setWikiAutocomplete({
        query: match[1],
        startIdx: cursorPos - match[0].length,
        cursorIdx: cursorPos,
      });
    } else {
      setWikiAutocomplete(null);
    }
  };

  const handleInsertWikiSuggestion = (title: string) => {
    if (!inspectorNode || !wikiAutocomplete) return;
    const before = inspectorNode.content.slice(0, wikiAutocomplete.startIdx);
    const after = inspectorNode.content.slice(wikiAutocomplete.cursorIdx);
    const inserted = `[[${title}]]`;
    const nextContent = before + inserted + after;
    handleUpdateInspectorNode({ content: nextContent });
    setWikiAutocomplete(null);
    setTimeout(() => {
      const el = noteTextareaRef.current;
      if (el) {
        const pos = before.length + inserted.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    }, 10);
  };

  const handleInsertImageMarkdown = () => {
    if (!inspectorNode) return;
    const snippet = `\n![описание](https://example.com/image.png)\n`;
    handleUpdateInspectorNode({ content: (inspectorNode.content || '') + snippet });
    setIsEditingNotes(true);
    pushToast('Шаблон картинки вставлен — замените URL', 'info');
  };

  const handleNoteImageFiles = async (files: FileList | File[]) => {
    if (!inspectorNode) return;
    const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    for (const file of imgs) {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        const alt = file.name.replace(/\.[^.]+$/, '') || 'изображение';
        handleUpdateInspectorNode({
          content: `${inspectorNode.content ? inspectorNode.content + '\n\n' : ''}![${alt}](${dataUrl})`,
        });
        pushToast(`Картинка «${alt}» добавлена`, 'success');
      } catch {
        pushToast('Не удалось обработать изображение', 'error');
      }
    }
  };

  // Закрытие лайтбокса по Esc
  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  // Supabase Auth + Sync REST API
  const updateSbConfig = (patch: Partial<SupabaseConfig>) => {
    setSbConfig((prev) => {
      const next = { ...prev, ...patch };
      saveSupabaseConfig(next);
      return next;
    });
  };

  const sbHeaders = (cfg: SupabaseConfig, extra?: Record<string, string>) => {
    const key = cfg.anonKey.trim();
    return {
      apikey: key,
      Authorization: `Bearer ${cfg.accessToken || key}`,
      'Content-Type': 'application/json',
      ...(extra || {}),
    };
  };

  const sb401Message =
    'Ошибка 401: проверьте Anon Key (должен быть полный anon/public ключ `eyJ...` или `sb_publishable_...`) и войдите снова.';

  const refreshSupabaseSession = async (cfg: SupabaseConfig): Promise<SupabaseConfig | null> => {
    const baseUrl = cfg.url.trim().replace(/\/$/, '');
    const key = cfg.anonKey.trim();
    if (!baseUrl || !key || !cfg.refreshToken) return null;
    try {
      const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: cfg.refreshToken }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.access_token) return null;
      const refreshed: SupabaseConfig = {
        ...cfg,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || cfg.refreshToken,
        userId: data.user?.id || cfg.userId,
        userEmail: data.user?.email || cfg.userEmail,
      };
      updateSbConfig({
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        userId: refreshed.userId,
        userEmail: refreshed.userEmail,
      });
      return refreshed;
    } catch {
      return null;
    }
  };

  const sbFetchWithRefresh = async (
    url: string,
    init: RequestInit,
    cfg: SupabaseConfig,
    extraHeaders?: Record<string, string>
  ): Promise<{ res: Response; cfg: SupabaseConfig }> => {
    let activeCfg = cfg;
    let res = await fetch(url, {
      ...init,
      headers: sbHeaders(activeCfg, extraHeaders),
    });
    if (res.status === 401) {
      const refreshed = await refreshSupabaseSession(activeCfg);
      if (refreshed) {
        activeCfg = refreshed;
        res = await fetch(url, {
          ...init,
          headers: sbHeaders(activeCfg, extraHeaders),
        });
      }
      if (res.status === 401) {
        updateSbConfig({ accessToken: undefined, refreshToken: undefined, userId: undefined, userEmail: undefined });
        throw new Error(sb401Message);
      }
    }
    return { res, cfg: activeCfg };
  };

  const handleSupabaseAuth = async (mode: 'signin' | 'signup') => {
    const baseUrl = sbConfig.url.trim().replace(/\/$/, '');
    const key = sbConfig.anonKey.trim();
    if (!baseUrl || !key) {
      setSbError('Укажите Supabase Project URL и Anon Key.');
      return;
    }
    if (!sbEmail.trim() || !sbPassword) {
      setSbError('Введите Email и пароль.');
      return;
    }
    setSbStatus('syncing');
    setSbError('');
    try {
      const endpoint =
        mode === 'signin'
          ? `${baseUrl}/auth/v1/token?grant_type=password`
          : `${baseUrl}/auth/v1/signup`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: sbEmail.trim(), password: sbPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        throw new Error(sb401Message);
      }
      if (!res.ok) {
        throw new Error(data.error_description || data.msg || data.message || `Ошибка авторизации (${res.status})`);
      }
      updateSbConfig({
        accessToken: data.access_token || sbConfig.accessToken,
        refreshToken: data.refresh_token || sbConfig.refreshToken,
        userId: data.user?.id || sbConfig.userId,
        userEmail: data.user?.email || sbEmail.trim(),
      });
      setSbStatus('local');
      setSbPassword('');
      pushToast(
        mode === 'signin' ? 'Вход в Supabase выполнен' : 'Аккаунт создан (проверьте почту)',
        'success'
      );
    } catch (err) {
      setSbStatus('error');
      setSbError(err instanceof Error ? err.message : 'Ошибка подключения к Supabase');
    }
  };

  const handleSupabaseSignOut = () => {
    updateSbConfig({ accessToken: undefined, refreshToken: undefined, userId: undefined, userEmail: undefined });
    setSbStatus('local');
    pushToast('Вышли из Supabase', 'info');
  };

  const flushDeletedQueue = async (
    baseUrl: string,
    cfg: SupabaseConfig
  ): Promise<{ queue: DeletedQueue; cfg: SupabaseConfig; deletedCount: number; failedCount: number; lastError: string }> => {
    let activeCfg = cfg;
    let deletedCount = 0;
    let failedCount = 0;
    let lastError = '';
    const order: DeletedQueueTable[] = ['cards', 'edges', 'nodes', 'zones', 'spaces'];

    for (const table of order) {
      const ids = [...deletedQueueRef.current[table]];
      if (ids.length === 0) continue;
      for (let i = 0; i < ids.length; i += 50) {
        const batch = ids.slice(i, i + 50);
        const uid = activeCfg.userId;
        const userFilter = uid ? `&user_id=eq.${encodeURIComponent(uid)}` : '';
        const idFilter =
          batch.length === 1
            ? `id=eq.${encodeURIComponent(batch[0])}`
            : `id=in.(${encodeURIComponent(
                batch
                  .map((id) => `"${id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
                  .join(',')
              )})`;
        const url = `${baseUrl}/rest/v1/${table}?${idFilter}${userFilter}`;
        try {
          const result = await sbFetchWithRefresh(
            url,
            { method: 'DELETE' },
            activeCfg,
            { Prefer: 'return=minimal' }
          );
          activeCfg = result.cfg;
          if (result.res.ok || (table === 'zones' && (result.res.status === 404 || result.res.status === 400))) {
            // Всегда читаем свежую очередь из ref, чтобы не затереть новые удаления, добавленные во время запроса
            const latestQueue = removeFromDeletedQueue(deletedQueueRef.current, table, batch);
            deletedQueueRef.current = latestQueue;
            saveDeletedQueue(latestQueue);
            setDeletedQueue(latestQueue);
            if (result.res.ok) deletedCount += batch.length;
          } else {
            failedCount += batch.length;
            let detail = '';
            try { detail = await result.res.text(); } catch { detail = ''; }
            lastError = detail
              ? `Ошибка удаления из ${table} (${result.res.status}): ${detail.slice(0, 180)}`
              : `Ошибка удаления из ${table}: ${result.res.status}`;
          }
        } catch (err) {
          failedCount += batch.length;
          if (err instanceof Error && err.message.includes('401')) throw err;
          lastError = err instanceof Error ? err.message : `Ошибка сети при удалении из ${table}`;
        }
      }
    }
    return { queue: deletedQueueRef.current, cfg: activeCfg, deletedCount, failedCount, lastError };
  };

  const handleSupabasePush = async (
    sourceDb: LearningDatabase = dbRef.current || db,
    cfgOverride?: SupabaseConfig,
    skipFlush = false,
    silent = false
  ) => {
    let activeCfg = cfgOverride || sbConfig;
    const baseUrl = activeCfg.url.trim().replace(/\/$/, '');
    if (!baseUrl || !activeCfg.anonKey.trim() || !activeCfg.userId || !activeCfg.accessToken) {
      setSbError('Сначала сохраните URL/Anon Key и войдите по Email.');
      setSbStatus('error');
      return;
    }
    setSbStatus('syncing');
    setSbError('');
    try {
      let activeQueue = deletedQueueRef.current;
      let deleteError = '';
      if (!skipFlush) {
        const flushed = await flushDeletedQueue(baseUrl, activeCfg);
        activeCfg = flushed.cfg;
        activeQueue = flushed.queue;
        if (flushed.failedCount > 0) {
          deleteError = flushed.lastError || `Не удалось удалить записей в Supabase: ${flushed.failedCount}`;
        }
      }
      const cleanDb = filterOutDeletedItems(sourceDb, activeQueue);
      const uid = activeCfg.userId;
      const formatSbError = (table: string, action: string, status: number, raw: string) => {
        let info = '';
        if (raw) {
          try {
            const j = JSON.parse(raw) as { message?: string; code?: string; details?: string; hint?: string };
            const parts = [j.code, j.message, j.hint || j.details].filter((p) => typeof p === 'string' && p.trim());
            info = parts.join(' — ');
          } catch {
            info = raw.slice(0, 180).trim();
          }
        }
        return info
          ? `Ошибка ${action} ${table} (${status}): ${info.slice(0, 220)}`
          : `Ошибка ${action} ${table}: ${status}`;
      };
      const upsert = async (table: string, rows: unknown[]) => {
        if (rows.length === 0) return;
        const uniformRows = normalizeBatchKeys(rows as Record<string, unknown>[]);
        const result = await sbFetchWithRefresh(
          `${baseUrl}/rest/v1/${table}?on_conflict=user_id,id`,
          { method: 'POST', body: JSON.stringify(uniformRows) },
          activeCfg,
          { Prefer: 'resolution=merge-duplicates' }
        );
        activeCfg = result.cfg;
        if (!result.res.ok) {
          let detail = '';
          try { detail = await result.res.text(); } catch { detail = ''; }
          throw new Error(formatSbError(table, 'записи в', result.res.status, detail));
        }
      };
      const upsertSafe = async (
        table: string,
        rows: unknown[]
      ): Promise<{ ok: boolean; status: number; isSchemaError: boolean; detail: string }> => {
        if (rows.length === 0) return { ok: true, status: 200, isSchemaError: false, detail: '' };
        const uniformRows = normalizeBatchKeys(rows as Record<string, unknown>[]);
        const result = await sbFetchWithRefresh(
          `${baseUrl}/rest/v1/${table}?on_conflict=user_id,id`,
          { method: 'POST', body: JSON.stringify(uniformRows) },
          activeCfg,
          { Prefer: 'resolution=merge-duplicates' }
        );
        activeCfg = result.cfg;
        if (result.res.ok) return { ok: true, status: result.res.status, isSchemaError: false, detail: '' };
        let detail = '';
        try {
          detail = await result.res.text();
        } catch {
          detail = '';
        }
        const isSchemaError =
          result.res.status === 404 ||
          result.res.status === 400 ||
          detail.includes('42703') ||
          detail.includes('PGRST204') ||
          detail.includes('PGRST205') ||
          /column .* does not exist/i.test(detail) ||
          /Could not find the .* column/i.test(detail) ||
          /Could not find the table/i.test(detail);
        return { ok: false, status: result.res.status, isSchemaError, detail };
      };
      const nowIso = new Date().toISOString();
      let schemaNotice = '';

      // 1) Spaces (enable_timeline, archived)
      const fullSpaces = cleanDb.spaces.map(({ enableTimeline, archived, ...s }) => ({
        ...s,
        enable_timeline: Boolean(enableTimeline),
        archived: Boolean(archived),
        user_id: uid,
        updated_at: nowIso,
      }));
      const spRes = await upsertSafe('spaces', fullSpaces);
      if (!spRes.ok && spRes.isSchemaError) {
        schemaNotice = 'Выполните обновлённую SQL-схему в Supabase для синхронизации Таймлайна, Архива, Тегов, Дат и Зон.';
        await upsert('spaces', cleanDb.spaces.map(({ enableTimeline: _et, archived: _ar, ...s }) => ({ ...s, user_id: uid, updated_at: nowIso })));
      } else if (!spRes.ok) {
        throw new Error(`Ошибка записи в spaces: ${spRes.status}`);
      }

      // 2) Nodes (tags, date_start, date_end)
      const fullNodes = cleanDb.nodes.map(({ tags, timelineDate: _td, dateStart, dateEnd, ...n }) => ({
        ...n,
        sources: n.sources || [],
        tags: normalizeTags(tags),
        date_start: dateStart || null,
        date_end: dateEnd || null,
        user_id: uid,
        updated_at: n.updated_at || nowIso,
      }));
      const ndRes = await upsertSafe('nodes', fullNodes);
      if (!ndRes.ok && ndRes.isSchemaError) {
        schemaNotice = 'Выполните обновлённую SQL-схему в Supabase для синхронизации Тегов, Дат и Зон.';
        await upsert(
          'nodes',
          cleanDb.nodes.map(({ tags: _tags, timelineDate: _td, dateStart: _ds, dateEnd: _de, ...n }) => ({
            ...n,
            sources: n.sources || [],
            user_id: uid,
            updated_at: n.updated_at || nowIso,
          }))
        );
      } else if (!ndRes.ok) {
        throw new Error(`Ошибка записи в nodes: ${ndRes.status}`);
      }

      // 3) Zones (public.zones)
      let zonesSynced = true;
      const fullZones = (cleanDb.zones || []).map(({ tags, timelineDate: _td, dateStart, dateEnd, ...z }) => ({
        ...z,
        sources: z.sources || [],
        tags: normalizeTags(tags),
        date_start: dateStart || null,
        date_end: dateEnd || null,
        user_id: uid,
        updated_at: z.updated_at || nowIso,
      }));
      const znRes = await upsertSafe('zones', fullZones);
      if (!znRes.ok && znRes.isSchemaError) {
        zonesSynced = false;
        schemaNotice = 'Таблица zones не найдена в Supabase — выполните обновлённую SQL-схему (локальные зоны сохранены).';
      } else if (!znRes.ok) {
        throw new Error(`Ошибка записи в zones: ${znRes.status}`);
      }

      // 4) Edges (фильтруем висячие рёбра + отправляем только валидные колонки public.edges)
      const validNodeIds = new Set(cleanDb.nodes.map((n) => n.id));
      const fullEdges = cleanDb.edges
        .filter((e) => e.id && e.source_id && e.target_id && validNodeIds.has(e.source_id) && validNodeIds.has(e.target_id))
        .map((e) => ({
          id: e.id,
          user_id: uid,
          source_id: e.source_id,
          target_id: e.target_id,
          created_at: e.created_at || nowIso,
          updated_at: nowIso,
        }));
      const edRes = await upsertSafe('edges', fullEdges);
      if (!edRes.ok && edRes.isSchemaError) {
        const legacyEdges = fullEdges.map(({ updated_at: _ua, ...rest }) => rest);
        await upsert('edges', legacyEdges);
        if (!schemaNotice) {
          schemaNotice = 'В таблице edges отсутствует колонка updated_at — выполните обновлённую SQL-схему.';
        }
      } else if (!edRes.ok) {
        throw new Error(formatSbError('edges', 'записи в', edRes.status, edRes.detail));
      }

      // 5) Cards (строгая нормализация всех ключей + фильтрация сирот без node/zone)
      const localZoneIds = new Set((cleanDb.zones || []).map((z) => z.id));
      const validCardOwners = new Set([
        ...cleanDb.nodes.map((n) => n.id),
        ...(zonesSynced ? Array.from(localZoneIds) : []),
      ]);
      const normalizedCardsPayload = cleanDb.cards
        .map((c) => normalizeCard(c, nowIso))
        .filter((c): c is Flashcard => c !== null && validCardOwners.has(c.node_id))
        .map((c) => ({
          id: c.id,
          user_id: uid,
          node_id: c.node_id,
          front: c.front,
          back: c.back,
          ease_factor: c.ease_factor,
          interval_days: c.interval_days,
          repetitions: c.repetitions,
          due_at: c.due_at,
          last_reviewed_at: c.last_reviewed_at,
          created_at: c.created_at,
          updated_at: c.updated_at || nowIso,
        }));
      await upsert('cards', normalizedCardsPayload);

      // 6) Review logs
      await upsert('review_logs', cleanDb.review_logs.map((l) => ({ ...l, user_id: uid })));
      updateSbConfig({ lastSyncedAt: nowIso });
      const stillHasDeletes = hasPendingDeletes(deletedQueueRef.current);
      if (deleteError || stillHasDeletes) {
        const msg = deleteError || 'Часть удалений ещё ожидает отправки в Supabase.';
        setSbPending(true);
        setSbStatus('error');
        setSbError(msg);
        hasUnsyncedChangesRef.current = true;
        setHasUnsyncedChanges(true);
        if (!silent) pushToast(msg, 'error');
      } else if (schemaNotice) {
        setSbPending(false);
        setSbStatus('error');
        setSbError(schemaNotice);
        if (!silent) pushToast(schemaNotice, 'info');
      } else {
        setSbPending(false);
        setSbError('');
        setSbStatus('synced');
        hasUnsyncedChangesRef.current = false;
        setHasUnsyncedChanges(false);
        if (!silent) pushToast('Данные отправлены в Supabase', 'success');
      }
    } catch (err) {
      setSbStatus('error');
      setSbError(err instanceof Error ? err.message : 'Ошибка отправки');
    }
  };

  const handleSupabasePull = async (
    mergeWithLocal = true,
    cfgOverride?: SupabaseConfig,
    queueOverride?: DeletedQueue,
    silent = false
  ): Promise<{ db: LearningDatabase; cfg: SupabaseConfig } | null> => {
    let activeCfg = cfgOverride || sbConfig;
    const activeQueue = queueOverride || deletedQueueRef.current;
    const baseUrl = activeCfg.url.trim().replace(/\/$/, '');
    if (!baseUrl || !activeCfg.anonKey.trim() || !activeCfg.userId || !activeCfg.accessToken) {
      setSbError('Сначала сохраните URL/Anon Key и войдите по Email.');
      setSbStatus('error');
      return null;
    }
    setSbStatus('syncing');
    setSbError('');
    try {
      const fetchTable = async (table: string) => {
        const result = await sbFetchWithRefresh(
          `${baseUrl}/rest/v1/${table}?select=*`,
          { method: 'GET' },
          activeCfg
        );
        activeCfg = result.cfg;
        if (!result.res.ok) {
          let detail = '';
          try { detail = await result.res.text(); } catch { detail = ''; }
          let msg = '';
          try {
            const j = JSON.parse(detail) as { code?: string; message?: string };
            msg = [j.code, j.message].filter(Boolean).join(' — ');
          } catch {
            msg = detail.slice(0, 180).trim();
          }
          throw new Error(msg ? `Ошибка чтения ${table} (${result.res.status}): ${msg}` : `Ошибка чтения ${table}: ${result.res.status}`);
        }
        return (await result.res.json()) as Record<string, unknown>[];
      };
      const fetchTableOptional = async (table: string): Promise<{ ok: boolean; rows: Record<string, unknown>[] }> => {
        const result = await sbFetchWithRefresh(
          `${baseUrl}/rest/v1/${table}?select=*`,
          { method: 'GET' },
          activeCfg
        );
        activeCfg = result.cfg;
        if (!result.res.ok) {
          if (result.res.status === 404 || result.res.status === 400) {
            return { ok: false, rows: [] };
          }
          throw new Error(`Ошибка чтения ${table}: ${result.res.status}`);
        }
        return { ok: true, rows: (await result.res.json()) as Record<string, unknown>[] };
      };
      const rSpaces = await fetchTable('spaces');
      const rNodes = await fetchTable('nodes');
      const rZonesRes = await fetchTableOptional('zones');
      const rEdges = await fetchTable('edges');
      const rCards = await fetchTable('cards');
      const rLogs = await fetchTable('review_logs');
      const stripUser = <T,>(rows: Record<string, unknown>[]): T[] =>
        rows.map(({ user_id: _u, ...rest }) => rest as T);

      const mappedSpaces: Space[] = rSpaces.map((row) => {
        const { user_id: _u, enable_timeline, archived, ...rest } = row;
        return {
          ...(rest as unknown as Space),
          ...(typeof enable_timeline === 'boolean' ? { enableTimeline: enable_timeline } : {}),
          ...(typeof archived === 'boolean' ? { archived } : {}),
        };
      });

      const remoteNodesHasTagsCol = rNodes.some((row) => Object.prototype.hasOwnProperty.call(row, 'tags'));
      const mappedNodes: KnowledgeNode[] = rNodes.map((row) => {
        const { user_id: _u, date_start, date_end, tags, ...rest } = row;
        const hasTagsField = Object.prototype.hasOwnProperty.call(row, 'tags');
        const cleanTags = hasTagsField ? normalizeTags(tags) : undefined;
        const ds = typeof date_start === 'string' && date_start.trim() ? date_start.trim() : undefined;
        const de = typeof date_end === 'string' && date_end.trim() ? date_end.trim() : undefined;
        return {
          ...(rest as unknown as KnowledgeNode),
          ...(cleanTags && cleanTags.length > 0 ? { tags: cleanTags } : {}),
          ...(ds ? { dateStart: ds } : {}),
          ...(de ? { dateEnd: de } : {}),
        };
      });

      const remoteZonesHasTagsCol = rZonesRes.rows.some((row) => Object.prototype.hasOwnProperty.call(row, 'tags'));
      const mappedZones: CanvasZone[] = rZonesRes.rows.map((row) => {
        const { user_id: _u, date_start, date_end, tags, ...rest } = row;
        const hasTagsField = Object.prototype.hasOwnProperty.call(row, 'tags');
        const cleanTags = hasTagsField ? normalizeTags(tags) : undefined;
        const ds = typeof date_start === 'string' && date_start.trim() ? date_start.trim() : undefined;
        const de = typeof date_end === 'string' && date_end.trim() ? date_end.trim() : undefined;
        return {
          ...(rest as unknown as CanvasZone),
          ...(cleanTags && cleanTags.length > 0 ? { tags: cleanTags } : {}),
          ...(ds ? { dateStart: ds } : {}),
          ...(de ? { dateEnd: de } : {}),
        };
      });

      const rawRemoteDb: LearningDatabase = {
        version: 2,
        spaces: mappedSpaces,
        nodes: mappedNodes,
        zones: mappedZones,
        edges: stripUser<KnowledgeEdge>(rEdges),
        cards: stripUser<unknown>(rCards).map((c) => normalizeCard(c)).filter((c): c is Flashcard => c !== null),
        review_logs: stripUser<ReviewLog>(rLogs),
      };
      // Фильтруем все ID из очереди удалений, чтобы удалённые элементы НИКОГДА не воскресали
      const remoteDb = filterOutDeletedItems(rawRemoteDb, activeQueue);
      const freshLocal = dbRef.current || loadDatabase();
      const storedLocal = loadDatabase();
      const localDb = filterOutDeletedItems(freshLocal, activeQueue);
      const localTimelineBySpaceId = new Map<string, boolean>();
      const localArchivedBySpaceId = new Map<string, boolean>();
      [...storedLocal.spaces, ...localDb.spaces].forEach((s) => {
        if (typeof s.enableTimeline === 'boolean') {
          localTimelineBySpaceId.set(s.id, s.enableTimeline);
        }
        if (typeof s.archived === 'boolean') {
          localArchivedBySpaceId.set(s.id, s.archived);
        }
      });
      const attachLocalSpaceFlags = (spaces: Space[]): Space[] =>
        spaces.map((s) => {
          const localTimeline = localTimelineBySpaceId.get(s.id);
          const localArchived = localArchivedBySpaceId.get(s.id);
          return {
            ...s,
            ...(typeof s.enableTimeline === 'boolean'
              ? { enableTimeline: s.enableTimeline }
              : typeof localTimeline === 'boolean'
              ? { enableTimeline: localTimeline }
              : {}),
            ...(typeof s.archived === 'boolean'
              ? { archived: s.archived }
              : typeof localArchived === 'boolean'
              ? { archived: localArchived }
              : {}),
          };
        });

      const localTagsByNodeId = new Map<string, string[]>();
      const localDatesByNodeId = new Map<string, { dateStart?: string; dateEnd?: string; timelineDate?: string }>();
      [...storedLocal.nodes, ...localDb.nodes].forEach((n) => {
        const cleaned = normalizeTags(n.tags);
        if (cleaned.length > 0) localTagsByNodeId.set(n.id, cleaned);
        if (n.dateStart || n.dateEnd || n.timelineDate) {
          localDatesByNodeId.set(n.id, {
            dateStart: n.dateStart,
            dateEnd: n.dateEnd,
            timelineDate: n.timelineDate,
          });
        }
      });
      const attachLocalTags = (nodes: KnowledgeNode[]): KnowledgeNode[] =>
        nodes.map((n) => {
          const remoteTags = normalizeTags(n.tags);
          const localTags = localTagsByNodeId.get(n.id);
          const nextTags = remoteTags.length > 0
            ? remoteTags
            : (!remoteNodesHasTagsCol || hasUnsyncedChangesRef.current || (localTags && localTags.length > 0))
            ? localTags
            : undefined;
          const localD = localDatesByNodeId.get(n.id);
          const nextStart = n.dateStart || localD?.dateStart;
          const nextEnd = n.dateEnd || localD?.dateEnd;
          const nextLegacy = n.timelineDate || localD?.timelineDate;
          return {
            ...n,
            ...(nextTags && nextTags.length > 0 ? { tags: nextTags } : {}),
            ...(nextStart ? { dateStart: nextStart } : {}),
            ...(nextEnd ? { dateEnd: nextEnd } : {}),
            ...(nextLegacy ? { timelineDate: nextLegacy } : {}),
          };
        });

      const localTagsByZoneId = new Map<string, string[]>();
      const localDatesByZoneId = new Map<string, { dateStart?: string; dateEnd?: string; timelineDate?: string }>();
      [...(storedLocal.zones || []), ...(localDb.zones || [])].forEach((z) => {
        const cleaned = normalizeTags(z.tags);
        if (cleaned.length > 0) localTagsByZoneId.set(z.id, cleaned);
        if (z.dateStart || z.dateEnd || z.timelineDate) {
          localDatesByZoneId.set(z.id, {
            dateStart: z.dateStart,
            dateEnd: z.dateEnd,
            timelineDate: z.timelineDate,
          });
        }
      });
      const attachLocalZoneTags = (zones: CanvasZone[]): CanvasZone[] =>
        zones.map((z) => {
          const remoteTags = normalizeTags(z.tags);
          const localTags = localTagsByZoneId.get(z.id);
          const nextTags = remoteTags.length > 0
            ? remoteTags
            : (!remoteZonesHasTagsCol || hasUnsyncedChangesRef.current || (localTags && localTags.length > 0))
            ? localTags
            : undefined;
          const localD = localDatesByZoneId.get(z.id);
          const nextStart = z.dateStart || localD?.dateStart;
          const nextEnd = z.dateEnd || localD?.dateEnd;
          const nextLegacy = z.timelineDate || localD?.timelineDate;
          return {
            ...z,
            ...(nextTags && nextTags.length > 0 ? { tags: nextTags } : {}),
            ...(nextStart ? { dateStart: nextStart } : {}),
            ...(nextEnd ? { dateEnd: nextEnd } : {}),
            ...(nextLegacy ? { timelineDate: nextLegacy } : {}),
          };
        });

      const nextDb: LearningDatabase = mergeWithLocal
        ? filterOutDeletedItems(
            {
              version: 2,
              spaces: attachLocalSpaceFlags(mergeByUpdatedAt(localDb.spaces, remoteDb.spaces)),
              nodes: attachLocalTags(mergeByUpdatedAt(localDb.nodes, remoteDb.nodes)),
              zones: rZonesRes.ok
                ? attachLocalZoneTags(mergeByUpdatedAt(localDb.zones || [], remoteDb.zones || []))
                : (localDb.zones || []),
              edges: mergeByUpdatedAt(localDb.edges, remoteDb.edges),
              cards: mergeByUpdatedAt(localDb.cards, remoteDb.cards),
              review_logs: Array.from(
                new Map([...localDb.review_logs, ...remoteDb.review_logs].map((l) => [l.id, l])).values()
              ),
            },
            activeQueue
          )
        : remoteDb.spaces.length > 0
        ? {
            ...remoteDb,
            spaces: attachLocalSpaceFlags(remoteDb.spaces),
            nodes: attachLocalTags(remoteDb.nodes),
            zones: rZonesRes.ok ? attachLocalZoneTags(remoteDb.zones || []) : (localDb.zones || []),
          }
        : localDb;
      lastPulledDbRef.current = nextDb;
      dbRef.current = nextDb;
      saveDatabase(nextDb);
      setDb(nextDb);
      const nowIso = new Date().toISOString();
      updateSbConfig({ lastSyncedAt: nowIso });
      setSbStatus('synced');
      if (!silent) pushToast(mergeWithLocal ? 'Синхронизация завершена' : 'Данные загружены из Supabase', 'success');
      return { db: nextDb, cfg: activeCfg };
    } catch (err) {
      setSbStatus('error');
      setSbError(err instanceof Error ? err.message : 'Ошибка загрузки');
      return null;
    }
  };

  const handleSupabaseSync = async (silent = false) => {
    const cfg = sbConfigRef.current;
    const baseUrl = cfg.url.trim().replace(/\/$/, '');
    if (!baseUrl || !cfg.anonKey.trim() || !cfg.userId || !cfg.accessToken) {
      if (!silent) {
        setSbError('Сначала сохраните URL/Anon Key и войдите по Email.');
        setSbStatus('error');
      }
      return;
    }
    if (syncInFlightRef.current) {
      pendingFollowUpPushRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    setSbStatus('syncing');
    setSbError('');
    try {
      // 1) Сначала отправляем DELETE по очереди удалений (cards → edges → nodes → zones → spaces)
      const flushed = await flushDeletedQueue(baseUrl, cfg);
      // 2) Затем загружаем и объединяем, отфильтровывая всё, что ещё в очереди удалений
      const result = await handleSupabasePull(true, flushed.cfg, flushed.queue, silent);
      // 3) Отправляем объединённые актуальные данные (если удаления остались, не сбрасываем статус в synced)
      if (result) {
        await handleSupabasePush(result.db, result.cfg, true, silent);
        if (flushed.failedCount > 0 && flushed.lastError) {
          setSbStatus('error');
          setSbError(flushed.lastError);
          hasUnsyncedChangesRef.current = true;
          setHasUnsyncedChanges(true);
        }
      }
    } catch (err) {
      setSbStatus('error');
      setSbError(err instanceof Error ? err.message : 'Ошибка синхронизации');
    } finally {
      syncInFlightRef.current = false;
      if (pendingFollowUpPushRef.current) {
        pendingFollowUpPushRef.current = false;
        const latestCfg = sbConfigRef.current;
        if (latestCfg.autoSync !== false && latestCfg.accessToken) {
          setTimeout(() => {
            runBackgroundPush();
          }, 250);
        }
      }
    }
  };

  const isBgAutoSyncReady = () => {
    const cfg = sbConfigRef.current;
    return Boolean(
      cfg.autoSync !== false &&
        cfg.url.trim() &&
        cfg.anonKey.trim() &&
        cfg.userId &&
        cfg.accessToken
    );
  };

  const runBackgroundPush = async () => {
    if (!isBgAutoSyncReady()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSbStatus('error');
      setSbError('Нет сети — изменения сохранены локально');
      return;
    }
    if (syncInFlightRef.current) {
      pendingFollowUpPushRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    try {
      await handleSupabasePush(dbRef.current, sbConfigRef.current, false, true);
    } finally {
      syncInFlightRef.current = false;
      if (pendingFollowUpPushRef.current) {
        pendingFollowUpPushRef.current = false;
        if (isBgAutoSyncReady()) {
          setTimeout(() => {
            runBackgroundPush();
          }, 300);
        }
      }
    }
  };

  const runBackgroundPullIfAllowed = (force = false) => {
    if (!isBgAutoSyncReady()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (hasUnsyncedChangesRef.current || hasPendingDeletes(deletedQueueRef.current)) {
      runBackgroundPush();
      return;
    }
    const now = Date.now();
    if (!force && now - lastBgPullAtRef.current < 15000) return;
    lastBgPullAtRef.current = now;
    handleSupabaseSync(true);
  };

  // Автоматический debounced push (~2.5s) при любом изменении db (без циклов после pull!)
  useEffect(() => {
    if (!hasHydratedDbRef.current) {
      hasHydratedDbRef.current = true;
      return;
    }
    if (db === lastPulledDbRef.current) {
      return;
    }
    if (!isBgAutoSyncReady()) return;
    hasUnsyncedChangesRef.current = true;
    setHasUnsyncedChanges(true);
    setSbPending(true);
    if (autoPushTimerRef.current) clearTimeout(autoPushTimerRef.current);
    autoPushTimerRef.current = setTimeout(() => {
      autoPushTimerRef.current = null;
      runBackgroundPush();
    }, 2500);
    return () => {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
    };
  }, [db]);

  // Автоматический фоновый pull/merge при старте, возврате во вкладку/PWA, reconnect и flush при скрытии
  useEffect(() => {
    if (isBgAutoSyncReady()) {
      runBackgroundPullIfAllowed(true);
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runBackgroundPullIfAllowed(false);
      } else if (document.visibilityState === 'hidden' && autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
        runBackgroundPush();
      }
    };
    const onFocus = () => runBackgroundPullIfAllowed(false);
    const onOnline = () => {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
      runBackgroundPullIfAllowed(true);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
        runBackgroundPush();
      }
      if (hasUnsyncedChangesRef.current && isBgAutoSyncReady()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [sbConfig.accessToken, sbConfig.autoSync]);

  const handleCopySqlSchema = async () => {
    setShowSqlPreview(true);
    const ok = await copyTextSafe(SUPABASE_SCHEMA_SQL);
    if (ok) {
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
      pushToast('SQL-схема скопирована', 'success');
    } else {
      pushToast('Буфер обмена недоступен — выделите и скопируйте SQL ниже', 'info');
      setTimeout(() => {
        if (sqlTextareaRef.current) {
          sqlTextareaRef.current.focus();
          sqlTextareaRef.current.select();
          sqlTextareaRef.current.setSelectionRange(0, SUPABASE_SCHEMA_SQL.length);
        }
      }, 0);
    }
  };

  const handleSelectAllSql = () => {
    if (sqlTextareaRef.current) {
      sqlTextareaRef.current.focus();
      sqlTextareaRef.current.select();
      sqlTextareaRef.current.setSelectionRange(0, SUPABASE_SCHEMA_SQL.length);
      pushToast('SQL-схема выделена — нажмите Ctrl+C / ⌘C', 'info');
    }
  };

  const startNodeReview = (nodeId: string, allCards = false) => {
    setPracticeMode('sm2');
    setReviewScopeNodeId(nodeId);
    setReviewAllMode(allCards);
    setIsFlipped(false);
    setShowNodePeek(false);
    setInspectorOpen(false);
    setView('review');
  };

  const computeEdgeGeometry = (src: KnowledgeNode, tgt: KnowledgeNode) => {
    const dx = tgt.x - src.x;
    const dy = tgt.y - src.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const r1 = getDotRadius(src.id) + 2;
    const r2 = getDotRadius(tgt.id) + 3;
    return {
      x1: src.x + ux * r1,
      y1: src.y + uy * r1,
      x2: tgt.x - ux * r2,
      y2: tgt.y - uy * r2,
    };
  };

  const qualityLabel = (q: SM2Quality) => {
    switch (q) {
      case 1:
        return { text: 'Снова', cls: 'text-rose-300 bg-rose-500/15' };
      case 3:
        return { text: 'Трудно', cls: 'text-amber-300 bg-amber-500/15' };
      case 4:
        return { text: 'Хорошо', cls: 'text-violet-300 bg-violet-500/15' };
      case 5:
        return { text: 'Легко', cls: 'text-emerald-300 bg-emerald-500/15' };
    }
  };

  const surface = isAmoled
    ? 'bg-[#050507]/95 border-zinc-800/80 backdrop-blur-md'
    : isSlate
    ? 'bg-[#141f24]/94 border-[#263942] backdrop-blur-md'
    : isPaper
    ? 'bg-[#fbfaf7]/96 border-[#d7d3c8] text-zinc-900 backdrop-blur-md'
    : 'bg-[#161618]/92 border-zinc-800/90 backdrop-blur-md';
  const surfaceSubtle = isAmoled
    ? 'bg-[#0d0d10] border-zinc-800/80'
    : isSlate
    ? 'bg-[#1a282e] border-[#263942]'
    : isPaper
    ? 'bg-[#eceae3] border-[#d7d3c8] text-zinc-900'
    : 'bg-[#1c1c20] border-zinc-800/80';

  const canvasCursorClass = linkDrag
    ? 'cursor-crosshair'
    : isPanning
    ? 'cursor-grabbing'
    : spacePressed || toolMode === 'pan'
    ? 'cursor-grab'
    : 'cursor-default';

  return (
    <div
      data-domb-theme={themeMode}
      className={`h-[100dvh] w-screen flex flex-col min-h-0 overflow-hidden relative font-sans select-none transition-colors duration-200 ${themeBgClass} ${isPaper ? 'text-zinc-900' : 'text-zinc-100'}`}
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <style>{`
        @keyframes dombFadeScale {
          from { opacity: 0; transform: scale(0.97) translateY(4px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes dombRevealUp {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes dombSlideRight {
          from { opacity: 0; transform: translateX(16px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes dombSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .domb-anim-modal { animation: dombFadeScale 180ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .domb-anim-reveal { animation: dombRevealUp 200ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .domb-anim-drawer { animation: dombSlideUp 220ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        @media (min-width: 768px) {
          .domb-anim-drawer { animation: dombSlideRight 200ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        }
        @media (prefers-reduced-motion: reduce) {
          .domb-anim-modal, .domb-anim-reveal, .domb-anim-drawer { animation: none !important; }
        }
        [data-domb-theme="paper"] .text-zinc-100,
        [data-domb-theme="paper"] .text-zinc-50 { color: #18181b !important; }
        [data-domb-theme="paper"] .text-zinc-200 { color: #27272a !important; }
        [data-domb-theme="paper"] .text-zinc-300 { color: #3f3f46 !important; }
        [data-domb-theme="paper"] .text-zinc-400 { color: #52525b !important; }
        [data-domb-theme="paper"] .text-zinc-500 { color: #71717a !important; }
        [data-domb-theme="paper"] .border-zinc-800,
        [data-domb-theme="paper"] .border-zinc-800\/80,
        [data-domb-theme="paper"] .border-zinc-800\/90,
        [data-domb-theme="paper"] .border-zinc-700,
        [data-domb-theme="paper"] .border-zinc-700\/80 { border-color: #d7d3c8 !important; }
        [data-domb-theme="paper"] .bg-zinc-900,
        [data-domb-theme="paper"] .bg-zinc-900\/60,
        [data-domb-theme="paper"] .bg-zinc-900\/50,
        [data-domb-theme="paper"] .bg-zinc-950\/90,
        [data-domb-theme="paper"] .bg-\[\#0d0d0f\],
        [data-domb-theme="paper"] .bg-\[\#111113\] { background-color: #eceae3 !important; }
        [data-domb-theme="paper"] .bg-zinc-800,
        [data-domb-theme="paper"] .bg-zinc-800\/70,
        [data-domb-theme="paper"] .bg-zinc-800\/80 { background-color: #e2dfd6 !important; }
        [data-domb-theme="paper"] .hover\:bg-zinc-800\/80:hover,
        [data-domb-theme="paper"] .hover\:bg-zinc-800:hover { background-color: #dad6cb !important; }
        [data-domb-theme="paper"] .text-violet-100,
        [data-domb-theme="paper"] .text-violet-200 { color: #5b21b6 !important; }
        [data-domb-theme="paper"] .text-emerald-200,
        [data-domb-theme="paper"] .text-emerald-300 { color: #065f46 !important; }
        [data-domb-theme="paper"] .text-amber-200,
        [data-domb-theme="paper"] .text-amber-300 { color: #92400e !important; }
        [data-domb-theme="paper"] .text-rose-200,
        [data-domb-theme="paper"] .text-rose-300 { color: #9f1239 !important; }
        [data-domb-theme="slate"] .bg-\[\#111113\] { background-color: #0f171a !important; }
      `}</style>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJSON}
      />

      {view === 'graph' ? (
        <div ref={containerRef} className="flex-1 min-h-0 w-full relative overflow-hidden">
          {/* Спокойная фоновая сетка точек */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(rgba(161, 161, 170, 0.085) 1px, transparent 1px)',
              backgroundSize: `${26 * viewport.zoom}px ${26 * viewport.zoom}px`,
              backgroundPosition: `${viewport.x}px ${viewport.y}px`,
            }}
          />

          {/* SVG Холст — спокойные узлы, БЕЗ hover-свечения, БЕЗ подписей на рёбрах */}
          <svg
            className={`w-full h-full touch-none ${canvasCursorClass}`}
            onWheel={handleWheel}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <rect
              width="100%"
              height="100%"
              fill="transparent"
              data-canvas-bg="true"
            />

            <g
              transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}
            >
              {/* Рамки-зоны (позади связей и узлов) */}
              {visibleZones.map((zone) => {
                const zCards = db.cards.filter((c) => c.node_id === zone.id);
                const zDue = zCards.filter((c) => isCardDue(c, nowTick)).length;
                const isSelectedZone = inspectorOpen && inspectorZoneId === zone.id;
                const headerW = Math.min(
                  zone.width - 20,
                  Math.max(96, zone.title.length * 7.6 + (zCards.length > 0 ? 52 : 28))
                );
                return (
                  <g key={zone.id}>
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx={16}
                      ry={16}
                      fill={zone.color}
                      fillOpacity={isSelectedZone ? 0.095 : 0.065}
                      stroke={zone.color}
                      strokeOpacity={isSelectedZone ? 0.72 : 0.36}
                      strokeWidth={isSelectedZone ? 1.5 : 1}
                      style={{ pointerEvents: 'none' }}
                    />
                    <g
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => {
                        if (e.button !== 0 || spacePressed || toolMode === 'pan') return;
                        e.stopPropagation();
                        const inner = spaceNodes
                          .filter(
                            (n) =>
                              n.x >= zone.x &&
                              n.x <= zone.x + zone.width &&
                              n.y >= zone.y &&
                              n.y <= zone.y + zone.height
                          )
                          .map((n) => ({ id: n.id, x: n.x, y: n.y }));
                        zoneInteractionRef.current = {
                          mode: 'drag',
                          zoneId: zone.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          originX: zone.x,
                          originY: zone.y,
                          innerNodeOrigins: inner,
                          moved: false,
                        };
                      }}
                    >
                      <rect
                        x={zone.x + 10}
                        y={zone.y + 8}
                        width={headerW}
                        height={26}
                        rx={8}
                        fill="#141418"
                        fillOpacity={0.82}
                        stroke={zone.color}
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                      <circle
                        cx={zone.x + 22}
                        cy={zone.y + 21}
                        r={3.5}
                        fill={zone.color}
                      />
                      <text
                        x={zone.x + 32}
                        y={zone.y + 25}
                        fill="#e4e4e7"
                        fontSize={12}
                        fontWeight={600}
                        style={{ userSelect: 'none' }}
                      >
                        {zone.title.length > 34
                          ? `${zone.title.slice(0, 34)}…`
                          : zone.title}
                      </text>
                      {zCards.length > 0 && (
                        <text
                          x={zone.x + headerW - 6}
                          y={zone.y + 24.5}
                          textAnchor="end"
                          fill={zDue > 0 ? '#fbbf24' : '#a1a1aa'}
                          fontSize={10}
                          fontWeight={600}
                          fontFamily="ui-monospace, monospace"
                        >
                          {zDue > 0 ? `${zDue}` : `${zCards.length}`}
                        </text>
                      )}
                    </g>
                    {(() => {
                      const startResize = (
                        edge: 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'
                      ) => (e: React.PointerEvent<SVGRectElement | SVGGElement>) => {
                        if (e.button !== 0 || spacePressed || toolMode === 'pan') return;
                        e.stopPropagation();
                        zoneInteractionRef.current = {
                          mode: 'resize',
                          zoneId: zone.id,
                          edge,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          originX: zone.x,
                          originY: zone.y,
                          originW: zone.width,
                          originH: zone.height,
                        };
                      };
                      const t = 10;
                      const c = 18;
                      return (
                        <>
                          {/* 4 края */}
                          <rect x={zone.x + c / 2} y={zone.y - t / 2} width={Math.max(10, zone.width - c)} height={t} fill="transparent" style={{ cursor: 'ns-resize' }} onPointerDown={startResize('n')} />
                          <rect x={zone.x + c / 2} y={zone.y + zone.height - t / 2} width={Math.max(10, zone.width - c)} height={t} fill="transparent" style={{ cursor: 'ns-resize' }} onPointerDown={startResize('s')} />
                          <rect x={zone.x - t / 2} y={zone.y + c / 2} width={t} height={Math.max(10, zone.height - c)} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={startResize('w')} />
                          <rect x={zone.x + zone.width - t / 2} y={zone.y + c / 2} width={t} height={Math.max(10, zone.height - c)} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={startResize('e')} />
                          {/* 4 угла */}
                          <g style={{ cursor: 'nwse-resize' }} onPointerDown={startResize('nw')}>
                            <rect x={zone.x - c / 2} y={zone.y - c / 2} width={c} height={c} fill="transparent" />
                            {isSelectedZone && (
                              <path d={`M ${zone.x + 12} ${zone.y + 4} L ${zone.x + 4} ${zone.y + 4} L ${zone.x + 4} ${zone.y + 12}`} fill="none" stroke={zone.color} strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                            )}
                          </g>
                          <g style={{ cursor: 'nesw-resize' }} onPointerDown={startResize('ne')}>
                            <rect x={zone.x + zone.width - c / 2} y={zone.y - c / 2} width={c} height={c} fill="transparent" />
                            {isSelectedZone && (
                              <path d={`M ${zone.x + zone.width - 12} ${zone.y + 4} L ${zone.x + zone.width - 4} ${zone.y + 4} L ${zone.x + zone.width - 4} ${zone.y + 12}`} fill="none" stroke={zone.color} strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                            )}
                          </g>
                          <g style={{ cursor: 'nesw-resize' }} onPointerDown={startResize('sw')}>
                            <rect x={zone.x - c / 2} y={zone.y + zone.height - c / 2} width={c} height={c} fill="transparent" />
                            {isSelectedZone && (
                              <path d={`M ${zone.x + 4} ${zone.y + zone.height - 12} L ${zone.x + 4} ${zone.y + zone.height - 4} L ${zone.x + 12} ${zone.y + zone.height - 4}`} fill="none" stroke={zone.color} strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                            )}
                          </g>
                          <g style={{ cursor: 'nwse-resize' }} onPointerDown={startResize('se')}>
                            <rect x={zone.x + zone.width - c / 2} y={zone.y + zone.height - c / 2} width={c} height={c} fill="transparent" />
                            <path
                              d={`M ${zone.x + zone.width - 13} ${zone.y + zone.height - 6} L ${zone.x + zone.width - 6} ${zone.y + zone.height - 13} M ${zone.x + zone.width - 9} ${zone.y + zone.height - 6} L ${zone.x + zone.width - 6} ${zone.y + zone.height - 9}`}
                              stroke={zone.color}
                              strokeOpacity={isSelectedZone ? 0.85 : 0.45}
                              strokeWidth={1.4}
                              strokeLinecap="round"
                            />
                          </g>
                        </>
                      );
                    })()}
                  </g>
                );
              })}

              {/* Рёбра — два слоя: сначала несвязанные/тусклые, ПОВЕРХ них выделенные с мягким ореолом */}
              {(() => {
                const hasSelection = selectedSet.size > 0;
                const dimEdges: React.ReactNode[] = [];
                const activeEdges: React.ReactNode[] = [];

                for (const edge of visibleEdges) {
                  const src = nodeMap.get(edge.source_id);
                  const tgt = nodeMap.get(edge.target_id);
                  if (!src || !tgt) continue;
                  const { x1, y1, x2, y2 } = computeEdgeGeometry(src, tgt);
                  const isSrcSelected = selectedSet.has(src.id);
                  const isTgtSelected = selectedSet.has(tgt.id);
                  const isConnected = hasSelection && (isSrcSelected || isTgtSelected);
                  const dimmedBySearch =
                    matchingNodeIds !== null &&
                    !matchingNodeIds.has(src.id) &&
                    !matchingNodeIds.has(tgt.id);

                  if (isConnected) {
                    const activeColor = isSrcSelected
                      ? src.color || '#a78bfa'
                      : tgt.color || '#a78bfa';
                    activeEdges.push(
                      <g key={`hl-${edge.id}`} style={{ pointerEvents: 'none' }}>
                        <line
                          data-edge-halo="true"
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={activeColor}
                          strokeWidth={7}
                          strokeOpacity={0.28}
                          strokeLinecap="round"
                        />
                        <line
                          data-edge-highlighted="true"
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={activeColor}
                          strokeWidth={2.6}
                          strokeOpacity={1}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  } else {
                    dimEdges.push(
                      <line
                        key={edge.id}
                        data-edge-dim="true"
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#3f3f46"
                        strokeWidth={1}
                        strokeOpacity={
                          dimmedBySearch ? 0.12 : hasSelection ? 0.12 : 0.65
                        }
                        strokeLinecap="round"
                      />
                    );
                  }
                }

                return (
                  <>
                    {dimEdges}
                    {activeEdges}
                  </>
                );
              })()}

              {/* Предпросмотр новой связи (drag-to-connect) */}
              {linkDrag && (() => {
                const src = nodeMap.get(linkDrag.sourceId);
                if (!src) return null;
                return (
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={linkDrag.cursorX}
                    y2={linkDrag.cursorY}
                    stroke={src.color || DEFAULT_ACCENT}
                    strokeWidth={1.4}
                    strokeDasharray="4 4"
                    style={{ pointerEvents: 'none' }}
                  />
                );
              })()}

              {/* Прямоугольник marquee-выделения */}
              {marquee && (
                <rect
                  x={Math.min(marquee.startX, marquee.currentX)}
                  y={Math.min(marquee.startY, marquee.currentY)}
                  width={Math.abs(marquee.currentX - marquee.startX)}
                  height={Math.abs(marquee.currentY - marquee.startY)}
                  fill="rgba(139, 92, 246, 0.1)"
                  stroke="#8b5cf6"
                  strokeWidth={1 / viewport.zoom}
                  strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                  style={{ pointerEvents: 'none' }}
                />
              )}

              {/* Узлы (спокойные, без свечения и без «загорания» на hover) */}
              {visibleNodes.map((node) => {
                const isSelected = selectedSet.has(node.id);
                const isHovered = node.id === hoveredNodeId;
                const hasSelection = selectedSet.size > 0;
                const isConnectedNeighbor =
                  hasSelection &&
                  !isSelected &&
                  visibleEdges.some(
                    (ed) =>
                      (selectedSet.has(ed.source_id) && ed.target_id === node.id) ||
                      (selectedSet.has(ed.target_id) && ed.source_id === node.id)
                  );
                const dimmedBySearch =
                  matchingNodeIds !== null && !matchingNodeIds.has(node.id);
                const dueCount = dueCountByNode.get(node.id) || 0;
                const r = getDotRadius(node.id);
                const color = node.color || DEFAULT_ACCENT;

                const showTitle =
                  isSelected || isConnectedNeighbor || isHovered || !lodFar;
                const showFullTitle = isSelected || isHovered || viewport.scale >= 1.35;
                const titleText = showFullTitle
                  ? node.title
                  : smartTruncateLabel(node.title, 26);
                const labelPillWidth = Math.max(44, Math.round(titleText.length * 6.3 + 12));

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    onPointerEnter={() => setHoveredNodeId(node.id)}
                    onPointerLeave={() =>
                      setHoveredNodeId((cur) => (cur === node.id ? null : cur))
                    }
                    style={{
                      cursor: linkDrag
                        ? 'crosshair'
                        : spacePressed || toolMode === 'pan'
                        ? 'grab'
                        : 'pointer',
                      opacity: dimmedBySearch
                        ? 0.22
                        : selectedSet.size > 0 && !isSelected && !isConnectedNeighbor
                        ? 0.35
                        : 1,
                    }}
                  >
                    {/* Увеличенный невидимый хитбокс для комфортного нажатия на телефоне */}
                    <circle
                      cx={0}
                      cy={0}
                      r={Math.max(22 / Math.max(0.5, viewport.zoom), r + 14)}
                      fill="transparent"
                    />

                    {/* Чёткий минимальный контур выделения (БЕЗ свечения) */}
                    {isSelected && (
                      <circle
                        cx={0}
                        cy={0}
                        r={r + 4.5}
                        fill="none"
                        stroke="#e4e4e7"
                        strokeWidth={1.3}
                      />
                    )}

                    {/* Основная цветная точка узла */}
                    <circle
                      cx={0}
                      cy={0}
                      r={r}
                      fill={color}
                      stroke="#111113"
                      strokeWidth={1.2}
                    />

                    {/* Минимальный бейдж ТОЛЬКО если реально есть карточки к повторению */}
                    {dueCount > 0 &&
                      (lodFar && !isSelected ? (
                        <circle
                          cx={r * 0.82}
                          cy={-r * 0.82}
                          r={2.8}
                          fill="#f59e0b"
                          stroke="#111113"
                          strokeWidth={1}
                        />
                      ) : (
                        <g transform={`translate(${r + 2}, ${-r - 1})`}>
                          <circle
                            cx={0}
                            cy={0}
                            r={6}
                            fill="#27272a"
                            stroke="#f59e0b"
                            strokeWidth={1}
                          />
                          <text
                            x={0}
                            y={2.7}
                            textAnchor="middle"
                            fontSize="7.5"
                            fontWeight="700"
                            fill="#fbbf24"
                          >
                            {dueCount}
                          </text>
                        </g>
                      ))}

                    {/* Ненавязчивая ручка `+` справа только для рисования связи */}
                    {(isHovered || isSelected) &&
                      selectedNodeIds.length <= 1 &&
                      !linkDrag &&
                      !isDraggingGroup && (
                        <g
                          onPointerDown={(e) => handleLinkHandleDown(e, node.id)}
                          style={{ cursor: 'crosshair' }}
                        >
                          <title>Потяните к другому узлу, чтобы связать</title>
                          <circle
                            cx={r + 12}
                            cy={0}
                            r={5}
                            fill="#1c1c20"
                            stroke="#52525b"
                            strokeWidth={1}
                          />
                          <path
                            d={`M ${r + 9.8} 0 H ${r + 14.2} M ${r + 12} -2.2 V 2.2`}
                            stroke="#a1a1aa"
                            strokeWidth={1}
                            strokeLinecap="round"
                          />
                        </g>
                      )}

                    {/* Подпись узла */}
                    {showTitle && (
                      <g style={{ pointerEvents: 'none' }}>
                        <rect
                          x={-labelPillWidth / 2}
                          y={r + 7.5}
                          width={labelPillWidth}
                          height={17}
                          rx={6}
                          fill={canvasBgHex}
                          fillOpacity={isSelected ? 0.92 : 0.85}
                          stroke={isSelected ? 'rgba(139,92,246,0.45)' : 'rgba(63,63,70,0.28)'}
                          strokeWidth={0.75}
                        />
                        <text
                          x={0}
                          y={r + 19}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight={isSelected ? '600' : isConnectedNeighbor ? '500' : '400'}
                          fill={
                            isPaper
                              ? isSelected
                                ? '#18181b'
                                : isConnectedNeighbor
                                ? '#27272a'
                                : '#52525b'
                              : isSelected
                              ? '#f4f4f5'
                              : isConnectedNeighbor
                              ? '#e4e4e7'
                              : '#b4b4bc'
                          }
                        >
                          {titleText}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          {/* ПЛАВАЮЩИЙ ВЕРХНИЙ БАР */}
          {/* МОБИЛЬНЫЙ ВЕРХНИЙ БАР (< 768px) */}
          <div className="flex md:hidden absolute top-3 left-3 right-3 z-20 items-center justify-between gap-1.5 pointer-events-none">
            <div className={`flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full border shadow-lg pointer-events-auto min-w-0 flex-1 ${activeSpace?.enableTimeline ? 'max-w-[44%]' : 'max-w-[68%]'} ${surface}`}>
              <svg viewBox="0 0 64 64" className="w-5 h-5 shrink-0" aria-hidden="true">
                <rect x="2" y="2" width="60" height="60" rx="14" fill="#111113" stroke="#27272a" strokeWidth="2.5" />
                <line x1="19" y1="20" x2="36" y2="17" stroke="#8b5cf6" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
                <line x1="19" y1="20" x2="25" y2="43" stroke="#a78bfa" strokeWidth="2.8" strokeLinecap="round" opacity="0.7" />
                <line x1="36" y1="17" x2="46" y2="39" stroke="#8b5cf6" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
                <line x1="25" y1="43" x2="46" y2="39" stroke="#a78bfa" strokeWidth="2.8" strokeLinecap="round" opacity="0.75" />
                <circle cx="19" cy="20" r="5.5" fill="#e4e4e7" />
                <circle cx="36" cy="17" r="6.5" fill="#8b5cf6" />
                <circle cx="25" cy="43" r="5" fill="#a78bfa" />
                <circle cx="46" cy="39" r="5.5" fill="#e4e4e7" />
              </svg>
              <select
                value={activeSpaceId}
                onChange={(e) => handleSwitchSpace(e.target.value)}
                aria-label="Выбор пространства"
                className="bg-transparent text-xs font-medium text-zinc-100 outline-none truncate flex-1 min-w-0 pr-1"
              >
                {(activeSpace?.archived ? [activeSpace, ...activeSpaces] : activeSpaces).map((sp) => (
                  <option key={sp.id} value={sp.id} className="bg-[#16161a] text-zinc-100">
                    {sp.archived ? `[Архив] ${sp.name}` : sp.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
              {activeSpace?.enableTimeline && (
                <button
                  type="button"
                  onClick={() => setView('timeline')}
                  aria-label="Таймлайн"
                  className={`h-9 px-2.5 rounded-full border shadow-lg flex items-center gap-1 text-[11px] font-medium border-amber-500/45 bg-amber-500/15 text-amber-200`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Таймлайн</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="Поиск"
                className={`w-9 h-9 rounded-full border shadow-lg flex items-center justify-center text-zinc-300 ${surface}`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowMobileMenu(true)}
                aria-label="Меню"
                className={`h-9 px-2.5 rounded-full border shadow-lg flex items-center gap-1 text-xs font-medium text-zinc-200 ${surface}`}
              >
                <Menu className="w-4 h-4" />
                <span className="hidden xs:inline">Меню</span>
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className={`flex md:hidden absolute top-14 left-3 right-3 z-20 items-center gap-2 px-3 py-2 rounded-xl border shadow-xl ${surface}`}>
              <Search className="w-4 h-4 text-zinc-500 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по заголовку или тексту..."
                className="bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none flex-1 min-w-0 select-text"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                className="p-1 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ДЕСКТОПНЫЙ ВЕРХНИЙ БАР (>= 768px) — строго в одну линию */}
          <div className="hidden md:flex absolute top-3 left-3 right-3 z-20 flex-nowrap items-center justify-between gap-1.5 pointer-events-none min-w-0">
            {/* Левая группа: Бренд + Пространства + Таймлайн + Повторение + Статистика */}
            <div className="flex items-center gap-1.5 flex-nowrap pointer-events-auto min-w-0 overflow-hidden">
              <div
                className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-semibold tracking-tight text-zinc-100 select-none shrink-0 ${surface}`}
              >
                <svg
                  viewBox="0 0 64 64"
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="60" height="60" rx="14" fill="#111113" stroke="#27272a" strokeWidth="2.5" />
                  <line x1="19" y1="20" x2="36" y2="17" stroke="#8b5cf6" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
                  <line x1="19" y1="20" x2="25" y2="43" stroke="#a78bfa" strokeWidth="2.8" strokeLinecap="round" opacity="0.7" />
                  <line x1="36" y1="17" x2="46" y2="39" stroke="#8b5cf6" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
                  <line x1="25" y1="43" x2="46" y2="39" stroke="#a78bfa" strokeWidth="2.8" strokeLinecap="round" opacity="0.75" />
                  <circle cx="19" cy="20" r="5.5" fill="#e4e4e7" />
                  <circle cx="36" cy="17" r="6.5" fill="#8b5cf6" />
                  <circle cx="25" cy="43" r="5" fill="#a78bfa" />
                  <circle cx="46" cy="39" r="5.5" fill="#e4e4e7" />
                </svg>
                <span>Database of My Brain</span>
              </div>
              <div
                className={`flex items-center gap-0.5 p-1 rounded-full border shadow-lg max-w-full overflow-x-auto ${surface}`}
              >
                {(activeSpace?.archived ? [activeSpace, ...activeSpaces] : activeSpaces).map((sp) => {
                  const active = sp.id === activeSpaceId;
                  const spDue = totalDueBySpace.get(sp.id) || 0;
                  return (
                    <div key={sp.id} className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSwitchSpace(sp.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                          active
                            ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: sp.color }}
                        />
                        <span>{sp.name}</span>
                        {spDue > 0 && (
                          <span className="text-[10px] font-mono text-amber-400">
                            {spDue}
                          </span>
                        )}
                      </button>
                      {active && (
                        <button
                          type="button"
                          onClick={() => {
                            setSpaceForm({ name: sp.name, color: sp.color, enableTimeline: Boolean(sp.enableTimeline) });
                            setShowSpaceModal({
                              mode: 'rename',
                              spaceId: sp.id,
                              name: sp.name,
                              color: sp.color,
                            });
                          }}
                          title="Настроить пространство"
                          className="p-1 text-zinc-500 hover:text-zinc-200"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSpaceForm({
                      name: '',
                      color: NODE_COLORS[db.spaces.length % NODE_COLORS.length].id,
                      enableTimeline: false,
                    });
                    setShowSpaceModal({ mode: 'create' });
                  }}
                  title="Новое пространство"
                  className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
                {archivedSpaces.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowArchiveModal(true)}
                    title="Архив пространств"
                    className="flex items-center gap-1 px-2 py-1 ml-0.5 rounded-full text-[11px] font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 shrink-0"
                  >
                    <Archive className="w-3 h-3" />
                    <span>{archivedSpaces.length}</span>
                  </button>
                )}
              </div>

              {activeSpace?.enableTimeline && (
                <div className={`flex items-center p-0.5 rounded-full border shadow-lg ${surface}`}>
                  <button
                    type="button"
                    onClick={() => setView('graph')}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      view === 'graph'
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Граф
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('timeline')}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      view === 'timeline'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Таймлайн
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setReviewScopeNodeId(null);
                  setReviewSpaceScope('active');
                  setReviewAllMode(false);
                  setIsFlipped(false);
                  setInspectorOpen(false);
                  setView('review');
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-medium shrink-0 ${surface} text-zinc-200 hover:border-zinc-600`}
              >
                <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden lg:inline">Повторение</span>
                {totalDueActiveSpace > 0 && (
                  <span className="text-[10px] font-mono text-amber-400">
                    {totalDueActiveSpace}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectorOpen(false);
                  setView('stats');
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-medium shrink-0 ${surface} text-zinc-200 hover:border-zinc-600`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden lg:inline">Статистика</span>
              </button>
            </div>

            {/* Правая группа: Поиск, +Узел, Зона и компактное меню «Ещё» (строго в одну линию) */}
            <div className="flex items-center gap-1 flex-nowrap shrink-0 pointer-events-auto relative">
              {searchOpen || searchQuery ? (
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-lg w-36 xl:w-44 shrink-0 ${surface}`}
                >
                  <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Поиск..."
                    className="bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none flex-1 min-w-0 select-text"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="text-zinc-500 hover:text-zinc-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  title="Поиск заметок"
                  className={`p-2 rounded-full border shadow-lg text-zinc-400 hover:text-zinc-100 shrink-0 ${surface}`}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAddNodeModal(true)}
                title="Создать новый узел"
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-medium text-zinc-200 hover:border-zinc-600 shrink-0 ${surface}`}
              >
                <Plus className="w-3.5 h-3.5 text-violet-400" />
                <span className="hidden xl:inline">Узел</span>
              </button>

              <button
                type="button"
                onClick={() => handleCreateZone(false)}
                title="Создать рамку-зону с собственной заметкой"
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-medium text-zinc-200 hover:border-zinc-600 shrink-0 ${surface}`}
              >
                <Frame className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden xl:inline">Зона</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAiModalKind('notes');
                  setAiIncludeDates(Boolean(activeSpace?.enableTimeline));
                  setAiRawText('');
                  setPromptCopied(false);
                  setShowAIImportModal(true);
                }}
                title="Импорт заметок через ИИ"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-violet-500/45 bg-violet-600/15 hover:bg-violet-600/25 shadow-lg text-xs font-medium text-violet-200 shrink-0 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">Импорт ИИ</span>
              </button>

              <button
                type="button"
                onClick={() => setDesktopMoreOpen((v) => !v)}
                title={
                  hasUnsyncedChanges || sbPending
                    ? 'Ещё (есть несохранённые правки)'
                    : sbStatus === 'error'
                    ? 'Ещё (ошибка синхронизации)'
                    : 'Ещё: Импорт, ИИ, Синхронизация, Тема, JSON'
                }
                className={`relative flex items-center gap-1 px-2.5 py-1.5 rounded-full border shadow-lg text-xs font-medium transition-colors shrink-0 ${
                  desktopMoreOpen
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-100'
                    : hasUnsyncedChanges || sbPending
                    ? 'border-amber-500/40 bg-amber-500/12 text-amber-200'
                    : sbStatus === 'error'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    : `text-zinc-200 hover:border-zinc-600 ${surface}`
                }`}
              >
                <MoreVertical className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Ещё</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    sbStatus === 'syncing' || sbPending || hasUnsyncedChanges
                      ? 'bg-amber-400 animate-pulse'
                      : sbStatus === 'error'
                      ? 'bg-rose-400'
                      : sbStatus === 'synced'
                      ? 'bg-emerald-400'
                      : 'bg-zinc-600'
                  }`}
                />
              </button>

              {desktopMoreOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setDesktopMoreOpen(false)}
                  />
                  <div
                    className={`domb-anim-modal absolute right-0 top-11 z-40 w-64 rounded-2xl border shadow-2xl p-1.5 space-y-0.5 text-xs ${surface}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDesktopMoreOpen(false);
                        setShowSyncModal(true);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-zinc-200 text-left"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Cloud
                          className={`w-3.5 h-3.5 shrink-0 ${
                            hasUnsyncedChanges || sbPending
                              ? 'text-amber-300'
                              : sbStatus === 'error'
                              ? 'text-rose-300'
                              : sbStatus === 'synced'
                              ? 'text-emerald-400'
                              : 'text-zinc-400'
                          }`}
                        />
                        <span className="truncate">Синхронизация и ИИ</span>
                      </span>
                      <span
                        className={`text-[10px] shrink-0 ${
                          hasUnsyncedChanges || sbPending
                            ? 'text-amber-300'
                            : sbStatus === 'error'
                            ? 'text-rose-300'
                            : sbStatus === 'synced'
                            ? 'text-emerald-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        {hasUnsyncedChanges || sbPending
                          ? 'Не сохр.'
                          : sbStatus === 'syncing'
                          ? '…'
                          : sbStatus === 'error'
                          ? 'Ошибка'
                          : sbStatus === 'synced'
                          ? 'ОК'
                          : 'Выкл'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={aiActionBusy === 'edges'}
                      onClick={() => {
                        setDesktopMoreOpen(false);
                        void handleSuggestEdgesAI();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-violet-500/15 text-violet-200 disabled:opacity-50 text-left"
                    >
                      <GitBranch className="w-3.5 h-3.5 shrink-0 text-violet-400" />
                      <span>Предложить связи (ИИ)</span>
                    </button>

                    <div className="my-1 border-t border-zinc-800/80" />

                    <button
                      type="button"
                      onClick={() => {
                        setDesktopMoreOpen(false);
                        handleExportJSON();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-zinc-200 text-left"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                      <span>Экспорт JSON</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDesktopMoreOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-zinc-200 text-left"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                      <span>Импорт JSON</span>
                    </button>

                    {archivedSpaces.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopMoreOpen(false);
                          setShowArchiveModal(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-zinc-200 text-left"
                      >
                        <span className="flex items-center gap-2">
                          <Archive className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                          <span>Архив пространств</span>
                        </span>
                        <span className="text-[10px] text-zinc-400">{archivedSpaces.length}</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-zinc-800/80" />

                    <div className="px-2 py-1.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-zinc-500 uppercase tracking-wider px-0.5">
                        <span>Тема</span>
                        <span className="normal-case text-zinc-400">{themeLabel}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {THEME_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setTheme(opt.id)}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] transition-colors ${
                              themeMode === opt.id
                                ? 'border-violet-500/60 bg-violet-500/15 text-violet-100 font-medium'
                                : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-zinc-500/60 shrink-0"
                              style={{ backgroundColor: opt.swatch }}
                            />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDesktopMoreOpen(false);
                        void handleForceRefreshPWA();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-zinc-300 text-left"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                      <span>Обновить кэш</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* КОМПАКТНАЯ ПАНЕЛЬ ФИЛЬТРАЦИИ ПО ТЕГАМ (только если есть теги в пространстве) */}
          {spaceAllTags.length > 0 && (
            <div className="hidden md:flex fixed top-14 left-3 z-20 max-w-[calc(100vw-24px)] flex-wrap items-center gap-1.5 pointer-events-auto">
              <div
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full border shadow-lg text-[11px] flex-wrap ${surface}`}
              >
                <span className="text-zinc-500 font-medium mr-0.5"># Фильтр:</span>
                {spaceAllTags.map((t) => {
                  const active = activeTagFilterSet.has(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => handleToggleTagFilter(t.key)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100'
                      }`}
                    >
                      #{t.label}
                      <span className="ml-1 text-[10px] opacity-65">{t.count}</span>
                    </button>
                  );
                })}
                {activeTagFilters.length >= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setTagFilterMode((m) => (m === 'or' ? 'and' : 'or'))
                    }
                    className="ml-0.5 px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-violet-300 hover:border-violet-500"
                    title="Режим сочетания выбранных тегов"
                  >
                    {tagFilterMode === 'or' ? 'ИЛИ' : 'И'}
                  </button>
                )}
                {activeTagFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTagFilters([])}
                    className="ml-0.5 px-2 py-0.5 rounded-full text-[10px] text-rose-300 hover:bg-rose-500/15"
                  >
                    Сбросить
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ГРУППОВАЯ ПАНЕЛЬ (появляется, когда выбрано 1+ узлов) */}
          {selectedNodeIds.length >= 1 && (
            <div
              className={`fixed bottom-14 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-2 max-w-[calc(100vw-20px)] px-3 py-2 rounded-2xl sm:rounded-full border shadow-2xl ${surface}`}
            >
              <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
                Выбрано: {selectedNodeIds.length}
              </span>
              <div className="hidden sm:block w-px h-4 bg-zinc-700" />
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {NODE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={`Цвет: ${c.label}`}
                    onClick={() => handleGroupRecolor(c.id)}
                    className="w-4 h-4 sm:w-3.5 sm:h-3.5 rounded-full hover:scale-125 active:scale-110 transition-transform shrink-0 ring-1 ring-black/15"
                    style={{ backgroundColor: c.id }}
                  />
                ))}
              </div>
              <div className="w-px h-4 bg-zinc-700" />
              <button
                type="button"
                onClick={() => handleCreateZone(true)}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-200 whitespace-nowrap"
                title="Объединить выбранные узлы в рамку-зону"
              >
                <Frame className="w-3 h-3" />
                <span>В зону</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfirmModal({
                    type: 'delete_nodes',
                    nodeIds: selectedNodeIds,
                    label: `${selectedNodeIds.length} узл.`,
                  })
                }
                className="p-1 text-rose-400 hover:text-rose-300"
                title="Удалить выбранные"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedNodeIds([])}
                className="p-1 text-zinc-500 hover:text-zinc-200"
                title="Снять выделение"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* НИЖНЯЯ МОБИЛЬНАЯ НАВИГАЦИЯ (< 768px) */}
          <div className={`flex md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800/80 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] items-center justify-around transition-colors duration-200 ${themeHeaderBgClass}`}>
            <button
              type="button"
              onClick={() => setToolMode((m) => (m === 'select' ? 'pan' : 'select'))}
              className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium ${
                toolMode === 'pan' ? 'text-violet-300 bg-violet-500/10' : 'text-zinc-300'
              }`}
            >
              {toolMode === 'pan' ? <Hand className="w-4 h-4" /> : <MousePointer2 className="w-4 h-4" />}
              <span>{toolMode === 'pan' ? 'Рука' : 'Курсор'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddNodeModal(true)}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-violet-300"
            >
              <Plus className="w-5 h-5" />
              <span>Узел</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewScopeNodeId(null);
                setReviewSpaceScope('active');
                setReviewAllMode(false);
                setIsFlipped(false);
                setInspectorOpen(false);
                setView('review');
              }}
              className="min-h-[44px] flex-1 relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-300"
            >
              <BookOpen className="w-4 h-4" />
              <span>Повтор</span>
              {totalDueActiveSpace > 0 && (
                <span className="absolute top-1 right-4 min-w-[16px] h-4 px-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[9px] font-mono flex items-center justify-center">
                  {totalDueActiveSpace}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setInspectorOpen(false);
                setView('stats');
              }}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-300"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Статистика</span>
            </button>
          </div>

          {/* НИЖНЯЯ ЛЕВАЯ ПАНЕЛЬ (ДЕСКТОП >= 768px): Курсор/Рука + Зум + Фокус */}
          <div className="hidden md:flex absolute bottom-3 left-3 z-20 items-center gap-2 flex-wrap">
            {/* Переключатель Курсор (выделение рамкой) / Рука (перемещение холста) */}
            <div
              className={`flex items-center p-0.5 rounded-full border shadow-lg ${surface}`}
            >
              <button
                type="button"
                onClick={() => setToolMode('select')}
                title="Курсор: рамка выделения и перетаскивание узлов"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                  toolMode === 'select'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <MousePointer2 className="w-3 h-3" />
                <span className="hidden sm:inline">Курсор</span>
              </button>
              <button
                type="button"
                onClick={() => setToolMode('pan')}
                title="Рука: перемещение холста (или зажмите Пробел)"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                  toolMode === 'pan'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Hand className="w-3 h-3" />
                <span className="hidden sm:inline">Рука</span>
              </button>
            </div>

            <div
              className={`flex items-center gap-0.5 p-1 rounded-full border shadow-lg ${surface}`}
            >
              <button
                type="button"
                onClick={() =>
                  setViewport((p) => ({ ...p, zoom: Math.max(0.2, p.zoom - 0.15) }))
                }
                className="p-1 rounded-full text-zinc-400 hover:text-zinc-100"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono w-9 text-center text-zinc-400">
                {Math.round(viewport.zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setViewport((p) => ({ ...p, zoom: Math.min(2.8, p.zoom + 0.15) }))
                }
                className="p-1 rounded-full text-zinc-400 hover:text-zinc-100"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitView}
                title="Вписать граф"
                className="p-1 rounded-full text-zinc-400 hover:text-zinc-100"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              className={`flex items-center p-0.5 rounded-full border shadow-lg ${surface}`}
            >
              {([0, 1, 2] as const).map((depth) => {
                const disabled = depth > 0 && !focusAnchorId;
                const active = focusDepth === depth;
                return (
                  <button
                    key={depth}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setFocusDepth(depth);
                      setTimeout(handleFitView, 30);
                    }}
                    className={`px-2 py-1 rounded-full text-[10px] font-medium ${
                      active
                        ? 'bg-zinc-800 text-zinc-100'
                        : disabled
                        ? 'opacity-30 cursor-not-allowed text-zinc-500'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {depth === 0 ? 'Все' : `${depth} шаг${depth === 2 ? 'а' : ''}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ненавязчивая подсказка */}
          <div className="hidden lg:flex absolute bottom-3 right-3 z-10 pointer-events-none">
            <span className="text-[10px] text-zinc-600 bg-[#111113]/80 px-2.5 py-1 rounded-full border border-zinc-800/60">
              Пробел + drag — панорама · Shift + drag или «+» — связь
            </span>
          </div>

        </div>
      ) : view === 'timeline' ? (
        /* ==================================================================
           ЭКРАН ТАЙМЛАЙНА (опциональный, включается на уровне Пространства)
           ================================================================== */
        <div
          className={`flex-1 min-h-0 flex flex-col overflow-hidden transition-colors duration-200 ${themeBgClass}`}
        >
          {/* Верхняя панель таймлайна */}
          <div className={`shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-zinc-800/80 backdrop-blur-md flex-wrap transition-all duration-200 ${themeHeaderBgClass} ${mobileHeaderHidden ? 'max-md:-translate-y-full max-md:opacity-0 max-md:pointer-events-none max-md:h-0 max-md:py-0 max-md:overflow-hidden max-md:border-0' : 'translate-y-0 opacity-100'}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`flex items-center p-0.5 rounded-full border ${surface}`}>
                <button
                  type="button"
                  onClick={() => setView('graph')}
                  className="px-2.5 py-1 rounded-full text-xs font-medium text-zinc-400 hover:text-zinc-200"
                >
                  Граф
                </button>
                <button
                  type="button"
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-200"
                >
                  Таймлайн
                </button>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeSpace?.color || DEFAULT_ACCENT }}
                />
                {activeSpace?.name}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs ${surface}`}>
                <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск..."
                  className="bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none w-24 sm:w-40 select-text"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-zinc-500 hover:text-zinc-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  handleCreateZone(false);
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium text-emerald-200 border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20`}
                title="Новая зона"
              >
                <Frame className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Зона</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddNodeModal(true)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium text-zinc-200 hover:border-zinc-600 ${surface}`}
                title="Новый узел"
              >
                <Plus className="w-3.5 h-3.5 text-violet-400" />
                <span className="hidden sm:inline">Узел</span>
              </button>
            </div>
          </div>

          {/* Фильтр по тегам + пиллы зон */}
          {(spaceAllTags.length > 0 || spaceZones.length > 0) && (
            <div className="shrink-0 flex items-center gap-2 px-3 sm:px-5 py-2 border-b border-zinc-800/50 overflow-x-auto">
              {spaceAllTags.map((t) => {
                const active = activeTagFilterSet.has(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleToggleTagFilter(t.key)}
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-violet-600 text-white'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    #{t.label}
                  </button>
                );
              })}
              {activeTagFilters.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setTagFilterMode((m) => (m === 'or' ? 'and' : 'or'))}
                  className="shrink-0 px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-violet-300"
                >
                  {tagFilterMode === 'or' ? 'ИЛИ' : 'И'}
                </button>
              )}
              {activeTagFilters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTagFilters([])}
                  className="shrink-0 px-2 py-0.5 rounded-full text-[10px] text-rose-300 hover:bg-rose-500/15"
                >
                  Сбросить
                </button>
              )}
              {spaceZones.length > 0 && (
                <>
                  {spaceAllTags.length > 0 && <div className="w-px h-4 bg-zinc-800 shrink-0" />}
                  {spaceZones.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => {
                        setInspectorNodeId(null);
                        setInspectorZoneId(z.id);
                        setIsEditingNotes(false);
                        setInspectorTab('notes');
                        setInspectorOpen(true);
                        setNavHistory([]);
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] text-zinc-300 hover:text-zinc-100"
                      style={{
                        borderColor: `${z.color}55`,
                        backgroundColor: `${z.color}12`,
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: z.color }}
                      />
                      <span>{z.title}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Контент таймлайна */}
          {(() => {
            const q = searchQuery.trim().toLowerCase();
            const filtered = visibleNodes.filter((n) => {
              if (!q) return true;
              return (
                n.title.toLowerCase().includes(q) ||
                n.content.toLowerCase().includes(q)
              );
            });
            const dated: Array<{
              node: KnowledgeNode;
              tl: ResolvedTimeline;
              due: number;
            }> = [];
            const undated: Array<{ node: KnowledgeNode; due: number }> = [];
            filtered.forEach((node) => {
              const due = dueCountByNode.get(node.id) || 0;
              const tl = resolveEntityTimeline(node.title, node.dateStart, node.dateEnd, node.timelineDate);
              if (tl) dated.push({ node, tl, due });
              else undated.push({ node, due });
            });
            dated.sort(
              (a, b) =>
                a.tl.start.sortKey - b.tl.start.sortKey ||
                a.node.title.localeCompare(b.node.title, 'ru')
            );

            // Zones with dateStart–dateEnd render as soft translucent vertical era bands
            const datedZones = (spaceZones || [])
              .map((z) => ({
                zone: z,
                tl: resolveEntityTimeline(z.title, z.dateStart, z.dateEnd, z.timelineDate),
              }))
              .filter((x): x is { zone: CanvasZone; tl: ResolvedTimeline } => Boolean(x.tl && x.tl.isPeriod && x.tl.end));

            const periods = dated.filter((d) => d.tl.isPeriod && d.tl.end);
            const points = dated.filter((d) => !d.tl.isPeriod || !d.tl.end);

            // Compute proportional year bounds across periods, points, and era bands
            let minYear = Infinity;
            let maxYear = -Infinity;
            dated.forEach((d) => {
              minYear = Math.min(minYear, Math.floor(d.tl.start.decimalYear));
              maxYear = Math.max(maxYear, Math.ceil((d.tl.end || d.tl.start).decimalYear));
            });
            datedZones.forEach((dz) => {
              minYear = Math.min(minYear, Math.floor(dz.tl.start.decimalYear));
              maxYear = Math.max(maxYear, Math.ceil(dz.tl.end!.decimalYear));
            });
            if (!isFinite(minYear) || !isFinite(maxYear)) {
              minYear = 1770;
              maxYear = 1790;
            }
            const rawSpan = Math.max(1, maxYear - minYear);
            const padYears = Math.max(1, Math.round(rawSpan * 0.06));
            const axisMin = minYear - padYears;
            const axisMax = maxYear + padYears;
            const axisSpan = Math.max(1, axisMax - axisMin);

            const pxPerYear =
              axisSpan <= 20 ? 58 : axisSpan <= 50 ? 32 : axisSpan <= 120 ? 18 : Math.max(8, 1800 / axisSpan);
            const canvasWidth = Math.max(860, Math.round(axisSpan * pxPerYear) + 120);
            const padLeft = 60;
            const yearToX = (decYear: number) => padLeft + ((decYear - axisMin) / axisSpan) * (canvasWidth - padLeft * 2);

            const tickStep =
              axisSpan <= 12 ? 1 : axisSpan <= 30 ? 2 : axisSpan <= 60 ? 5 : axisSpan <= 150 ? 10 : axisSpan <= 400 ? 25 : 50;
            const ticks: number[] = [];
            const firstTick = Math.ceil(axisMin / tickStep) * tickStep;
            for (let y = firstTick; y <= axisMax; y += tickStep) ticks.push(y);

            // Pack zone era-band header pills into their own dedicated non-overlapping rows BELOW the axis ticks
            const zoneLabelLaneEnds: number[] = [];
            const packedZones = datedZones.map((dz) => {
              const x1 = yearToX(dz.tl.start.decimalYear);
              const x2 = yearToX(dz.tl.end!.decimalYear);
              const bandWidth = Math.max(40, x2 - x1);
              const labelText = `${dz.zone.title} · ${dz.tl.label}`;
              const pillWidth = Math.min(Math.max(180, bandWidth), Math.max(160, labelText.length * 6.5 + 34));
              let row = zoneLabelLaneEnds.findIndex((endX) => x1 >= endX + 10);
              if (row === -1) {
                row = zoneLabelLaneEnds.length;
                zoneLabelLaneEnds.push(x1 + pillWidth);
              } else {
                zoneLabelLaneEnds[row] = x1 + pillWidth;
              }
              return { ...dz, x1, bandWidth, pillWidth, row };
            });

            // Pack periods using EFFECTIVE visual width (bar OR bar + external label for narrow bars)
            let maxRightEdge = canvasWidth;
            const periodLaneEnds: number[] = [];
            const packedPeriods = periods.map((item) => {
              const x1 = yearToX(item.tl.start.decimalYear);
              const x2 = yearToX(item.tl.end!.decimalYear);
              const barWidth = Math.max(24, x2 - x1);
              const badgeWidth = item.due > 0 ? 32 : 0;
              const dateWidth = item.tl.label.length * 6.4;
              const titleWidth = item.node.title.length * 6.9;
              const neededInside = titleWidth + dateWidth + badgeWidth + 46;
              const fitsInside = barWidth >= neededInside;
              const externalLabelWidth = fitsInside ? 0 : Math.min(320, titleWidth + dateWidth + badgeWidth + 28);
              const effectiveWidth = fitsInside ? barWidth : barWidth + 10 + externalLabelWidth;

              let lane = periodLaneEnds.findIndex((endX) => x1 >= endX + 16);
              if (lane === -1) {
                lane = periodLaneEnds.length;
                periodLaneEnds.push(x1 + effectiveWidth);
              } else {
                periodLaneEnds[lane] = x1 + effectiveWidth;
              }
              maxRightEdge = Math.max(maxRightEdge, x1 + effectiveWidth + 32);
              return { ...item, x1, barWidth, fitsInside, externalLabelWidth, lane };
            });

            // Pack point events cleanly using accurate dot + card width
            const pointLaneEnds: number[] = [];
            const packedPoints = points.map((item) => {
              const cx = yearToX(item.tl.start.decimalYear);
              const badgeWidth = item.due > 0 ? 28 : 0;
              const dateWidth = item.tl.label.length * 6.5 + badgeWidth;
              const titleWidth = item.node.title.length * 6.8;
              const cardWidth = Math.min(240, Math.max(128, Math.max(dateWidth, titleWidth) + 28));
              const totalWidth = 18 + cardWidth;
              let lane = pointLaneEnds.findIndex((endX) => cx - 8 >= endX + 14);
              if (lane === -1) {
                lane = pointLaneEnds.length;
                pointLaneEnds.push(cx + totalWidth);
              } else {
                pointLaneEnds[lane] = cx + totalWidth;
              }
              maxRightEdge = Math.max(maxRightEdge, cx + totalWidth + 32);
              return { ...item, cx, cardWidth, lane };
            });

            const finalCanvasWidth = Math.max(canvasWidth, Math.ceil(maxRightEdge));
            const axisTop = 44;
            const zoneStripRowHeight = 32;
            const zoneStripHeight = packedZones.length > 0 ? zoneLabelLaneEnds.length * zoneStripRowHeight + 12 : 0;
            const periodsTop = axisTop + 12 + zoneStripHeight;
            const periodLaneHeight = 46;
            const periodsBlockHeight = packedPeriods.length > 0 ? Math.max(1, periodLaneEnds.length) * periodLaneHeight + 18 : 0;
            const pointsTop = periodsTop + (periodsBlockHeight > 0 ? periodsBlockHeight + 10 : 0);
            const pointLaneHeight = 56;
            const pointsBlockHeight = packedPoints.length > 0 ? Math.max(1, pointLaneEnds.length) * pointLaneHeight + 22 : 0;

            const openItem = (nodeId: string) => {
              setInspectorZoneId(null);
              setInspectorNodeId(nodeId);
              setSelectedNodeIds([nodeId]);
              setIsEditingNotes(false);
              setInspectorTab('notes');
              setInspectorOpen(true);
              setNavHistory([]);
            };

            const openZoneItem = (zoneId: string) => {
              setSelectedNodeIds([]);
              setInspectorNodeId(null);
              setInspectorZoneId(zoneId);
              setIsEditingNotes(false);
              setInspectorTab('notes');
              setInspectorOpen(true);
              setNavHistory([]);
            };

            return (
              <div
                className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12"
                style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                onScroll={(e) => handleMobileScroll(e.currentTarget.scrollTop)}
              >
                {dated.length === 0 && datedZones.length === 0 ? (
                  <div className="max-w-md mx-auto mt-16 px-4 text-center space-y-2">
                    <Clock className="w-8 h-8 text-zinc-600 mx-auto" />
                    <div className="text-sm font-medium text-zinc-300">
                      Нет заметок с распознанной датой
                    </div>
                    <p className="text-xs text-zinc-500">
                      Укажите «Дата начала» (и при необходимости «Дата конца») внутри заметки или добавьте год в заголовок.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* ДЕСКТОП: пропорциональная Gantt-ось (периоды + точки + полосы зон) */}
                    <div className="hidden md:block overflow-x-auto px-6 py-8">
                      <div
                        className="relative rounded-2xl border border-zinc-800/70 bg-[#141418]/70 overflow-hidden"
                        style={{
                          width: `${finalCanvasWidth}px`,
                          minHeight: `${pointsTop + pointsBlockHeight + 48}px`,
                        }}
                      >
                        {/* Вертикальные полупрозрачные полосы эпох (фон без текста по центру) */}
                        {packedZones.map(({ zone, tl, x1, bandWidth }) => {
                          const zColor = zone.color || '#8b5cf6';
                          return (
                            <button
                              key={`band-${zone.id}`}
                              type="button"
                              onClick={() => openZoneItem(zone.id)}
                              className="absolute top-0 bottom-0 transition-opacity hover:opacity-100 opacity-85"
                              style={{
                                left: `${x1}px`,
                                width: `${bandWidth}px`,
                                backgroundColor: `${zColor}12`,
                                borderLeft: `1px dashed ${zColor}44`,
                                borderRight: `1px dashed ${zColor}44`,
                              }}
                              title={`${zone.title} (${tl.label})`}
                              aria-label={`${zone.title} (${tl.label})`}
                            />
                          );
                        })}

                        {/* Вертикальная сетка и метки годов */}
                        <div
                          className="absolute left-0 right-0 h-[1px] bg-zinc-700/80 pointer-events-none"
                          style={{ top: `${axisTop}px` }}
                        />
                        {ticks.map((year) => {
                          const x = yearToX(year);
                          return (
                            <div
                              key={year}
                              className="absolute bottom-0 pointer-events-none"
                              style={{ left: `${x}px`, top: `${axisTop - 22}px` }}
                            >
                              <div className="absolute -translate-x-1/2 top-0 text-[10px] font-mono text-zinc-400">
                                {year}
                              </div>
                              <div
                                className="absolute top-[18px] w-[1px] h-2 bg-zinc-600/80"
                                style={{ left: 0 }}
                              />
                              <div
                                className="absolute top-[22px] bottom-0 w-[1px] bg-zinc-800/45"
                                style={{ left: 0 }}
                              />
                            </div>
                          );
                        })}

                        {/* Отдельная верхняя полоса заголовков зон (никогда не пересекается с барами!) */}
                        {packedZones.length > 0 && (
                          <div
                            className="absolute left-0 right-0 pointer-events-none"
                            style={{
                              top: `${axisTop + 10}px`,
                              height: `${zoneStripHeight}px`,
                            }}
                          >
                            {packedZones.map(({ zone, tl, x1, pillWidth, row }) => {
                              const zColor = zone.color || '#8b5cf6';
                              return (
                                <button
                                  key={`label-${zone.id}`}
                                  type="button"
                                  onClick={() => openZoneItem(zone.id)}
                                  className="pointer-events-auto absolute h-6 px-2.5 rounded-md text-[10.5px] font-medium flex items-center gap-1.5 text-left transition-colors hover:brightness-125"
                                  style={{
                                    left: `${x1}px`,
                                    maxWidth: `${Math.max(pillWidth, 260)}px`,
                                    top: `${row * zoneStripRowHeight}px`,
                                    backgroundColor: `${zColor}26`,
                                    color: '#f4f4f5',
                                    border: `1px solid ${zColor}66`,
                                  }}
                                  title={`${zone.title} · ${tl.label}`}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: zColor }}
                                  />
                                  <span className="truncate">{zone.title}</span>
                                  <span className="text-[9.5px] font-mono text-zinc-300/85 shrink-0">
                                    {tl.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Дорожка периодов (duration bars + внешняя подпись для коротких периодов) */}
                        {packedPeriods.length > 0 && (
                          <div
                            className="absolute left-0 right-0 pointer-events-none"
                            style={{
                              top: `${periodsTop}px`,
                              height: `${periodsBlockHeight}px`,
                            }}
                          >
                            {packedPeriods.map(({ node, tl, due, x1, barWidth, fitsInside, lane }) => {
                              const barColor = node.color || DEFAULT_ACCENT;
                              if (fitsInside) {
                                return (
                                  <button
                                    key={node.id}
                                    type="button"
                                    onClick={() => openItem(node.id)}
                                    className="pointer-events-auto absolute h-9 rounded-lg px-2.5 flex items-center justify-between gap-2 text-left transition-transform hover:scale-[1.01] hover:z-20 shadow-md border"
                                    style={{
                                      left: `${x1}px`,
                                      width: `${barWidth}px`,
                                      top: `${6 + lane * periodLaneHeight}px`,
                                      backgroundColor: `${barColor}28`,
                                      borderColor: `${barColor}99`,
                                    }}
                                    title={`${node.title} · ${tl.label}${tl.durationLabel ? ` (${tl.durationLabel})` : ''}`}
                                  >
                                    <div className="min-w-0 flex items-center gap-1.5">
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: barColor }}
                                      />
                                      <span className="text-[11px] font-medium text-zinc-100 whitespace-nowrap">
                                        {node.title}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-[9.5px] font-mono text-zinc-300/90">
                                        {tl.label}
                                      </span>
                                      {due > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[9px] font-mono text-amber-300">
                                          {due}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              }

                              // Короткий период: чистый цветной бар точной длительности + подпись справа снаружи
                              return (
                                <button
                                  key={node.id}
                                  type="button"
                                  onClick={() => openItem(node.id)}
                                  className="pointer-events-auto absolute h-9 flex items-center gap-2.5 text-left group hover:z-20"
                                  style={{
                                    left: `${x1}px`,
                                    top: `${6 + lane * periodLaneHeight}px`,
                                  }}
                                  title={`${node.title} · ${tl.label}${tl.durationLabel ? ` (${tl.durationLabel})` : ''}`}
                                >
                                  <span
                                    className="h-7 rounded-md border shrink-0 transition-transform group-hover:scale-[1.03]"
                                    style={{
                                      width: `${barWidth}px`,
                                      backgroundColor: `${barColor}38`,
                                      borderColor: `${barColor}cc`,
                                    }}
                                  />
                                  <span className="flex items-center gap-1.5 whitespace-nowrap px-2 py-1 rounded-lg border border-zinc-800/80 group-hover:border-zinc-600 bg-[#18181d]/95">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: barColor }}
                                    />
                                    <span className="text-[11px] font-medium text-zinc-100">
                                      {node.title}
                                    </span>
                                    <span className="text-[9.5px] font-mono text-zinc-400">
                                      {tl.label}
                                    </span>
                                    {due > 0 && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[9px] font-mono text-amber-300">
                                        {due}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Дорожка точечных событий */}
                        {packedPoints.length > 0 && (
                          <div
                            className="absolute left-0 right-0 border-t border-zinc-800/60"
                            style={{
                              top: `${pointsTop}px`,
                              height: `${pointsBlockHeight + 24}px`,
                            }}
                          >
                            {packedPoints.map(({ node, tl, due, cx, cardWidth, lane }) => {
                              const dotColor = node.color || DEFAULT_ACCENT;
                              return (
                                <button
                                  key={node.id}
                                  type="button"
                                  onClick={() => openItem(node.id)}
                                  className="absolute flex items-center gap-2 text-left group hover:z-20"
                                  style={{
                                    left: `${cx}px`,
                                    top: `${16 + lane * pointLaneHeight}px`,
                                    transform: 'translateX(-6px)',
                                  }}
                                  title={`${node.title} · ${tl.label}`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border-2 border-[#141418] shrink-0 transition-transform group-hover:scale-125"
                                    style={{ backgroundColor: dotColor }}
                                  />
                                  <span
                                    className="px-2 py-1 rounded-lg border border-zinc-800/90 group-hover:border-zinc-600 bg-[#18181d]/95"
                                    style={{ maxWidth: `${cardWidth}px` }}
                                  >
                                    <span className="flex items-center gap-1.5">
                                      <span
                                        className="text-[10px] font-mono font-semibold"
                                        style={{ color: dotColor }}
                                      >
                                        {tl.label}
                                      </span>
                                      {due > 0 && (
                                        <span className="px-1 rounded-full bg-amber-500/15 text-[9px] font-mono text-amber-300">
                                          {due}
                                        </span>
                                      )}
                                    </span>
                                    <span className="block text-[11px] text-zinc-100 font-medium truncate">
                                      {node.title}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* МОБИЛЬНЫЙ: вертикальная лента со спан-барами периодов и точками событий */}
                    <div className="md:hidden px-4 py-5 space-y-3">
                      {datedZones.length > 0 && (
                        <div className="space-y-2 pb-1">
                          {datedZones.map(({ zone, tl }) => {
                            const zColor = zone.color || '#8b5cf6';
                            return (
                              <button
                                key={zone.id}
                                type="button"
                                onClick={() => openZoneItem(zone.id)}
                                className="w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2"
                                style={{
                                  backgroundColor: `${zColor}16`,
                                  borderColor: `${zColor}55`,
                                }}
                              >
                                <div className="min-w-0 flex items-center gap-2">
                                  <span
                                    className="w-1.5 h-6 rounded-full shrink-0"
                                    style={{ backgroundColor: zColor }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                                      Эпоха / Зона
                                    </div>
                                    <div className="text-xs font-medium text-zinc-100 truncate">
                                      {zone.title}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] font-mono text-zinc-300">{tl.label}</span>
                                  {tl.durationLabel && (
                                    <span className="px-1.5 py-0.5 rounded bg-zinc-900/70 border border-zinc-700/70 text-[9.5px] font-mono text-zinc-300">
                                      {tl.durationLabel}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="relative pl-6 space-y-3 border-l border-[#27272a]">
                        {dated.map(({ node, tl, due }) => {
                          const color = node.color || DEFAULT_ACCENT;
                          return (
                            <div key={node.id} className="relative">
                              {tl.isPeriod ? (
                                <span
                                  className="absolute -left-[27px] top-1 bottom-1 w-1.5 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                              ) : (
                                <span
                                  className="absolute -left-[29px] top-3.5 w-2.5 h-2.5 rounded-full border-2 border-[#111113]"
                                  style={{ backgroundColor: color }}
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => openItem(node.id)}
                                className="w-full text-left p-3.5 rounded-xl border border-zinc-800 bg-[#16161a] space-y-1.5 active:border-zinc-600"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="text-xs font-mono font-semibold"
                                      style={{ color }}
                                    >
                                      {tl.label}
                                    </span>
                                    {tl.isPeriod && tl.durationLabel && (
                                      <span
                                        className="px-1.5 py-0.5 rounded-md text-[10px] font-mono border"
                                        style={{
                                          backgroundColor: `${color}1f`,
                                          borderColor: `${color}55`,
                                          color: '#e4e4e7',
                                        }}
                                      >
                                        {tl.durationLabel}
                                      </span>
                                    )}
                                  </div>
                                  {due > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                                      {due}
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm font-medium text-zinc-100 leading-snug">
                                  {node.title}
                                </div>
                                {normalizeTags(node.tags).length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {normalizeTags(node.tags).map((tag) => (
                                      <span
                                        key={tag}
                                        className="px-1.5 py-0.5 rounded bg-violet-500/10 text-[10px] text-violet-300"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {/* Сворачиваемый блок «Без даты» */}
                {undated.length > 0 && (
                  <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-2 pb-6">
                    <button
                      type="button"
                      onClick={() => setShowUndatedTimeline((s) => !s)}
                      className="flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 py-1.5"
                    >
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          showUndatedTimeline ? 'rotate-90' : ''
                        }`}
                      />
                      <span>Без даты ({undated.length})</span>
                    </button>
                    {showUndatedTimeline && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
                        {undated.map(({ node, due }) => (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => openItem(node.id)}
                            className="text-left p-3 rounded-xl border border-zinc-800/80 bg-[#16161a]/70 hover:border-zinc-600 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: node.color || DEFAULT_ACCENT }}
                              />
                              {due > 0 && (
                                <span className="text-[10px] font-mono text-amber-300">
                                  {due}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-medium text-zinc-200 truncate">
                              {node.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* НИЖНЯЯ МОБИЛЬНАЯ НАВИГАЦИЯ (< 768px) */}
          <div className={`flex md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800/80 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] items-center justify-around transition-colors duration-200 ${themeHeaderBgClass}`}>
            <button
              type="button"
              onClick={() => setView('graph')}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-400"
            >
              <Network className="w-4 h-4" />
              <span>Граф</span>
            </button>
            <button
              type="button"
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-amber-300 bg-amber-500/10"
            >
              <Clock className="w-4 h-4" />
              <span>Таймлайн</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewScopeNodeId(null);
                setReviewSpaceScope('active');
                setReviewAllMode(false);
                setIsFlipped(false);
                setView('review');
              }}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-400"
            >
              <BookOpen className="w-4 h-4" />
              <span>Повтор</span>
            </button>
            <button
              type="button"
              onClick={() => setView('stats')}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-400"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Статистика</span>
            </button>
          </div>
        </div>
      ) : view === 'stats' ? (
        /* ==================================================================
           ЭКРАН СТАТИСТИКИ
           ================================================================== */
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-y-contain pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12 transition-colors duration-200 ${themeBgClass}`}
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
          onScroll={(e) => handleMobileScroll(e.currentTarget.scrollTop)}
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
            <div className={`flex items-center justify-between gap-3 sticky top-0 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 sm:py-0 backdrop-blur-md transition-all duration-200 ${themeHeaderBgClass} sm:bg-transparent ${mobileHeaderHidden ? 'max-md:-translate-y-full max-md:opacity-0 max-md:pointer-events-none' : 'translate-y-0 opacity-100'}`}>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('graph')}
                  className={`p-2 rounded-xl border text-zinc-300 hover:text-zinc-100 ${surface}`}
                  title="Вернуться к графу"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h1 className="text-base sm:text-lg font-semibold text-zinc-100">
                    Статистика
                  </h1>
                  <p className="text-[11px] text-zinc-500">
                    Database of My Brain · активность и слабые места
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReviewScopeNodeId(null);
                  setReviewSpaceScope('all');
                  setReviewAllMode(false);
                  setIsFlipped(false);
                  setView('review');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600/20 border border-violet-500/40 text-violet-200 hover:bg-violet-600/30 text-xs font-medium"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Повторить ({statsData.dueTotal})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className={`p-3.5 rounded-2xl border space-y-1 ${surface}`}>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Заметок</div>
                <div className="text-2xl font-semibold text-zinc-100 font-mono">{statsData.totalNodes}</div>
              </div>
              <div className={`p-3.5 rounded-2xl border space-y-1 ${surface}`}>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Карточек</div>
                <div className="text-2xl font-semibold text-zinc-100 font-mono">{statsData.totalCards}</div>
              </div>
              <div className={`p-3.5 rounded-2xl border space-y-1 ${surface}`}>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Сегодня</div>
                <div className="text-2xl font-semibold text-emerald-300 font-mono">{statsData.reviewedToday}</div>
              </div>
              <div className={`p-3.5 rounded-2xl border space-y-1 ${surface}`}>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-amber-400" /> Серия
                </div>
                <div className="text-2xl font-semibold text-amber-300 font-mono">
                  {statsData.streakDays} <span className="text-xs font-normal text-zinc-500">дн.</span>
                </div>
              </div>
              <div className={`p-3.5 rounded-2xl border space-y-1 col-span-2 sm:col-span-1 ${surface}`}>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">К повтору</div>
                <div className="text-2xl font-semibold text-violet-300 font-mono">{statsData.dueTotal}</div>
              </div>
            </div>

            <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surface}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Календарь активности (12 недель)
                </h2>
                <span className="text-[11px] text-zinc-500 font-mono">
                  Всего ответов: {db.review_logs.length}
                </span>
              </div>
              <div className="overflow-x-auto pb-1">
                <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
                  {statsData.heatmapDays.map((day) => {
                    const ratio = day.count / statsData.maxDayCount;
                    const bgClass =
                      day.count === 0
                        ? 'bg-zinc-900 border-zinc-800/80'
                        : ratio < 0.34
                        ? 'bg-violet-950/90 border-violet-800/60'
                        : ratio < 0.67
                        ? 'bg-violet-700/80 border-violet-500/60'
                        : 'bg-violet-400 border-violet-300';
                    return (
                      <div
                        key={day.key}
                        title={`${day.label}: ${day.count}`}
                        className={`w-3.5 h-3.5 rounded-[3px] border ${bgClass}`}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 text-[10px] text-zinc-500">
                <span>Меньше</span>
                <span className="w-2.5 h-2.5 rounded-[2px] bg-zinc-900 border border-zinc-800" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-violet-950 border border-violet-800/60" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-violet-700/80 border border-violet-500/60" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-violet-400 border border-violet-300" />
                <span>Больше</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surface}`}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Слабые места
                </h2>
                {statsData.weakNodes.length === 0 ? (
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Пока нет сложных заметок — отвечайте «Снова» в режиме повторения, чтобы увидеть здесь приоритетные темы.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {statsData.weakNodes.map((item) => (
                      <div
                        key={item.node.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${surfaceSubtle}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSpaceId(item.node.space_id);
                            setSelectedNodeIds([item.node.id]);
                            setInspectorZoneId(null);
                            setInspectorNodeId(item.node.id);
                            setInspectorTab('notes');
                            setIsEditingNotes(false);
                            setNavHistory([]);
                            setInspectorOpen(true);
                            setView('graph');
                          }}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="text-xs font-medium text-zinc-100 truncate">
                            {item.node.title}
                          </div>
                          <div className="text-[10px] text-zinc-500 flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: item.spaceColor }}
                              />
                              {item.spaceName}
                            </span>
                            {item.againCount > 0 && (
                              <span className="text-rose-400 font-mono">
                                Снова: {item.againCount}
                              </span>
                            )}
                            <span className="font-mono">
                              EF {item.avgEase.toFixed(2)}
                            </span>
                          </div>
                        </button>
                        {item.cardCount > 0 && (
                          <button
                            type="button"
                            onClick={() => startNodeReview(item.node.id, true)}
                            className="shrink-0 px-2.5 py-1 rounded-lg border border-zinc-700 hover:border-violet-500/50 text-[11px] text-zinc-200 hover:text-violet-200"
                          >
                            Учить
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surface}`}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  По пространствам
                </h2>
                <div className="space-y-3">
                  {statsData.spaceBreakdown.map((item) => {
                    const total = item.nodeCount + item.cardCount;
                    const pct = Math.max(4, Math.round((total / statsData.maxSpaceTotal) * 100));
                    return (
                      <div key={item.space.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 text-zinc-200 font-medium truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.space.color }}
                            />
                            <span className="truncate">{item.space.name}</span>
                          </span>
                          <span className="text-[11px] text-zinc-500 font-mono shrink-0">
                            {item.nodeCount} зам. · {item.cardCount} карт.
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${total === 0 ? 0 : pct}%`,
                              backgroundColor: item.space.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className={`flex md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800/80 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] items-center justify-around transition-colors duration-200 ${themeHeaderBgClass}`}>
            <button
              type="button"
              onClick={() => setView('graph')}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-400"
            >
              <Network className="w-4 h-4" />
              <span>Граф</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setView('graph');
                setShowAddNodeModal(true);
              }}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-violet-300"
            >
              <Plus className="w-5 h-5" />
              <span>Узел</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewScopeNodeId(null);
                setReviewSpaceScope('active');
                setReviewAllMode(false);
                setIsFlipped(false);
                setView('review');
              }}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-zinc-400"
            >
              <BookOpen className="w-4 h-4" />
              <span>Повтор</span>
            </button>
            <button
              type="button"
              onClick={() => setView('stats')}
              className="min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-violet-300 bg-violet-500/10"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Статистика</span>
            </button>
          </div>
        </div>
      ) : (
        /* ==================================================================
           РЕЖИМ ПОВТОРЕНИЯ (SM-2)
           ================================================================== */
        <div
          className={`flex-1 min-h-0 w-full flex flex-col items-center overflow-y-auto overscroll-y-contain px-4 pt-20 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12 select-text transition-colors duration-200 ${themeBgClass}`}
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
          onScroll={(e) => handleMobileScroll(e.currentTarget.scrollTop)}
        >
          <div className={`fixed top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none transition-all duration-200 ${mobileHeaderHidden ? 'max-md:-translate-y-full max-md:opacity-0' : 'translate-y-0 opacity-100'}`}>
            <div
              className={`pointer-events-auto flex items-center gap-1 p-1 rounded-full border shadow-lg ${surface}`}
            >
              <button
                type="button"
                onClick={() => setView('graph')}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-zinc-400 hover:text-zinc-100"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Граф</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-zinc-800 text-zinc-100 border border-zinc-700"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Повторение</span>
                <span
                  className={`text-[10px] font-mono ${
                    practiceMode === 'free' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {practiceMode === 'free'
                    ? freeQueueCards.length
                    : reviewSpaceScope === 'all'
                    ? totalDueAllSpaces
                    : totalDueActiveSpace}
                </span>
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {practiceMode === 'free' ? (
                <button
                  type="button"
                  onClick={handleShuffleFreeQueue}
                  disabled={freeQueueCards.length <= 1}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium disabled:opacity-35 ${surface} text-zinc-300 hover:text-zinc-100`}
                  title="Перемешать оставшиеся карточки"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Перемешать</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleUndoLastReview}
                    disabled={db.review_logs.length === 0}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium disabled:opacity-35 ${surface} text-zinc-300`}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Отменить</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReviewLogs((s) => !s)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${
                      showReviewLogs
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                        : `${surface} text-zinc-300`
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">История</span>
                    <span className="font-mono text-[10px] opacity-70">
                      {db.review_logs.length}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="w-full max-w-2xl space-y-5">
            {/* Переключатель режима: По расписанию (SM-2) / Свободно */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className={`inline-flex items-center p-1 rounded-full border ${surface}`}>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode('sm2');
                    setIsFlipped(false);
                    setShowNodePeek(false);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    practiceMode === 'sm2'
                      ? 'bg-violet-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  По расписанию (SM-2)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode('free');
                    setShowReviewLogs(false);
                    startFreeSession({ shuffle: false });
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    practiceMode === 'free'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Свободно
                </button>
              </div>
              {practiceMode === 'free' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-zinc-800 bg-zinc-900/70 text-[11px] text-zinc-400">
                  Без учёта SM-2 и статистики
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                {reviewScopeNodeId ? (
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${surface}`}
                    >
                      <Layers className="w-3 h-3 text-zinc-400" />
                      {nodeMap.get(reviewScopeNodeId)?.title || 'Узел'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewScopeNodeId(null);
                        setReviewAllMode(false);
                        setIsFlipped(false);
                        if (practiceMode === 'free') {
                          startFreeSession({ nodeId: null, shuffle: false });
                        }
                      }}
                      className="text-violet-400 hover:underline"
                    >
                      Сбросить узел
                    </button>
                  </>
                ) : (
                  <div
                    className={`flex items-center p-0.5 rounded-full border ${surface}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setReviewSpaceScope('active');
                        setIsFlipped(false);
                        if (practiceMode === 'free') {
                          startFreeSession({ spaceScope: 'active', shuffle: false });
                        }
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 ${
                        reviewSpaceScope === 'active'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: activeSpace?.color }}
                      />
                      {activeSpace?.name} (
                      {practiceMode === 'free'
                        ? totalCardsActiveSpace
                        : totalDueActiveSpace}
                      )
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewSpaceScope('all');
                        setIsFlipped(false);
                        if (practiceMode === 'free') {
                          startFreeSession({ spaceScope: 'all', shuffle: false });
                        }
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                        reviewSpaceScope === 'all'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Все пространства (
                      {practiceMode === 'free'
                        ? totalCardsAllSpaces
                        : totalDueAllSpaces}
                      )
                    </button>
                  </div>
                )}
              </div>
              {practiceMode === 'free' ? (
                <div className="flex items-center gap-2">
                  <span>
                    Освоено:{' '}
                    <strong className="text-zinc-200">
                      {freeMasteredIds.length} / {freeSessionTotal}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleShuffleFreeQueue}
                    disabled={freeQueueCards.length <= 1}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium disabled:opacity-35 ${surface} text-zinc-300 hover:text-zinc-100`}
                  >
                    <Shuffle className="w-3 h-3" />
                    Перемешать
                  </button>
                </div>
              ) : (
                <span>
                  В очереди:{' '}
                  <strong className="text-zinc-200">{reviewQueue.length}</strong> · За
                  сессию:{' '}
                  <strong className="text-zinc-200">{sessionReviewedCount}</strong>
                </span>
              )}
            </div>

            <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  practiceMode === 'free' ? 'bg-emerald-500' : 'bg-violet-500'
                }`}
                style={{
                  width: `${
                    practiceMode === 'free'
                      ? freeSessionTotal > 0
                        ? Math.round((freeMasteredIds.length / freeSessionTotal) * 100)
                        : 100
                      : sessionReviewedCount + reviewQueue.length > 0
                      ? Math.round(
                          (sessionReviewedCount /
                            (sessionReviewedCount + reviewQueue.length)) *
                            100
                        )
                      : 100
                  }%`,
                }}
              />
            </div>

            {(() => {
              const activeCard =
                practiceMode === 'free' ? currentFreeCard : currentReviewCard;
              const activeNode = activeCard
                ? nodeMap.get(activeCard.node_id) || null
                : null;

              if (practiceMode === 'free') {
                if (activeCard) {
                  return (
                    <div className="space-y-4">
                      <div
                        className={`rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
                      >
                        <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (activeNode) {
                                setActiveSpaceId(activeNode.space_id);
                                setSelectedNodeIds([activeNode.id]);
                                setInspectorZoneId(null);
                                setInspectorNodeId(activeNode.id);
                                setInspectorOpen(true);
                                setView('graph');
                              }
                            }}
                            className="text-xs font-medium text-zinc-300 hover:text-zinc-100 truncate flex items-center gap-1.5"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: activeNode?.color || DEFAULT_ACCENT,
                              }}
                            />
                            {activeNode?.title || 'Без узла'}
                            <ChevronRight className="w-3 h-3 opacity-50" />
                          </button>

                          <div className="flex items-center gap-2 text-[11px] text-zinc-500 shrink-0">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-medium">
                              Свободный режим
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowNodePeek((p) => !p)}
                              className={`px-2 py-0.5 rounded border font-sans ${
                                showNodePeek
                                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                                  : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              Заметка
                            </button>
                          </div>
                        </div>

                        {showNodePeek && activeNode && (
                          <div className="px-5 py-3 border-b border-zinc-800/80 bg-[#111113]/70">
                            <SimpleMarkdown content={activeNode.content} />
                          </div>
                        )}

                        <div className="px-6 py-10 text-center space-y-4">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500 mb-3">
                              Вопрос
                            </div>
                            <p className="text-lg sm:text-xl font-medium text-zinc-100 leading-relaxed">
                              {activeCard.front}
                            </p>
                          </div>

                          {activeNode?.sources && activeNode.sources.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {activeNode.sources.map((srcItem) => (
                                <a
                                  key={srcItem.id}
                                  href={srcItem.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-zinc-700/80 bg-zinc-900/80 hover:border-zinc-500 text-xs text-zinc-300"
                                >
                                  <SourceTypeIcon
                                    type={srcItem.type}
                                    className="w-3 h-3 text-violet-400 shrink-0"
                                  />
                                  <span>
                                    {srcItem.label || getDomainLabel(srcItem.url)} ↗
                                  </span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        {isFlipped && (
                          <div className={`domb-anim-reveal px-6 py-8 border-t border-zinc-800/80 ${isPaper ? 'bg-[#eceae3]/80' : isSlate ? 'bg-[#141f24]/80' : isAmoled ? 'bg-[#050507]/80' : 'bg-[#111113]/50'}`}>
                            <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 text-center mb-2">
                              Ответ
                            </div>
                            <p className="text-sm sm:text-base text-zinc-200 leading-relaxed text-center max-w-xl mx-auto">
                              {activeCard.back}
                            </p>
                          </div>
                        )}
                      </div>

                      {!isFlipped ? (
                        <button
                          type="button"
                          onClick={() => setIsFlipped(true)}
                          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors"
                        >
                          Показать ответ{' '}
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/15 font-mono">
                            Пробел
                          </span>
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={handleFreeAgain}
                            className="p-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-center transition-colors flex flex-col items-center gap-0.5"
                          >
                            <span className="text-sm font-semibold">Ещё раз</span>
                            <span className="text-[11px] opacity-75">
                              Вернётся в конец очереди
                            </span>
                            <span className="text-[10px] opacity-55">
                              Клавиша 1
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleFreeKnow}
                            className="p-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-center transition-colors flex flex-col items-center gap-0.5"
                          >
                            <span className="text-sm font-semibold">Помню</span>
                            <span className="text-[11px] opacity-75">
                              Убрать из этой сессии
                            </span>
                            <span className="text-[10px] opacity-55">
                              Клавиша 2
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    className={`rounded-2xl border p-10 text-center space-y-4 ${surface}`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h2 className="text-lg font-semibold">
                      {freeSessionTotal === 0
                        ? 'В этой выборке пока нет карточек'
                        : `Свободный прогон завершён (${freeMasteredIds.length} / ${freeSessionTotal})`}
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Без учёта SM-2 и статистики — расписание карточек не изменилось.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                      {freeSessionTotal > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => startFreeSession({ shuffle: false })}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Начать заново
                          </button>
                          <button
                            type="button"
                            onClick={() => startFreeSession({ shuffle: true })}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium text-zinc-300 ${surfaceSubtle}`}
                          >
                            <Shuffle className="w-3.5 h-3.5" />
                            Перемешать и заново
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setView('graph')}
                        className={`px-4 py-2 rounded-xl border text-xs font-medium text-zinc-300 ${surfaceSubtle}`}
                      >
                        К графу
                      </button>
                    </div>
                  </div>
                );
              }

              if (currentReviewCard && sm2Previews) {
                return (
                  <div className="space-y-4">
                    <div
                      className={`rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
                    >
                      <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (currentReviewNode) {
                              setActiveSpaceId(currentReviewNode.space_id);
                              setSelectedNodeIds([currentReviewNode.id]);
                              setInspectorZoneId(null);
                              setInspectorNodeId(currentReviewNode.id);
                              setInspectorOpen(true);
                              setView('graph');
                            }
                          }}
                          className="text-xs font-medium text-zinc-300 hover:text-zinc-100 truncate flex items-center gap-1.5"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                currentReviewNode?.color || DEFAULT_ACCENT,
                            }}
                          />
                          {currentReviewNode?.title || 'Без узла'}
                          <ChevronRight className="w-3 h-3 opacity-50" />
                        </button>

                        <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 shrink-0">
                          <span>EF {(Number.isFinite(Number(currentReviewCard.ease_factor)) ? Number(currentReviewCard.ease_factor) : 2.5).toFixed(2)}</span>
                          <span>Повт. {currentReviewCard.repetitions}</span>
                          <button
                            type="button"
                            onClick={() => setShowNodePeek((p) => !p)}
                            className={`px-2 py-0.5 rounded border font-sans ${
                              showNodePeek
                                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                                : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            Заметка
                          </button>
                        </div>
                      </div>

                      {showNodePeek && currentReviewNode && (
                        <div className="px-5 py-3 border-b border-zinc-800/80 bg-[#111113]/70">
                          <SimpleMarkdown content={currentReviewNode.content} />
                        </div>
                      )}

                      <div className="px-6 py-10 text-center space-y-4">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500 mb-3">
                            Вопрос
                          </div>
                          <p className="text-lg sm:text-xl font-medium text-zinc-100 leading-relaxed">
                            {currentReviewCard.front}
                          </p>
                        </div>

                        {currentReviewNode?.sources &&
                          currentReviewNode.sources.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {currentReviewNode.sources.map((srcItem) => (
                                <a
                                  key={srcItem.id}
                                  href={srcItem.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-zinc-700/80 bg-zinc-900/80 hover:border-zinc-500 text-xs text-zinc-300"
                                >
                                  <SourceTypeIcon
                                    type={srcItem.type}
                                    className="w-3 h-3 text-violet-400 shrink-0"
                                  />
                                  <span>
                                    {srcItem.label || getDomainLabel(srcItem.url)} ↗
                                  </span>
                                </a>
                              ))}
                            </div>
                          )}
                      </div>

                      {isFlipped && (
                        <div className={`domb-anim-reveal px-6 py-8 border-t border-zinc-800/80 ${isPaper ? 'bg-[#eceae3]/80' : isSlate ? 'bg-[#141f24]/80' : isAmoled ? 'bg-[#050507]/80' : 'bg-[#111113]/50'}`}>
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 text-center mb-2">
                            Ответ
                          </div>
                          <p className="text-sm sm:text-base text-zinc-200 leading-relaxed text-center max-w-xl mx-auto">
                            {currentReviewCard.back}
                          </p>
                        </div>
                      )}
                    </div>

                    {!isFlipped ? (
                      <button
                        type="button"
                        onClick={() => setIsFlipped(true)}
                        className="w-full py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors"
                      >
                        Показать ответ{' '}
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/15 font-mono">
                          Пробел
                        </span>
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {RATING_OPTIONS.map((opt) => {
                          const preview = sm2Previews[opt.quality];
                          return (
                            <button
                              key={opt.quality}
                              type="button"
                              onClick={() => handleRateCard(opt.quality)}
                              className={`p-3 rounded-xl border text-center transition-colors flex flex-col items-center gap-0.5 ${opt.colorClass}`}
                            >
                              <span className="text-sm font-semibold">{opt.label}</span>
                              <span className="text-xs font-mono opacity-90">
                                {preview.label}
                              </span>
                              <span className="text-[10px] opacity-55">
                                Клавиша {opt.keyHint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div
                  className={`rounded-2xl border p-10 text-center space-y-4 ${surface}`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-semibold">
                    Все запланированные карточки повторены
                  </h2>
                  <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setView('graph')}
                      className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                    >
                      К графу
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPracticeMode('free');
                        setShowReviewLogs(false);
                        startFreeSession({ shuffle: false });
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-medium text-emerald-200 border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20`}
                    >
                      Свободное повторение
                    </button>
                  </div>
                </div>
              );
            })()}

            {practiceMode === 'sm2' && showReviewLogs && (
              <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-zinc-400" />
                  Журнал повторений (review_logs)
                </h3>
                {db.review_logs.length === 0 ? (
                  <p className="text-xs text-zinc-500">Журнал пока пуст.</p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {db.review_logs.slice(0, 20).map((log) => {
                      const node = nodeMap.get(log.node_id);
                      const card = db.cards.find((c) => c.id === log.card_id);
                      const qInfo = qualityLabel(log.quality);
                      return (
                        <div
                          key={log.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs ${surfaceSubtle}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-zinc-200 truncate">
                              {card?.front || 'Удалённая карточка'}
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              {node?.title || '—'} ·{' '}
                              {new Date(log.reviewed_at).toLocaleString('ru-RU', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded font-sans font-medium ${qInfo.cls}`}
                            >
                              {qInfo.text}
                            </span>
                            <span className="text-zinc-500">
                              {log.previous_interval_days}д →{' '}
                              {log.new_interval_days}д
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}


      {(view === 'graph' || view === 'timeline') && (
        <>
          {/* ПЛАВАЮЩИЙ OVERLAY-ИНСПЕКТОР (Заметка — главная, Карточки — опциональная вкладка) */}
          {inspectorOpen && inspectorNode && (
            <div
              className={
                inspectorMode === 'modal'
                  ? 'fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4'
                  : 'fixed inset-x-0 bottom-0 max-h-[82dvh] md:inset-x-auto md:top-16 md:right-3 md:bottom-3 md:max-h-none z-40 md:w-[420px] flex flex-col pointer-events-none'
              }
              {...backdropHandlers(() => {
                if (inspectorMode === 'modal') {
                  setInspectorOpen(false);
                }
              })}
            >
              <aside
                className={`pointer-events-auto flex flex-col border shadow-2xl overflow-hidden ${surface} ${
                  inspectorMode === 'modal'
                    ? 'w-full max-w-2xl max-h-[90dvh] rounded-2xl domb-anim-modal'
                    : 'h-full rounded-t-2xl md:rounded-2xl domb-anim-drawer'
                }`}
              >
                {inspectorMode !== 'modal' && (
                  <div className="md:hidden flex justify-center pt-2 pb-0.5">
                    <div className="w-10 h-1 rounded-full bg-zinc-700" />
                  </div>
                )}
                <div className="p-4 border-b border-zinc-800/80 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                    {isInspectingZone && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-medium text-emerald-300">
                        Зона
                      </span>
                    )}
                      <input
                        type="text"
                        value={inspectorNode.title}
                        onChange={(e) =>
                          handleUpdateInspectorNode({ title: e.target.value })
                        }
                        className="w-full bg-transparent text-base font-semibold text-zinc-100 outline-none border-b border-transparent focus:border-zinc-500 pb-0.5 select-text"
                      />
                      <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                        {NODE_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              handleUpdateInspectorNode({ color: c.id })
                            }
                            title={c.label}
                            className={`w-3.5 h-3.5 rounded-full transition-transform ${
                              inspectorNode.color === c.id
                                ? 'scale-125 ring-1 ring-offset-2 ring-zinc-200 ring-offset-[#161618]'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c.id }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setInspectorMode((m) =>
                            m === 'drawer' ? 'modal' : 'drawer'
                          )
                        }
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200"
                      >
                        {inspectorMode === 'drawer' ? (
                          <Maximize className="w-3.5 h-3.5" />
                        ) : (
                          <Minimize2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal(
                            isInspectingZone
                              ? {
                                  type: 'delete_zone',
                                  zoneId: inspectorNode.id,
                                  label: `«${inspectorNode.title}»`,
                                }
                              : {
                                  type: 'delete_nodes',
                                  nodeIds: [inspectorNode.id],
                                  label: `«${inspectorNode.title}»`,
                                }
                          )
                        }
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectorOpen(false);
                          setNavHistory([]);
                          setNoteSelection(null);
                          setShowWikiPicker(false);
                        }}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {navHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={handleNavBack}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 text-[11px] text-zinc-300 hover:text-violet-200 max-w-full transition-colors"
                    >
                      <ArrowLeft className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Назад{navHistory[navHistory.length - 1]?.title ? `: ${navHistory[navHistory.length - 1].title}` : ''}
                      </span>
                    </button>
                  )}

                  {/* Вкладки: Заметка — главная, Карточки — опциональная */}
                  <div className="grid grid-cols-3 p-0.5 rounded-lg bg-[#111113] border border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => setInspectorTab('notes')}
                      className={`py-1.5 rounded-md text-xs font-medium ${
                        inspectorTab === 'notes'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Заметка
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('cards')}
                      className={`py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1 ${
                        inspectorTab === 'cards'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Карточки
                      {inspectorNodeCards.length > 0 && (
                        <span className="text-[10px] opacity-65">
                          ({inspectorNodeCards.length})
                        </span>
                      )}
                    </button>
                    {!isInspectingZone && (
                    <button
                      type="button"
                      onClick={() => setInspectorTab('links')}
                      className={`py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1 ${
                        inspectorTab === 'links'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Связи{' '}
                      <span className="text-[10px] opacity-60">
                        {inspectorNodeEdges.outgoing.length +
                          inspectorNodeEdges.incoming.length}
                      </span>
                    </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 select-text">
                  {/* Вкладка 1: Заметка */}
                  {inspectorTab === 'notes' && (
                    <>
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center p-0.5 rounded-lg bg-[#111113] border border-zinc-800/80">
                            <button
                              type="button"
                              onClick={() => setIsEditingNotes(false)}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                                !isEditingNotes
                                  ? 'bg-zinc-800 text-zinc-100'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              <Eye className="w-3 h-3" /> Чтение
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsEditingNotes(true)}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                                isEditingNotes
                                  ? 'bg-zinc-800 text-zinc-100'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              <Edit3 className="w-3 h-3" /> Редактор
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handleInsertImageMarkdown}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-800 hover:border-zinc-600 text-[11px] text-zinc-400 hover:text-zinc-100"
                              title="Вставить картинку ![alt](url)"
                            >
                              <Image className="w-3 h-3" /> <span className="hidden sm:inline">Картинка</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReaderProgress(0);
                                setReaderFullscreen(true);
                              }}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-800 hover:border-zinc-600 text-[11px] text-zinc-400 hover:text-zinc-100"
                              title="Открыть заметку во весь экран"
                            >
                              <Maximize className="w-3 h-3" /> Во весь экран
                            </button>
                          </div>
                        </div>

                        {isEditingNotes ? (
                          <div className="relative space-y-1.5">
                            {noteSelection && (
                              <div className="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 shadow-lg">
                                <span className="text-[10px] text-violet-200/80 truncate">
                                  «{noteSelection.text.trim().slice(0, 28)}{noteSelection.text.trim().length > 28 ? '…' : ''}»
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWikiPickerQuery(noteSelection.text.trim());
                                    setShowWikiPicker((v) => !v);
                                  }}
                                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-medium"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>→ Ссылка на заметку</span>
                                </button>
                                {showWikiPicker && (
                                  <div className="absolute right-0 top-full mt-1.5 w-64 z-40 rounded-xl border border-zinc-700 bg-[#16161a] shadow-2xl p-2 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={wikiPickerQuery}
                                        onChange={(e) => setWikiPickerQuery(e.target.value)}
                                        placeholder="Найти заметку..."
                                        className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#111113] border border-zinc-700 text-[11px] text-zinc-100 outline-none focus:border-violet-500/60"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setShowWikiPicker(false);
                                          setNoteSelection(null);
                                        }}
                                        className="p-1 text-zinc-500 hover:text-zinc-200"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <div className="max-h-44 overflow-y-auto space-y-0.5">
                                      {wikiPickerNodes.length === 0 ? (
                                        <p className="text-[11px] text-zinc-500 px-2 py-1">Ничего не найдено</p>
                                      ) : (
                                        wikiPickerNodes.slice(0, 20).map((wn) => {
                                          const sp = db.spaces.find((s) => s.id === wn.space_id);
                                          return (
                                            <button
                                              key={wn.id}
                                              type="button"
                                              onClick={() => handleInsertWikiLink(wn.title)}
                                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-zinc-800 text-[11px] text-zinc-200 flex items-center justify-between gap-1.5"
                                            >
                                              <span className="truncate">{wn.title}</span>
                                              {wn.space_id !== activeSpaceId && sp && (
                                                <span className="text-[9px] text-zinc-500 shrink-0 truncate max-w-[70px]">
                                                  {sp.name}
                                                </span>
                                              )}
                                            </button>
                                          );
                                        })
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            <textarea
                              ref={noteTextareaRef}
                              onSelect={(e) => handleSyncNoteSelection(e.currentTarget)}
                              onMouseUp={(e) => handleSyncNoteSelection(e.currentTarget)}
                              onKeyUp={(e) => handleSyncNoteSelection(e.currentTarget)}
                              value={inspectorNode.content}
                              onChange={(e) =>
                                handleNoteTextChange(
                                  e.target.value,
                                  e.target.selectionStart ?? e.target.value.length
                                )
                              }
                              onPaste={(e) => {
                                if (e.clipboardData.files && e.clipboardData.files.length > 0) {
                                  const hasImg = Array.from(e.clipboardData.files).some((f) =>
                                    f.type.startsWith('image/')
                                  );
                                  if (hasImg) {
                                    e.preventDefault();
                                    void handleNoteImageFiles(e.clipboardData.files);
                                  }
                                }
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => {
                                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                  e.preventDefault();
                                  void handleNoteImageFiles(e.dataTransfer.files);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') setWikiAutocomplete(null);
                              }}
                              rows={12}
                              placeholder="Поддерживаются [[Название заметки]] и ![описание](url)..."
                              className={`w-full p-3 rounded-xl border text-xs font-mono leading-relaxed outline-none focus:border-zinc-500 resize-y ${surfaceSubtle}`}
                            />
                            {wikiAutocomplete && (() => {
                              const q = wikiAutocomplete.query.trim().toLowerCase();
                              const suggestions = spaceNodes
                                .filter((n) => n.id !== inspectorNode.id && (!q || n.title.toLowerCase().includes(q)))
                                .slice(0, 6);
                              if (suggestions.length === 0) return null;
                              return (
                                <div className="mt-1 p-1 rounded-xl border border-zinc-700 bg-[#18181b] shadow-2xl space-y-0.5">
                                  <div className="px-2 py-0.5 text-[10px] text-zinc-500">
                                    Ссылка на заметку (без создания связи на графе)
                                  </div>
                                  {suggestions.map((sug) => (
                                    <button
                                      key={sug.id}
                                      type="button"
                                      onClick={() => handleInsertWikiSuggestion(sug.title)}
                                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs text-zinc-200 hover:bg-zinc-800"
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: sug.color || DEFAULT_ACCENT }}
                                      />
                                      <span className="truncate">{sug.title}</span>
                                    </button>
                                  ))}
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div
                            className={`p-3.5 rounded-xl border select-text min-h-[160px] ${surfaceSubtle}`}
                          >
                            <SimpleMarkdown
                              content={inspectorNode.content}
                              onWikiLinkClick={handleWikiLinkClick}
                              wikiTargetExists={wikiTargetExists}
                              onImageClick={setLightboxImage}
                            />
                          </div>
                        )}
                      </div>

                      {/* Источники заметки (внизу, полностью опционально, с inline-редактированием) */}
                      <div className="pt-3 border-t border-zinc-800/70 space-y-2">
                        {inspectorNode.sources && inspectorNode.sources.length > 0 && (
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Источники
                          </div>
                        )}
                        {inspectorNode.sources && inspectorNode.sources.length > 0 && (
                          <div className="flex flex-col gap-1.5">
                            {inspectorNode.sources.map((srcItem) =>
                              editingSourceId === srcItem.id ? (
                                <form
                                  key={srcItem.id}
                                  onSubmit={handleSaveSourceToNode}
                                  className={`p-3 rounded-xl border space-y-2 ${surfaceSubtle}`}
                                >
                                  <div className="text-[11px] font-medium text-zinc-300">
                                    Редактирование источника
                                  </div>
                                  <input
                                    type="url"
                                    required
                                    value={sourceDraft.url}
                                    onChange={(e) =>
                                      setSourceDraft((d) => ({ ...d, url: e.target.value }))
                                    }
                                    placeholder="https://..."
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                                  />
                                  <div className="grid grid-cols-5 gap-2">
                                    <input
                                      type="text"
                                      value={sourceDraft.label}
                                      onChange={(e) =>
                                        setSourceDraft((d) => ({ ...d, label: e.target.value }))
                                      }
                                      placeholder="Название (опц.)"
                                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                                    />
                                    <select
                                      value={sourceDraft.type}
                                      onChange={(e) =>
                                        setSourceDraft((d) => ({
                                          ...d,
                                          type: e.target.value as SourceType,
                                        }))
                                      }
                                      className="col-span-2 px-2 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none"
                                    >
                                      {SOURCE_TYPES.map((st) => (
                                        <option key={st.id} value={st.id}>
                                          {st.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleCancelSourceForm}
                                      className="px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-zinc-200"
                                    >
                                      Отмена
                                    </button>
                                    <button
                                      type="submit"
                                      className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                                    >
                                      Сохранить
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <div
                                  key={srcItem.id}
                                  className="flex items-center justify-between gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-200"
                                >
                                  <a
                                    href={srcItem.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 hover:text-violet-300 truncate min-w-0 flex-1"
                                    title={srcItem.url}
                                  >
                                    <SourceTypeIcon type={srcItem.type} className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                                    <span className="truncate">
                                      {srcItem.label || getDomainLabel(srcItem.url)} ↗
                                    </span>
                                  </a>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditSource(srcItem)}
                                      className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200"
                                      title="Редактировать"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSourceFromNode(srcItem.id)}
                                      className="p-1 rounded-lg text-zinc-500 hover:text-rose-400"
                                      title="Удалить источник"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        )}

                        {!showAddSourceForm ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSourceId(null);
                              setSourceDraft({ url: '', label: '', type: 'article' });
                              setShowAddSourceForm(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed border-zinc-800 hover:border-zinc-600 text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
                          >
                            <Plus className="w-3 h-3" /> Добавить источник
                          </button>
                        ) : (
                          <form
                            onSubmit={handleSaveSourceToNode}
                            className={`p-3 rounded-xl border space-y-2 ${surfaceSubtle}`}
                          >
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span className="font-medium">Новый источник</span>
                              <button
                                type="button"
                                onClick={handleCancelSourceForm}
                                className="hover:text-zinc-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="url"
                              required
                              value={sourceDraft.url}
                              onChange={(e) =>
                                setSourceDraft((d) => ({ ...d, url: e.target.value }))
                              }
                              placeholder="https://..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                            />
                            <div className="grid grid-cols-5 gap-2">
                              <input
                                type="text"
                                value={sourceDraft.label}
                                onChange={(e) =>
                                  setSourceDraft((d) => ({ ...d, label: e.target.value }))
                                }
                                placeholder="Название (опц.)"
                                className="col-span-3 px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                              />
                              <select
                                value={sourceDraft.type}
                                onChange={(e) =>
                                  setSourceDraft((d) => ({
                                    ...d,
                                    type: e.target.value as SourceType,
                                  }))
                                }
                                className="col-span-2 px-2 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none"
                              >
                                {SOURCE_TYPES.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={handleCancelSourceForm}
                                className="px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-zinc-200"
                              >
                                Отмена
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                              >
                                Добавить
                              </button>
                            </div>
                          </form>
                        )}
                        {activeSpace?.enableTimeline && (
                          <div className="pt-3 mt-2 border-t border-zinc-800/70 space-y-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                              Даты на таймлайне
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="space-y-1 block">
                                <span className="text-[10px] text-zinc-500 block">Дата начала</span>
                                <input
                                  type="text"
                                  value={inspectorNode.dateStart || ''}
                                  onChange={(e) =>
                                    handleUpdateInspectorNode({
                                      dateStart: e.target.value,
                                      timelineDate: undefined,
                                    })
                                  }
                                  placeholder="ГГГГ или ГГГГ-ММ-ДД"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 text-xs font-mono text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-500/60 select-text"
                                />
                              </label>
                              <label className="space-y-1 block">
                                <span className="text-[10px] text-zinc-500 block">Дата конца (период)</span>
                                <input
                                  type="text"
                                  value={inspectorNode.dateEnd || ''}
                                  onChange={(e) =>
                                    handleUpdateInspectorNode({
                                      dateEnd: e.target.value,
                                      timelineDate: undefined,
                                    })
                                  }
                                  placeholder="ГГГГ или ГГГГ-ММ-ДД"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 text-xs font-mono text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-500/60 select-text"
                                />
                              </label>
                            </div>
                          </div>
                        )}
                        {/* Теги заметки / зоны (локальные, не ломают Supabase) */}
                        <div className="pt-3 mt-2 border-t border-zinc-800/70 space-y-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Теги
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {normalizeTags(inspectorNode.tags).map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/12 border border-violet-500/30 text-[11px] font-medium text-violet-200"
                              >
                                <span>#{tag}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveInspectorTag(tag)}
                                  className="text-violet-300/70 hover:text-white"
                                  title={`Удалить тег #${tag}`}
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleAddInspectorTag(tagInput);
                              }}
                              className="inline-flex items-center gap-1"
                            >
                              <input
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                placeholder="+ тег"
                                className="w-20 focus:w-28 transition-all px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-900/70 text-[11px] text-zinc-200 placeholder-zinc-500 outline-none focus:border-violet-500"
                              />
                              {tagInput.trim() && (
                                <button
                                  type="submit"
                                  className="px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-medium"
                                >
                                  +
                                </button>
                              )}
                            </form>
                          </div>
                          {(() => {
                            const currentKeys = new Set(
                              normalizeTags(inspectorNode.tags).map((t) =>
                                t.toLowerCase()
                              )
                            );
                            const suggestions = spaceAllTags
                              .filter((t) => !currentKeys.has(t.key))
                              .slice(0, 6);
                            if (suggestions.length === 0) return null;
                            return (
                              <div className="flex flex-wrap gap-1">
                                {suggestions.map((s) => (
                                  <button
                                    key={s.key}
                                    type="button"
                                    onClick={() => handleAddInspectorTag(s.label)}
                                    className="px-1.5 py-0.5 rounded-full border border-zinc-800 bg-zinc-900/50 hover:border-zinc-600 text-[10px] text-zinc-400 hover:text-zinc-200"
                                  >
                                    + #{s.label}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="pt-1.5 flex justify-end">
                          <button
                            type="button"
                            disabled={aiActionBusy === 'enrich'}
                            onClick={() => void handleEnrichNoteAI()}
                            className="py-1 px-2.5 rounded-lg border border-zinc-800 hover:border-violet-500/45 bg-transparent hover:bg-violet-500/10 disabled:opacity-50 text-[11px] text-zinc-400 hover:text-violet-200 inline-flex items-center gap-1.5 transition-colors"
                          >
                            {aiActionBusy === 'enrich' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Wand2 className="w-3 h-3" />
                            )}
                            <span>Дополнить и найти ссылки</span>
                          </button>
                        </div>
                        {inspectorBacklinks.length > 0 && (
                          <div className="pt-3 mt-2 border-t border-zinc-800/70 space-y-1.5">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                              Обратные ссылки ({inspectorBacklinks.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {inspectorBacklinks.map((bl) => (
                                <button
                                  key={bl.node.id}
                                  type="button"
                                  onClick={() => {
                                    if (inspectorNode && inspectorNode.id !== bl.node.id) {
                                      setNavHistory((prev) => [
                                        ...prev.slice(-19),
                                        { nodeId: inspectorNode.id, spaceId: inspectorNode.space_id, title: inspectorNode.title },
                                      ]);
                                    }
                                    if (bl.isOtherSpace) setActiveSpaceId(bl.node.space_id);
                                    setSelectedNodeIds([bl.node.id]);
                                    setInspectorZoneId(null);
                            setInspectorNodeId(bl.node.id);
                                    setInspectorTab('notes');
                                    setIsEditingNotes(false);
                                    setNoteSelection(null);
                                    setShowWikiPicker(false);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/90 border border-zinc-800 hover:border-violet-500/50 text-[11px] text-zinc-200 hover:text-violet-300 transition-colors"
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: bl.spaceColor }}
                                  />
                                  <span className="truncate max-w-[160px]">{bl.node.title}</span>
                                  {bl.isOtherSpace && (
                                    <span className="text-[9px] text-zinc-500">{bl.spaceName}</span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Вкладка 2: Карточки (опциональная, с быстрым потоковым вводом) */}
                  {inspectorTab === 'cards' && (
                    <div className="space-y-3">
                      {inspectorNodeCards.length > 0 && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              startNodeReview(
                                inspectorNode.id,
                                (dueCountByNode.get(inspectorNode.id) || 0) === 0
                              )
                            }
                            className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-zinc-700 bg-zinc-800/70 hover:bg-zinc-800 text-xs font-medium text-zinc-200"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="truncate">
                              {(dueCountByNode.get(inspectorNode.id) || 0) > 0
                                ? `Повторить (${dueCountByNode.get(inspectorNode.id)})`
                                : `SM-2 (${inspectorNodeCards.length})`}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartNodeFreePractice(inspectorNode.id)}
                            className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-medium text-emerald-200"
                            title="Свободное повторение без учёта SM-2 и статистики"
                          >
                            <Play className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              Прогнать все ({inspectorNodeCards.length})
                            </span>
                          </button>
                        </div>
                      )}

                      {!showQuickCardForm && !cardForm.editingId ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickCardForm(true);
                              setTimeout(() => cardFrontInputRef.current?.focus(), 20);
                            }}
                            className="py-2 rounded-xl border border-dashed border-zinc-700 hover:border-zinc-500 text-zinc-300 hover:text-zinc-100 text-xs font-medium flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Карточка
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAiModalKind('cards');
                              setAiTargetNodeId(inspectorNode.id);
                              setAiRawText('');
                              setPromptCopied(false);
                              setShowAIImportModal(true);
                            }}
                            className="py-2 rounded-xl border border-violet-500/35 bg-violet-600/15 hover:bg-violet-600/25 text-violet-200 text-xs font-medium flex items-center justify-center gap-1"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> Импорт от ИИ
                          </button>
                          <button
                            type="button"
                            disabled={aiActionBusy === 'groom' || inspectorNodeCards.length === 0}
                            onClick={() => void handleGroomCardsAI()}
                            className="col-span-2 py-1.5 rounded-xl border border-zinc-700/80 bg-zinc-900/60 hover:border-violet-500/45 hover:text-violet-200 disabled:opacity-45 text-zinc-300 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                          >
                            {aiActionBusy === 'groom' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Wand2 className="w-3.5 h-3.5" />
                            )}
                            <span>Причесать карточки (дубли и слабые)</span>
                          </button>
                        </div>
                      ) : (
                        <form
                          onSubmit={handleSaveCard}
                          className={`p-3 rounded-xl border space-y-2 ${surfaceSubtle}`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-zinc-400">
                            <span className="font-medium">
                              {cardForm.editingId
                                ? 'Редактирование'
                                : 'Быстрое добавление'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowQuickCardForm(false);
                                setCardForm({
                                  editingId: null,
                                  front: '',
                                  back: '',
                                });
                              }}
                              className="hover:text-zinc-200"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            ref={cardFrontInputRef}
                            rows={2}
                            value={cardForm.front}
                            onChange={(e) =>
                              setCardForm((f) => ({ ...f, front: e.target.value }))
                            }
                            className="w-full p-2 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                            placeholder="Вопрос..."
                          />
                          <textarea
                            rows={2}
                            value={cardForm.back}
                            onChange={(e) =>
                              setCardForm((f) => ({ ...f, back: e.target.value }))
                            }
                            className="w-full p-2 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                            placeholder="Ответ..."
                          />

                          <div className="flex justify-end">
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                            >
                              {cardForm.editingId
                                ? 'Сохранить'
                                : 'Добавить и дальше'}
                            </button>
                          </div>
                        </form>
                      )}

                      {inspectorNodeCards.length > 0 && (
                        <div className="space-y-2">
                          {inspectorNodeCards.map((card) => {
                            const due = isCardDue(card, nowTick);
                            return (
                              <div
                                key={card.id}
                                className={`p-3 rounded-xl border space-y-1.5 ${surfaceSubtle}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span
                                    className={`text-[10px] font-medium ${
                                      due ? 'text-amber-400' : 'text-zinc-500'
                                    }`}
                                  >
                                    {due
                                      ? 'К повторению'
                                      : formatDueDate(card.due_at)}
                                  </span>
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowQuickCardForm(true);
                                        setCardForm({
                                          editingId: card.id,
                                          front: card.front,
                                          back: card.back,
                                        });
                                      }}
                                      className="p-1 rounded text-zinc-500 hover:text-zinc-200"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCard(card.id)}
                                      className="p-1 rounded text-zinc-500 hover:text-rose-400"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                                <div className="text-xs font-medium text-zinc-100 leading-snug">
                                  {card.front}
                                </div>
                                <div className="text-[11px] text-zinc-400 leading-snug">
                                  {card.back}
                                </div>

                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Вкладка 3: Связи */}
                  {inspectorTab === 'links' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleAddEdgeFromInspector}
                        className={`p-3 rounded-xl border space-y-2 ${surfaceSubtle}`}
                      >
                        <div className="text-xs font-semibold text-zinc-200">
                          Добавить связь
                        </div>
                        <select
                          value={edgeDraft.targetId}
                          onChange={(e) =>
                            setEdgeDraft({ targetId: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none"
                        >
                          <option value="">Выберите узел...</option>
                          {spaceNodes
                            .filter((n) => n.id !== inspectorNode.id)
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.title}
                              </option>
                            ))}
                        </select>
                        <button
                          type="submit"
                          disabled={!edgeDraft.targetId}
                          className="w-full py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-xs font-medium"
                        >
                          Связать
                        </button>
                      </form>

                      <div className="space-y-1.5">
                        {[
                          ...inspectorNodeEdges.outgoing.map((e) => ({
                            edge: e,
                            otherId: e.target_id,
                          })),
                          ...inspectorNodeEdges.incoming.map((e) => ({
                            edge: e,
                            otherId: e.source_id,
                          })),
                        ].map(({ edge, otherId }) => {
                          const other = nodeMap.get(otherId);
                          if (!other) return null;
                          return (
                            <div
                              key={edge.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border ${surfaceSubtle}`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedNodeIds([other.id]);
                                  setInspectorZoneId(null);
                                  setInspectorNodeId(other.id);
                                  setIsEditingNotes(false);
                                  setNavHistory([]);
                                }}
                                className="flex items-center gap-2 text-xs text-zinc-300 hover:text-zinc-100 truncate flex-1 text-left"
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: other.color }}
                                />
                                <span className="truncate font-medium">
                                  {other.title}
                                </span>

                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEdge(edge.id)}
                                className="p-1 text-zinc-500 hover:text-rose-400"
                              >
                                <Unlink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}
        </>
      )}

      {/* МОДАЛКА: ИМПОРТ ОТ ИИ */}
      {showAIImportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          {...backdropHandlers(() => setShowAIImportModal(false))}
        >
          <div
            className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border p-5 space-y-4 shadow-2xl select-text ${surface}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-zinc-100 truncate">
                    {aiModalKind === 'cards' ? 'Импорт карточек от ИИ' : 'Импорт заметок от ИИ'}
                  </h2>
                  {aiModalKind === 'cards' && aiTargetNode && (
                    <p className="text-[11px] text-zinc-400 truncate">
                      Для заметки: «{aiTargetNode.title}»
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAIImportModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-3.5 rounded-xl border space-y-3 ${surfaceSubtle}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  1. Настройте и скопируйте промпт
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAIPromptPreview((v) => !v)}
                    className="px-2 py-1 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-300 text-[11px]"
                  >
                    {showAIPromptPreview ? 'Скрыть текст' : 'Показать промпт'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyAIPrompt()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600/25 border border-violet-500/40 text-violet-200 text-xs font-medium hover:bg-violet-600/35"
                  >
                    {promptCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Скопировать промпт
                      </>
                    )}
                  </button>
                </div>
              </div>

              {aiModalKind === 'notes' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="space-y-1">
                    <span className="text-zinc-400 font-medium block">Длина заметки</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'short', label: 'Короткая' },
                          { id: 'medium', label: 'Средняя' },
                          { id: 'detailed', label: 'Подробная' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAiNoteLength(opt.id)}
                          className={`px-1.5 py-1 rounded-lg border text-center transition-colors ${
                            aiNoteLength === opt.id
                              ? 'border-violet-500/60 bg-violet-500/20 text-violet-100 font-medium'
                              : 'border-zinc-700/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-zinc-400 font-medium block">Количество заметок</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'single', label: '1' },
                          { id: 'multiple', label: 'Несколько' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAiNotesMode(opt.id)}
                          className={`px-2 py-1 rounded-lg border text-center transition-colors ${
                            aiNotesMode === opt.id
                              ? 'border-violet-500/60 bg-violet-500/20 text-violet-100 font-medium'
                              : 'border-zinc-700/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="sm:col-span-2 flex items-center gap-2 px-2.5 py-2 rounded-lg border border-zinc-800 bg-zinc-900/50 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={aiIncludeDates}
                      onChange={(e) => setAiIncludeDates(e.target.checked)}
                      className="rounded border-zinc-600 bg-zinc-900 text-violet-500 focus:ring-0"
                    />
                    <span className="text-[11px] text-zinc-200 font-medium">
                      Включать даты (dateStart / dateEnd)
                    </span>
                    <span className="text-[10px] text-zinc-500 ml-auto hidden sm:inline">
                      Чистые названия без годов в скобках
                    </span>
                  </label>

                  <div className="space-y-1 sm:col-span-2">
                    <span className="text-zinc-400 font-medium block">Источники</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'none', label: 'Без' },
                          { id: 'optional', label: 'Необязательно' },
                          { id: 'required', label: 'Обязательно' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAiSourcesMode(opt.id)}
                          className={`px-2 py-1 rounded-lg border text-center transition-colors ${
                            aiSourcesMode === opt.id
                              ? 'border-violet-500/60 bg-violet-500/20 text-violet-100 font-medium'
                              : 'border-zinc-700/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400 font-medium">Исходник</span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'topic', label: 'По теме' },
                            { id: 'material', label: 'По материалу' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAiOriginMode(opt.id)}
                            className={`px-2 py-0.5 rounded-md border text-[11px] transition-colors ${
                              aiOriginMode === opt.id
                                ? 'border-violet-500/60 bg-violet-500/20 text-violet-100 font-medium'
                                : 'border-zinc-700/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={aiTopicHint}
                      onChange={(e) => setAiTopicHint(e.target.value)}
                      placeholder={
                        aiOriginMode === 'topic'
                          ? 'Тема (необязательно, например: «HTTP/2 и мультиплексирование»)'
                          : 'Краткая пометка или фрагмент материала (необязательно)'
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700/80 bg-[#111113] text-zinc-100 placeholder:text-zinc-600 text-[11px] outline-none focus:border-zinc-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-zinc-400 font-medium">Сколько карточек</span>
                    <div className="flex items-center gap-1">
                      {[1, 5, 10].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setAiCardCount(cnt)}
                          className={`px-2.5 py-1 rounded-lg border transition-colors ${
                            aiCardCount === cnt
                              ? 'border-violet-500/60 bg-violet-500/20 text-violet-100 font-medium'
                              : 'border-zinc-700/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={aiCardCount}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          setAiCardCount(Number.isNaN(v) ? 1 : Math.max(1, Math.min(100, v)));
                        }}
                        title="Произвольное число карточек (1–100)"
                        className="w-14 px-2 py-1 rounded-lg border border-zinc-700/80 bg-[#111113] text-zinc-100 outline-none focus:border-zinc-500 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={aiUseNodeContent}
                      onChange={(e) => setAiUseNodeContent(e.target.checked)}
                      className="rounded border-zinc-700 bg-zinc-900"
                    />
                    <span>Использовать текст этой заметки</span>
                  </label>
                </div>
              )}

              {showAIPromptPreview && (
                <textarea
                  readOnly
                  value={generatedAIPrompt}
                  onClick={(e) => e.currentTarget.select()}
                  rows={8}
                  className="w-full p-2.5 rounded-lg border border-zinc-800 bg-[#0d0d0f] text-[11px] font-mono leading-relaxed text-zinc-200 outline-none focus:border-violet-500/60 resize-y"
                />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    2. Ответ ИИ (JSON)
                  </label>
                  {aiImportModelLabel && (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-800/90 border border-zinc-700/70 text-[10px] font-mono text-zinc-400">
                      {aiImportModelLabel}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={aiGeneratingImport}
                  onClick={() => void handleGenerateImportWithAI()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-violet-500/45 bg-violet-600/20 hover:bg-violet-600/30 disabled:opacity-50 text-[11px] font-medium text-violet-100 transition-colors"
                >
                  {aiGeneratingImport ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>{aiGeneratingImport ? 'Генерирую…' : 'Сгенерировать с ИИ'}</span>
                </button>
              </div>
              <textarea
                rows={6}
                value={aiRawText}
                onChange={(e) => setAiRawText(e.target.value)}
                placeholder={
                  aiModalKind === 'cards'
                    ? `[\n  { "front": "Вопрос 1", "back": "Ответ 1" },\n  { "front": "Вопрос 2", "back": "Ответ 2" }\n]\n\nили строки: Вопрос | Ответ`
                    : `{\n  "node": "TypeScript Generics",\n  "content": "## Основы\nКраткий конспект...",\n  "sources": [],\n  "cards": []\n}`
                }
                className={`w-full p-3 rounded-xl border text-xs font-mono outline-none focus:border-zinc-500 ${surfaceSubtle}`}
              />
              {parsedAI.mode === 'error' && (
                <p className="text-xs text-rose-400">{parsedAI.error}</p>
              )}
              {(parsedAI.groups.length > 0 || parsedAI.cards.length > 0) && (
                <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 space-y-1.5">
                  <div className="text-xs font-medium text-emerald-300">
                    {aiModalKind === 'cards'
                      ? `Готово к добавлению: ${parsedAI.cards.length} ${ruPlural(
                          parsedAI.cards.length,
                          'карточка',
                          'карточки',
                          'карточек'
                        )} (${parsedAI.mode === 'json' ? 'JSON' : 'строки |'})`
                      : `${parsedAI.groups.length} ${ruPlural(
                          parsedAI.groups.length,
                          'заметка',
                          'заметки',
                          'заметок'
                        )} · ${parsedAI.cards.length} ${ruPlural(
                          parsedAI.cards.length,
                          'карточка',
                          'карточки',
                          'карточек'
                        )}${
                          parsedSourcesCount > 0
                            ? ` · ${parsedSourcesCount} ${ruPlural(
                                parsedSourcesCount,
                                'источник',
                                'источника',
                                'источников'
                              )}`
                            : ''
                        } (${parsedAI.mode === 'json' ? 'JSON' : 'строки |'})`}
                  </div>
                  {aiModalKind === 'notes' && (
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                      {parsedAI.groups.map((g, gi) => {
                        const dateBadge = g.dateStart
                          ? g.dateEnd
                            ? `${g.dateStart}–${g.dateEnd}`
                            : g.dateStart
                          : '';
                        return (
                          <div key={gi} className="text-[11px] text-zinc-200 flex items-center justify-between gap-2">
                            <span className="truncate font-medium">«{g.nodeTitle}»</span>
                            <span className="text-[10px] shrink-0 font-mono flex items-center gap-1.5">
                              {dateBadge && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  {dateBadge}
                                </span>
                              )}
                              <span className="text-emerald-300/90">
                                {g.cards.length} карт.
                                {g.sources && g.sources.length > 0
                                  ? ` · ${g.sources.length} ист.`
                                  : ''}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-500 truncate">
                {aiModalKind === 'cards'
                  ? `В заметку «${aiTargetNode?.title || ''}»`
                  : `Пространство: «${activeSpace?.name || ''}»`}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAIImportModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={
                    aiModalKind === 'cards'
                      ? parsedAI.cards.length === 0
                      : parsedAI.groups.length === 0 && parsedAI.cards.length === 0
                  }
                  onClick={handleExecuteAIImport}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold"
                >
                  {aiModalKind === 'cards'
                    ? `Импортировать в эту заметку (${parsedAI.cards.length})`
                    : parsedAI.cards.length === 0 && parsedAI.groups.length > 0
                    ? `Импортировать ${parsedAI.groups.length} ${ruPlural(
                        parsedAI.groups.length,
                        'заметку',
                        'заметки',
                        'заметок'
                      )}`
                    : `Импортировать (${parsedAI.groups.length} зам. · ${parsedAI.cards.length} карт.)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: Пространство */}
      {showSpaceModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSpace}
            className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 shadow-2xl ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                {showSpaceModal.mode === 'create'
                  ? 'Новое пространство'
                  : 'Настройка пространства'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSpaceModal(null)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                autoFocus
                value={spaceForm.name}
                onChange={(e) =>
                  setSpaceForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Название..."
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none focus:border-zinc-500 select-text ${surfaceSubtle}`}
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {NODE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSpaceForm((f) => ({ ...f, color: c.id }))}
                    className={`w-5 h-5 rounded-full ${
                      spaceForm.color === c.id
                        ? 'scale-110 ring-1 ring-offset-2 ring-zinc-200 ring-offset-[#161618]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.id }}
                  />
                ))}
              </div>
              <label className="flex items-center gap-2.5 pt-1 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={spaceForm.enableTimeline}
                  onChange={(e) =>
                    setSpaceForm((f) => ({ ...f, enableTimeline: e.target.checked }))
                  }
                  className="rounded border-zinc-700 bg-zinc-900 text-violet-500 focus:ring-0"
                />
                <span>Показывать Таймлайн</span>
              </label>
            </div>
            <div className="flex items-center justify-between pt-1">
              {showSpaceModal.mode === 'rename' ? (
                <div className="flex items-center gap-2.5">
                  {(() => {
                    const currentSp = db.spaces.find((s) => s.id === showSpaceModal.spaceId);
                    const isArch = Boolean(currentSp?.archived);
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          handleToggleArchiveSpace(showSpaceModal.spaceId, !isArch);
                          setShowSpaceModal(null);
                        }}
                        className="text-xs text-amber-300 hover:text-amber-200 flex items-center gap-1"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>{isArch ? 'Восстановить' : 'В архив'}</span>
                      </button>
                    );
                  })()}
                  {db.spaces.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const spId = showSpaceModal.spaceId;
                        const spName = showSpaceModal.name;
                        setShowSpaceModal(null);
                        setConfirmModal({
                          type: 'delete_space',
                          spaceId: spId,
                          name: spName,
                        });
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Удалить
                    </button>
                  )}
                </div>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSpaceModal(null)}
                  className="px-3 py-1.5 rounded-xl text-xs text-zinc-400"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* МОДАЛКА: Новый узел */}
      {showAddNodeModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateNode}
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-2xl ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                Новый узел в «{activeSpace?.name}»
              </h2>
              <button
                type="button"
                onClick={() => setShowAddNodeModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                autoFocus
                value={newNodeForm.title}
                onChange={(e) =>
                  setNewNodeForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="Название узла *"
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none focus:border-zinc-500 select-text ${surfaceSubtle}`}
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {NODE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setNewNodeForm((f) => ({ ...f, color: c.id }))
                    }
                    className={`w-5 h-5 rounded-full ${
                      newNodeForm.color === c.id
                        ? 'scale-110 ring-1 ring-offset-2 ring-zinc-200 ring-offset-[#161618]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.id }}
                  />
                ))}
              </div>
              <textarea
                rows={4}
                value={newNodeForm.content}
                onChange={(e) =>
                  setNewNodeForm((f) => ({ ...f, content: e.target.value }))
                }
                placeholder="Заметка (Markdown)..."
                className={`w-full p-3 rounded-xl border text-xs font-mono outline-none focus:border-zinc-500 select-text ${surfaceSubtle}`}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddNodeModal(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
              >
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* МОДАЛКА ПОДТВЕРЖДЕНИЯ */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 shadow-2xl ${surface}`}
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-zinc-100">
                  {confirmModal.type === 'delete_zone'
                    ? `Удалить зону ${confirmModal.label}?`
                    : confirmModal.type === 'delete_nodes'
                    ? `Удалить ${confirmModal.label}?`
                    : 'Удалить пространство?'}
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {confirmModal.type === 'delete_zone'
                    ? 'Будет удалена только рамка-зона. Узлы внутри останутся на холсте.'
                    : confirmModal.type === 'delete_nodes'
                    ? 'Выбранные узлы, их связи и карточки будут удалены.'
                    : `Пространство «${confirmModal.name}» и его содержимое будут удалены.`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmModal.type === 'delete_zone') {
                    handleDeleteZoneConfirmed(confirmModal.zoneId);
                  } else if (confirmModal.type === 'delete_nodes') {
                    handleDeleteNodesConfirmed(confirmModal.nodeIds);
                  } else {
                    handleDeleteSpaceConfirmed(confirmModal.spaceId);
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ЧТЕНИЕ ЗАМЕТКИ ВО ВЕСЬ ЭКРАН */}
      {readerFullscreen && inspectorNode && (() => {
        const headings = extractMarkdownHeadings(inspectorNode.content);
        return (
          <div className={`fixed inset-0 z-50 flex flex-col select-text transition-colors duration-200 domb-anim-modal ${themeBgClass}`}>
            <div className="h-1 bg-zinc-900 w-full shrink-0">
              <div
                className="h-full bg-violet-500 transition-[width] duration-100"
                style={{ width: `${readerProgress}%` }}
              />
            </div>
            <div className={`flex items-center justify-between gap-3 px-4 sm:px-8 py-3 border-b border-zinc-800/80 shrink-0 transition-all duration-200 ${mobileHeaderHidden ? 'max-md:-translate-y-full max-md:opacity-0 max-md:pointer-events-none max-md:h-0 max-md:py-0 max-md:overflow-hidden max-md:border-0' : 'translate-y-0 opacity-100'}`}>
              <div className="min-w-0 flex items-center gap-2.5">
                {navHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleNavBack}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 text-[11px] text-zinc-300 hover:text-violet-200 shrink-0 max-w-[180px] transition-colors"
                    title="Вернуться к предыдущей заметке"
                  >
                    <ArrowLeft className="w-3 h-3 shrink-0" />
                    <span className="truncate hidden sm:inline">
                      {navHistory[navHistory.length - 1]?.title || 'Назад'}
                    </span>
                    <span className="sm:hidden">Назад</span>
                  </button>
                )}
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: inspectorNode.color || DEFAULT_ACCENT }}
                />
                <h2 className="text-sm sm:text-base font-semibold text-zinc-100 truncate">
                  {inspectorNode.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setReaderFullscreen(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100"
                >
                  <Minimize2 className="w-3.5 h-3.5" /> Закрыть
                </button>
              </div>
            </div>
            <div
              className="flex-1 overflow-y-auto px-5 sm:px-10 py-6 sm:py-10"
              onScroll={(e) => {
                const el = e.currentTarget;
                const max = el.scrollHeight - el.clientHeight;
                setReaderProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 100);
                handleMobileScroll(el.scrollTop);
              }}
            >
              <div className="max-w-3xl mx-auto space-y-6">
                {headings.length >= 2 && (
                  <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-900/50 space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Оглавление
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {headings.map((h) => (
                        <a
                          key={h.id}
                          href={`#${h.id}`}
                          className="text-xs px-2.5 py-1 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300"
                        >
                          {h.text}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                <SimpleMarkdown
                  content={inspectorNode.content}
                  readerMode
                  onWikiLinkClick={(t) => {
                    setReaderFullscreen(false);
                    handleWikiLinkClick(t);
                  }}
                  wikiTargetExists={wikiTargetExists}
                  onImageClick={setLightboxImage}
                />
                {inspectorNode.sources && inspectorNode.sources.length > 0 && (
                  <div className="pt-6 border-t border-zinc-800/80 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Источники
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {inspectorNode.sources.map((srcItem) => (
                        <a
                          key={srcItem.id}
                          href={srcItem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 text-xs text-zinc-200 hover:text-violet-300"
                        >
                          <SourceTypeIcon type={srcItem.type} className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          <span>{srcItem.label || getDomainLabel(srcItem.url)} ↗</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                {inspectorBacklinks.length > 0 && (
                  <div className="pt-6 border-t border-zinc-800/80 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Обратные ссылки ({inspectorBacklinks.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {inspectorBacklinks.map((bl) => (
                        <button
                          key={bl.node.id}
                          type="button"
                          onClick={() => {
                            if (inspectorNode && inspectorNode.id !== bl.node.id) {
                              setNavHistory((prev) => [
                                ...prev.slice(-19),
                                { nodeId: inspectorNode.id, spaceId: inspectorNode.space_id, title: inspectorNode.title },
                              ]);
                            }
                            if (bl.isOtherSpace) setActiveSpaceId(bl.node.space_id);
                            setSelectedNodeIds([bl.node.id]);
                            setInspectorZoneId(null);
                            setInspectorNodeId(bl.node.id);
                            setIsEditingNotes(false);
                            setReaderProgress(0);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 text-xs text-zinc-200 hover:text-violet-300"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: bl.spaceColor }}
                          />
                          <span>{bl.node.title}</span>
                          {bl.isOtherSpace && (
                            <span className="text-[10px] text-zinc-500">{bl.spaceName}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* МОДАЛКА: СИНХРОНИЗАЦИЯ SUPABASE */}
      {/* МОДАЛКА: ПРИЧЕСАТЬ КАРТОЧКИ (ИИ) */}
      {groomSuggestions && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setGroomSuggestions(null)}
        >
          <div
            className={`domb-anim-modal w-full max-w-lg max-h-[85dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-violet-400" />
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-zinc-100 truncate">Причесать карточки ({groomSuggestions.length})</span>
                  {aiGroomModelLabel && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-zinc-800/90 border border-zinc-700/70 text-[10px] font-mono text-zinc-400">
                      {aiGroomModelLabel}
                    </span>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setGroomSuggestions(null)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 select-text">
              {groomSuggestions.map((item, idx) => (
                <label
                  key={item.cardId + idx}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                    item.action === 'delete'
                      ? 'border-rose-500/30 bg-rose-500/5'
                      : 'border-violet-500/30 bg-violet-500/5'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => {
                      const next = [...groomSuggestions];
                      next[idx] = { ...item, checked: e.target.checked };
                      setGroomSuggestions(next);
                    }}
                    className="mt-0.5 rounded border-zinc-600 bg-zinc-900 text-violet-500"
                  />
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          item.action === 'delete' ? 'bg-rose-500/20 text-rose-300' : 'bg-violet-500/20 text-violet-200'
                        }`}
                      >
                        {item.action === 'delete' ? 'Удалить' : 'Заменить'}
                      </span>
                      <span className="text-[11px] text-zinc-400">{item.reason}</span>
                    </div>
                    <div className="text-zinc-400 line-through">{item.oldFront}</div>
                    {item.action === 'replace' && (
                      <div className="text-zinc-100">
                        <div>{item.newFront || item.oldFront}</div>
                        <div className="text-zinc-400 text-[11px]">{item.newBack || item.oldBack}</div>
                      </div>
                    )}
                  </div>
                </label>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-zinc-800/80 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGroomSuggestions(null)}
                className="px-3 py-1.5 rounded-lg border border-zinc-700 text-xs text-zinc-300 hover:text-zinc-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleApplyGroomSuggestions}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
              >
                Применить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ДОПОЛНИТЬ ЗАМЕТКУ (ТЕГИ / ДАТЫ / КАРТОЧКИ) */}
      {enrichProposal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setEnrichProposal(null)}
        >
          <div
            className={`domb-anim-modal w-full max-w-lg max-h-[85dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="min-w-0 flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-violet-400 shrink-0" />
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-zinc-100 truncate">
                    Дополнить: {enrichProposal.targetTitle}
                  </span>
                  {aiEnrichModelLabel && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-zinc-800/90 border border-zinc-700/70 text-[10px] font-mono text-zinc-400">
                      {aiEnrichModelLabel}
                    </span>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setEnrichProposal(null)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 select-text text-xs">
              {enrichProposal.tags.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Предложенные теги</div>
                  <div className="flex flex-wrap gap-1.5">
                    {enrichProposal.tags.map((t, idx) => (
                      <label
                        key={t.value}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border cursor-pointer ${
                          t.checked ? 'border-violet-500/50 bg-violet-500/15 text-violet-100' : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={t.checked}
                          onChange={(e) => {
                            const nextTags = [...enrichProposal.tags];
                            nextTags[idx] = { ...t, checked: e.target.checked };
                            setEnrichProposal({ ...enrichProposal, tags: nextTags });
                          }}
                          className="rounded border-zinc-600 bg-zinc-900 text-violet-500"
                        />
                        <span>#{t.value}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {(enrichProposal.dateStart || enrichProposal.dateEnd) && (
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enrichProposal.applyDates}
                    onChange={(e) => setEnrichProposal({ ...enrichProposal, applyDates: e.target.checked })}
                    className="rounded border-zinc-600 bg-zinc-900 text-amber-500"
                  />
                  <span className="text-amber-200 font-medium">
                    Даты: {enrichProposal.dateStart || '—'}
                    {enrichProposal.dateEnd ? ` – ${enrichProposal.dateEnd}` : ''}
                  </span>
                </label>
              )}
              {enrichProposal.links && enrichProposal.links.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Ссылки на существующие заметки
                  </div>
                  {enrichProposal.links.map((l, idx) => (
                    <div
                      key={l.targetId}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                        l.checked ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-zinc-800 bg-zinc-900/50'
                      }`}
                    >
                      <span className="text-zinc-200 font-medium truncate">[[{l.title}]]</span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextLinks = [...enrichProposal.links];
                          nextLinks[idx] = { ...l, checked: !l.checked };
                          setEnrichProposal({ ...enrichProposal, links: nextLinks });
                        }}
                        className={`shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                          l.checked
                            ? 'border-zinc-600 bg-zinc-800 text-zinc-300'
                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        {l.checked ? 'Пропустить' : 'Добавить'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {enrichProposal.cards.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Недостающие карточки</div>
                  {enrichProposal.cards.map((c, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 p-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={c.checked}
                        onChange={(e) => {
                          const nextCards = [...enrichProposal.cards];
                          nextCards[idx] = { ...c, checked: e.target.checked };
                          setEnrichProposal({ ...enrichProposal, cards: nextCards });
                        }}
                        className="mt-0.5 rounded border-zinc-600 bg-zinc-900 text-violet-500"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-zinc-100 font-medium">{c.front}</div>
                        <div className="text-zinc-400 text-[11px]">{c.back}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="px-4 py-3 border-t border-zinc-800/80 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEnrichProposal(null)}
                className="px-3 py-1.5 rounded-lg border border-zinc-700 text-xs text-zinc-300 hover:text-zinc-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleApplyEnrichProposal}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
              >
                Применить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ПРЕДЛОЖИТЬ СВЯЗИ (ИИ) */}
      {edgeProposals && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setEdgeProposals(null)}
        >
          <div
            className={`domb-anim-modal w-full max-w-lg max-h-[85dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-violet-400" />
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-zinc-100 truncate">Предложенные связи ({edgeProposals.length})</span>
                  {aiEdgesModelLabel && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-zinc-800/90 border border-zinc-700/70 text-[10px] font-mono text-zinc-400">
                      {aiEdgesModelLabel}
                    </span>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setEdgeProposals(null)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 select-text">
              {edgeProposals.map((item, idx) => (
                <label
                  key={item.fromId + item.toId}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => {
                      const next = [...edgeProposals];
                      next[idx] = { ...item, checked: e.target.checked };
                      setEdgeProposals(next);
                    }}
                    className="mt-0.5 rounded border-zinc-600 bg-zinc-900 text-violet-500"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="text-zinc-100 font-medium flex items-center gap-1.5 flex-wrap">
                      <span>{item.fromTitle} <span className="text-zinc-500">—</span> {item.toTitle}</span>
                      {item.overrideChain && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-medium text-amber-300">
                          прямая связь поверх цепочки
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400">{item.reason}</div>
                  </div>
                </label>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-zinc-800/80 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEdgeProposals(null)}
                className="px-3 py-1.5 rounded-lg border border-zinc-700 text-xs text-zinc-300 hover:text-zinc-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleApplyEdgeProposals}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
              >
                Добавить выбранные
              </button>
            </div>
          </div>
        </div>
      )}

      {showSyncModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          {...backdropHandlers(() => setShowSyncModal(false))}
        >
          <div className={`w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 space-y-4 shadow-2xl select-text ${surface}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Облачная синхронизация (Supabase)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl border border-zinc-800 bg-zinc-900/60">
              <span className="text-zinc-400">Статус:</span>
              <span
                className={
                  sbStatus === 'synced'
                    ? 'text-emerald-400 font-medium'
                    : sbStatus === 'error'
                    ? 'text-rose-400 font-medium'
                    : sbStatus === 'syncing'
                    ? 'text-amber-300 font-medium flex items-center gap-1'
                    : 'text-zinc-300 font-medium'
                }
              >
                {sbStatus === 'syncing' && <Loader2 className="w-3 h-3 animate-spin" />}
                {hasUnsyncedChanges || sbPending
                  ? 'Есть несохранённые правки'
                  : sbStatus === 'synced'
                  ? 'Сохранено'
                  : sbStatus === 'error'
                  ? 'Ошибка'
                  : sbStatus === 'syncing'
                  ? 'Синхронизация...'
                  : 'Локально'}
              </span>
            </div>

            <div className="space-y-2">
              <input
                type="url"
                value={sbConfig.url}
                onChange={(e) => updateSbConfig({ url: e.target.value })}
                placeholder="Supabase Project URL (https://xxxx.supabase.co)"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none focus:border-zinc-500 ${surfaceSubtle}`}
              />
              <div className="space-y-1">
                <input
                  type="password"
                  value={sbConfig.anonKey}
                  onChange={(e) => updateSbConfig({ anonKey: e.target.value })}
                  placeholder="Supabase Anon Key"
                  className={`w-full px-3 py-2 rounded-xl border text-xs outline-none focus:border-zinc-500 ${surfaceSubtle}`}
                />
                <p className="text-[10px] text-zinc-500 px-1 leading-snug">
                  Используйте полный ключ <code className="text-zinc-400">anon</code>/<code className="text-zinc-400">public</code> (начинается с <code className="text-zinc-400">eyJ...</code> или <code className="text-zinc-400">sb_publishable_...</code>).
                </p>
              </div>
            </div>

            {!Boolean(sbConfig.accessToken) ? (
              <div className={`p-3 rounded-xl border space-y-2 ${surfaceSubtle}`}>
                <div className="text-[11px] font-medium text-zinc-300">
                  Вход по Email и паролю
                </div>
                <input
                  type="email"
                  value={sbEmail}
                  onChange={(e) => setSbEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                />
                <input
                  type="password"
                  value={sbPassword}
                  onChange={(e) => setSbPassword(e.target.value)}
                  placeholder="Пароль"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#111113] text-xs outline-none focus:border-zinc-500"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSupabaseAuth('signin')}
                    className="flex-1 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                  >
                    Войти
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSupabaseAuth('signup')}
                    className="flex-1 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-200 text-xs font-medium"
                  >
                    Создать аккаунт
                  </button>
                </div>
              </div>
            ) : (
              <div className={`p-3 rounded-xl border space-y-3 ${surfaceSubtle}`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 truncate">{sbConfig.userEmail || 'Подключено'}</span>
                  <button
                    type="button"
                    onClick={handleSupabaseSignOut}
                    className="text-zinc-500 hover:text-rose-400 text-[11px]"
                  >
                    Выйти
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSupabasePush()}
                    className="py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-200 text-[11px] font-medium"
                  >
                    Отправить
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSupabasePull(false)}
                    className="py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-200 text-[11px] font-medium"
                  >
                    Загрузить
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSupabaseSync()}
                    className="py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-medium"
                  >
                    Синхронизировать
                  </button>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!sbConfig.autoSync}
                    onChange={(e) => updateSbConfig({ autoSync: e.target.checked })}
                    className="rounded border-zinc-700 bg-zinc-900"
                  />
                  <span>Авто-синхронизация (при открытии окна)</span>
                </label>
              </div>
            )}

            {sbError && <p className="text-xs text-rose-400">{sbError}</p>}

            <div className="pt-2 border-t border-zinc-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">
                  `localStorage` всегда остаётся основным быстрым кэшем.
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {showSqlPreview && (
                    <button
                      type="button"
                      onClick={() => setShowSqlPreview(false)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-300 text-[11px]"
                    >
                      Скрыть SQL
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopySqlSchema()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium"
                  >
                    {sqlCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {sqlCopied ? 'Скопировано' : 'SQL-схема'}
                  </button>
                </div>
              </div>
              {showSqlPreview && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-zinc-300">
                      supabase-schema.sql (для Supabase SQL Editor)
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllSql}
                      className="px-2 py-1 rounded-md border border-zinc-700 hover:border-zinc-500 text-zinc-200 text-[11px]"
                    >
                      Выделить всё
                    </button>
                  </div>
                  <textarea
                    ref={sqlTextareaRef}
                    readOnly
                    value={SUPABASE_SCHEMA_SQL}
                    onClick={(e) => e.currentTarget.select()}
                    spellCheck={false}
                    className="w-full h-44 rounded-lg bg-[#0d0d0f] border border-zinc-800 p-2 text-[11px] leading-relaxed font-mono text-zinc-200 resize-y focus:outline-none focus:border-violet-500/60"
                  />
                </div>
              )}
            </div>
            <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  <span>ИИ-помощник</span>
                </div>
                <button
                  type="button"
                  disabled={aiConnStatus === 'checking'}
                  onClick={() => void handleCheckAIConnection()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-700 hover:border-violet-500/50 text-[11px] font-medium text-zinc-200 hover:text-violet-200 disabled:opacity-50 transition-colors"
                >
                  {aiConnStatus === 'checking' ? 'Проверка…' : 'Проверить подключение'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => updateAiConfig({ mode: 'worker' })}
                  className={`py-1.5 px-2 rounded-lg border text-center transition-colors ${
                    aiConfig.mode === 'worker'
                      ? 'border-violet-500/60 bg-violet-500/15 text-violet-100 font-medium'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Cloudflare Worker (/api/ai)
                </button>
                <button
                  type="button"
                  onClick={() => updateAiConfig({ mode: 'custom' })}
                  className={`py-1.5 px-2 rounded-lg border text-center transition-colors ${
                    aiConfig.mode === 'custom'
                      ? 'border-violet-500/60 bg-violet-500/15 text-violet-100 font-medium'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Свой ключ (локально)
                </button>
              </div>
              {aiConfig.mode === 'custom' ? (
                <div className="space-y-1.5 text-[11px]">
                  <input
                    type="url"
                    value={aiConfig.customBaseUrl}
                    onChange={(e) => updateAiConfig({ customBaseUrl: e.target.value })}
                    placeholder="OpenAI-совместимый URL (напр. https://api.groq.com/openai/v1)"
                    className={`w-full px-2.5 py-1.5 rounded-lg border outline-none focus:border-violet-500/50 ${surfaceSubtle}`}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={aiConfig.customModel}
                      onChange={(e) => updateAiConfig({ customModel: e.target.value })}
                      placeholder="Модель (напр. llama-3.3-70b-versatile)"
                      className={`px-2.5 py-1.5 rounded-lg border outline-none focus:border-violet-500/50 ${surfaceSubtle}`}
                    />
                    <input
                      type="password"
                      value={aiConfig.customApiKey}
                      onChange={(e) => updateAiConfig({ customApiKey: e.target.value })}
                      placeholder="API-ключ (только в браузере)"
                      className={`px-2.5 py-1.5 rounded-lg border outline-none focus:border-violet-500/50 ${surfaceSubtle}`}
                    />
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    Ключ хранится только в localStorage этого браузера и никогда не отправляется в Supabase или JSON-экспорт.
                  </p>
                </div>
              ) : (
                <p className="text-[10px] text-zinc-500">
                  Использует секрет <code className="text-zinc-300">GEMINI_API_KEY</code> в Cloudflare Worker. Ключ не попадает в браузер.
                </p>
              )}
              {aiConnMessage && (
                <div
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                    aiConnStatus === 'ok'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : aiConnStatus === 'error'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-300'
                  }`}
                >
                  {aiConnMessage}
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <span className="text-[10px] text-zinc-500">
                Если PWA показывает старую версию
              </span>
              <button
                type="button"
                onClick={handleForceRefreshPWA}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 bg-zinc-900/70 text-[11px] text-zinc-200"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Обновить кэш</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: Архив пространств */}
      {showArchiveModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          {...backdropHandlers(() => setShowArchiveModal(false))}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-2xl ${surface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-amber-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Архив пространств ({archivedSpaces.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowArchiveModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {archivedSpaces.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Архив пуст. Отправленные в архив предметы появятся здесь.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {archivedSpaces.map((sp) => {
                  const spNodeIds = new Set(
                    db.nodes.filter((n) => n.space_id === sp.id).map((n) => n.id)
                  );
                  const spZoneIds = new Set(
                    (db.zones || []).filter((z) => z.space_id === sp.id).map((z) => z.id)
                  );
                  const notesCount = spNodeIds.size;
                  const cardsCount = db.cards.filter(
                    (c) => spNodeIds.has(c.node_id) || spZoneIds.has(c.node_id)
                  ).length;
                  return (
                    <div
                      key={sp.id}
                      className={`p-3 rounded-xl border flex flex-col gap-2.5 ${surfaceSubtle}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: sp.color }}
                          />
                          <span className="text-xs font-semibold text-zinc-100 truncate">
                            {sp.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                          {notesCount} зам. · {cardsCount} карт.
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            handleSwitchSpace(sp.id);
                            setShowArchiveModal(false);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-zinc-700 hover:border-zinc-500 text-[11px] text-zinc-200"
                        >
                          Открыть
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchiveSpace(sp.id, false)}
                          className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] text-emerald-200 font-medium"
                        >
                          Восстановить
                        </button>
                        {db.spaces.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowArchiveModal(false);
                              setConfirmModal({
                                type: 'delete_space',
                                spaceId: sp.id,
                                name: sp.name,
                              });
                            }}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                            title="Удалить"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ЛАЙТБОКС ИЗОБРАЖЕНИЯ */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          {...backdropHandlers(() => setLightboxImage(null))}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900/90 border border-zinc-700 text-zinc-200 hover:text-white"
            title="Закрыть (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
          <figure className="max-w-full max-h-full flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="max-w-[92vw] max-h-[85dvh] rounded-xl border border-zinc-800 object-contain shadow-2xl"
            />
            {lightboxImage.alt && (
              <figcaption className="text-xs text-zinc-400">{lightboxImage.alt}</figcaption>
            )}
          </figure>
        </div>
      )}

      {/* МОБИЛЬНОЕ МЕНЮ (slide-up sheet) */}
      {showMobileMenu && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end md:hidden"
          {...backdropHandlers(() => setShowMobileMenu(false))}
        >
          <div
            className="w-full rounded-t-2xl border-t border-zinc-800 bg-[#16161a] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-zinc-700 mx-auto" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-zinc-100">Меню</span>
              <button
                type="button"
                onClick={() => setShowMobileMenu(false)}
                className="p-1 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {spaceAllTags.length > 0 && (
              <div className={`p-2.5 rounded-xl border space-y-2 ${surfaceSubtle}`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-400"># Фильтр по тегам</span>
                  <div className="flex items-center gap-1.5">
                    {activeTagFilters.length >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTagFilterMode((m) => (m === 'or' ? 'and' : 'or'))
                        }
                        className="px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-violet-300"
                      >
                        {tagFilterMode === 'or' ? 'ИЛИ' : 'И'}
                      </button>
                    )}
                    {activeTagFilters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTagFilters([])}
                        className="text-[10px] text-rose-300"
                      >
                        Сбросить
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {spaceAllTags.map((t) => {
                    const active = activeTagFilterSet.has(t.key);
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => handleToggleTagFilter(t.key)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          active
                            ? 'bg-violet-600 text-white'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        #{t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 gap-1.5 text-xs">
              {activeSpace?.enableTimeline && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    setView((v) => (v === 'timeline' ? 'graph' : 'timeline'));
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-200 flex items-center gap-2.5 font-medium"
                >
                  <Clock className="w-4 h-4" />
                  <span>{view === 'timeline' ? 'Открыть Граф' : 'Открыть Таймлайн'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  handleCreateZone(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 flex items-center gap-2.5 font-medium"
              >
                <Frame className="w-4 h-4" />
                <span>+ Новая зона</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  setAiModalKind('notes');
                  setAiIncludeDates(Boolean(activeSpace?.enableTimeline));
                  setAiRawText('');
                  setPromptCopied(false);
                  setShowAIImportModal(true);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-violet-500/35 bg-violet-600/15 text-violet-200 flex items-center gap-2.5 font-medium"
              >
                <Sparkles className="w-4 h-4" />
                <span>Импорт заметок (ИИ)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  setShowSyncModal(true);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-zinc-200 flex items-center justify-between ${surfaceSubtle}`}
              >
                <span className="flex items-center gap-2.5 font-medium">
                  <Cloud className={`w-4 h-4 ${hasUnsyncedChanges || sbPending ? 'text-amber-300' : 'text-zinc-400'}`} />
                  {hasUnsyncedChanges || sbPending
                    ? 'Есть несохранённые правки'
                    : sbStatus === 'synced'
                    ? 'Сохранено (Supabase)'
                    : 'Синхронизация (Supabase)'}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    sbStatus === 'syncing' || sbPending || hasUnsyncedChanges
                      ? 'bg-amber-400 animate-pulse'
                      : sbStatus === 'error'
                      ? 'bg-rose-400'
                      : sbStatus === 'synced'
                      ? 'bg-emerald-400'
                      : 'bg-zinc-600'
                  }`}
                />
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleExportJSON();
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-zinc-200 flex items-center justify-center gap-1.5 ${surfaceSubtle}`}
                >
                  <Download className="w-4 h-4 text-zinc-400" />
                  <span>Экспорт</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-zinc-200 flex items-center justify-center gap-1.5 ${surfaceSubtle}`}
                >
                  <Upload className="w-4 h-4 text-zinc-400" />
                  <span>Импорт</span>
                </button>
              </div>
              <div className={`grid gap-1.5 ${archivedSpaces.length > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {archivedSpaces.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileMenu(false);
                      setShowArchiveModal(true);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-200 flex items-center justify-center gap-1.5`}
                  >
                    <Archive className="w-4 h-4" />
                    <span>Архив ({archivedSpaces.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleForceRefreshPWA();
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-zinc-300 flex items-center justify-center gap-1.5 ${surfaceSubtle}`}
                >
                  <RefreshCw className="w-4 h-4 text-zinc-400" />
                  <span>Обновить кэш</span>
                </button>
                <button
                  type="button"
                  onClick={toggleThemeMode}
                  className={`min-h-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 transition-colors ${surfaceSubtle} text-zinc-200`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-zinc-500/60 shrink-0"
                    style={{ backgroundColor: canvasBgHex }}
                  />
                  <span>{themeLabel}</span>
                </button>
                <button
                  type="button"
                  disabled={aiActionBusy === 'edges'}
                  onClick={() => {
                    setShowMobileMenu(false);
                    void handleSuggestEdgesAI();
                  }}
                  className={`col-span-2 min-h-[42px] px-3 rounded-xl border border-violet-500/35 bg-violet-600/10 text-violet-200 flex items-center justify-center gap-1.5 text-xs font-medium`}
                >
                  <GitBranch className="w-4 h-4" />
                  <span>Предложить связи (ИИ)</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    setSpaceForm({
                      name: '',
                      color: NODE_COLORS[db.spaces.length % NODE_COLORS.length].id,
                      enableTimeline: false,
                    });
                    setShowSpaceModal({ mode: 'create' });
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-zinc-200 flex items-center justify-center gap-1.5 ${surfaceSubtle}`}
                >
                  <FolderPlus className="w-4 h-4 text-zinc-400" />
                  <span>Пространство</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleFitView();
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-zinc-200 flex items-center justify-center gap-1.5 ${surfaceSubtle}`}
                >
                  <Maximize2 className="w-4 h-4 text-zinc-400" />
                  <span>Подогнать</span>
                </button>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${surfaceSubtle}`}>
                <span className="text-zinc-400 font-medium">Фокус</span>
                <div className="flex items-center gap-1">
                  {([0, 1, 2] as const).map((depth) => (
                    <button
                      key={depth}
                      type="button"
                      disabled={depth > 0 && !focusAnchorId}
                      onClick={() => {
                        setFocusDepth(depth);
                        setShowMobileMenu(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-medium disabled:opacity-40 ${
                        focusDepth === depth
                          ? 'bg-violet-600/30 text-violet-100 border border-violet-500/40'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      {depth === 0 ? 'Всё' : `${depth}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Тосты */}
      <div className="fixed bottom-12 right-3 z-50 flex flex-col gap-1.5 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium shadow-xl backdrop-blur-md ${
              t.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/35 text-emerald-200'
                : t.type === 'error'
                ? 'bg-rose-950/90 border-rose-500/35 text-rose-200'
                : 'bg-[#1c1c20]/95 border-zinc-700 text-zinc-200'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
