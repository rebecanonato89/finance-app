import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  ArrowBack,
  Add,
  Business,
  CalendarMonth,
  Cancel,
  NorthEast,
  Paid,
  Person,
  ReceiptLong,
  SouthWest,
  Undo
} from "@mui/icons-material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { useNavigate, useParams } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Money } from "../components/Money";
import { StatusChip } from "../components/StatusChip";
import { formatDoc } from "../utils/formatters";
import {
  AuditLog,
  BankAccount,
  CreateEntryDto,
  Entry,
  EntryStatus,
  PaymentMethod,
  Title,
  TitleStatus,
  TitleType,
  Vendor
} from "../types";

function dateOnly(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

function dateTime(value?: string | null) {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("pt-BR");
}

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

function parseJson<T>(value?: string | null): T | null {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function getEventLabel(eventType: string) {
  switch (eventType) {
    case "TITLE_CREATED":
      return "Título criado";
    case "TITLE_UPDATED":
      return "Título atualizado";
    case "TITLE_CANCELED":
      return "Título cancelado";
    case "ENTRY_CREATED":
      return "Lançamento criado";
    case "ENTRY_CANCELED":
      return "Lançamento cancelado";
    default:
      return eventType;
  }
}

function getEventDescription(log: AuditLog) {
  if (log.eventType === "TITLE_CANCELED" || log.eventType === "ENTRY_CANCELED") {
    const after = parseJson<{ reason?: string }>(log.afterJson);
    if (after?.reason) {
      return `Motivo: ${after.reason}`;
    }
    return "Cancelamento registrado";
  }
  if (log.eventType === "TITLE_CREATED") {
    const after = parseJson<{ origin?: string }>(log.afterJson);
    if (after?.origin === "IMPORT") {
      return "Título importado";
    }
    return "Cadastro inicial do título";
  }
  if (log.eventType === "ENTRY_CREATED") {
    return "Lançamento registrado";
  }
  if (log.eventType === "TITLE_UPDATED") {
    return "Alteracoes aplicadas ao título";
  }
  return "Evento registrado";
}

function getTitleTypeLabel(type: TitleType) {
  return type === TitleType.RECEBER ? "Receber" : "Pagar";
}

export function TitleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState<Title | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [history, setHistory] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);
  const [openEntry, setOpenEntry] = useState(false);
  const [confirmCancelTitle, setConfirmCancelTitle] = useState(false);
  const [confirmCancelEntry, setConfirmCancelEntry] = useState<Entry | null>(null);
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});
  const [entryBankText, setEntryBankText] = useState("");
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenEntryId, setReopenEntryId] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState("");
  const [reopenReasonError, setReopenReasonError] = useState("");

  const [entryForm, setEntryForm] = useState<CreateEntryDto>({
    titleId: id ?? "",
    dateEffective: new Date().toISOString().slice(0, 10),
    amount: 0,
    paymentMethod: PaymentMethod.TRANSFERENCIA_DEPOSITO,
    bankAccountId: "",
    interest: 0,
    fine: 0,
    discount: 0
  });

  const loadData = async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    try {
      const [titles, entriesList, bankList] = await Promise.all([
        financeApi.listTitles(),
        financeApi.listEntries(id),
        financeApi.listBankAccounts()
      ]);
      const found = titles.find((item) => item.id === id) ?? null;
      setTitle(found);
      setEntries(entriesList);
      setAccounts(bankList.filter((account) => account.isActive));
      if (found?.vendorId) {
        const vendorResult = await financeApi.getVendor(found.vendorId);
        setVendor(vendorResult);
      } else {
        setVendor(null);
      }
      const historyList = await financeApi.listTitleHistory(id);
      setHistory(historyList);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [id]);

  useEffect(() => {
    if (!title || accounts.length === 0) {
      return;
    }
    if (entryForm.bankAccountId) {
      return;
    }
    const preferredId =
      title.type === TitleType.PAGAR && vendor?.defaultBankAccountId ? vendor.defaultBankAccountId : accounts[0].id;
    const account = accounts.find((item) => item.id === preferredId) ?? accounts[0];
    setEntryForm((prev) => ({
      ...prev,
      bankAccountId: account.id,
      bankAccountLabelSnapshot: account.name
    }));
  }, [accounts, entryForm.bankAccountId, title, vendor]);

  useEffect(() => {
    if (!openEntry || !title) {
      return;
    }
    const defaultDate = dateOnly(title.dueDate) || new Date().toISOString().slice(0, 10);
    setEntryForm((prev) => ({
      ...prev,
      dateEffective: prev.dateEffective || defaultDate
    }));
    setEntryErrors({});
  }, [openEntry, title]);

  useEffect(() => {
    if (!reopenOpen) {
      return;
    }
    const activeEntries = entries.filter((entry) => entry.status === EntryStatus.ATIVO);
    if (activeEntries.length === 1) {
      setReopenEntryId(activeEntries[0].id);
    } else if (!activeEntries.find((entry) => entry.id === reopenEntryId)) {
      setReopenEntryId("");
    }
  }, [entries, reopenEntryId, reopenOpen]);

  const buildEntryNote = (bankText: string, existingNote?: string | null) => {
    const bank = bankText.trim();
    const note = (existingNote ?? "").trim();
    if (bank && note) {
      return `BANCO: ${bank} | ${note}`;
    }
    if (bank) {
      return `BANCO: ${bank}`;
    }
    if (note) {
      return note;
    }
    return undefined;
  };

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "dateEffective",
        headerName: "Data",
        width: 120,
        valueGetter: (params) => dateOnly(params.value)
      },
      {
        field: "amount",
        headerName: "Valor",
        width: 120,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "interest",
        headerName: "Juros",
        width: 100,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "fine",
        headerName: "Multa",
        width: 100,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "discount",
        headerName: "Desconto",
        width: 110,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "paymentMethod",
        headerName: "Meio",
        width: 160
      },
      {
        field: "bankAccountLabelSnapshot",
        headerName: "Conta",
        flex: 1,
        minWidth: 160
      },
      {
        field: "note",
        headerName: "Observacao",
        flex: 1,
        minWidth: 180,
        renderCell: (params) => {
          const value = String(params.value ?? "").trim();
          if (!value) {
            return "-";
          }
          return (
            <Tooltip title={value} placement="top">
              <Typography variant="body2" noWrap>
                {value}
              </Typography>
            </Tooltip>
          );
        }
      },
      {
        field: "status",
        headerName: "Status",
        width: 120,
        renderCell: (params) => <Chip size="small" label={params.value} />
      },
      {
        field: "actions",
        type: "actions",
        width: 90,
        getActions: (params) => [
          <GridActionsCellItem
            key="cancel"
            label="Cancelar"
            onClick={() => setConfirmCancelEntry(params.row as Entry)}
            showInMenu
            disabled={(params.row as Entry).status === EntryStatus.CANCELADO}
          />
        ]
      }
    ],
    []
  );

  const historySorted = useMemo(() => {
    return [...history].sort(
      (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
    );
  }, [history]);

  const handleAddEntry = async () => {
    if (!title) {
      return;
    }
    try {
      const errors: Record<string, string> = {};
      if (!entryForm.dateEffective) {
        errors.dateEffective = "Informe a data";
      }
      if (Number(entryForm.amount) <= 0) {
        errors.amount = "Informe um valor valido";
      }
      if (!entryForm.bankAccountId) {
        errors.bankAccountId = "Informe a conta";
      }
      setEntryErrors(errors);
      if (Object.keys(errors).length > 0) {
        return;
      }
      const dto: CreateEntryDto = {
        ...entryForm,
        titleId: title.id,
        amount: Number(entryForm.amount),
        interest: Number(entryForm.interest ?? 0),
        fine: Number(entryForm.fine ?? 0),
        discount: Number(entryForm.discount ?? 0),
        note: buildEntryNote(entryBankText, entryForm.note)
      };
      await financeApi.addEntry(dto);
      showToast("Lançamento adicionado", "success");
      setOpenEntry(false);
      setEntryBankText("");
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleCancelEntry = async (reason?: string) => {
    if (!confirmCancelEntry) {
      return;
    }
    try {
      await financeApi.cancelEntry(confirmCancelEntry.id, reason);
      showToast("Lançamento cancelado", "success");
      setConfirmCancelEntry(null);
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleReopen = async () => {
    const activeEntries = entries.filter((entry) => entry.status === EntryStatus.ATIVO);
    if (activeEntries.length === 0) {
      setReopenError("Nenhum lancamento ativo encontrado.");
      setReopenReasonError("");
      return;
    }
    if (!reopenEntryId) {
      setReopenError("Selecione um lancamento para cancelar.");
      setReopenReasonError("");
      return;
    }
    if (!reopenReason.trim()) {
      setReopenReasonError("Informe o motivo.");
      return;
    }
    try {
      const reason = reopenReason.trim();
      await financeApi.cancelEntry(reopenEntryId, reason);
      showToast("Quitacao reaberta", "success");
      setReopenOpen(false);
      setReopenReason("");
      setReopenEntryId("");
      setReopenError("");
      setReopenReasonError("");
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleCancelTitle = async (reason?: string) => {
    if (!title) {
      return;
    }
    try {
      await financeApi.cancelTitle(title.id, reason);
      showToast("Título cancelado", "success");
      setConfirmCancelTitle(false);
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  if (!title) {
    return (
      <Stack spacing={2}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
          Voltar
        </Button>
        <Typography>Nenhum título encontrado.</Typography>
      </Stack>
    );
  }

  const typeIsReceber = title.type === TitleType.RECEBER;
  const typeLabel = getTitleTypeLabel(title.type);
  const accentColor = typeIsReceber ? "success" : "warning";

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={2} alignItems="center">
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
          Voltar
        </Button>
        <Typography variant="h5">{title.personName}</Typography>
        <StatusChip status={title.status} />
        {title.status === TitleStatus.QUITADO ? (
          <Button size="small" variant="outlined" startIcon={<Undo />} onClick={() => setReopenOpen(true)}>
            Reabrir
          </Button>
        ) : null}
        {title.isOverdue ? <Chip color="error" label="Atrasado" /> : null}
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
        <Card
          sx={(theme) => ({
            flex: 1,
            borderLeft: "4px solid",
            borderColor: typeIsReceber ? theme.palette.success.main : theme.palette.warning.main,
            backgroundColor: alpha(
              typeIsReceber ? theme.palette.success.main : theme.palette.warning.main,
              0.06
            )
          })}
        >
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center">
              <ReceiptLong fontSize="small" color={accentColor} />
              <Typography variant="overline">Detalhes</Typography>
            </Stack>
            <Stack spacing={1} mt={1}>
              <Box display="flex" justifyContent="space-between" alignItems="center">
                <Typography>Tipo</Typography>
                <Chip
                  size="small"
                  label={typeLabel}
                  sx={(theme) => ({
                    backgroundColor:
                      typeIsReceber ? theme.palette.success.light : theme.palette.warning.light,
                    color:
                      typeIsReceber ? theme.palette.success.contrastText : theme.palette.warning.contrastText
                  })}
                />
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Person fontSize="small" color="action" />
                  <Typography>Documento</Typography>
                </Stack>
                <Typography fontWeight={600}>{formatDoc(title.personDoc)}</Typography>
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Business fontSize="small" color="action" />
                  <Typography>Coligada</Typography>
                </Stack>
                <Typography fontWeight={600}>{title.companyName?.trim() || "-"}</Typography>
              </Box>
              <Box>
                <Typography>Histórico</Typography>
                <Typography sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {title.history?.trim() || "-"}
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
        <Card
          sx={(theme) => ({
            flex: 1,
            borderLeft: "4px solid",
            borderColor: theme.palette.info.main,
            backgroundColor: alpha(theme.palette.info.main, 0.06)
          })}
        >
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center">
              <Paid fontSize="small" color="info" />
              <Typography variant="overline">Valores</Typography>
            </Stack>
            <Stack spacing={1} mt={1}>
              <Box display="flex" justifyContent="space-between">
                <Typography>Valor original</Typography>
                <Money value={title.amountOriginal} />
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Total lançado</Typography>
                <Money value={title.totalLancado} />
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Saldo</Typography>
                <Money value={title.saldo} color={title.saldo < 0 ? "error" : undefined} />
              </Box>
            </Stack>
          </CardContent>
        </Card>
        <Card
          sx={(theme) => ({
            flex: 1,
            borderLeft: "4px solid",
            borderColor: theme.palette.secondary.main,
            backgroundColor: alpha(theme.palette.secondary.main, 0.06)
          })}
        >
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center">
              <CalendarMonth fontSize="small" color="secondary" />
              <Typography variant="overline">Datas</Typography>
            </Stack>
            <Stack spacing={1} mt={1}>
              <Box display="flex" justifyContent="space-between">
                <Typography>Emissao</Typography>
                <Typography fontWeight={600}>{dateOnly(title.createdDate) || "-"}</Typography>
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Vencimento</Typography>
                <Typography fontWeight={600}>{dateOnly(title.dueDate)}</Typography>
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Quitação</Typography>
                <Typography fontWeight={600}>{dateOnly(title.paidOffDate)}</Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Tabs value={tab} onChange={(_, value) => setTab(value)}>
        <Tab label="Lancamentos" />
        <Tab label="Histórico" />
      </Tabs>

      {tab === 0 ? (
        <>
          <Stack direction="row" spacing={2} alignItems="center">
            <Typography variant="h6">Lancamentos</Typography>
            <Box flex={1} />
            <Button
              variant="outlined"
              startIcon={<Cancel />}
              onClick={() => setConfirmCancelTitle(true)}
              disabled={title.status === TitleStatus.CANCELADO}
            >
              Cancelar título
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setOpenEntry(true)}
              disabled={title.status === TitleStatus.CANCELADO}
            >
              Adicionar lancamento
            </Button>
          </Stack>

          <Card>
            <CardContent>
              <DataGrid
                autoHeight
                rows={entries}
                columns={columns}
                getRowId={(row) => row.id}
                loading={loading}
                pageSizeOptions={[5, 10, 20]}
                initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
                slots={{
                  noRowsOverlay: () => (
                    <Stack height="100%" alignItems="center" justifyContent="center">
                      <Typography>Nenhum lancamento encontrado.</Typography>
                    </Stack>
                  )
                }}
              />
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent>
            {historySorted.length === 0 ? (
              <Typography>Nenhum evento registrado.</Typography>
            ) : (
              <Stack spacing={2}>
                {historySorted.map((item) => (
                  <Box key={item.id} sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                    <Typography variant="subtitle2">{getEventLabel(item.eventType)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {dateTime(item.createdAt)}
                    </Typography>
                    <Typography mt={1}>{getEventDescription(item)}</Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={reopenOpen}
        onClose={() => {
          setReopenOpen(false);
          setReopenError("");
          setReopenReasonError("");
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Reabrir quitacao</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth error={Boolean(reopenError)}>
              <InputLabel>Lancamento</InputLabel>
              <Select
                label="Lancamento"
                value={reopenEntryId}
                onChange={(event) => {
                  setReopenEntryId(String(event.target.value));
                  setReopenError("");
                }}
              >
                {entries
                  .filter((entry) => entry.status === EntryStatus.ATIVO)
                  .map((entry) => {
                    const total = entry.amount + entry.interest + entry.fine - entry.discount;
                    return (
                      <MenuItem key={entry.id} value={entry.id}>
                        {dateOnly(entry.dateEffective)} - {currencyFormatter.format(total)}
                      </MenuItem>
                    );
                  })}
              </Select>
              {reopenError ? <FormHelperText>{reopenError}</FormHelperText> : null}
            </FormControl>
            <TextField
              label="Motivo"
              value={reopenReason}
              onChange={(event) => {
                setReopenReason(event.target.value);
                setReopenReasonError("");
              }}
              error={Boolean(reopenReasonError)}
              helperText={reopenReasonError}
              multiline
              minRows={2}
              placeholder="Descreva o motivo da reabertura"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReopenOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleReopen}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={openEntry}
        onClose={() => {
          setOpenEntry(false);
          setEntryBankText("");
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Novo lancamento</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Card
              variant="outlined"
              sx={(theme) => ({
                borderRadius: 2,
                borderColor: typeIsReceber ? theme.palette.success.light : theme.palette.warning.light,
                backgroundColor: typeIsReceber ? "rgba(46, 125, 50, 0.04)" : "rgba(245, 124, 0, 0.06)"
              })}
            >
              <CardContent sx={{ pt: 2, "&:last-child": { pb: 2 } }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
                    {typeIsReceber ? <NorthEast color="success" /> : <SouthWest color="warning" />}
                    <Typography fontWeight={700}>{typeLabel}</Typography>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <CalendarMonth fontSize="small" color="info" />
                      <Typography fontWeight={600} color="text.secondary">
                        Vencimento
                      </Typography>
                      <Chip size="small" label={dateOnly(title.dueDate)} color="info" />
                    </Stack>
                  </Stack>
                  <Box display="flex" justifyContent="space-between">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Person fontSize="small" color="action" />
                      <Typography>Nome</Typography>
                    </Stack>
                    <Typography fontWeight={600}>{title.personName}</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Business fontSize="small" color="action" />
                      <Typography>Coligada</Typography>
                    </Stack>
                    <Typography fontWeight={600}>{title.companyName?.trim() || "-"}</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography>Valor total</Typography>
                    <Money value={title.amountOriginal} />
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography>Ja lançado</Typography>
                    <Money value={title.totalLancado} />
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography fontWeight={700}>Falta</Typography>
                    <Money value={title.saldo} color={title.saldo < 0 ? "error" : undefined} />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
            <TextField
              label="Data efetivacao"
              type="date"
              value={entryForm.dateEffective}
              InputLabelProps={{ shrink: true }}
              error={Boolean(entryErrors.dateEffective)}
              helperText={entryErrors.dateEffective}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, dateEffective: event.target.value }))}
            />
            <TextField
              label="Valor"
              type="number"
              value={entryForm.amount}
              error={Boolean(entryErrors.amount)}
              helperText={entryErrors.amount}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, amount: Number(event.target.value) }))}
            />
            <FormControl fullWidth>
              <InputLabel>Meio de pagamento</InputLabel>
              <Select
                label="Meio de pagamento"
                value={entryForm.paymentMethod}
                onChange={(event) =>
                  setEntryForm((prev) => ({ ...prev, paymentMethod: event.target.value as PaymentMethod }))
                }
              >
                {Object.values(PaymentMethod).map((method) => (
                  <MenuItem key={method} value={method}>
                    {method}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth error={Boolean(entryErrors.bankAccountId)}>
              <InputLabel>Conta bancaria</InputLabel>
              <Select
                label="Conta bancaria"
                value={entryForm.bankAccountId}
                disabled={accounts.length === 0}
                onChange={(event) => {
                  const accountId = String(event.target.value);
                  const account = accounts.find((item) => item.id === accountId);
                  setEntryForm((prev) => ({
                    ...prev,
                    bankAccountId: accountId,
                    bankAccountLabelSnapshot: account?.name ?? null
                  }));
                }}
              >
                {accounts.map((account) => (
                  <MenuItem key={account.id} value={account.id}>
                    {account.name}
                  </MenuItem>
                ))}
              </Select>
              {entryErrors.bankAccountId ? <FormHelperText>{entryErrors.bankAccountId}</FormHelperText> : null}
            </FormControl>
            <TextField
              label="Juros"
              type="number"
              value={entryForm.interest}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, interest: Number(event.target.value) }))}
            />
            <TextField
              label="Multa"
              type="number"
              value={entryForm.fine}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, fine: Number(event.target.value) }))}
            />
            <TextField
              label="Desconto"
              type="number"
              value={entryForm.discount}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, discount: Number(event.target.value) }))}
            />
            <TextField
              label="Banco do lancamento"
              value={entryBankText}
              onChange={(event) => setEntryBankText(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setOpenEntry(false);
              setEntryBankText("");
            }}
          >
            Cancelar
          </Button>
          <Button variant="contained" onClick={handleAddEntry} disabled={accounts.length === 0}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={confirmCancelTitle}
        title="Cancelar título"
        description="Deseja cancelar este título?"
        onClose={() => setConfirmCancelTitle(false)}
        onConfirm={handleCancelTitle}
        confirmText="Cancelar"
        showReason
      />

      <ConfirmDialog
        open={Boolean(confirmCancelEntry)}
        title="Cancelar lancamento"
        description="Deseja cancelar este lancamento?"
        onClose={() => setConfirmCancelEntry(null)}
        onConfirm={handleCancelEntry}
        confirmText="Cancelar"
        showReason
      />
    </Stack>
  );
}
