# Redesign UI/UX — Assembleia (v2)

## Premissas (uma linha cada)
- O manual da UEB define fontes **Officina Sans/Serif** (comerciais) e aceita **Tahoma** online. Usei substitutos livres do Google Fonts com a mesma estrutura: **Zilla Slab** (títulos, serifa quadrada como a Officina Serif) e **Source Sans 3** (UI).
- O manual não define vermelho. O vermelho de "contra" é cor **semântica**, fora da marca.
- A marca do app é uma **bússola própria** (apoio gráfico). Não reproduz nem altera o emblema/logotipo da UEB.
- O backend não envia o total de pautas, então a "trilha" mostra a etapa real da pauta (aguardando → aberta → encerrada), não o progresso da assembleia.

## Tokens
| Token | Valor | Origem |
|---|---|---|
| foresta (primária) | `#00853e` | Manual UEB p.22 |
| broto | `#c1cd22` | Manual UEB p.22 |
| sol (destaque) | `#fff200` | Manual UEB p.22 |
| água | `#00accd` | Manual UEB p.22 |
| estrela (info/links) | `#004a8d` | Manual UEB p.22 |
| texto secundário | `#575a57` | Manual UEB p.31 (texto web) |
| favor / contra / abstenção (claro) | `#00703a` / `#b3261e` / `#555f6b` | derivadas/semânticas |
| fundo (claro) | `#f6f4ec`, cartão `#ffffff` | neutros quentes |
| fundo (escuro) | `#0d1713`, cartão `#14211b` | neutros |
| Telão | fundo `#00264d`, cartão `#003566`, favor `#4ee08f`, contra `#ff8f84` | derivadas de estrela |

| Item | Valor |
|---|---|
| Fontes | Zilla Slab (títulos) · Source Sans 3 (UI) · IBM Plex Mono (tokens/contagens) |
| Raios | cartão 16px (`rounded-card`), controles 12px (`rounded-control`) |
| Alvo de toque | 48px (botões `md`), 56px (`lg`), 72px (voto) |

## Estrutura
```
src/
  index.css            Tailwind v4 + @theme + temas claro/escuro/telão
  components/          Button Card Field Tabs Badge Dialog EmptyState Stat Toast
                       Alert DataTable Trail VoteBadge AnimatedNumber Brand PageShell
                       ConnectionStatus OfflineBanner
  hooks/ lib/          useOnline useLoader · cn cpf votes
  pages/               Delegado Cadastro Telao Admin + admin/{Eventos,Pautas,Grupos,Admins,Export}Tab
```

## Arquivos
- **Removido:** `src/styles.css`
- **Alterados:** `package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx`, 4 páginas
- **Criados:** `src/index.css`, `src/components/*`, `src/hooks/*`, `src/lib/*`, `src/pages/admin/*`, `public/*` (ícones)
- **Intocados:** `src/api/client.js` e todo o `backend/`

## Validação humana (marca)
1. Confirmar com a comissão de imagem da UEB/região se um app de assembleia pode usar as cores da marca e a bússola própria.
2. Se quiserem a flor-de-lis, usar os arquivos oficiais (www.escoteiros.org.br/marca), sem recolorir, distorcer ou usar como marca d'água.
3. Licenciar Officina ou aprovar os substitutos de fonte.
4. Aprovar o vermelho semântico e os tons do telão.
