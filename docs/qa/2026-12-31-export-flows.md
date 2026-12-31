# QA — Fluxos de Exportação e Apresentação (2026-12-31)

- **Escopo:** Fluxos de importação de investigação fictícia, linha do tempo do ataque, modo apresentação, menu de compartilhamento/exportação e saídas geradas (PNG/JPG/PDF/PPTX/CSV/JSON/ATT&CK Navigator).
- **Fixture utilizada:** [`docs/qa/fixture-investigation.json`](./fixture-investigation.json) (investigação fictícia `CASE-2026-0412` — _Unauthorized SSH Access on bastion-edge-02_, IPs RFC 5737 TEST-NET-1/2).
- **Evidências iniciais:** 6 capturas em [`docs/qa/img/`](./img/).

---

## 1. Análise das 6 capturas iniciais

### 1.1 `01-canvas-loaded.png` — Canvas após importação da fixture

- **O que funciona:**
  - Importação da investigação fictícia concluída com banner `Investigation imported successfully.` e título `Unauthorized SSH Access on bastion-edge-02` no cabeçalho.
  - Badge de pontuação exibe `SCORE 44 Credential Access`.
  - Todos os 10 nós da fixture renderizam com cores e estados corretos (`Confirmed malicious`, `Suspicious`, `Observed`, `False positive`).
  - Arestas manuais (azul sólido) e inferidas pelo motor de correlação (cinza tracejado) aparecem no canvas; minimapa renderiza a visão geral.
- **O que parece errado:**
  - **Aba direita truncada:** No painel direito, a aba `MITRE NAVIGATOR` aparece cortada como `MITRE NAVIGATO` na borda direita.
  - **Roteamento e sobreposição de arestas:** Arestas manuais entre nós na mesma linha (`198.51.100.42` → `Failed SSH Logins` → `Successful SSH Login` → `T1078 Valid Accounts`) formam laços acentuados acima dos cards, e rótulos (`authenticated_from`, `executed_on`) se sobrepõem entre si e sobre a borda do card.

### 1.2 `02-attack-timeline.png` — Linha do Tempo do Ataque

- **O que funciona:**
  - Drawer `ATTACK TIMELINE` abre na parte inferior exibindo os 5 passos preenchidos na fixture (7 nós) com timestamps, estados e botões de reordenação (`<`, `>`, `×`).
  - Rodapé lista corretamente os 3 elementos fora da linha do tempo: `Not in the timeline (3): svc-backup | bastion-edge-02 (192.0.2.15) | T1098 Account Manipulation`.
- **O que parece errado:**
  - **Barra de ferramentas esquerda sobrepõe nós:** Com o menu flutuante (ícone de chave inglesa) aberto e a altura útil reduzida pelo drawer da linha do tempo, a barra fica sobre os nós da esquerda (`198.51.100.42`, `bastion-edge-02`).
  - **Drawer cobre nós inferiores:** O painel da linha do tempo oculta `Containment Action` e `T1098 Account Manipulation` no canvas, enquanto o minimapa fica sobreposto ao nó `T1059`.

### 1.3 `03-presentation-mode.png` — Modo Apresentação

- **O que funciona:**
  - Oculta a barra superior, a biblioteca à esquerda e o inspetor à direita, ampliando a área de apresentação do canvas e da linha do tempo.
  - Inclusão do nó `T1098 Account Manipulation` no passo 6 refletida imediatamente (`Not in the timeline (2)`).
- **O que parece errado:**
  - **Toolbar esquerda permanece aberta e exige rolagem:** Mesmo em modo apresentação, a barra de ferramentas flutuante continua visível sobre os nós à esquerda e precisa de rolagem interna para exibir o próprio botão de sair do modo apresentação (ícone azul na base da barra).

### 1.4 `04-share-menu.png` — Menu de Compartilhamento / Exportação

- **O que funciona:**
  - O botão de compartilhar (ícone de compartilhamento na barra esquerda) recebe estado ativo (destaque azul) ao ser clicado.
- **O que parece errado:**
  - **Popover do menu de compartilhamento invisível e inacessível:** Apesar de o botão estar ativo, nenhum menu/popover de exportação aparece na tela. Confirmado nos testes extras (Seção 3) que `.tool-rail__tools` aplica `overflow-y: auto`, o que força `overflow-x: auto` em CSS e recorta completamente `.share-menu__list` (posicionado à direita via `left: calc(100% + 6px)`).

### 1.5 `05-exported-report.png` — Relatório Executivo (PNG)

- **O que funciona:**
  - Layout limpo e legível: cabeçalho com metadados (`CASE-2026-0412`, `Alex Mercer (SOC Tier 2)`, `12/31/2026`, `Open`, `Confirmed incident`), bloco de score (`44 / 100`), `SUMMARY`, `WHAT HAPPENED` (passos 1–6), tabela `ELEMENTS` (todos os 10 nós) e tabela `CONNECTIONS` (11 conexões).
- **O que parece errado:**
  - **Conexões duplicadas (manual + inferida):** `Successful SSH Login (svc-backup) -> svc-backup (targeted)` aparece duas vezes na tabela `CONNECTIONS` e na coluna `CONNECTED TO` de `ELEMENTS`. Também há par espelhado `Failed SSH Logins -> 198.51.100.42` (inferida) e `198.51.100.42 -> Failed SSH Logins` (manual).
  - **Campos `report.analystNotes` e `report.recommendations` ausentes:** A fixture define `report.analystNotes` e `report.recommendations`, mas nenhuma dessas seções é renderizada no relatório executivo.

### 1.6 `06-exported-both.png` — Exportação Combinada (Canvas + Linha do Tempo em PNG)

- **O que funciona:**
  - Gera uma imagem única contendo o canvas no topo e a folha de linha do tempo (`TIMELINE_SHEET`: cabeçalho, score e `WHAT HAPPENED`) abaixo — comportamento intencional de `model === 'both'` (`Canvas and timeline`).
  - Botões `EXPAND SUBTECHNIQUES` são omitidos na exportação dos nós MITRE.
- **O que parece errado:**
  - **Desproporção de largura:** A folha de linha do tempo (~800 px) fica centralizada sob um canvas muito mais largo, deixando o texto proporcionalmente pequeno no PNG combinado.
  - **Handles do React Flow visíveis na exportação:** Os pontos pretos de conexão (handles) nos quatro lados de cada nó aparecem na imagem exportada.
  - **Inconsistência na limpeza de UI:** O botão `6 ANALYTICS · 0 CONFIRMED` continua visível no nó `T1110.001 Password Guessing`, enquanto `EXPAND SUBTECHNIQUES` foi ocultado nos demais nós MITRE.
  - **Arestas com laços e rótulos sobrepostos:** Persistem os mesmos problemas de roteamento/sobreposição vistos no canvas.

---

## 2. Passo a passo para reproduzir

1. Subir a aplicação (`npm run dev`) e abrir em viewport desktop (`1440×900`).
2. Abrir a barra de ferramentas (ícone de chave inglesa) e importar [`docs/qa/fixture-investigation.json`](./fixture-investigation.json).
   - Observar o cabeçalho do painel direito (`MITRE NAVIGATO` cortado) e as arestas superiores com laços/rótulos sobrepostos (`01-canvas-loaded.png`).
3. Clicar no botão **Compartilhar / Exportar** (ícone de compartilhamento na barra esquerda), tanto com a `Attack Timeline` fechada quanto aberta.
   - Observar o botão ficar ativo sem exibir o popover `.share-menu__list` na tela (`04-share-menu.png`).
4. Abrir a `Attack Timeline` e ativar o **Modo Apresentação**.
   - Observar a barra esquerda aberta sobre os nós e exigindo rolagem para alcançar o botão de sair (`02-attack-timeline.png`, `03-presentation-mode.png`).
5. Acionar as exportações (via DOM `.click()` para contornar o clipping do popover):
   - Exportar **Timeline only / Canvas and timeline / Executive report** em **JPG** e inspecionar os magic bytes do arquivo baixado (`\x89PNG` em vez de `\xff\xd8\xff`).
   - Exportar **Executive report (PNG)** e verificar conexões duplicadas e ausência de `analystNotes`/`recommendations` (`05-exported-report.png`).
   - Exportar **Canvas and timeline (PNG)** e verificar handles pretos visíveis e botão `6 ANALYTICS · 0 CONFIRMED` presente (`06-exported-both.png`).

---

## 3. Testes extras em Chrome Headless

Executados com `/usr/bin/google-chrome` (headless) via Playwright (`playwright-core`) sobre `vite` em `http://127.0.0.1:5179/`, viewport `1440×900`, importando `docs/qa/fixture-investigation.json`.

- **Erros de console:** `0`
- **Exceções de página (`pageerror`):** `0`

### 3.1 Verificações de UI e Layout

| Verificação                                                          | Resultado medido                                                                                                                                                                        | Status                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Overflow das abas do painel direito (`.right-panel__tabs`)           | `panelWidth: 320px`, `tabsClientWidth: 319px`, `tabsScrollWidth: 361px` (`overflows: true`)                                                                                             | **Falha**              |
| Popover de exportação (`.share-menu__list`) com Timeline **fechada** | `railOverflowY: "auto"`, `railOverflowX: "auto"`, `railScrollHeight: 923 > railClientHeight: 657`, `hitInsideList: false` (`elementFromPoint` retorna `DIV.react-flow__pane selection`) | **Falha (bloqueante)** |
| Popover de exportação (`.share-menu__list`) com Timeline **aberta**  | `railOverflowY: "auto"`, `railOverflowX: "auto"`, `railScrollHeight: 923 > railClientHeight: 326`, `hitInsideList: false` (`elementFromPoint` retorna `DIV.react-flow__pane selection`) | **Falha (bloqueante)** |

### 3.2 Matriz de Exportação (acionada via DOM `.click()` para contornar o clipping do popover)

| Modelo              | Formato          | Arquivo baixado                                               | Tamanho (bytes) | Magic bytes | Observação                                                                           |
| ------------------- | ---------------- | ------------------------------------------------------------- | --------------: | ----------- | ------------------------------------------------------------------------------------ |
| Data                | JSON             | `Unauthorized SSH Access on bastion-edge-02.json`             |          11 156 | TEXT/JSON   | JSON válido                                                                          |
| Data                | CSV              | `Unauthorized SSH Access on bastion-edge-02.csv`              |           4 377 | TEXT/CSV    | 22 linhas, cabeçalho `kind,step,time,type,label,state,from,to,connections,notes`     |
| Data                | ATT&CK Navigator | `Unauthorized SSH Access on bastion-edge-02 - navigator.json` |           2 863 | TEXT/JSON   | JSON válido; 8 entradas de técnica (T1078 repetida por tática, T1098 com `score: 0`) |
| Canvas only         | PNG              | `Unauthorized SSH Access on bastion-edge-02.png`              |         277 773 | `PNG`       | OK                                                                                   |
| Canvas only         | JPG              | `Unauthorized SSH Access on bastion-edge-02.jpg`              |         255 301 | `JPEG`      | OK                                                                                   |
| Canvas only         | PDF              | `Unauthorized SSH Access on bastion-edge-02.pdf`              |         188 232 | `PDF`       | OK                                                                                   |
| Canvas only         | PowerPoint slide | `Unauthorized SSH Access on bastion-edge-02.pptx`             |         322 625 | `ZIP/PPTX`  | OK                                                                                   |
| Timeline only       | PNG              | `Unauthorized SSH Access on bastion-edge-02.png`              |          88 600 | `PNG`       | OK                                                                                   |
| Timeline only       | JPG              | `Unauthorized SSH Access on bastion-edge-02.jpg`              |          88 600 | **`PNG`**   | **Falha:** arquivo `.jpg` contém bytes PNG                                           |
| Canvas and timeline | PNG              | `Unauthorized SSH Access on bastion-edge-02.png`              |         392 346 | `PNG`       | OK (com ressalvas visuais da Seção 1.6)                                              |
| Canvas and timeline | JPG              | `Unauthorized SSH Access on bastion-edge-02.jpg`              |         966 454 | **`PNG`**   | **Falha:** arquivo `.jpg` contém bytes PNG                                           |
| Canvas and timeline | PDF              | `Unauthorized SSH Access on bastion-edge-02.pdf`              |         256 783 | `PDF`       | OK                                                                                   |
| Canvas and timeline | PowerPoint slide | `Unauthorized SSH Access on bastion-edge-02.pptx`             |         416 285 | `ZIP/PPTX`  | OK                                                                                   |
| Executive report    | PNG              | `Unauthorized SSH Access on bastion-edge-02.png`              |         378 370 | `PNG`       | OK (com ressalvas de conteúdo da Seção 1.5)                                          |
| Executive report    | JPG              | `Unauthorized SSH Access on bastion-edge-02.jpg`              |         378 370 | **`PNG`**   | **Falha:** arquivo `.jpg` contém bytes PNG                                           |
| Executive report    | PDF              | `Unauthorized SSH Access on bastion-edge-02.pdf`              |         295 697 | `PDF`       | OK                                                                                   |
| Executive report    | PowerPoint slide | `Unauthorized SSH Access on bastion-edge-02.pptx`             |         423 223 | `ZIP/PPTX`  | OK                                                                                   |

---

## 4. Defeitos encontrados por gravidade

### Crítico

1. **Menu de compartilhamento/exportação (`.share-menu__list`) completamente recortado e inacessível ao usuário**
   - **Impacto:** Ao clicar no botão Compartilhar na barra esquerda, o popover é renderizado no DOM (`left: calc(100% + 6px)`), mas fica 100% invisível e inclicável (`hitInsideList: false`), tanto com a linha do tempo fechada quanto aberta, bloqueando todo o fluxo de exportação pela UI.
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/components/CanvasToolRail.css:129-132` (`.react-flow__panel.top.left .tool-rail__tools { min-height: 0; overflow-y: auto; }` força `overflow-x: auto` e recorta filhos posicionados fora da coluna de 40 px).
     - `src/features/canvas/components/ShareMenu.css:6-19` (`.share-menu__list` posicionado com `position: absolute; left: calc(100% + 6px)` dentro do container com overflow).

### Alto

2. **Exportação JPG gera arquivo PNG renomeado para `.jpg` nos modelos `Timeline only`, `Canvas and timeline` e `Executive report`**
   - **Impacto:** Ferramentas estritas de imagem ou apresentações que validam cabeçalho/MIME falham ao abrir `.jpg` contendo bytes `PNG` (`\x89PNG`), além de gerar arquivos maiores que o esperado (ex.: 966 KB no `Canvas and timeline`).
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/export/exportModels.ts:56-73` (`captureHtml` chama `captureElement(target, backgroundColor)` sem repassar `format`, usando sempre `'png'`).
     - `src/features/canvas/export/exportModels.ts:81-107` (`stackImages` retorna fixamente `canvas.toDataURL('image/png')`).
     - `src/features/canvas/export/exportModels.ts:115-119` (`deliver` grava `single.dataUrl` usando `toFileName(title, format)` com extensão `.jpg`).

### Médio

3. **Aba `MITRE NAVIGATOR` truncada no painel direito na largura padrão (320 px)**
   - **Impacto:** Na largura padrão (`320px`), as 5 abas + botão de recolher exigem `361px` (`scrollWidth`), cortando `MITRE NAVIGATOR` como `MITRE NAVIGATO`.
   - **Causa provável / arquivo e linha:**
     - `src/app/RightPanel.css:1-2` (`width: var(--right-panel-width, 320px)`).
     - `src/app/RightPanel.css:44-58` (`.right-panel__tabs` sem `overflow-x: auto`, quebra de linha adequada ou padding reduzido).

4. **Conexões duplicadas/espelhadas no relatório executivo (`ELEMENTS` e `CONNECTIONS`)**
   - **Impacto:** Quando existem uma aresta manual e uma aresta inferida equivalentes (ex.: `Successful SSH Login -> svc-backup (targeted)`), ambas aparecem no relatório executivo, poluindo as tabelas `ELEMENTS` e `CONNECTIONS`.
   - **Causa provável / arquivo e linha:**
     - `src/features/report/generators/reportRows.ts` (construção das linhas de `elements` e `connections` sem deduplicar pares manual + inferido).

5. **Campos `report.analystNotes` e `report.recommendations` do documento não aparecem no relatório executivo**
   - **Impacto:** Notas do analista e recomendações gravadas em `doc.report` são silenciosamente omitidas na geração do relatório executivo.
   - **Causa provável / arquivo e linha:**
     - `src/features/report/generators/executiveReport.ts:88-186` (`buildExecutiveReport` não lê `doc.report?.analystNotes` nem `doc.report?.recommendations`).

6. **Handles do React Flow e botão de analytics aparecem na imagem exportada do canvas**
   - **Impacto:** Os pontos pretos de conexão (`.react-flow__handle`) nos 4 lados de cada card e o controle interativo `6 ANALYTICS · 0 CONFIRMED` aparecem na exportação do canvas, enquanto `EXPAND SUBTECHNIQUES` é ocultado.
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/nodeTypes/GenericNode.tsx:144-152` (`<Handle>` sem `EXPORT_HIDDEN_CLASS` / `canvas-export-hide`).
     - `src/features/canvas/nodeTypes/NodeAnalytics.tsx` (botão de toggle de analytics sem `canvas-export-hide`).
     - `src/features/canvas/export/canvasImage.ts:95-96` (filtro de exportação só remove elementos com `canvas-export-hide`).

### Baixo

7. **Roteamento de arestas com laços superiores e rótulos sobrepostos**
   - **Impacto:** Arestas horizontais entre nós na mesma linha formam laços acima dos cards e rótulos (`authenticated_from`, `executed_on`) se sobrepõem, reduzindo a legibilidade tanto no canvas quanto na imagem exportada.
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/components/Canvas.tsx` (seleção de handles padrão `top`/`bottom` quando arestas importadas não especificam `sourceHandle`/`targetHandle`).

8. **Barra de ferramentas esquerda permanece aberta sobre nós no Modo Apresentação**
   - **Impacto:** Ao entrar no modo apresentação, a barra esquerda continua cobrindo os nós à esquerda e exige rolagem interna para alcançar o botão de sair do modo apresentação.
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/components/CanvasToolRail.tsx` / `src/features/canvas/components/CanvasToolRail.css:118-132`.

9. **Desproporção de largura na exportação combinada (`Canvas and timeline` em PNG)**
   - **Impacto:** Em `stackImages`, o relatório de linha do tempo (~800 px) é centralizado sob um canvas muito mais largo (~2000+ px), deixando o texto da linha do tempo pequeno em relação ao grafo.
   - **Causa provável / arquivo e linha:**
     - `src/features/canvas/export/exportModels.ts:81-107` (`stackImages` desenha cada imagem em escala 1:1 sem normalizar largura).
