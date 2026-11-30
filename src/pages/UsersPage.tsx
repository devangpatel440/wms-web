import PersonAddIcon from '@mui/icons-material/PersonAdd';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useCreateUser, useResetPassword, useUpdateUser, useUsers } from '../api/queries';
import type { Role, User } from '../api/types';
import { useNotify } from '../components/Notifier';
import { formatDateTime } from '../utils/format';

const ASSIGNABLE: Role[] = ['technician', 'auditor'];
const PASSWORD_HINT = 'At least 12 characters; not a common or all-numeric password.';

function errorText(err: unknown, field?: string) {
  if (!(err instanceof ApiError)) return null;
  if (field) return err.fieldErrors[field]?.join(' ') ?? null;
  return err.message;
}

function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateUser();
  const notify = useNotify();
  const [form, setForm] = useState({ username: '', password: '', role: 'technician' as Role });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const user = await create.mutateAsync(form);
      notify(`User ${user.username} created as ${user.role}.`);
      setForm({ username: '', password: '', role: 'technician' });
      create.reset();
      onClose();
    } catch {
      /* errors shown inline */
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate aria-label="Create user">
        <DialogTitle>Create user</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {create.error && <Alert severity="error">{errorText(create.error)}</Alert>}
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              error={Boolean(errorText(create.error, 'username'))}
              helperText={errorText(create.error, 'username')}
              required
              autoComplete="off"
            />
            <TextField
              select
              label="Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            >
              {ASSIGNABLE.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Initial password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              error={Boolean(errorText(create.error, 'password') || errorText(create.error, 'non_field_errors'))}
              helperText={errorText(create.error, 'password') ?? PASSWORD_HINT}
              required
              autoComplete="new-password"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={create.isPending || !form.username || !form.password}>
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const reset = useResetPassword();
  const notify = useNotify();
  const [password, setPassword] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await reset.mutateAsync({ id: user.id, password });
      notify(`Password for ${user.username} updated. Their existing sessions were signed out.`);
      setPassword('');
      reset.reset();
      onClose();
    } catch {
      /* shown inline */
    }
  };

  return (
    <Dialog open={Boolean(user)} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>Set password for {user?.username}</DialogTitle>
        <DialogContent>
          <TextField
            sx={{ mt: 1 }}
            fullWidth
            label="New password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={Boolean(reset.error)}
            helperText={errorText(reset.error, 'password') ?? errorText(reset.error) ?? PASSWORD_HINT}
            autoComplete="new-password"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={reset.isPending || !password}>
            Save password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function UsersPage() {
  const { data, isLoading, error } = useUsers();
  const update = useUpdateUser();
  const notify = useNotify();
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<User | null>(null);
  const [deactivateUser, setDeactivateUser] = useState<User | null>(null);

  if (isLoading) return <CircularProgress aria-label="Loading users" />;
  if (error || !data) return <Alert severity="error">Could not load users.</Alert>;

  const change = async (user: User, changes: { role?: Role; is_active?: boolean }, message: string) => {
    try {
      await update.mutateAsync({ id: user.id, ...changes });
      notify(message);
    } catch (err) {
      notify(errorText(err) ?? 'Update failed.', 'error');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="h5" component="h1" fontWeight={700}>
          User administration
        </Typography>
        <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setCreateOpen(true)}>
          Create user
        </Button>
      </Stack>
      <Alert severity="info" variant="outlined">
        Removing access deactivates the account and signs it out everywhere; its history is kept. Admin accounts are
        protected and cannot be changed here.
      </Alert>
      <Paper>
        <TableContainer>
          <Table data-testid="users-table">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Last login</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((user) => {
                const isAdmin = user.role === 'admin';
                return (
                  <TableRow key={user.id} data-testid={`user-row-${user.username}`}>
                    <TableCell>{user.username}</TableCell>
                    <TableCell>
                      {isAdmin ? (
                        <Chip label="admin" size="small" color="primary" />
                      ) : (
                        <TextField
                          select
                          size="small"
                          value={user.role}
                          disabled={update.isPending}
                          inputProps={{ 'aria-label': `Role for ${user.username}` }}
                          onChange={(e) =>
                            change(user, { role: e.target.value as Role }, `${user.username} is now ${e.target.value}.`)
                          }
                        >
                          {ASSIGNABLE.map((r) => (
                            <MenuItem key={r} value={r}>
                              {r}
                            </MenuItem>
                          ))}
                        </TextField>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={user.is_active ? 'Active' : 'Access removed'}
                        color={user.is_active ? 'success' : 'default'}
                        data-testid="user-status"
                      />
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatDateTime(user.last_login)}</TableCell>
                    <TableCell align="right">
                      {isAdmin ? (
                        <Typography variant="body2" color="text.secondary">
                          Protected
                        </Typography>
                      ) : (
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end">
                          <Button size="small" onClick={() => setPasswordUser(user)}>
                            Set password
                          </Button>
                          {user.is_active ? (
                            <Button size="small" color="error" onClick={() => setDeactivateUser(user)}>
                              Remove access
                            </Button>
                          ) : (
                            <Button
                              size="small"
                              color="success"
                              onClick={() => change(user, { is_active: true }, `Access restored for ${user.username}.`)}
                            >
                              Restore access
                            </Button>
                          )}
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <PasswordDialog user={passwordUser} onClose={() => setPasswordUser(null)} />
      <Dialog open={Boolean(deactivateUser)} onClose={() => setDeactivateUser(null)}>
        <DialogTitle>Remove access for {deactivateUser?.username}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            They will be signed out immediately and cannot sign in until access is restored. Their past operations stay
            in the audit history.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeactivateUser(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            data-testid="confirm-remove-access"
            onClick={async () => {
              const user = deactivateUser!;
              setDeactivateUser(null);
              await change(user, { is_active: false }, `Access removed for ${user.username}.`);
            }}
          >
            Remove access
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
