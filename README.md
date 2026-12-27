# TheBooks Studio

Estúdio completo, **offline-first** e focado em **autoria humana** para escrita, organização narrativa, construção de mundos, cartografia de fantasia, diagramação editorial e exportação de livros em **PDF de impressão** e **EPUB 3**.

> Todos os manuscritos, capítulos, versões, fichas de universo, quadros de enredo, mapas, capas, agenda e preferências ficam salvos **localmente no seu dispositivo** via **IndexedDB (Dexie)** — sem servidores obrigatórios, sem chaves de API e sem geração automática de texto.

---

## Principais Funcionalidades

### Biblioteca & Atmosfera
- **Estante visual cinematográfica** com palco de livro **3D interativo** e modal **Todos os Projetos** (busca, ordenação, criação, edição e histórico de atividades).
- **12 Skins dinâmicas** (incluindo *Esmeralda Abissal* e a clara *Marfim Editorial*) que transformam instantaneamente paleta, iluminação e atmosfera via CSS tokens.
- **Leitor folheável** para pré-visualizar o livro como páginas abertas reais.

### Manuscrito & Revisão Determinística
- Editor **TipTap** em formato de **página real de livro** com recuo de primeira linha, letra capitular opcional, controle de fonte/entrelinha, **Modo Foco** e cálculo em tempo real de palavras, tempo de leitura e páginas estimadas (`16×23 cm`).
- **Auto-link do Universo**: menções a personagens/locais ganham pílula clicável com edição inline sem sair do texto.
- **Revisão 100% local e determinística**: detector de palavras repetidas com destaque no capítulo e verificador de continuidade (*Checar furos*) baseado nos atributos cadastrados na Wiki.
- **Histórico de versões** por capítulo e **importação de arquivos `.docx`** (`mammoth`).

### Novels (Multi-Idioma)
- Envio direto de trechos ou capítulos para projetos de **Novels** com abas por idioma, organização por **Volume / Arco / Capítulo / Status**, link de publicação (`POSTADO EM`), sincronização com o capítulo de origem e cópia limpa para Wattpad/Spirit.

### Universo (Wiki)
- Categorias catalogadas (`Personagens`, `Locais`, `Grupos`, `Objetos`, `Lore`, `Calendário`, `Idiomas`, `Glossário`, `Segredos`) agrupadas por subdivisão.
- **Filmstrip horizontal de retratos** no topo da ficha aberta + editor **Bento** em 2 colunas (`Descrição física`, `Personalidade`, `Arco`, `Aliados`, `Inimigos`, `Notas livres`, `Frase marcante` e `Atributos`).
- **Acervo visual**, **Diagnóstico**, **Unificar**, **Sem ficha** e **Lixeira** com restauração.

### Roteiro & Enredo
- **Roteiro** em modos **Lista** e **Corkboard** com **10 estruturas narrativas prontas** (*Jornada do Herói*, *Save the Cat*, *Três Atos*, *Story Circle*, *Sete Pontos*, *Kishōtenketsu*, etc.) e suporte a **templates personalizados**.
- **Enredo** (**React Flow**) em canvas 100% em largura total com edição inline nos cartões, molduras de **Grupo** translúcidas e redimensionáveis, múltiplas abas e **Legenda das Conexões** com cores customizáveis.

### Estúdio Cartográfico de Mapas
- Suporte a **múltiplos mapas por livro**, alternância entre estilos **`Aquarela`** e **`Clássicos`**, grades (**Sem / Quadrada / Hexagonal / Pontos**), **Desfazer/Refazer**, inclinação **3D** e **zoom/pan**.
- **Gerador Procedural de Mundos** (*Continente*, *Arquipélago*, *Dois Reinos*, *Costa & Baía*, *Pangeia* e *Folha limpa*) com semente aleatória, costas orgânicas, anéis de onda e geração opcional de montanhas, florestas, rios e cidades iniciais.
- **Esculpir costas** (`+ Terra` / `- Mar`), **15 pincéis texturizados** com opacidade, suavidade e recorte automático na terra (`Só terra`), **Caminhos vetoriais** (*Rio*, *Estrada*, *Rota Marítima*, *Fronteira*) e **régua `Medir`** (distância em km/léguas e tempo a pé, cavalo e navio).
- **30 carimbos categorizados** (`1×` e `Spray`) com espelhamento, duplicação, rotação, trava e vínculo com fichas do Universo.
- Moldura dupla graduada (lat/lon), **rosa dos ventos de 8 pontas**, **cartucho de título + escala**, painel de **8 camadas**, imagem guia (rascunho) e exportação em **PNG HD (`2×`)** e **Impressão (`3×`)**.

### Diagramação, Capa & Exportação
- Hub com **`DIAGRAMAR LIVRO`** e **`DIAGRAMAR CAPA`**.
- Editor de miolo em **spread duplo WYSIWYG** com **réguas em mm**, guias de margem, catálogo pesquisável de **24 ornamentos SVG**, inserção de arte com **escorrido nas bordas** (dissolve na página), desfoque e modo página dupla.
- **Estúdio de Capa estilo Canva** (`React Konva`) com cálculo automático de **lombada** por gramatura de papel, sangria e marcas de corte.
- Exportação real local em **PDF de impressão** (`pdf-lib`, margens espelhadas) e **EPUB 3** (`jszip`, capa embutida e metadados).

### Agenda — Rumo ao Lançamento
- Card hero com **anel luminoso de contagem regressiva**, trilha interativa de **6 etapas** (*Escrever*, *Revisar*, *Diagramar*, *Capa*, *Criativos*, *Lançar*), colunas **`HOJE` / `AMANHÃ` / `NO HORIZONTE`** e visão mensal de **Calendário**.

### Música — Ecos Universais
- Mapa estelar interativo com **16 paisagens sonoras únicas** sintetizadas em tempo real via **Web Audio API** (com bus estéreo de delay/reverb), modo **Catálogo** filtrável por gênero, **mixer independente de 5 camadas de ambiente** (*Chuva*, *Lareira*, *Vento*, *Trovoada*, *Vinil*), visualizador reativo de 12 barras, temporizador (`15m–60m`) e pílula *Tocando agora* na barra superior.
- Também aceita **áudios locais** (salvos no IndexedDB) e **URLs de stream**.

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| Interface | React 19 + TypeScript (`strict: true`) + Vite 8 |
| Estilo & Fontes | Tailwind CSS v4 + CSS Tokens + `@fontsource/*` (`latin` / `latin-ext` local) |
| Persistência | Dexie + `dexie-react-hooks` (IndexedDB `thebooks_studio_db`, v8) |
| Editor | TipTap + ProseMirror |
| Enredo | React Flow (`@xyflow/react`) |
| Capas & Mapas | React Konva (`react-konva` + `konva`) |
| Exportação / Importação | `pdf-lib`, `jszip` e `mammoth` (carregados sob demanda) |
| Desktop | Electron + `electron-builder` (NSIS `.exe`, `.dmg`, `.AppImage`) |

---

## Estrutura de Pastas

```text
├── electron/               # Processo principal e preload seguro (IPC da Arca Automática)
├── src/
│   ├── app/                # Shell principal, busca global (Ctrl+K) e A Arca & Configurações
│   ├── db/                 # Schema Dexie (database.ts) e repositórios (repositories.ts)
│   ├── features/
│   │   ├── agenda/         # Rumo ao Lançamento (Dia a dia + Calendário)
│   │   ├── covers/         # Renderizador de capas, Estúdio Canva e Livro 3D
│   │   ├── editor/         # TipTap, Modo Foco, revisão, Pílulas e Novels
│   │   ├── encyclopedia/   # Universo (Filmstrip + Bento + Acervo + Diagnóstico)
│   │   ├── library/        # Biblioteca, Estante 3D e BookWorkspaceView
│   │   ├── maps/           # Gerador procedural, texturas, 30 carimbos e moldura
│   │   ├── outline/        # Roteiro (Lista / Corkboard + 10 modelos)
│   │   ├── plotboard/      # Enredo (React Flow em tela cheia + grupos + legenda)
│   │   ├── radio/          # Engine Web Audio API, 16 faixas, mixer e Ecos Universais
│   │   ├── skins/          # Catálogo das 12 skins, SkinProvider e popover
│   │   └── typesetting/    # Hub, spread duplo mm, 24 ornamentos SVG, PDF e EPUB
│   ├── styles/             # Tokens das skins (skins.css)
│   └── types/              # Tipagens centrais do domínio (studio.ts)
├── AGENTS.md               # Convenções técnicas do projeto
└── docs/ROADMAP.md         # Histórico de planejamento em fases
```

---

## Armazenamento & A Arca Automática

O salvamento funciona em **duas camadas**:

1. **Salvamento automático em tempo real (IndexedDB)**: cada edição persiste instantaneamente no banco local (no app desktop Windows, isolado em `%APPDATA%\thebooks-studio\`).
2. **A Arca Automática (Backup JSON em pasta)**: no app Desktop (**Electron**), você pode escolher qualquer pasta do computador (por exemplo, sua pasta sincronizada do **Google Drive** ou **OneDrive**). O estúdio salva cópias periódicas `thebooks-arca-AAAAMMDD-HHMMSS.json`, mantém automaticamente a quantidade configurada e permite restaurar em 1 clique direto de **Configurações → A Arca Automática**.

> **Observação:** áudios MP3 locais importados pelo usuário permanecem no IndexedDB e não são incluídos no arquivo JSON da Arca.

---

## Como Executar

```bash
# Instalar dependências
npm install

# Ambiente de desenvolvimento (navegador)
npm run dev

# Checagem estrita de tipos e lint
npm run typecheck
npm run lint

# Build de produção (web) em dist/
npm run build

# Abrir no aplicativo Desktop (Electron)
npm run electron:dev

# Gerar instalador executável (.exe / .dmg / .AppImage) em release/
npm run build:desktop
```

---

## Privacidade & Segurança

- Nenhuma chave de API, telemetria ou envio de manuscritos para servidores externos.
- Os dados de demonstração carregados no primeiro acesso são fictícios.
- O `.gitignore` já impede o envio de `node_modules/`, `dist/`, `release/` (instaladores), arquivos `.env` e backups pessoais `thebooks-arca-*.json`.
