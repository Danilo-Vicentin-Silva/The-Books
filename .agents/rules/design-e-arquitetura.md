---
trigger: model_decision
description: Diretrizes de componentização modular, persistência offline-first no IndexedDB (Dexie) e estética editorial imersiva para o TheBooks Studio.
---

# Design e Arquitetura — TheBooks Studio

Aplique estas diretrizes sempre que criar ou alterar componentes, estilos, camadas de dados ou novas funcionalidades do estúdio.

## 1. Componentização Modular por Feature

- Organize cada domínio dentro de `src/features/<dominio>/` (ex.: `library`, `covers`, `skins`, `radio`, `editor`, `encyclopedia`, `plotboard`, `maps`, `typesetting`).
- Mantenha componentes de interface focados em apresentação e interação; coloque queries e mutações de banco em `src/db/repositories.ts`.
- Use hooks reativos do Dexie (`useLiveQuery`) para que a UI reflita automaticamente mudanças no IndexedDB sem sincronização manual duplicada.
- Evite arquivos monolíticos: se uma tela passar de ~350 linhas ou misturar renderização canvas, formulário e lógica de persistência, separe em subcomponentes coesos.

## 2. Estado Persistido no IndexedDB

- **Fonte única de verdade**: livros, capítulos, capas, histórico de atividades, configurações de skin, preferências do rádio, faixas locais, enciclopédia, enredo e mapas devem residir no IndexedDB via Dexie.
- Separe estado efêmero de UI (modal aberto, filtro de busca instantâneo, popover expandido) do estado durável do autor.
- Sempre que uma operação alterar mais de uma tabela (ex.: editar livro e registrar item em `activities`, ou excluir livro e limpar histórico relacionado), envolva em `db.transaction('rw', ...)`.
- Trate `Blob`s e `ObjectURL`s com disciplina: crie URLs apenas quando necessário e execute `URL.revokeObjectURL` no cleanup de efeitos ou ao trocar/remover a faixa.
- Versione evoluções do schema Dexie (`db.version(2).stores(...)`) com migrações seguras que preservem integralmente os dados existentes do usuário.
- Use flag explícita (`seeded`) para dados de exemplo iniciais, evitando recriar livros demonstrativos que o autor excluiu.

## 3. Estética Imersiva (Sem Cara de Template Genérico)

- **Proibido visual genérico de dashboard SaaS**: nada de cartões brancos planos sem textura, azul corporativo padrão, sombras excessivamente duras ou excesso de badges coloridos competindo com a leitura.
- **Tokens semânticos de skin obrigatórios**: toda cor de fundo, superfície, papel, borda, tinta e acento deve vir de variáveis CSS definidas em `src/styles/skins.css` sob `html[data-skin="..."]` (`--surface-canvas`, `--surface-sidebar`, `--surface-elevated`, `--surface-paper`, `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--accent-primary`, `--accent-secondary`, `--border-subtle`, `--shelf-top`, `--shelf-edge`).
- **Pareamento tipográfico editorial**:
  - Títulos literários e capas: `--font-display` (`Cormorant Garamond`).
  - Corpo de leitura/manuscrito/sinopse: `--font-serif` (`Lora`).
  - Controles silenciosos de UI: `--font-sans` (`Plus Jakarta Sans`).
  - Contadores, metadados técnicos e timestamps: `--font-mono` (`JetBrains Mono`).
- **Atmosfera e materialidade**:
  - Use iluminação radial sutil, profundidade de prateleira na Biblioteca, contraste confortável tanto nas skins escuras (*Covil do Dragão*, *Cyberpunk*, *Vanta Gold*, *Floresta de Cedros*) quanto nas skins claras (*Romance*, *Papel*).
  - Respeite contraste mínimo legível em todos os 6 temas — valide especialmente botões primários, labels secundários e placeholders sobre superfícies claras e escuras.
- **Controles silenciosos (*progressive disclosure*)**: ferramentas avançadas ficam organizadas em painéis, popovers ou modais limpos para manter o palco principal focado nos livros e na escrita.
