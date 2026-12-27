import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { BookCoverCanvas } from '@/features/covers/BookCoverCanvas'
import {
  COVER_PRESETS,
  COVER_STYLES,
  getDefaultCover,
} from '@/features/covers/coverPresets'
import { BOOK_GENRES, BOOK_STATUS_META } from '@/features/library/libraryMeta'
import type { BookDraftInput } from '@/db/repositories'
import type { Book, BookGenre, BookStatus, CoverConfig } from '@/types/studio'

interface BookEditorModalProps {
  book?: Book | null
  onClose: () => void
  onSave: (draft: BookDraftInput) => Promise<void>
}

const ORNAMENTS: ReadonlyArray<{ id: CoverConfig['ornament']; label: string }> = [
  { id: 'crest', label: 'Brasão' },
  { id: 'star', label: 'Estrela' },
  { id: 'diamond', label: 'Losango' },
  { id: 'wave', label: 'Onda' },
  { id: 'none', label: 'Nenhum' },
]

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const img = new window.Image()
      img.onload = () => {
        const maxW = 540
        const scale = Math.min(1, maxW / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(result)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.84))
      }
      img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
      img.src = result
    }
    reader.onerror = () => reject(new Error('Falha ao carregar o arquivo.'))
    reader.readAsDataURL(file)
  })
}

export function BookEditorModal({
  book,
  onClose,
  onSave,
}: BookEditorModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [title, setTitle] = useState(book?.title ?? '')
  const [subtitle, setSubtitle] = useState(book?.subtitle ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [genre, setGenre] = useState<BookGenre>(book?.genre ?? 'Fantasia')
  const [status, setStatus] = useState<BookStatus>(book?.status ?? 'rascunho')
  const [synopsis, setSynopsis] = useState(book?.synopsis ?? '')
  const [currentWords, setCurrentWords] = useState(
    String(book?.currentWords ?? 0),
  )
  const [targetWords, setTargetWords] = useState(
    String(book?.targetWords ?? 60000),
  )
  const [cover, setCover] = useState<CoverConfig>(
    book?.cover ? { ...book.cover } : getDefaultCover(),
  )
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleCoverUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setErrorMsg(null)
    try {
      const dataUrl = await compressImageToDataUrl(file)
      setCover((prev) => ({ ...prev, customImageDataUrl: dataUrl }))
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao processar imagem da capa.',
      )
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) {
      setErrorMsg('Informe o título do livro.')
      return
    }
    setSubmitting(true)
    setErrorMsg(null)
    try {
      await onSave({
        title,
        subtitle,
        author,
        genre,
        status,
        synopsis,
        currentWords: Number(currentWords) || 0,
        targetWords: Math.max(100, Number(targetWords) || 60000),
        cover,
      })
      onClose()
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar livro no IndexedDB.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const fieldStyle = {
    backgroundColor: 'var(--surface-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--ink-primary)',
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-editor-title"
    >
      <div
        className="studio-panel max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border p-6"
        style={{ boxShadow: '0 32px 64px -20px rgba(0, 0, 0, 0.7)' }}
      >
        <div
          className="flex items-center justify-between border-b pb-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="book-editor-title"
              className="font-display text-3xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              {book ? 'Editar Livro e Capa' : 'Novo Livro na Estante'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Alterações são salvas automaticamente no banco local (IndexedDB).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg border p-2 transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
          {/* Coluna da Capa ao Vivo */}
          <div className="flex flex-col items-center gap-4">
            <BookCoverCanvas
              title={title || 'Título do Livro'}
              subtitle={subtitle || undefined}
              author={author || 'Autor(a)'}
              genre={genre}
              cover={cover}
              width={212}
              height={318}
            />

            <div className="flex w-full gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleCoverUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Enviar arte
              </button>
              {cover.customImageDataUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    setCover((prev) => ({
                      ...prev,
                      customImageDataUrl: undefined,
                    }))
                  }
                  aria-label="Remover imagem da capa"
                  className="rounded-lg border p-2"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--badge-danger)',
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="w-full space-y-2">
              <span
                className="block text-[10px] font-semibold tracking-[0.14em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                Paletas rápidas
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setCover((prev) => ({
                        ...prev,
                        backgroundColor: preset.config.backgroundColor,
                        secondaryColor: preset.config.secondaryColor,
                        accentColor: preset.config.accentColor,
                        textColor: preset.config.textColor,
                      }))
                    }
                    title={preset.label}
                    className="flex h-7 items-center justify-center rounded-md border"
                    style={{
                      background: `linear-gradient(135deg, ${preset.config.backgroundColor}, ${preset.config.secondaryColor})`,
                      borderColor:
                        cover.backgroundColor === preset.config.backgroundColor
                          ? preset.config.accentColor
                          : 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.config.accentColor }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Coluna de Campos */}
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="book-title-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Título do livro *
                </label>
                <input
                  id="book-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: O Eco das Estrelas Esquecidas"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="book-subtitle-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Subtítulo
                </label>
                <input
                  id="book-subtitle-input"
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Volume I, edição ou frase curta"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="book-author-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Autor(a)
                </label>
                <input
                  id="book-author-input"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Seu nome ou pseudônimo"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="book-genre-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Gênero
                </label>
                <select
                  id="book-genre-input"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as BookGenre)}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                >
                  {BOOK_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-status-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Status
                </label>
                <select
                  id="book-status-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookStatus)}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                >
                  {(Object.keys(BOOK_STATUS_META) as BookStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {BOOK_STATUS_META[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-words-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Palavras atuais
                </label>
                <input
                  id="book-words-input"
                  type="number"
                  min={0}
                  value={currentWords}
                  onChange={(e) => setCurrentWords(e.target.value)}
                  className="font-mono-meta w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="book-target-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Meta de palavras
                </label>
                <input
                  id="book-target-input"
                  type="number"
                  min={100}
                  step={1}
                  value={targetWords}
                  onChange={(e) => setTargetWords(e.target.value)}
                  className="font-mono-meta w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={fieldStyle}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="book-synopsis-input"
                className="mb-1 block text-xs font-medium"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Sinopse
              </label>
              <textarea
                id="book-synopsis-input"
                rows={3}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Resumo da história, conflito central e atmosfera..."
                className="font-editorial w-full rounded-lg border px-3 py-2 text-sm outline-none"
                style={fieldStyle}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cover-style-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Estilo da capa
                </label>
                <select
                  id="cover-style-input"
                  value={cover.style}
                  onChange={(e) =>
                    setCover((prev) => ({
                      ...prev,
                      style: e.target.value as CoverConfig['style'],
                    }))
                  }
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                  style={fieldStyle}
                >
                  {COVER_STYLES.map((style) => (
                    <option key={style.id} value={style.id}>
                      {style.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cover-ornament-input"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Ornamento
                </label>
                <select
                  id="cover-ornament-input"
                  value={cover.ornament}
                  onChange={(e) =>
                    setCover((prev) => ({
                      ...prev,
                      ornament: e.target.value as CoverConfig['ornament'],
                    }))
                  }
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                  style={fieldStyle}
                >
                  {ORNAMENTS.map((orn) => (
                    <option key={orn.id} value={orn.id}>
                      {orn.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['backgroundColor', 'Fundo'],
                  ['secondaryColor', 'Sombra'],
                  ['accentColor', 'Acento'],
                  ['textColor', 'Texto'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex flex-col gap-1 text-[10px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {label}
                  <input
                    type="color"
                    value={cover[key]}
                    onChange={(e) =>
                      setCover((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="h-8 w-full cursor-pointer rounded border p-0.5"
                    style={fieldStyle}
                  />
                </label>
              ))}
            </div>

            {errorMsg ? (
              <p
                role="alert"
                className="rounded-lg px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'rgba(217, 93, 93, 0.14)',
                  color: 'var(--badge-danger)',
                }}
              >
                {errorMsg}
              </p>
            ) : null}

            <div
              className="flex justify-end gap-2 border-t pt-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border px-4 py-2 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg px-5 py-2 text-xs font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                {submitting
                  ? 'Salvando...'
                  : book
                    ? 'Salvar alterações'
                    : 'Criar livro'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
