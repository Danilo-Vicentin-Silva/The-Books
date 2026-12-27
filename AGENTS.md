# AGENTS.md — TheBooks Studio

Guia técnico central para humanos e agentes que atuam neste repositório.

## Visão do Produto

**TheBooks Studio** é um estúdio completo de escrita, organização narrativa e diagramação de livros inspirado em [theautor.com](https://theautor.com). O projeto adota dois princípios inegociáveis:

1. **Offline-First & Soberania do Autor**: todos os manuscritos, capas, mapas, enciclopédias, histórico de atividades e preferências vivem localmente no navegador via **IndexedDB (Dexie)**. Nenhuma dependência externa ou servidor remoto é obrigatória em runtime.
2. **Foco em Autoria Humana**: o estúdio prioriza imersão literária, revisão assistida por regras determinísticas (repetições e continuidade) e rastreamento real do tempo e progresso de escrita por livro/capítulo — sem interferência de geração automática de texto.

## Stack Obrigatória

| Camada | Tecnologia | Uso |
| :--- | :--- | :--- |
| Base | React + TypeScript (`strict: true`) + Vite | SPA rápida com checagem estrita de tipos |
| Estilização | Tailwind CSS v4 (`@tailwindcss/vite`) + CSS Tokens | Layout responsivo e 6 skins dinâmicas via `[data-skin]` |
| Tipografia | `@fontsource/*` (local/offline) | `Cormorant Garamond`, `Lora`, `Plus Jakarta Sans`, `JetBrains Mono` |
| Persistência | Dexie + `dexie-react-hooks` (IndexedDB) | Banco local reativo, histórico e armazenamento de `Blob`s |
| Capas e Mapas | React Konva (`react-konva` + `konva`) | Capas editoriais (Fase 1/4) e mapas de fantasia em camadas (Fase 3) |
| Editor (Fase 2) | TipTap + ProseMirror | Página de livro, Modo Foco, detector de repetições e continuidade |
| Enredo (Fase 3) | React Flow (`@xyflow/react`) | Quadro visual de cartões de cenas conectados por fios narrativos |
| Exportação (Fase 4) | Gerador local de PDF de impressão + EPUB 3 (`jszip`) | PDF pronto para gráfica e e-book compatível com leitores digitais |

## Arquitetura de Pastas (Feature-Based)

```text
src/
├── app/                   # Shell principal (StudioLayout, navegação lateral)
├── components/ui/         # Primitivos reutilizáveis guiados por tokens de skin
├── db/                    # Instância Dexie (database.ts) e repositórios (repositories.ts)
├── features/
│   ├── library/           # Estante visual, grade, CRUD, histórico e workspace do livro
│   ├── covers/            # Renderizador de capas editoriais com React Konva
│   ├── skins/             # Catálogo das 6 skins, SkinProvider e SkinSelector
│   ├── radio/             # Engine Web Audio API, trilhas customizadas e player lateral
│   ├── editor/            # (Fase 2) TipTap em formato de página de livro e Modo Foco
│   ├── encyclopedia/      # (Fase 3) Fichas de universo e Pílulas flutuantes
│   ├── plotboard/         # (Fase 3) Quadro visual de enredo com React Flow
│   ├── maps/              # (Fase 3) Editor de mapas de fantasia com React Konva
│   └── typesetting/       # (Fase 4) Diagramação editorial e exportação PDF/EPUB
├── styles/                # Tokens das 6 skins (skins.css) e estilos base
└── types/                 # Tipos centrais do domínio (studio.ts)
```

## Modelo Conceitual do IndexedDB (`thebooks_studio_db`)

### Tabelas Ativas (Fase 1)
- `books`: metadados, gênero, status, palavras atuais/meta, sinopse, configuração de capa, datas de criação/atualização/abertura.
- `activities`: histórico cronológico por livro (`criacao`, `edicao`, `abertura`, `progresso`, `capa`, `exportacao`).
- `customTracks`: trilhas de áudio locais (`Blob`) ou URLs de stream configuradas pelo usuário para o Rádio Ambiente.
- `settings`: preferências globais persistidas (`activeSkin`, `radioTrackId`, `radioVolume`, `radioMuted`, `activeBookId`, `librarySort`, `libraryView`, `seeded`).

### Tabelas Previstas (Fases 2 a 4)
- `chapters`: capítulos ordenados, conteúdo JSON TipTap, metas e tempo de escrita.
- `encyclopediaEntries`: personagens, locais, facções, itens e regras do mundo.
- `storyPills`: notas rápidas vinculadas ao livro ou capítulo.
- `plotNodes` / `plotEdges`: nós de cenas/atos e conexões narrativas do quadro React Flow.
- `fantasyMaps`: cenas cartográficas Konva, camadas e pinos ligados à Enciclopédia.
- `writingSessions`: sessões detalhadas de escrita para o registro de autoria humana.

## Comandos

```bash
npm run dev               # Servidor local de desenvolvimento (Vite)
npm run typecheck         # Verificação estrita TypeScript (tsc -b --noEmit)
npm run lint              # ESLint em todos os arquivos .ts/.tsx
npm run build             # Checagem de tipos + build de produção em dist/
npm run preview           # Serve o build de produção localmente
npm run electron:dev      # Abre o build no aplicativo desktop Electron
npm run build:desktop     # Gera instalador executável (.exe/.dmg/.AppImage) em release/
npm run build:desktop:dir # Empacota app desktop sem instalador em release/
```

## Regras de Qualidade

1. **TypeScript estrito sem `any`**: tipar todas as entidades, props, callbacks e respostas do IndexedDB.
2. **Persistência confiável**: nenhuma entidade de usuário pode depender apenas de `useState`. Todo CRUD passa por `src/db/repositories.ts`.
3. **Sem URLs externas obrigatórias em runtime**: fontes e recursos visuais críticos devem ser empacotados localmente (`@fontsource`, SVGs e síntese Web Audio API).
4. **Tokens semânticos de skin**: proibido hardcodar cores de fundo/texto/borda nos componentes; sempre usar variáveis CSS definidas em `src/styles/skins.css`.
5. **Saúde de recursos**: revogar `ObjectURL`s criados para `Blob`s e limpar listeners/referências de `Image` ao desmontar componentes Konva.
6. **Validação obrigatória**: antes de concluir qualquer entrega, executar `npm run typecheck`, `npm run lint` e `npm run build`, além de validar visualmente e checar zero erros de console no navegador.
