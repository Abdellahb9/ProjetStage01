import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Alert, Box, Button, CircularProgress, Link, Stack, TextField, Typography } from '@mui/material';
import { Link as RouterLink, Navigate, useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import AuthLayout from '../components/AuthLayout';
import { PasswordField, useFieldFocus } from '../components/ui';
import { isValidEmail } from '../utils/validation';
import { fontMono } from '../theme';

type Field = 'email' | 'password';

const DEMO_ACCOUNTS = [
  { role: 'Administrateur', email: 'admin@inventory.com', password: 'admin123' },
  { role: 'Utilisateur', email: 'user@inventory.com', password: 'user123' },
];

function validate(values: Record<Field, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.email.trim()) errors.email = 'Saisissez votre adresse e-mail.';
  else if (!isValidEmail(values.email)) errors.email = 'Adresse e-mail invalide (exemple\u00A0: nom@domaine.fr).';
  if (!values.password) errors.password = 'Saisissez votre mot de passe.';
  return errors;
}

export default function Login() {
  const [values, setValues] = useState<Record<Field, string>>({ email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { register, focus } = useFieldFocus<Field>();

  const { login, isAuthenticated, sessionError } = useAuth();
  const location = useLocation();
  // ProtectedRoute sends the page the user asked for; go back there after login.
  const from = (location.state as { from?: Location } | null)?.from;
  const target = from ? `${from.pathname}${from.search}${from.hash}` : '/app';

  if (isAuthenticated) {
    return <Navigate to={target} replace />;
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const name = event.target.name as Field;
    setValues((prev) => ({ ...prev, [name]: event.target.value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setServerError('');
    const found = validate(values);
    setErrors(found);
    const firstInvalid = (['email', 'password'] as const).find((field) => found[field]);
    if (firstInvalid) {
      focus(firstInvalid);
      return;
    }

    setSubmitting(true);
    try {
      // On success the user is set and the <Navigate> above takes over.
      await login({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'La connexion a échoué. Réessayez.');
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (email: string, password: string) => {
    setValues({ email, password });
    setErrors({});
    setServerError('');
  };

  return (
    <AuthLayout
      title="Connexion"
      description="Accédez au stock, aux fournisseurs et aux commandes."
      footer={
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
          <Typography component="h2" variant="subtitle2" sx={{ mb: 1 }}>
            Comptes de démonstration
          </Typography>
          <Stack spacing={1}>
            {DEMO_ACCOUNTS.map((account) => (
              <Box
                key={account.email}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {account.role}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontFamily: fontMono, overflowWrap: 'anywhere' }}
                  >
                    {account.email} / {account.password}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => fillDemoAccount(account.email, account.password)}
                  aria-label={`Utiliser le compte ${account.role.toLowerCase()}`}
                >
                  Utiliser
                </Button>
              </Box>
            ))}
          </Stack>
        </Box>
      }
    >
      {serverError ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {serverError}
        </Alert>
      ) : (
        // Why the previous session was not restored (expired, server unreachable).
        sessionError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {sessionError}
          </Alert>
        )
      )}

      <Box component="form" noValidate onSubmit={handleSubmit}>
        <Stack spacing={2}>
          <TextField
            label="Adresse e-mail"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            error={Boolean(errors.email)}
            helperText={errors.email}
            inputRef={register('email')}
            required
            fullWidth
            slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none', inputMode: 'email' } }}
          />
          <PasswordField
            label="Mot de passe"
            name="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            error={Boolean(errors.password)}
            helperText={errors.password}
            inputRef={register('password')}
            required
            fullWidth
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={18} color="inherit" aria-hidden /> : undefined}
          >
            {submitting ? 'Connexion…' : 'Se connecter'}
          </Button>
        </Stack>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
        Pas encore de compte&nbsp;?{' '}
        <Link component={RouterLink} to="/signup" sx={{ fontWeight: 500 }}>
          Créer un compte
        </Link>
      </Typography>
    </AuthLayout>
  );
}
