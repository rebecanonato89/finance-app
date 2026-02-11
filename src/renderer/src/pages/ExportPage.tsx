import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Collapse,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import {
  Description,
  Download,
  ExpandLess,
  ExpandMore,
  FilterAlt,
  Paid,
  ReceiptLong,
  Search,
  Visibility
} from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ExportFilters, ExportHistoryItem, ExportPreviewItem, TitleStatus, TitleType } from "../types";
import { formatDoc } from "../utils/formatters";

export function ExportPage() {
  const { showToast } = useToast();
  const [type, setType] = useState<TitleType | "">("");
  const [status, setStatus] = useState<TitleStatus | "">("");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [paidOffFrom, setPaidOffFrom] = useState("");
  const [paidOffTo, setPaidOffTo] = useState("");
  const [exportPath, setExportPath] = useState<string | null>(null);
  const [companies, setCompanies] = useState<string[]>([]);
  const [previewItems, setPreviewItems] = useState<ExportPreviewItem[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [exportHistory, setExportHistory] = useState<ExportHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(10);
  const [showFilters, setShowFilters] = useState(true);

  const formatDate = (value: Date) => value.toISOString().slice(0, 10);

  const applyQuickRange = (days: number) => {
    const today = new Date();
    const from = new Date();
    from.setDate(today.getDate() - days + 1);
    const to = formatDate(today);
    const fromValue = formatDate(from);
    setCreatedFrom(fromValue);
    setCreatedTo(to);
  };

  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const result = await financeApi.listCompanies();
        setCompanies(result);
      } catch (error) {
        showToast(String(error), "error");
      }
    };
    void loadCompanies();
  }, [showToast]);

  const loadExportHistory = async (limit = historyLimit) => {
    setHistoryLoading(true);
    try {
      const result = await financeApi.listExportHistory(limit);
      setExportHistory(result);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    void loadExportHistory();
  }, [historyLimit]);

  const buildFilters = (): ExportFilters => ({
    type: type || null,
    status: status || null,
    companyName: companyFilter === "ALL" ? null : companyFilter,
    overdueOnly,
    searchText,
    dueDateFrom: dueFrom || null,
    dueDateTo: dueTo || null,
    createdDateFrom: createdFrom || null,
    createdDateTo: createdTo || null,
    paidOffDateFrom: paidOffFrom || null,
    paidOffDateTo: paidOffTo || null
  });

  const handleExport = async () => {
    try {
      const result = await financeApi.exportExcel(buildFilters());

      if (!result) {
        showToast("Exportação cancelada", "info");
        return;
      }

      setExportPath(result.filePath);
      showToast("Exportação concluída", "success");
      await loadExportHistory();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handlePreview = async () => {
    try {
      setPreviewLoading(true);
      const items = await financeApi.exportPreview(buildFilters());
      setPreviewItems(items);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    setPreviewItems(null);
  }, [type, status, companyFilter, overdueOnly, searchText, dueFrom, dueTo, createdFrom, createdTo, paidOffFrom, paidOffTo]);

  const handleOpenExport = async (filePath: string) => {
    try {
      const opened = await financeApi.openExportFile(filePath);
      if (!opened) {
        showToast("Arquivo nao encontrado", "warning");
      }
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const getFileName = (filePath: string) => {
    const normalized = filePath.replace(/\\/g, "/");
    const parts = normalized.split("/");
    return parts[parts.length - 1] ?? filePath;
  };

  const getFilterChips = (filters?: ExportHistoryItem["filters"]) => {
    if (!filters) {
      return [] as string[];
    }
    const parts: string[] = [];
    if (filters.companyName) {
      parts.push(`Coligada: ${filters.companyName}`);
    }
    if (filters.type) {
      parts.push(`Tipo: ${filters.type}`);
    }
    if (filters.status) {
      parts.push(`Status: ${filters.status}`);
    }
    if (filters.overdueOnly) {
      parts.push("Atrasados");
    }
    if (filters.searchText?.trim()) {
      parts.push(`Busca: ${filters.searchText.trim()}`);
    }
    if (filters.createdDateFrom || filters.createdDateTo) {
      parts.push(`Emissao: ${filters.createdDateFrom ?? "-"} a ${filters.createdDateTo ?? "-"}`);
    }
    if (filters.dueDateFrom || filters.dueDateTo) {
      parts.push(`Vencimento: ${filters.dueDateFrom ?? "-"} a ${filters.dueDateTo ?? "-"}`);
    }
    if (filters.paidOffDateFrom || filters.paidOffDateTo) {
      parts.push(`Quitacao: ${filters.paidOffDateFrom ?? "-"} a ${filters.paidOffDateTo ?? "-"}`);
    }
    return parts;
  };

  const applyHistoryFilters = (filters?: ExportHistoryItem["filters"]) => {
    if (!filters) {
      return;
    }
    setType(filters.type ?? "");
    setStatus(filters.status ?? "");
    setCompanyFilter(filters.companyName ?? "ALL");
    setOverdueOnly(Boolean(filters.overdueOnly));
    setSearchText(filters.searchText ?? "");
    setCreatedFrom(filters.createdDateFrom ?? "");
    setCreatedTo(filters.createdDateTo ?? "");
    setDueFrom(filters.dueDateFrom ?? "");
    setDueTo(filters.dueDateTo ?? "");
    setPaidOffFrom(filters.paidOffDateFrom ?? "");
    setPaidOffTo(filters.paidOffDateTo ?? "");
  };

  const clearFilters = () => {
    setType("");
    setStatus("");
    setCompanyFilter("ALL");
    setOverdueOnly(false);
    setSearchText("");
    setCreatedFrom("");
    setCreatedTo("");
    setDueFrom("");
    setDueTo("");
    setPaidOffFrom("");
    setPaidOffTo("");
  };

  const hasActiveFilters = () =>
    Boolean(
      type ||
        status ||
        companyFilter !== "ALL" ||
        overdueOnly ||
        searchText.trim() ||
        dueFrom ||
        dueTo ||
        createdFrom ||
        createdTo ||
        paidOffFrom ||
        paidOffTo
    );

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h5">Exportar Excel</Typography>
        <Typography variant="body2" color="text.secondary">
          Aplique filtros e visualize antes de exportar.
        </Typography>
      </Stack>

      <Card
        sx={(theme) => ({
          background:
            theme.palette.mode === "dark"
              ? theme.palette.background.paper
              : "linear-gradient(180deg, rgba(248,250,252,0.9) 0%, rgba(255,255,255,1) 60%)",
          border: "1px solid",
          borderColor: "divider"
        })}
      >
        <CardContent>
          <Stack spacing={2}>
            <Stack direction="row" alignItems="center" spacing={1} justifyContent="space-between">
              <Stack direction="row" alignItems="center" spacing={1}>
                <FilterAlt fontSize="small" />
                <Typography variant="subtitle1">Filtros</Typography>
                <Chip size="small" color={overdueOnly ? "secondary" : "default"} label={overdueOnly ? "Atrasados" : "Todos"} />
                {!showFilters && hasActiveFilters() ? (
                  <Chip size="small" color="primary" label="Filtros ativos" />
                ) : null}
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Button size="small" variant="text" onClick={clearFilters}>
                  Limpar filtros
                </Button>
                <IconButton size="small" onClick={() => setShowFilters((prev) => !prev)}>
                  {showFilters ? <ExpandLess /> : <ExpandMore />}
                </IconButton>
              </Stack>
            </Stack>

            <Collapse in={showFilters} timeout="auto">
              <Stack spacing={2}>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6} md={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Tipo</InputLabel>
                      <Select
                        label="Tipo"
                        value={type}
                        onChange={(event) => setType(event.target.value as TitleType | "")}
                      >
                        <MenuItem value="">Todos</MenuItem>
                        <MenuItem value={TitleType.PAGAR}>Pagar</MenuItem>
                        <MenuItem value={TitleType.RECEBER}>Receber</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} sm={6} md={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Coligada</InputLabel>
                      <Select
                        label="Coligada"
                        value={companyFilter}
                        onChange={(event) => setCompanyFilter(event.target.value)}
                      >
                        <MenuItem value="ALL">Todas</MenuItem>
                        {companies.map((company) => (
                          <MenuItem key={company} value={company}>
                            {company}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} sm={6} md={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Status</InputLabel>
                      <Select
                        label="Status"
                        value={status}
                        onChange={(event) => setStatus(event.target.value as TitleStatus | "")}
                      >
                        <MenuItem value="">Todos</MenuItem>
                        <MenuItem value={TitleStatus.ABERTO}>Aberto</MenuItem>
                        <MenuItem value={TitleStatus.PARCIAL}>Parcial</MenuItem>
                        <MenuItem value={TitleStatus.QUITADO}>Quitado</MenuItem>
                        <MenuItem value={TitleStatus.CANCELADO}>Cancelado</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} md={8}>
                    <TextField
                      label="Busca"
                      size="small"
                      fullWidth
                      value={searchText}
                      onChange={(event) => setSearchText(event.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Search fontSize="small" sx={{ color: "text.secondary" }} />
                          </InputAdornment>
                        )
                      }}
                    />
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={overdueOnly}
                          onChange={(event) => setOverdueOnly(event.target.checked)}
                        />
                      }
                      label="Somente atrasados"
                    />
                  </Grid>
                </Grid>

                <Divider />

                <Stack direction="row" alignItems="center" spacing={1}>
                  <ReceiptLong fontSize="small" color="action" />
                  <Typography variant="subtitle1">Datas</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Defina intervalos de vencimento, emissao e quitacao.
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button size="small" variant="text" onClick={() => applyQuickRange(7)}>
                    Ultima semana
                  </Button>
                  <Button size="small" variant="text" onClick={() => applyQuickRange(30)}>
                    Ultimo mes
                  </Button>
                </Stack>

                <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Box
                  sx={(theme) => ({
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 2,
                    p: 2,
                    height: "100%",
                    backgroundColor:
                      theme.palette.mode === "dark"
                        ? alpha(theme.palette.secondary.main, 0.12)
                        : "rgba(234, 88, 12, 0.08)"
                  })}
                >
                  <Stack spacing={1.5}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Description fontSize="small" color="secondary" />
                      <Typography variant="subtitle2">Emissao</Typography>
                    </Stack>
                    <TextField
                      label="De"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={createdFrom}
                      onChange={(event) => setCreatedFrom(event.target.value)}
                    />
                    <TextField
                      label="Ate"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={createdTo}
                      onChange={(event) => setCreatedTo(event.target.value)}
                    />
                  </Stack>
                </Box>
              </Grid>

              <Grid item xs={12} md={4}>
                <Box
                  sx={(theme) => ({
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 2,
                    p: 2,
                    height: "100%",
                    backgroundColor:
                      theme.palette.mode === "dark"
                        ? alpha(theme.palette.primary.main, 0.12)
                        : "rgba(15, 118, 110, 0.06)"
                  })}
                >
                  <Stack spacing={1.5}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <ReceiptLong fontSize="small" color="primary" />
                      <Typography variant="subtitle2">Vencimento</Typography>
                    </Stack>
                    <TextField
                      label="De"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={dueFrom}
                      onChange={(event) => setDueFrom(event.target.value)}
                    />
                    <TextField
                      label="Ate"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={dueTo}
                      onChange={(event) => setDueTo(event.target.value)}
                    />
                  </Stack>
                </Box>
              </Grid>

              <Grid item xs={12} md={4}>
                <Box
                  sx={(theme) => ({
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 2,
                    p: 2,
                    height: "100%",
                    backgroundColor:
                      theme.palette.mode === "dark"
                        ? alpha(theme.palette.success.main, 0.12)
                        : "rgba(34, 197, 94, 0.08)"
                  })}
                >
                  <Stack spacing={1.5}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Paid fontSize="small" sx={{ color: "#0f766e" }} />
                      <Typography variant="subtitle2">Quitacao</Typography>
                    </Stack>
                    <TextField
                      label="De"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={paidOffFrom}
                      onChange={(event) => setPaidOffFrom(event.target.value)}
                    />
                    <TextField
                      label="Ate"
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={paidOffTo}
                      onChange={(event) => setPaidOffTo(event.target.value)}
                    />
                  </Stack>
                </Box>
              </Grid>
                </Grid>
              </Stack>
            </Collapse>

            <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
              <Stack direction="row" spacing={2}>
                <Button variant="outlined" startIcon={<Visibility />} onClick={handlePreview} disabled={previewLoading}>
                  {previewLoading ? "Carregando..." : "Visualizar"}
                </Button>
                <Button variant="contained" startIcon={<Download />} onClick={handleExport}>
                  Exportar
                </Button>
              </Stack>
              {exportPath ? (
                <Typography variant="caption" color="text.secondary">
                  Arquivo: {exportPath}
                </Typography>
              ) : null}
            </Box>

            {previewItems ? (
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip size="small" color="primary" label={`${previewItems.length} titulo(s)`} />
                  <Typography variant="subtitle2">Pronto para exportar</Typography>
                </Stack>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Tipo</TableCell>
                      <TableCell>Coligada</TableCell>
                      <TableCell>Nome</TableCell>
                      <TableCell>Documento</TableCell>
                      <TableCell>Emissao</TableCell>
                      <TableCell>Vencimento</TableCell>
                      <TableCell>Quitacao</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Valor</TableCell>
                      <TableCell>Saldo</TableCell>
                      <TableCell>Lancamentos</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {previewItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.type}</TableCell>
                        <TableCell>{item.companyName || "-"}</TableCell>
                        <TableCell>{item.personName}</TableCell>
                        <TableCell>{formatDoc(item.personDoc)}</TableCell>
                        <TableCell>{item.createdDate || "-"}</TableCell>
                        <TableCell>{item.dueDate}</TableCell>
                        <TableCell>{item.paidOffDate || "-"}</TableCell>
                        <TableCell>{item.status}</TableCell>
                        <TableCell>{item.amountOriginal.toFixed(2)}</TableCell>
                        <TableCell>{item.saldo.toFixed(2)}</TableCell>
                        <TableCell>{item.entriesCount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Stack>
            ) : null}

            <Divider />

            <Stack spacing={1}>
              <Typography variant="subtitle2">Ultimas exportacoes</Typography>
              {historyLoading ? (
                <Typography variant="body2" color="text.secondary">
                  Carregando...
                </Typography>
              ) : exportHistory.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Nenhuma exportacao registrada.
                </Typography>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Data/Hora</TableCell>
                      <TableCell>Arquivo</TableCell>
                      <TableCell>Filtros</TableCell>
                      <TableCell align="right">Acoes</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {exportHistory.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{new Date(item.createdAt).toLocaleString("pt-BR")}</TableCell>
                        <TableCell>{getFileName(item.filePath)}</TableCell>
                        <TableCell>
                          {getFilterChips(item.filters).length === 0 ? (
                            <Typography variant="caption" color="text.secondary">
                              -
                            </Typography>
                          ) : (
                            <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                              {getFilterChips(item.filters).map((label, index) => (
                                <Chip key={`${item.id}-${index}`} label={label} size="small" />
                              ))}
                            </Stack>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Button size="small" onClick={() => applyHistoryFilters(item.filters)}>
                            Aplicar estes filtros
                          </Button>
                          <Button size="small" onClick={() => handleOpenExport(item.filePath)}>
                            Baixar novamente
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {exportHistory.length >= historyLimit ? (
                <Button size="small" onClick={() => setHistoryLimit((prev) => prev + 10)}>
                  Ver mais
                </Button>
              ) : null}
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
