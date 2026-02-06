import React from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField
} from "@mui/material";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
  confirmText?: string;
  showReason?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  description,
  onClose,
  onConfirm,
  confirmText,
  showReason
}: ConfirmDialogProps) {
  const [reason, setReason] = React.useState("");

  React.useEffect(() => {
    if (!open) {
      setReason("");
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{description}</DialogContentText>
        {showReason ? (
          <TextField
            label="Motivo (opcional)"
            fullWidth
            size="small"
            sx={{ mt: 2 }}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancelar
        </Button>
        <Button onClick={() => onConfirm(reason)} variant="contained" color="error">
          {confirmText ?? "Confirmar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
