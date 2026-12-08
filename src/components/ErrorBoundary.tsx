import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Alert, AlertTitle, Box, Button, Paper, Stack, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

const codeBlock = {
  bgcolor: 'action.hover',
  p: 2,
  borderRadius: 1,
  overflow: 'auto',
  fontSize: '0.875rem',
  mb: 3,
} as const;

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null, errorInfo: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ error, errorInfo });
    if (process.env.NODE_ENV === 'development') {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
    this.props.onError?.(error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <Box
        component="main"
        sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60dvh', p: 3 }}
      >
        <Paper variant="outlined" sx={{ p: 4, maxWidth: 600, width: '100%' }}>
          <Alert severity="error" sx={{ mb: 3 }}>
            <AlertTitle>Cette page n’a pas pu s’afficher</AlertTitle>
            Réessayez. Si l’erreur revient, rechargez la page.
          </Alert>

          {this.state.error?.message && (
            <>
              <Typography variant="h2" sx={{ fontSize: '1rem', mb: 1 }}>
                Détail de l’erreur
              </Typography>
              <Box component="pre" sx={codeBlock}>
                {this.state.error.message}
              </Box>
            </>
          )}

          {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
            <Box component="pre" sx={codeBlock}>
              {this.state.errorInfo.componentStack}
            </Box>
          )}

          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<RefreshIcon />} onClick={this.handleRetry}>
              Réessayer
            </Button>
            <Button variant="outlined" onClick={() => window.location.reload()}>
              Recharger la page
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }
}

export default ErrorBoundary;
