import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Feather,
  Pause,
  Pin,
  PinOff,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react'
import { updateSettings } from '@/db/repositories'

const WRITING_CHALLENGES: ReadonlyArray<{
  tag: string
  prompt: string
  goalHint: string
}> = [
  {
    tag: 'Atmosfera',
    prompt:
      'Descreva um lugar familiar durante a chuva usando apenas sons, cheiros e texturas — sem citar cores.',
    goalHint: 'Foco sensorial · 180 palavras',
  },
  {
    tag: 'Diálogo',
    prompt:
      'Dois aliados escondem a mesma verdade enquanto jantam juntos. Escreva a conversa sem que nenhum diga o assunto real.',
    goalHint: 'Subtexto · 220 palavras',
  },
  {
    tag: 'Abertura',
    prompt:
      'Comece uma cena exatamente no segundo depois de uma porta bater. Quem saiu e o que ficou sobre a mesa?',
    goalHint: 'Gancho imediato · 200 palavras',
  },
  {
    tag: 'Memória',
    prompt:
      'Um objeto quebrado devolve ao protagonista uma lembrança que ele preferia manter trancada.',
    goalHint: 'Introspecção · 190 palavras',
  },
  {
    tag: 'Conflito',
    prompt:
      'Seu antagonista oferece uma ajuda genuína e sem armadilhas. Como o protagonista reage?',
    goalHint: 'Tensão moral · 240 palavras',
  },
  {
    tag: 'Mundo',
    prompt:
      'Crie uma superstição cotidiana de uma cidade fictícia e mostre um morador obedecendo a ela sem pensar.',
    goalHint: 'Worldbuilding · 170 palavras',
  },
  {
    tag: 'Ritmo',
    prompt:
      'Escreva uma fuga de um parágrafo inteiro usando apenas frases curtas. Depois desacelere em uma frase longa.',
    goalHint: 'Cadência · 160 palavras',
  },
  {
    tag: 'Segredo',
    prompt:
      'Uma carta endereçada ao nome errado revela uma escolha antiga. Mostre o momento em que o leitor decide abri-la.',
    goalHint: 'Virada · 210 palavras',
  },
]

const TEN_MINUTES_SEC = 10 * 60

interface WritingChallengeCardProps {
  challengeIndex: number
  pinnedChallengeIndex: number | null
  onWriteNow: () => void
}

export function WritingChallengeCard({
  challengeIndex,
  pinnedChallengeIndex,
  onWriteNow,
}: WritingChallengeCardProps) {
  const activeIdx =
    pinnedChallengeIndex !== null &&
    pinnedChallengeIndex >= 0 &&
    pinnedChallengeIndex < WRITING_CHALLENGES.length
      ? pinnedChallengeIndex
      : ((challengeIndex % WRITING_CHALLENGES.length) + WRITING_CHALLENGES.length) %
        WRITING_CHALLENGES.length

  const isPinned = pinnedChallengeIndex === activeIdx
  const challenge = WRITING_CHALLENGES[activeIdx]

  const [secondsLeft, setSecondsLeft] = useState(TEN_MINUTES_SEC)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const secs = String(secondsLeft % 60).padStart(2, '0')

  const stepIndex = (delta: -1 | 1) => {
    const next =
      (activeIdx + delta + WRITING_CHALLENGES.length) % WRITING_CHALLENGES.length
    void updateSettings({
      challengeIndex: next,
      pinnedChallengeIndex: isPinned ? next : pinnedChallengeIndex,
    })
  }

  const togglePin = () => {
    void updateSettings({
      pinnedChallengeIndex: isPinned ? null : activeIdx,
      challengeIndex: activeIdx,
    })
  }

  return (
    <section
      aria-label="Desafio de 10 minutos"
      className="studio-panel flex flex-col justify-between gap-4 rounded-2xl border p-5"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Timer className="h-3.5 w-3.5" />
            Desafio de 10 Minutos
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepIndex(-1)}
              aria-label="Desafio anterior"
              className="rounded-md border p-1"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stepIndex(1)}
              aria-label="Próximo desafio"
              className="rounded-md border p-1"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={togglePin}
              aria-pressed={isPinned}
              aria-label={isPinned ? 'Desafixar desafio' : 'Fixar desafio'}
              title={isPinned ? 'Desafio fixado' : 'Fixar este desafio'}
              className="rounded-md border p-1"
              style={{
                backgroundColor: isPinned ? 'var(--accent-soft)' : 'transparent',
                borderColor: isPinned
                  ? 'var(--accent-primary)'
                  : 'var(--border-subtle)',
                color: isPinned ? 'var(--accent-primary)' : 'var(--ink-secondary)',
              }}
            >
              {isPinned ? (
                <PinOff className="h-3.5 w-3.5" />
              ) : (
                <Pin className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            {challenge.tag}
          </span>
          <span
            className="font-mono-meta text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            #{activeIdx + 1}/{WRITING_CHALLENGES.length} · {challenge.goalHint}
          </span>
        </div>

        <p
          className="font-editorial text-sm leading-relaxed"
          style={{ color: 'var(--ink-primary)' }}
        >
          &ldquo;{challenge.prompt}&rdquo;
        </p>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="font-mono-meta rounded-lg border px-2.5 py-1 text-sm font-semibold tabular-nums"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: secondsLeft === 0 ? 'var(--badge-success)' : 'var(--ink-primary)',
            }}
          >
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) setSecondsLeft(TEN_MINUTES_SEC)
              setRunning((prev) => !prev)
            }}
            aria-label={running ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            className="rounded-lg border p-1.5"
            style={{
              backgroundColor: running ? 'var(--accent-soft)' : 'transparent',
              borderColor: running
                ? 'var(--accent-primary)'
                : 'var(--border-subtle)',
              color: running ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false)
              setSecondsLeft(TEN_MINUTES_SEC)
            }}
            aria-label="Reiniciar cronômetro"
            className="rounded-lg border p-1.5"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-muted)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onWriteNow}
          className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--ink-on-accent)',
          }}
        >
          <Feather className="h-3.5 w-3.5" />
          Escrever agora
        </button>
      </div>
    </section>
  )
}
