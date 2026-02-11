import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { Add } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { BankAccount, BankBalance, CreateBankAccountDto } from "../types";
import { Money } from "../components/Money";

export function BankAccountsPage() {
  const { showToast } = useToast();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [balances, setBalances] = useState<BankBalance[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [initialBalance, setInitialBalance] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivateAccount, setDeactivateAccount] = useState<BankAccount | null>(null);
  const [deactivateBalance, setDeactivateBalance] = useState(0);
  const [transferToAccountId, setTransferToAccountId] = useState("");
  const [deactivateLoading, setDeactivateLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<BankAccount | null>(null);
  const [editName, setEditName] = useState("");
  const [editAgency, setEditAgency] = useState("");
  const [editAccountNumber, setEditAccountNumber] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const isSystemAccount = useCallback((account: BankAccount) => {
    const normalized = account.name.trim().toUpperCase();
    return normalized === "IMPORT" || normalized === "NAO INFORMADO";
  }, []);

  const balanceByAccount = useMemo(() => {
    const map = new Map<string, number>();
    for (const balance of balances) {
      map.set(balance.bankAccountId, balance.balance);
    }
    return map;
  }, [balances]);

  const handleOpenDeactivate = useCallback(
    (account: BankAccount & { balance?: number }) => {
      const balance = balanceByAccount.get(account.id) ?? account.balance ?? 0;
      setDeactivateAccount(account);
      setDeactivateBalance(balance);
      const otherAccounts = accounts.filter((item) => item.id !== account.id);
      setTransferToAccountId(otherAccounts.length > 0 ? otherAccounts[0].id : "");
      setDeactivateOpen(true);
    },
    [accounts, balanceByAccount]
  );

  const handleOpenEdit = useCallback((account: BankAccount) => {
    setEditAccount(account);
    setEditName(account.name ?? "");
    setEditAgency(account.agency ?? "");
    setEditAccountNumber(account.accountNumber ?? "");
    setEditOpen(true);
  }, []);

  const columns = useMemo<GridColDef[]>(
    () => [
      { field: "name", headerName: "Nome", flex: 1, minWidth: 180 },
      { field: "agency", headerName: "Agencia", width: 120 },
      { field: "accountNumber", headerName: "Conta", width: 140 },
      {
        field: "balance",
        headerName: "Saldo",
        width: 140,
        renderCell: (params) => <Money value={Number(params.value)} color={Number(params.value) < 0 ? "error" : "success"} />
      },
      {
        field: "actions",
        headerName: "",
        width: 200,
        sortable: false,
        filterable: false,
        renderCell: (params) => (
          <Stack direction="row" spacing={1}>
            {params.row?.canEdit && isSystemAccount(params.row) ? (
              <Button size="small" onClick={() => handleOpenEdit(params.row)}>
                Editar
              </Button>
            ) : null}
            <Button size="small" color="warning" onClick={() => handleOpenDeactivate(params.row)}>
              Inativar
            </Button>
          </Stack>
        )
      }
    ],
    [handleOpenDeactivate, handleOpenEdit, isSystemAccount]
  );

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const [list, summary] = await Promise.all([
        financeApi.listBankAccounts(),
        financeApi.getBankBalances()
      ]);
      setAccounts(list.filter((account) => account.isActive));
      setBalances(summary);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAccounts();
  }, []);

  const handleCreate = async () => {
    try {
      const dto: CreateBankAccountDto = {
        name,
        agency: agency || null,
        accountNumber: accountNumber || null,
        initialBalance: Number(initialBalance) || 0,
        isActive
      };
      await financeApi.createBankAccount(dto);
      showToast("Conta criada", "success");
      setOpen(false);
      setName("");
      setAgency("");
      setAccountNumber("");
      setInitialBalance(0);
      setIsActive(false);
      await loadAccounts();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateAccount) {
      return;
    }
    const hasBalance = Math.abs(deactivateBalance) > 0.005;
    if (hasBalance && !transferToAccountId) {
      showToast("Selecione a conta destino", "warning");
      return;
    }

    setDeactivateLoading(true);
    try {
      await financeApi.deactivateBankAccount({
        bankAccountId: deactivateAccount.id,
        transferToAccountId: hasBalance ? transferToAccountId : null
      });
      showToast("Conta inativada", "success");
      setDeactivateOpen(false);
      await loadAccounts();
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setDeactivateLoading(false);
    }
  };

  const handleConfirmEdit = async () => {
    if (!editAccount) {
      return;
    }
    if (!editName.trim()) {
      showToast("Informe o nome", "warning");
      return;
    }

    setEditLoading(true);
    try {
      await financeApi.updateSystemBankAccount({
        bankAccountId: editAccount.id,
        name: editName.trim(),
        agency: editAgency.trim() || null,
        accountNumber: editAccountNumber.trim() || null
      });
      showToast("Conta atualizada", "success");
      setEditOpen(false);
      await loadAccounts();
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setEditLoading(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", md: "center" }} spacing={2}>
        <Typography variant="h5">Contas bancarias</Typography>
        <Button startIcon={<Add />} variant="contained" onClick={() => setOpen(true)}>
          Nova conta
        </Button>
      </Stack>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={accounts.map((account) => {
              const balance = balanceByAccount.get(account.id) ?? 0;
              return { ...account, balance };
            })}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[10, 25]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          />
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nova conta</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Nome"
              fullWidth
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <TextField
              label="Agencia"
              fullWidth
              value={agency}
              onChange={(event) => setAgency(event.target.value)}
            />
            <TextField
              label="Conta"
              fullWidth
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value)}
            />
            <TextField
              label="Saldo inicial"
              type="number"
              fullWidth
              value={initialBalance}
              onChange={(event) => setInitialBalance(Number(event.target.value))}
            />
            <FormControlLabel
              control={<Checkbox checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />}
              label="Ativo"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate} disabled={!name.trim()}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deactivateOpen} onClose={() => setDeactivateOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Inativar conta</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Typography variant="body2">
              Conta: {deactivateAccount?.name}
            </Typography>
            <Typography variant="body2">
              Saldo atual: {deactivateBalance.toFixed(2)}
            </Typography>
            {Math.abs(deactivateBalance) > 0.005 ? (
              <FormControl fullWidth size="small">
                <InputLabel>Transferir saldo para</InputLabel>
                <Select
                  label="Transferir saldo para"
                  value={transferToAccountId}
                  onChange={(event) => setTransferToAccountId(String(event.target.value))}
                >
                  {accounts
                    .filter((account) => account.id !== deactivateAccount?.id)
                    .map((account) => (
                      <MenuItem key={account.id} value={account.id}>
                        {account.name}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
            ) : (
              <Typography variant="body2">Saldo zerado. A conta sera apenas inativada.</Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeactivateOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleConfirmDeactivate}
            disabled={deactivateLoading}
          >
            {deactivateLoading ? "Inativando..." : "Inativar"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Editar conta</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Nome"
              fullWidth
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
            />
            <TextField
              label="Agencia"
              fullWidth
              value={editAgency}
              onChange={(event) => setEditAgency(event.target.value)}
            />
            <TextField
              label="Conta"
              fullWidth
              value={editAccountNumber}
              onChange={(event) => setEditAccountNumber(event.target.value)}
            />
            <Typography variant="caption">
              Edicao permitida apenas uma vez para contas de sistema.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleConfirmEdit} disabled={editLoading}>
            {editLoading ? "Salvando..." : "Salvar"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
