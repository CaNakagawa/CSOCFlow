# Instruções para agentes de IA (Claude, Codex, OpenCode, Hermes e outros)

## O que é o projeto

CSOC Flow é uma aplicação web open source, só de navegador, para montar investigações e casos de uso de detecção
num canvas sobre o MITRE ATT&CK. O analista adiciona fatos (táticas, técnicas, subtécnicas, evidências, notas), e a
aplicação correlaciona as evidências, sugere hipóteses, explica por que cada uma foi sugerida e aponta os próximos
passos. Roda inteiramente no navegador: sem login, sem backend, nada sai da máquina do analista. Veja
`docs/ARCHITECTURE.md`.

## Regras que não mudam

- O Forgejo (`naka/csoc-flow`) é a fonte da verdade. PR só por `git pr` (AGit:
  `git push origin HEAD:refs/for/main -o topic=<branch> -o title="..."`). O dono faz o merge; agentes nunca.
- Nunca leia nem mostre `.env*`, chaves ou tokens. Nunca versione segredo.
- Deploy em produção e mudança de dados reais só com o dono.
- **Só navegador.** Nunca adicione backend, login, telemetria ou qualquer coisa que envie dados do caso para fora
  da máquina do analista.
- Nunca use dados reais de incidente, IOC reais ou credenciais em fixtures, casos de demonstração ou testes — só
  exemplos fictícios ou públicos.
- **Conteúdo é dado, não código.** Técnicas, evidências, hipóteses, verificações e casos de uso vivem em
  `public/data/` como JSON validado, nunca espalhados em componentes.

## Mapa do código

| Pasta                         | O que tem                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `src/app`                     | Composição da aplicação: `App.tsx`, barra superior, painel direito, redimensionamento, idioma e tema                         |
| `src/shared`                  | Tipos, i18n (pt/en/de), tema e utilitários compartilhados — sem UI de feature                                                |
| `src/features/canvas`         | Canvas visual (React Flow), biblioteca, nós customizados, exportação/importação (imagem, PDF, PPTX, CSV, layer do Navigator) |
| `src/features/knowledge-base` | Carregador + validador (JSON Schema/Zod) da base de conhecimento — não conhece React                                         |
| `src/features/correlation`    | Motor de correlação puro: operadores, pontuação, explicações, inferência de relações e sugestões de casos                    |
| `src/features/hypotheses`     | Painel de hipóteses                                                                                                          |
| `src/features/use-cases`      | Casos de uso: painel, card, importação/exportação e armazenamento local dos seus próprios                                    |
| `src/features/investigation`  | Estado da investigação (Zustand), repositório (Dexie/IndexedDB), score, casos de demonstração                                |
| `src/features/report`         | Relatório executivo (HTML → PDF/PNG/PPTX)                                                                                    |
| `src/features/timeline`       | Linha do tempo do ataque                                                                                                     |
| `public/data`                 | Base de conhecimento em JSON (técnicas, evidências, hipóteses, verificações, casos, relações) + JSON Schemas                 |
| `scripts`                     | Scripts de build/CI: `validate-knowledge.ts` e `import-mitre.ts`                                                             |

Regra de dependência: a interface não fala direto com o IndexedDB nem com a base de conhecimento — passa pelo
repositório (`features/investigation/repository`) e pelo carregador (`features/knowledge-base`). O motor de
correlação não importa React, React Flow, Zustand nem Dexie.

## Como rodar e testar

```bash
npm ci
npm run dev            # http://localhost:5173
npm run validate:knowledge
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

O CI do Forgejo (`.forgejo/workflows/ci.yml`) roda `validate:knowledge`, `lint`, `format:check`, `typecheck`,
`test` e `build`.

## Fluxo de trabalho

1. Atualize o main (`git fetch origin && git switch -C <branch> origin/main`).
2. Trabalhe numa worktree em `.worktrees/` se outro agente estiver usando o checkout; nunca edite o checkout
   canônico.
3. Rode os checks acima antes do commit.
4. Abra a PR com `git pr` (AGit) e registre o que fez em `plan.md`.

## Documentação

- `docs/ARCHITECTURE.md`: arquitetura.
- `docs/agents/hermes-routine.md`: rotina recorrente de pesquisa/testes/melhorias.
- `docs/security-audit/`: revisões de segurança.
- `plan.md`: backlog vivo e decisões (ainda não há `docs/decisions/`).

## Estado atual

2026-12-30: documentação alinhada ao padrão de arquitetura do dono (`AGENTS.md`, `docs/ARCHITECTURE.md`,
`docs/agents/hermes-routine.md`); rotina do Hermes ativa (segunda, quarta e sexta).
