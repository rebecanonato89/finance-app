import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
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
      }
    ],
    []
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

  const handleExportBackup = async () => {
    try {
      const result = await financeApi.exportBackup();
      if (!result) {
        showToast("Exportacao cancelada", "info");
        return;
      }
      showToast("Backup exportado", "success");
    } catch (error) {
      showToast(String(error), "error");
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
              const balance = balances.find((item) => item.bankAccountId === account.id)?.balance ?? 0;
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
    </Stack>
  );
}
