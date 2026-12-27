export interface OutlineBeatTemplate {
  title: string
  synopsis: string
  color: string
}

export interface OutlineStructurePreset {
  id: string
  name: string
  beats: OutlineBeatTemplate[]
}

export const OUTLINE_COLOR_PALETTE = [
  '#6b9fd6',
  '#c9a84c',
  '#9b7fd4',
  '#5fa87a',
  '#d97736',
  '#d46a6a',
  '#45a8a0',
  '#6ee7b7',
] as const

export const OUTLINE_STRUCTURE_PRESETS: readonly OutlineStructurePreset[] = [
  {
    id: 'save-the-cat',
    name: 'Save the Cat (15 Beats)',
    beats: [
      { title: 'Imagem de Abertura', synopsis: 'Retrato inicial do protagonista e do mundo antes da mudança.', color: '#6b9fd6' },
      { title: 'Tema Declarado', synopsis: 'Alguém menciona a lição moral ou conflito central.', color: '#c9a84c' },
      { title: 'Setup', synopsis: 'Rotina, falhas, aliados e o que está em jogo.', color: '#6b9fd6' },
      { title: 'Catalisador', synopsis: 'O evento que quebra a normalidade.', color: '#d97736' },
      { title: 'Debate', synopsis: 'Hesitação antes de aceitar o chamado.', color: '#9b7fd4' },
      { title: 'Quebrar para o Ato II', synopsis: 'Escolha irreversível e entrada no novo mundo.', color: '#5fa87a' },
      { title: 'História B', synopsis: 'Relacionamento ou subtrama que carrega o tema.', color: '#45a8a0' },
      { title: 'Diversão e Jogos', synopsis: 'A promessa da premissa em ação.', color: '#c9a84c' },
      { title: 'Ponto Médio', synopsis: 'Vitória falsa ou derrota falsa que eleva as apostas.', color: '#d97736' },
      { title: 'Vilões Aproximam-se', synopsis: 'Pressão externa e rachaduras internas.', color: '#d46a6a' },
      { title: 'Tudo Está Perdido', synopsis: 'Queda máxima e sensação de derrota.', color: '#d46a6a' },
      { title: 'Noite Escura da Alma', synopsis: 'Reflexão dolorosa antes da epifania.', color: '#9b7fd4' },
      { title: 'Quebrar para o Ato III', synopsis: 'Nova compreensão unindo a história A e B.', color: '#5fa87a' },
      { title: 'Finale', synopsis: 'Confronto definitivo e transformação.', color: '#6ee7b7' },
      { title: 'Imagem Final', synopsis: 'Espelho da abertura mostrando o quanto mudou.', color: '#6b9fd6' },
    ],
  },
  {
    id: 'three-acts',
    name: 'Três Atos',
    beats: [
      { title: 'Exposição', synopsis: 'Apresentação do mundo, protagonista e desejo.', color: '#6b9fd6' },
      { title: 'Incidente Incitante', synopsis: 'Acontecimento que desequilibra a vida comum.', color: '#c9a84c' },
      { title: 'Ponto de Virada 1', synopsis: 'Decisão que lança o protagonista no Ato II.', color: '#5fa87a' },
      { title: 'Complicações Crescentes', synopsis: 'Tentativas, obstáculos e novas alianças.', color: '#9b7fd4' },
      { title: 'Ponto Médio', synopsis: 'Revelação ou reviravolta central.', color: '#d97736' },
      { title: 'Crise', synopsis: 'O momento mais difícil e perda aparente.', color: '#d46a6a' },
      { title: 'Clímax', synopsis: 'Batalha ou escolha definitiva.', color: '#6ee7b7' },
      { title: 'Resolução', synopsis: 'Consequências e novo equilíbrio.', color: '#6b9fd6' },
    ],
  },
  {
    id: 'heros-journey',
    name: 'Jornada do Herói',
    beats: [
      { title: 'O Mundo Comum', synopsis: 'A vida cotidiana antes da aventura.', color: '#6b9fd6' },
      { title: 'Chamado à Aventura', synopsis: 'O problema ou desafio é revelado.', color: '#c9a84c' },
      { title: 'Recusa do Chamado', synopsis: 'Medo ou dúvida segura o protagonista.', color: '#9b7fd4' },
      { title: 'Encontro com o Mentor', synopsis: 'Guia oferece conhecimento ou amuleto.', color: '#5fa87a' },
      { title: 'Cruzando o Limiar', synopsis: 'Entrada definitiva no mundo especial.', color: '#c9a84c' },
      { title: 'Provas, Aliados, Inimigos', synopsis: 'Primeiros testes e regras do novo universo.', color: '#45a8a0' },
      { title: 'A Provação', synopsis: 'Confronto central com a maior sombra.', color: '#d46a6a' },
      { title: 'Recompensa', synopsis: 'Conquista da espada, verdade ou segredo.', color: '#c9a84c' },
      { title: 'O Caminho de Volta', synopsis: 'Retorno sob perseguição ou risco renovado.', color: '#d97736' },
      { title: 'Ressurreição', synopsis: 'Último teste purificador do herói.', color: '#9b7fd4' },
      { title: 'Retorno com o Elixir', synopsis: 'O herói volta transformado para ajudar seu mundo.', color: '#6ee7b7' },
    ],
  },
  {
    id: 'story-circle',
    name: 'Story Circle (8 Passos)',
    beats: [
      { title: '1. Você (Conforto)', synopsis: 'O personagem em sua zona conhecida.', color: '#6b9fd6' },
      { title: '2. Necessidade', synopsis: 'Algo falta ou surge um desejo urgente.', color: '#c9a84c' },
      { title: '3. Partida', synopsis: 'Cruza a fronteira para o desconhecido.', color: '#5fa87a' },
      { title: '4. Busca', synopsis: 'Adaptação, erros e aprendizado.', color: '#9b7fd4' },
      { title: '5. Encontro', synopsis: 'Consegue o que buscava.', color: '#45a8a0' },
      { title: '6. Preço', synopsis: 'Paga um custo alto pela conquista.', color: '#d46a6a' },
      { title: '7. Retorno', synopsis: 'Volta ao ponto de partida.', color: '#d97736' },
      { title: '8. Mudança', synopsis: 'Carrega a transformação permanente.', color: '#6ee7b7' },
    ],
  },
  {
    id: 'seven-points',
    name: 'Sete Pontos',
    beats: [
      { title: 'Gancho', synopsis: 'Oposto do estado final da jornada.', color: '#6b9fd6' },
      { title: 'Virada 1', synopsis: 'Empurra a história para o conflito.', color: '#c9a84c' },
      { title: 'Aperto 1', synopsis: 'Primeira grande pressão do antagonista.', color: '#d97736' },
      { title: 'Ponto Médio', synopsis: 'Passa da reação para a ação ativa.', color: '#5fa87a' },
      { title: 'Aperto 2', synopsis: 'Perde o apoio ou plano principal.', color: '#d46a6a' },
      { title: 'Virada 2', synopsis: 'Encontra a peça final para vencer.', color: '#9b7fd4' },
      { title: 'Resolução', synopsis: 'Conclusão do arco principal.', color: '#6ee7b7' },
    ],
  },
  {
    id: 'kishotenketsu',
    name: 'Kishōtenketsu',
    beats: [
      { title: 'Ki — Introdução', synopsis: 'Apresenta personagens e atmosfera sem conflito forçado.', color: '#6b9fd6' },
      { title: 'Shō — Desenvolvimento', synopsis: 'Aprofunda relações e padrões do cotidiano.', color: '#5fa87a' },
      { title: 'Ten — Reviravolta', synopsis: 'Um elemento inesperado muda o ângulo de tudo.', color: '#d97736' },
      { title: 'Ketsu — Conclusão', synopsis: 'Reconcilia os elementos anteriores sob nova luz.', color: '#6ee7b7' },
    ],
  },
  {
    id: 'fichtean',
    name: 'Fichtean / Crises',
    beats: [
      { title: 'Crise I', synopsis: 'Começa direto no conflito.', color: '#d97736' },
      { title: 'Crise II', synopsis: 'Tentativa falha que dobra a tensão.', color: '#d46a6a' },
      { title: 'Crise III', synopsis: 'Segredo exposto ou traição.', color: '#9b7fd4' },
      { title: 'Crise IV', synopsis: 'Confronto no limite do possível.', color: '#d46a6a' },
      { title: 'Clímax', synopsis: 'Ponto máximo de escalada.', color: '#6ee7b7' },
      { title: 'Queda Rápida', synopsis: 'Breve respiro e consequência final.', color: '#6b9fd6' },
    ],
  },
  {
    id: 'romance',
    name: 'Romance / Relação',
    beats: [
      { title: 'Meet-Cute / Encontro', synopsis: 'Primeiro encontro memorável.', color: '#d46a6a' },
      { title: 'Atração & Fuga', synopsis: 'Resistência emocional ou obstáculo inicial.', color: '#9b7fd4' },
      { title: 'Aproximação', synopsis: 'Momentos compartilhados e vulnerabilidade.', color: '#45a8a0' },
      { title: 'Primeiro Beijo / Marco', synopsis: 'A conexão se torna inegável.', color: '#c9a84c' },
      { title: 'Ruptura / Mal-entendido', synopsis: 'Feridas antigas separam o casal.', color: '#d46a6a' },
      { title: 'Grande Gesto', synopsis: 'Escolha corajosa pelo amor.', color: '#6ee7b7' },
      { title: 'Final Feliz / Agridoce', synopsis: 'Novo capítulo juntos.', color: '#6b9fd6' },
    ],
  },
  {
    id: 'mystery',
    name: 'Mistério / Investigação',
    beats: [
      { title: 'O Crime / Enigma', synopsis: 'O fato inexplicável abre a investigação.', color: '#d46a6a' },
      { title: 'Primeiras Pistas', synopsis: 'Suspeitos iniciais e detalhes fora do lugar.', color: '#c9a84c' },
      { title: 'Pista Falsa', synopsis: 'Uma teoria convincente leva ao beco errado.', color: '#9b7fd4' },
      { title: 'Nova Testemunha / Virada', synopsis: 'Segundo crime ou revelação crítica.', color: '#d97736' },
      { title: 'Reconstituição', synopsis: 'As peças se encaixam na mente do detetive.', color: '#5fa87a' },
      { title: 'Confronto & Revelação', synopsis: 'A verdade é exposta e o culpado reage.', color: '#6ee7b7' },
    ],
  },
  {
    id: 'snowflake',
    name: 'Snowflake / Planejamento',
    beats: [
      { title: 'Frase-Resumo', synopsis: 'Toda a premissa em uma única frase.', color: '#6b9fd6' },
      { title: 'Parágrafo de 5 Frases', synopsis: 'Setup, 3 desastres e o desfecho.', color: '#5fa87a' },
      { title: 'Arcos dos Personagens', synopsis: 'Desejo, conflito e epifania de cada peça central.', color: '#c9a84c' },
      { title: 'Sinopse Expandida', synopsis: 'Desenvolvimento completo de cada ato.', color: '#9b7fd4' },
      { title: 'Lista de Cenas', synopsis: 'Quebra cena por cena pronta para o Manuscrito.', color: '#6ee7b7' },
    ],
  },
]
