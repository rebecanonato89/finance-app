import React from "react";
import {
  AppBar,
  Badge,
  Box,
  Divider,
  Drawer,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery
} from "@mui/material";
import {
  AccountBalance,
  Brightness4,
  Brightness7,
  ChevronLeft,
  ChevronRight,
  FileDownload,
  FileUpload,
  History,
  ListAlt,
  Menu,
  ReceiptLong,
  Storefront,
  SwapHoriz,
  SettingsOutlined
} from "@mui/icons-material";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { GlobalBanners } from "../app/GlobalBanners";

export interface AppShellProps {
  mode: "light" | "dark";
  onToggleMode: () => void;
  searchText: string;
  onSearchChange: (value: string) => void;
}

export function AppShell({ mode, onToggleMode, searchText, onSearchChange }: AppShellProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const drawerWidth = isCollapsed && !isMobile ? 72 : 240;

  const navItems = [
    { label: "Títulos", icon: <ReceiptLong />, path: "/" },
    { label: "Extrato", icon: <SwapHoriz />, path: "/statement" },
    { label: "Importar", icon: <FileUpload />, path: "/import" },
    { label: "Importações", icon: <ListAlt />, path: "/import-batches" },
    { label: "Exportar", icon: <FileDownload />, path: "/export" },
    { label: "Contas", icon: <AccountBalance />, path: "/bank-accounts" },
    // { label: "Fornecedores", icon: <Storefront />, path: "/vendors" }
  ];
  const historyItem = { label: "Históricos", icon: <History />, path: "/history" };
  const settingsItem = { label: "Configurações", icon: <SettingsOutlined />, path: "/settings" };
  const appVersion = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0";
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const listItemSx = {
    color: "text.secondary",
    "& .MuiListItemIcon-root": {
      color: "inherit"
    },
    justifyContent: isCollapsed ? "center" : "flex-start",
    px: isCollapsed ? 1.5 : 2,
    "&.Mui-selected": {
      color: theme.palette.primary.main,
      backgroundColor: theme.palette.action.selected,
      fontWeight: 600
    },
    "&.Mui-selected:hover": {
      backgroundColor: theme.palette.action.selected
    }
  };

  const drawer = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ p: 2 }}>
        {!isCollapsed ? (
          <>
            <Typography variant="h6" fontWeight={700}>
              Financeiro
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Controle local
            </Typography>
          </>
        ) : (
          <Typography variant="h6" fontWeight={700} align="center">
            F
          </Typography>
        )}
      </Box>
      <Divider />
      <List sx={{ flexGrow: 1 }}>
        {navItems.map((item) => (
          <ListItemButton
            key={item.path}
            selected={location.pathname === item.path}
            onClick={() => {
              navigate(item.path);
              setMobileOpen(false);
            }}
            sx={listItemSx}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            {!isCollapsed ? <ListItemText primary={item.label} /> : null}
          </ListItemButton>
        ))}
      </List>
      <Divider />
      <List>
        <ListItemButton
          selected={location.pathname === historyItem.path}
          onClick={() => {
            navigate(historyItem.path);
            setMobileOpen(false);
          }}
          sx={listItemSx}
        >
          <ListItemIcon>{historyItem.icon}</ListItemIcon>
          {!isCollapsed ? <ListItemText primary={historyItem.label} /> : null}
        </ListItemButton>
        <ListItemButton
          selected={location.pathname === settingsItem.path}
          onClick={() => {
            navigate(settingsItem.path);
            setMobileOpen(false);
          }}
          sx={listItemSx}
        >
          <ListItemIcon>{settingsItem.icon}</ListItemIcon>
          {!isCollapsed ? <ListItemText primary={settingsItem.label} /> : null}
        </ListItemButton>
      </List>
      {!isCollapsed ? (
        <Box sx={{ px: 2, pb: 2 }}>
          <Typography variant="caption" color="text.secondary">
            {now.toLocaleDateString("pt-BR")} {now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            <br />
            Versão {appVersion} 
            <br />
            by rebecanonato89 · 2026
          </Typography>
        </Box>
      ) : null}
    </Box>
  );

  return (
    <Box sx={{ display: "flex" }}>
      <AppBar
        position="fixed"
        color="default"
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          backdropFilter: "blur(6px)",
          backgroundColor: theme.palette.background.paper
        }}
      >
        <Toolbar sx={{ gap: 2 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen((prev) => !prev)}
            sx={{ display: { md: "none" } }}
          >
            <Menu />
          </IconButton>
          {!isMobile ? (
            <IconButton color="inherit" onClick={() => setIsCollapsed((prev) => !prev)}>
              {isCollapsed ? <ChevronRight /> : <ChevronLeft />}
            </IconButton>
          ) : null}
          <Badge color="secondary" variant="dot">
            <Typography variant="h6">Títulos</Typography>
          </Badge>
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              backgroundColor: theme.palette.action.hover,
              px: 2,
              py: 0.5,
              borderRadius: 2
            }}
          >
            <InputBase
              placeholder="Buscar por nome, doc ou histórico"
              value={searchText}
              onChange={(event) => onSearchChange(event.target.value)}
              fullWidth
            />
          </Box>
          <IconButton color="inherit" onClick={onToggleMode}>
            {mode === "light" ? <Brightness4 /> : <Brightness7 />}
          </IconButton>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
        aria-label="mailbox folders"
      >
        <Drawer
          variant={isMobile ? "temporary" : "permanent"}
          open={isMobile ? mobileOpen : true}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              boxSizing: "border-box"
            }
          }}
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, md: 3 },
          mt: 8,
          minHeight: "100vh",
          backgroundColor: theme.palette.background.default
        }}
      >
        <GlobalBanners />
        <Outlet context={{ searchText }} />
      </Box>
    </Box>
  );
}
