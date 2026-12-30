# Arquitetura — CSOC Flow

## Ideia central

CSOC Flow transforma um alerta de segurança numa investigação visual. O analista monta o caso num canvas sobre o
MITRE ATT&CK — adiciona táticas, técnicas, evidências e notas — e a aplicação correlaciona tudo, sugere hipóteses,
explica por que cada uma foi sugerida e aponta os próximos passos. A regra que não pode quebrar: **tudo roda no
navegador**. Sem backend, sem login, sem telemetria, e nenhum dado do caso sai da máquina do analista.

## Contexto

- **Quem usa:** analistas de SOC (júnior e sênior), times executivos que recebem o relatório, e a comunidade open
  source.
- **Onde roda:** 100% no navegador. O build é estático (`dist/`) e é publicado no GitHub Pages
  (https://canakagawa.github.io/CSOCFlow/).
- **Sistemas externos:** nenhum em tempo de execução. Só na etapa de build/CI: o Forgejo (`naka/csoc-flow`) roda a
  CI, e o script `import:mitre` baixa o bundle STIX oficial do MITRE uma vez para gerar o catálogo de técnicas.

## Camadas e módulos

| Módulo                        | Responsabilidade                                                                                     | Pode depender de                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `src/app`                     | Composição da aplicação: `App.tsx`, barra superior, painel direito, redimensionamento, idioma e tema | `src/features/*`, `src/shared`                                            |
| `src/features/canvas`         | Canvas React Flow, biblioteca, nós customizados, exportação e importação                             | `src/features/investigation`, `src/features/knowledge-base`, `src/shared` |
| `src/features/knowledge-base` | Carrega e valida a base de conhecimento (JSON Schema + Zod); não conhece React                       | `src/shared`                                                              |
| `src/features/correlation`    | Motor de correlação puro: hipóteses, relações automáticas, sugestões de casos                        | `src/shared`                                                              |
| `src/features/hypotheses`     | Painel de hipóteses                                                                                  | `src/features/correlation`, `src/features/investigation`                  |
| `src/features/use-cases`      | Casos de uso: painel, card, importar/exportar, guardar os seus                                       | `src/features/investigation`, `src/shared`                                |
| `src/features/investigation`  | Estado da investigação (Zustand), repositório (Dexie/IndexedDB), score, demonstração                 | `src/shared`                                                              |
| `src/features/report`         | Relatório executivo em HTML, virado em PDF/PNG/PPTX                                                  | `src/features/timeline`, `src/shared`                                     |
| `src/features/timeline`       | Linha do tempo do ataque                                                                             | `src/features/investigation`, `src/shared`                                |
| `src/shared`                  | Tipos, i18n (pt/en/de), tema e utilitários compartilhados                                            | — (não depende de features)                                               |
| `public/data`                 | Base de conhecimento em JSON + JSON Schemas (dado, não código)                                       | —                                                                         |
| `scripts`                     | `validate-knowledge.ts` e `import-mitre.ts` (build/CI)                                               | `src/features/knowledge-base`                                             |

Regra de dependência (ARQ-M1): a interface não fala direto com IndexedDB nem com a base de conhecimento — passa
pelo repositório (`features/investigation/repository`) e pelo carregador (`features/knowledge-base/loader`). O
motor de correlação não importa React, React Flow, Zustand nem Dexie, e é testado isoladamente.

## O canvas (React Flow)

O `Canvas` monta a superfície com `@xyflow/react`. Cada elemento do quadro é um `InvestigationNode` com um tipo
(`CanvasNodeType`). A maioria vira o `GenericNode` — um card de evidência com estado investigativo, cor e analítica
de detecção — e cinco tipos têm componente próprio: `TextNode`, `WhiteboardNode`, `DrawingNode` (traço à mão
livre), `ImageNode` (imagem colada) e `GroupNode`. As famílias de nó:

| Família      | Tipos                                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MITRE ATT&CK | `mitre_tactic`, `mitre_technique`, `mitre_subtechnique`                                                                                                                                                                |
| Evidência    | `alert`, `authentication_event`, `process`, `command_line`, `user`, `host`, `ip_address`, `domain`, `url`, `file`, `file_hash`, `registry_key`, `service`, `scheduled_task`, `network_connection`, `email`, `evidence` |
| Analista     | `analyst_note`, `hypothesis`, `detection_use_case`                                                                                                                                                                     |
| Livres       | `text`, `whiteboard`, `drawing`, `image`, `group`                                                                                                                                                                      |

A cor de cada card vem de `nodeSignal(node.state, analyticStatuses)` — uma escala de "descartado" a "confirmado
malicioso" — e pode ser sobrescrita à mão. As arestas são manuais (desenhadas pelo analista) ou automáticas
(inferidas pelo motor). Arestas automáticas aparecem tracejadas e não podem ser reconectadas.

## O motor de correlação

`createCorrelationEngine()` é puro e determinístico. Dado o `KnowledgeBase` e os nós/arestas atuais, ele avalia
cada hipótese: percorre as `conditions` (e as `negative_conditions`) com operadores (`equals`, `contains`,
`has_relationship`, …), soma os pesos sobre `base_score`, aplica o delta das respostas de verificação, normaliza
contra `maximum_score` e ordena as que passam de `minimum_score`. No mesmo passo, produz as arestas automáticas
(via `inferRelationships` usando `relationshipRules`, e `inferUseCaseLinks`) e sugere os casos de uso compatíveis
(`suggestUseCases`). A explicação de cada hipótese é montada por `explainHypothesis`, em texto localizado.

## Fluxo de dados

O caminho de uma ação típica, do clique à persistência:

1. Ao abrir, `useKnowledgeBase` chama `loadKnowledgeBase`: lê `manifest.json`, busca cada arquivo e o valida
   (JSON Schema via `ajv`, ou Zod para os arquivos internos). Entrada inválida é rejeitada, não ignorada.
2. `buildLibraryItems` transforma a base em itens da biblioteca, exibidos no painel esquerdo (`NodeLibrary`).
3. Arrastar um item para o canvas chama `store.addNode` (ou `store.applyUseCase`, para casos de uso); o estado
   vive no `investigationStore` (Zustand).
4. `useCorrelation` reavalia o motor a cada mudança e alimenta `hypotheses`, `inferredEdges` e
   `useCaseSuggestions`.
5. O canvas funde arestas inferidas e manuais (`combineEdges`) e as desenha no React Flow.
6. Salvar chama `repository.save(toDocument())`, que grava o documento inteiro no IndexedDB (Dexie).
7. Exportar chama um dos caminhos: `toNavigatorLayer` (layer 4.5), `investigationCsv` (CSV), ou
   `buildExecutiveReport` (HTML) capturado off-screen por `html-to-image` e entregue em PDF (`jsPDF`), PPTX
   (`pptxgenjs`), PNG ou JPG.

## Dados e persistência

- **IndexedDB (Dexie)**, banco `csocflow`: a tabela `investigations` guarda o `Investigation` inteiro (id +
  updatedAt); a tabela `useCases` guarda os casos de uso que o analista importou. Nada é enviado a um servidor.
- **Pré-fetch da base de conhecimento**: `public/data/` é carregado por `fetch` e validado em memória; não é
  persistido.
- **Preferências de UI** (tema, larguras dos painéis, caneta) ficam em `localStorage` — não são sensíveis.
- O `InvestigationRepository` é a única porta para o IndexedDB; os componentes nunca acessam o Dexie diretamente.
- Importar um arquivo valida o JSON contra o `investigationSchema` (Zod) antes de salvar; qualquer campo fora do
  schema seria perdido silenciosamente, então o schema lista todos.

## Segurança e privacidade

- **Fronteiras de confiança:** importação de arquivo (JSON → Zod `investigationSchema`), importação de layer do
  Navigator (`parseNavigatorLayer`, com `NavigatorImportError`), carga da base de conhecimento (JSON Schema/Zod) e
  imagens coladas/importadas (`isSafeImageSrc`, em `src/shared/utils/imageSrc.ts`, aceita só data URLs de imagem e
  recusa URLs remotas — SEC-PRIV-001). O relatório executivo escapa todo texto (`escapeHtml`) antes de virar HTML.
- **Segredos:** não há. A aplicação não lê variáveis de ambiente em runtime nem guarda chaves, porque tudo roda no
  navegador (ARQ-M2 satisfeita por construção).
- **Revisão de segurança:** `docs/security-audit/` (findings + PDF).

## Implantação e ambientes

- **Local:** `npm run dev` (Vite, http://localhost:5173).
- **Preview:** `npm run build && npm run preview`.
- **Produção:** `dist/` publicado no GitHub Pages pelo workflow `.github/workflows/deploy.yml`. Quem publica é o
  dono; agentes não fazem deploy.
- **CI:** `.forgejo/workflows/ci.yml`, no runner self-hosted `hermes-host`, roda em PR e em push no `main`.

## Testes e qualidade

- Suíte unitária em Vitest: 423 testes em 43 arquivos (verificado em 2026-12-30; motor de correlação,
  import/export, store, timeline, i18n, schemas). Não há testes end-to-end ainda — `npm run test:e2e` (Playwright)
  está declarado mas sem suíte.
- Como rodar: `npm test`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build`,
  `npm run validate:knowledge`.
- O CI do Forgejo roda `validate:knowledge`, `lint`, `format:check`, `typecheck`, `test` e `build`.

## Decisões

As decisões vivem em `plan.md` (ainda não há `docs/decisions/`). A decisão estruturante: o repositório `csoc-flow`
(Vite + React 19, só navegador, Forgejo `naka/csoc-flow`) é o canonical; o protótipo anterior Next/vinext +
Cloudflare D1 é um arquivo somente-leitura. E o princípio "conteúdo é dado, não código" governa a base de
conhecimento.

## Não-decisões

- Sem backend, login, telemetria nem colaboração em tempo real — a troca entre analistas é assíncrona, pelo JSON
  exportado.
- Sem relatório em Markdown nem linha do tempo gráfica ainda (estão no roadmap).
- A pontuação de uma camada do Navigator não vira veredito: chega como "desconhecido" e só o analista decide.
- Deploy de produção é sempre o dono.
