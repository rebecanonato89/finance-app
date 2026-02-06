# PRD — Sistema de Controle Financeiro Local (Desktop)

## 1) Resumo
Aplicativo desktop **Windows** (Electron) para controle financeiro local (offline) com **Contas a Pagar** e **Contas a Receber**, importação idempotente via Excel, pagamentos/recebimentos parciais, exportação para Excel, destaque de vencidos e auditoria completa.

## 2) Objetivos
- Substituir planilhas/TOTVS para operação diária local.
- Permitir: importar Excel, operar via CRUD, baixar parcial/total, corrigir baixa em banco errado, exportar Excel.
- Minimizar fricção: **instalador .exe**, abrir com duplo clique, sem configurações.

## 3) Não-objetivos
- Multiusuário / permissões / autenticação.
- Integrações externas (bancos, APIs, TOTVS online).
- Concilição bancária automática.
- Relatórios complexos/contábeis.

## 4) Personas
- Usuário administrativo (não técnico): precisa de tela simples, filtros, cores e baixo risco de erro.
- Operação: registrar títulos, registrar baixas, corrigir baixas, exportar.

## 5) Entidades e definições
### 5.1 Título (Title)
Conta a pagar/receber.

Campos principais:
- tipo: `PAGAR | RECEBER`
- pessoa: nome + CNPJ/CPF
- histórico (descrição)
- datas: criação, vencimento
- valor_original
- status_base: `ABERTO | PARCIAL | QUITADO | CANCELADO` (gravado)
- origem: `IMPORT | MANUAL`
- dedupe_key (idempotência import)

**ATRASADO**: status derivado (não gravar), calculado por vencimento.

### 5.2 Lançamento (Entry)
Pagamento/recebimento efetivado (parcial ou total).

Campos:
- data de efetivação
- valor
- juros/multa/desconto (somente no lançamento)
- meio de pagamento (lista fechada)
- conta bancária (cadastro) + snapshot de texto no lançamento
- status do lançamento: `ATIVO | CANCELADO` (não apaga)

### 5.3 Conta Bancária (BankAccount)
Cadastro simples (lista) para seleção no lançamento.

### 5.4 Auditoria (AuditLog)
Registro imutável de eventos com before/after.

## 6) Regras de Negócio
### 6.1 Meios de pagamento (lista fechada)
- Boleto
- Pix
- Transação Online
- Cheque
- Cartão
- Dinheiro
- Transferência/Depósito

### 6.2 Cálculo por lançamento
`entry_total = amount + interest + fine - discount`

Somar apenas lançamentos **ATIVOS**:
`total_lancado = Σ(entry_total)`

### 6.3 Saldo
`saldo = valor_original - total_lancado`

Saldo negativo **permitido**.

### 6.4 Status base do título
- Se `CANCELADO` → CANCELADO
- Se `saldo <= 0` → QUITADO
- Se `total_lancado > 0` e `saldo > 0` → PARCIAL
- Se `total_lancado == 0` → ABERTO

### 6.5 ATRASADO (derivado)
`is_overdue = (status_base in {ABERTO, PARCIAL}) && (due_date < hoje)`

### 6.6 Cancelamento
- Cancelar título: marca `CANCELADO`, bloqueia novos lançamentos.
- Cancelar lançamento: marca lançamento como `CANCELADO`, recalcula saldo/status.

### 6.7 Correção de banco errado (pós-quitado)
Fluxo:
1) cancelar lançamento incorreto (`CANCELADO`)
2) criar novo lançamento com conta/data corretas
3) auditoria registra ambos
4) status recalculado automaticamente

## 7) Importação Excel (idempotente)
### 7.1 Chave de deduplicação
`CNPJ/CPF + Nome + Histórico + Vencimento + Valor`

Normalização:
- doc: só dígitos
- nome: trim + colapsar espaços + uppercase
- histórico: trim + colapsar espaços
- vencimento: ISO `YYYY-MM-DD`
- valor: numérico 2 casas

`dedupe_key = doc|nome|historico|vencimento|valor`

### 7.2 Regras do import
Para cada linha:
1) gerar dedupe_key
2) buscar título por dedupe_key
3) Se NÃO existe:
   - criar título (origin=IMPORT)
   - se `Data Pagamento` preenchida:
     - criar lançamento automático (baixar)
4) Se existe:
   - NUNCA cria lançamentos via import
   - Se NÃO tem lançamentos ATIVOS (`total_lancado == 0`):
     - pode atualizar: empresa, nome, doc, histórico, vencimento, valor_original, data_criacao (se vier)
   - Se TEM lançamentos ATIVOS:
     - pode atualizar somente: empresa, nome, doc, histórico
     - não atualiza: vencimento, valor_original, data_criacao
5) gerar relatório: criados/atualizados/bloqueados/erros
6) registrar auditoria

### 7.3 Lançamento automático no import (apenas para títulos novos)
- `entry.date = Data Pagamento`
- `entry.amount = valor_original`
- `entry.payment_method = Transferência/Depósito` (padrão)
- Conta bancária:
  - tenta casar “Banco Pagamento” com conta cadastrada
  - se não casar: `bank_account_id = null` e snapshot com texto do Excel

## 8) Exportação Excel
- Exportação “resumo por título” (1 linha por título), respeitando filtros atuais do grid.
Colunas mínimas:
- tipo, nome, doc, histórico, criação, vencimento, valor_original, status_base, atrasado (sim/não),
  total_lancado, saldo, data_quitacao

## 9) Telas (MVP)
### 9.1 Listagem de Títulos (principal)
- Grid com filtros: tipo, status, atrasado, período, busca texto.
- Vencidos em vermelho.
- Ações: abrir, cancelar, exportar.

### 9.2 Detalhe do Título
- Editar dados base.
- Lista de lançamentos (adicionar/cancelar).
- Cálculos exibidos: total_lancado, saldo, status, atrasado.
- Auditoria/histórico do título.

### 9.3 Importar Excel
- Selecionar arquivo, preview, importar, relatório.

### 9.4 Exportar Excel
- Exportar conforme filtros.

### 9.5 Cadastro de Contas Bancárias
- CRUD simples.

### 9.6 Dashboard (opcional no MVP 1)
- KPIs e lista de vencidos no topo.

## 10) Auditoria (eventos mínimos)
- TITLE_CREATED / TITLE_UPDATED / TITLE_CANCELED
- ENTRY_CREATED / ENTRY_UPDATED (se existir) / ENTRY_CANCELED
- IMPORT_CREATED / IMPORT_UPDATED / IMPORT_SKIPPED_FIELD

## 11) Requisitos não-funcionais
- Offline
- Banco local SQLite em `%APPDATA%/<AppName>/data.db`
- Backup automático ao abrir: manter últimos 30
- Instalador Windows (.exe)

## 12) Critérios de aceite
- Importar o mesmo arquivo repetidamente não duplica títulos.
- Import atualiza valor/vencimento apenas quando não há lançamentos ativos.
- Linha nova com Data Pagamento cria baixa automática.
- Correção de banco errado: cancelando lançamento e criando outro.
- ATRASADO muda automaticamente ao mudar a data (derivado).
- Export gera Excel com dados atuais.
- Toda alteração gera auditoria.
