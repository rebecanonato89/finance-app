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
  FileDownload,
  FileUpload,
  Menu,
  ReceiptLong
} from "@mui/icons-material";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";

const drawerWidth = 240;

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
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { label: "Titulos", icon: <ReceiptLong />, path: "/" },
    { label: "Importar", icon: <FileUpload />, path: "/import" },
    { label: "Exportar", icon: <FileDownload />, path: "/export" },
    { label: "Contas", icon: <AccountBalance />, path: "/bank-accounts" }
  ];

  const drawer = (
    <Box>
      <Box sx={{ p: 2 }}>
        <Typography variant="h6" fontWeight={700}>
          Financeiro
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Controle local
        </Typography>
      </Box>
      <Divider />
      <List>
        {navItems.map((item) => (
          <ListItemButton
            key={item.path}
            selected={location.pathname === item.path}
            onClick={() => {
              navigate(item.path);
              setMobileOpen(false);
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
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
          <Badge color="secondary" variant="dot">
            <Typography variant="h6">Titulos</Typography>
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
              placeholder="Buscar por nome, doc ou historico"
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
        <Outlet context={{ searchText }} />
      </Box>
    </Box>
  );
}
