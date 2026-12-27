# Roadmap — TheBooks Studio

Plano incremental em 4 fases para construir um estúdio completo de escrita, construção de mundos e diagramação de livros 100% offline-first.

---

## Fase 1 — Fundação Offline, Biblioteca, Skins e Rádio Ambiente ✅

- [x] Infraestrutura Vite + React + TypeScript (`strict`) + Tailwind CSS v4 + `@fontsource`.
- [x] Persistência Dexie (`thebooks_studio_db`) com `books`, `activities`, `customTracks` e `settings`.
- [x] **Biblioteca visual** (estante e grade), capas editoriais em React Konva, progresso de palavras e histórico.
- [x] **6 Skins dinâmicas**: *Covil do Dragão*, *Cyberpunk*, *Vanta Gold*, *Floresta de Cedros*, *Romance* e *Papel*.
- [x] **Rádio Ambiente na barra lateral** (Web Audio API + áudios locais/URLs configuráveis).

---

## Fase 2 — Editor de Manuscrito em Página de Livro e Revisão ✅

- [x] Navegação lateral de capítulos (criar, renomear, reordenar por drag-and-drop ou setas, excluir).
- [x] Editor TipTap em formato de **página de livro 16×23cm** com recuo de primeira linha, letra capitular opcional e controles ao vivo de fonte e entrelinha.
- [x] Contagem de palavras, **páginas estimadas em 16×23cm** e tempo de leitura em tempo real.
- [x] **Modo Foco** com player flutuante de Rádio Ambiente compartilhado.
- [x] Detector de palavras repetidas (ProseMirror Decorations + stopwords PT-BR), importação `.docx` (`mammoth`) e aba **Novels** (Wattpad / Spirit).

---

## Fase 3 — Universo (Wiki), Pílulas, Continuidade, Enredo e Mapas ✅

- [x] **Universo (Wiki)**: fichas catalogadas por Personagens, Locais, Objetos e Grupos, retrato e campos personalizados.
- [x] **Pílulas**: painel lateral rápido dentro do Manuscrito para consultar/editar fichas sem sair do texto.
- [x] **Checar furos**: detector simples de continuidade (olhos, cabelos, status vivo/morto).
- [x] **Quadro Visual de Enredo (`@xyflow/react`)**: cartões arrastáveis conectados por fios rotulados coloridos e vinculados à Wiki.
- [x] **Editor de Mapas (`react-konva`)**: pincel de terreno, carimbos SVG (**À Pena** e **Colorido**), rosa dos ventos, marcadores vinculados à Wiki e exportação PNG em alta resolução (`2×`).

---

## Fase 4 — Diagramação, Estúdio de Capa (Canva), PDF/EPUB e Electron ✅

- [x] **Estúdio de Diagramação**: 4 modelos de abertura de capítulo com ornamentos SVG, capitular, falsa folha de rosto, folha de rosto, página de créditos, margens espelhadas, cabeçalho corrente, numeração e **Calculadora de Lombada** (páginas × gramatura do papel).
- [x] **Editor de Capa estilo Canva (`react-konva`)**: capa completa (contracapa, lombada dinâmica e frente) ou apenas frente (e-book), imagem de fundo, textos arrastáveis e exportação PNG em alta resolução.
- [x] **Exportação real em PDF de impressão (`pdf-lib`)** com margens espelhadas, pré-textuais, capitular e numeração.
- [x] **Exportação real em EPUB 3 válido para Kindle (`jszip`)** com capa embutida, metadados Dublin Core, `nav.xhtml` e `toc.ncx`.
- [x] **Aplicativo Desktop Electron**: `electron/main.cjs`, `electron/preload.cjs`, `electron-builder.yml` e script `npm run build:desktop`.
