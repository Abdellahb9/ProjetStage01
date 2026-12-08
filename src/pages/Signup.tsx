import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Alert, Box, Button, CircularProgress, Link, Stack, TextField, Typography } from '@mui/material';
import { Link as RouterLink, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import AuthLayout from '../components/AuthLayout';
import { PasswordField } from '../components/ui';
import { getPasswordStrength, isValidEmail, MIN_PASSWORD_LENGTH } from '../utils/validation';
import type { PasswordStrength } from '../utils/validation';

type Field = 'username' | 'email' | 'password' | 'confirmPassword';
const FIELDS: Field[] = ['username', 'email', 'password', 'confirmPassword'];

const STRENGTH: Record<PasswordStrength, { label: string; color: 'error' | 'warning' | 'info' | 'success' }> = {
  tooShort: { label: `Trop court (${MIN_PASSWORD_LENGTH} caractères minimum)`, color: 'error' },
  weak: { label: 'Faible', color: 'warning' },
  fair: { label: 'Correct', color: 'info' },
  strong: { label: 'Robuste', color: 'success' },
};

function validate(values: Record<Field, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.username.trim()) errors.username = 'Choisissez un nom d’utilisateur.';
  if (!values.email.trim()) errors.email = 'Saisissez votre adresse e-mail.';
  else if (!isValidEmail(values.email)) errors.email = 'Adresse e-mail invalide (exemple\u00A0: nom@domaine.fr).';
  if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  }
  if (!values.confirmPassword) errors.confirmPassword = 'Confirmez le mot de passe.';
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
  return errors;
}

export default function Signup() {
  const [values, setValues] = useState<Record<Field, string>>({ username: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const refs = {
    username: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
    confirmPassword: useRef<HTMLInputElement>(null),
  };
  const { signup, isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const strength = values.password ? STRENGTH[getPasswordStrength(values.password)] : null;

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
    const firstInvalid = FIELDS.find((field) => found[field]);
    if (firstInvalid) {
      refs[firstInvalid].current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      // On success the user is set and the <Navigate> above takes over.
      await signup({ ...values, username: values.username.trim(), email: values.email.trim() });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'La création du compte a échoué. Réessayez.');
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Créer un compte" description="Un compte utilisateur permet de consulter le stock et de passer des commandes.">
      {serverError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {serverError}
        </Alert>
      )}

      <Box component="form" noValidate onSubmit={handleSubmit}>
        <Stack spacing={2}>
          <TextField
            label="Nom d’utilisateur"
            name="username"
            autoComplete="username"
            value={values.username}
            onChange={handleChange}
            error={Boolean(errors.username)}
            helperText={errors.username}
            inputRef={refs.username}
            required
            fullWidth
            slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
          />
          <TextField
            label="Adresse e-mail"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            error={Boolean(errors.email)}
            helperText={errors.email}
            inputRef={refs.email}
            required
            fullWidth
            slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none', inputMode: 'email' } }}
          />
          <PasswordField
            label="Mot de passe"
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={handleChange}
            error={Boolean(errors.password)}
            helperText={
              errors.password ?? (
                <Box component="span" aria-live="polite">
                  {strength ? (
                    <>
                      Robustesse&nbsp;:{' '}
                      <Box component="span" sx={{ color: `${strength.color}.main`, fontWeight: 600 }}>
                        {strength.label}
                      </Box>
                    </>
                  ) : (
                    `${MIN_PASSWORD_LENGTH} caractères minimum.`
                  )}
                </Box>
              )
            }
            inputRef={refs.password}
            required
            fullWidth
          />
          <PasswordField
            label="Confirmer le mot de passe"
            name="confirmPassword"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            error={Boolean(errors.confirmPassword)}
            helperText={errors.confirmPassword}
            inputRef={refs.confirmPassword}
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
            {submitting ? 'Création du compte…' : 'Créer le compte'}
          </Button>
        </Stack>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
        Déjà un compte&nbsp;?{' '}
        <Link component={RouterLink} to="/login" sx={{ fontWeight: 500 }}>
          Se connecter
        </Link>
      </Typography>
    </AuthLayout>
  );
}
