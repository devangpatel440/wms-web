import { Alert, Snackbar } from '@mui/material';
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

type Severity = 'success' | 'error' | 'info' | 'warning';
type Notify = (message: string, severity?: Severity) => void;

const NotifierContext = createContext<Notify>(() => {});

export function NotifierProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ message: string; severity: Severity; key: number } | null>(null);
  const notify = useCallback<Notify>((message, severity = 'success') => {
    setState({ message, severity, key: Date.now() });
  }, []);

  return (
    <NotifierContext.Provider value={notify}>
      {children}
      <Snackbar
        key={state?.key}
        open={Boolean(state)}
        autoHideDuration={6000}
        onClose={(_, reason) => reason !== 'clickaway' && setState(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={state?.severity ?? 'info'}
          variant="filled"
          onClose={() => setState(null)}
          data-testid="notification"
          sx={{ width: '100%' }}
        >
          {state?.message}
        </Alert>
      </Snackbar>
    </NotifierContext.Provider>
  );
}

export const useNotify = () => useContext(NotifierContext);
