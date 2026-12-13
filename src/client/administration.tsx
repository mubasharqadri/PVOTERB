'use client';
import { useLang } from './language';
import { builtIn } from '@/lib/locale';

import { useState } from 'react';
import {
  Copy,
  Eye,
  KeyRound,
  LockKeyhole,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRoundPlus,
  UsersRound,
} from 'lucide-react';
import {
  actions,
  allGrants,
  available,
  forms,
  reportKeys,
  modules,
  reports,
  fmtTime,
  type Area,
  type Action,
  type Grants,
  type Operator,
  type Role,
} from '@/lib/model';
import { api } from './api';
import {
  useAction,
  useApp,
  useData,
  Alert,
  Badge,
  Cancel,
  Confirm,
  Empty,
  Field,
  Heading,
  IconButton,
  Modal,
  Person,
  SearchField,
  Submit,
  Wait,
} from './ui';

type Choice = { id: string; name: string };
type Group = Role & { manageable: boolean };
function UserEditor({ user, options, close }: { user?: Operator; options: Choice[]; close: () => void }) {
  const { tx, locale } = useLang();
  const action = useAction();
  const { refresh, notify } = useApp();
  return (
    <Modal
      title={user ? 'Edit user' : 'Add user'}
      sub={
        user
          ? 'Changes end this user’s current sessions.'
          : 'The user will set a new password at first sign-in.'
      }
      close={close}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        if (form.get('password') !== form.get('confirm')) {
          action.setError('Passwords do not match.');
          return;
        }
        action.run(async () => {
          await api('saveUser', { ...Object.fromEntries(form), id: user?.id, active: form.has('active') });
          notify(user ? 'User updated.' : 'User created.');
          refresh();
          close();
        });
      }}
      footer={
        <>
          <Cancel onClick={close} />
          <Submit busy={action.busy} label={user ? 'Save changes' : 'Create user'} />
        </>
      }
    >
      <div className="stack">
        {user?.resetRequested && (
          <Alert
            info
            text="A password reset has been requested. Verify the user’s identity before assigning a temporary password."
          />
        )}
        <div className="form-grid">
          <Field label="Full name" required>
            <input required name="name" maxLength={100} defaultValue={user?.name} />
          </Field>
          <Field label="Username" required>
            <input
              autoComplete="off"
              name="username"
              minLength={3}
              maxLength={80}
              defaultValue={user?.username}
              readOnly={!!user}
              required
              placeholder={tx('e.g. officer01')}
            />
          </Field>
          <Field label="Role" full required>
            <select name="roleId" required defaultValue={user?.roleId || ''}>
              <option value="">{tx('Select role')}</option>
              {options.map((r) => (
                <option value={r.id} key={r.id}>
                  {builtIn(locale, r.name)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Temporary password" required={!user}>
            <input
              type="password"
              autoComplete="new-password"
              name="password"
              minLength={12}
              maxLength={128}
              required={!user}
              placeholder={tx(user ? 'Leave blank to keep' : 'At least 12 characters')}
            />
          </Field>
          <Field label="Confirm password" required={!user}>
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required={!user}
            />
          </Field>
        </div>
        <label className="check-row">
          <input type="checkbox" name="active" defaultChecked={user?.active ?? true} />
          {tx('Account enabled')}{' '}
        </label>
        <p className="soft-note">
          {tx('Deliver temporary passwords privately. Saving also clears any temporary sign-in lock.')}{' '}
        </p>
        <Alert text={action.error} />
      </div>
    </Modal>
  );
}
export function UsersPage() {
  const { tx, locale } = useLang();
  const { me, can, notify, refresh, go } = useApp();
  const query = useData<{ list: Operator[]; options: Choice[] }>('users');
  const [editor, setEditor] = useState<Operator | null>(),
    [del, setDel] = useState<Operator>(),
    [q, setQ] = useState('');
  const [requests, setRequests] = useState(false);
  const filtered = query.data?.list.filter(
    (u) =>
      (!requests || u.resetRequested) &&
      [u.name, u.username, u.role].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <Heading title="Users" subtitle="Manage accounts, assign roles and review password reset requests.">
        {can('roles') && (
          <button className="btn" onClick={() => go('roles')}>
            <ShieldCheck size={16} />
            {tx('Roles & permissions')}{' '}
          </button>
        )}
        {can('users', 'add') && (
          <button className="btn primary" onClick={() => setEditor(null)}>
            <UserRoundPlus size={16} />
            {tx('Add user')}{' '}
          </button>
        )}
      </Heading>
      <div className="card">
        <div className="filters">
          <SearchField value={q} change={setQ} hint="Search name, username or role" />
          <button
            className={'btn' + (requests ? ' tinted' : '')}
            onClick={() => setRequests(!requests)}
            aria-pressed={requests}
          >
            <KeyRound size={15} />
            {tx('Reset requests (')}
            {query.data?.list.filter((u) => u.resetRequested).length || 0})
          </button>
        </div>
        <Wait query={query} />
        {filtered &&
          (filtered.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tx('User')}</th>
                    <th>{tx('Role')}</th>
                    <th>{tx('Last sign-in (PKT)')}</th>
                    <th>{tx('Account status')}</th>
                    <th className="right">{tx('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => {
                    const editable =
                      u.id !== me.id &&
                      u.username !== 'admin' &&
                      query.data?.options.some((o) => o.id === u.roleId);
                    return (
                      <tr key={u.id}>
                        <td>
                          <Person
                            name={u.name}
                            sub={u.username + (me.id === u.id ? ' · ' + tx('You') : '')}
                          />
                        </td>
                        <td>{builtIn(locale, u.role)}</td>
                        <td>{u.lastLogin ? fmtTime(u.lastLogin, locale) : tx('Never')}</td>
                        <td>
                          <div className="actions">
                            <Badge value={!u.active ? 'Disabled' : u.lockedUntil ? 'Locked' : 'Enabled'} />
                            {u.resetRequested ? (
                              <Badge value="Reset requested" />
                            ) : u.mustChange ? (
                              <Badge value="Temporary password" />
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <div className="row-actions">
                            {!editable ? (
                              <span className="protected">
                                <LockKeyhole size={14} />
                                {tx('Protected')}{' '}
                              </span>
                            ) : (
                              <>
                                {can('users', 'update') && (
                                  <IconButton
                                    label="Edit user or reset password"
                                    icon={Pencil}
                                    onClick={() => setEditor(u)}
                                  />
                                )}
                                {can('users', 'delete') && (
                                  <IconButton
                                    label="Delete user"
                                    icon={Trash2}
                                    danger
                                    onClick={() => setDel(u)}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              icon={UsersRound}
              title="No matching users"
              text="Try another username or remove filters."
            />
          ))}
      </div>
      {query.data?.list.some((u) => u.username === 'admin' && u.resetRequested) && (
        <p className="section-note">
          {tx(
            'The owner account must be recovered through the private server console. See the installation guide.',
          )}{' '}
        </p>
      )}
      {editor !== undefined && (
        <UserEditor
          user={editor || undefined}
          options={query.data?.options || []}
          close={() => setEditor(undefined)}
        />
      )}
      {del && (
        <Confirm
          title="Delete user?"
          description={
            locale === 'ur'
              ? `${del.name} کی رسائی فوراً ختم ہو جائے گی۔ سرگرمیوں کا ریکارڈ برقرار رہے گا۔ آپ ترمیم کے ذریعے اکاؤنٹ کو غیر فعال بھی کر سکتے ہیں۔`
              : `${del.name} will lose access immediately. Their audit history will remain. You can disable the account instead by editing it.`
          }
          close={() => setDel(undefined)}
          onConfirm={async () => {
            await api('deleteUser', { id: del.id });
            refresh();
            notify('User deleted.');
          }}
        />
      )}
    </>
  );
}
type Edit = { role?: Group; readonly?: boolean; copy?: boolean };
function RoleDialog({ edit, close }: { edit: Edit; close: () => void }) {
  const { tx } = useLang();
  const { role, readonly, copy } = edit;
  const { me, can, notify, refresh } = useApp();
  const action = useAction();
  const [grants, setGrants] = useState<Grants>(role?.grants || {});
  const [reportTab, setReportTab] = useState(false);
  const visible: Area[] = reportTab ? reportKeys : forms;
  function selectTab(fill: boolean) {
    const permitted = me.admin ? allGrants() : me.grants;
    setGrants({
      ...grants,
      ...Object.fromEntries(visible.map((key) => [key, fill ? permitted[key] || [] : []])),
    });
  }
  function change(area: Area, a: Action, on: boolean) {
    const result = new Set(grants[area] || []);
    if (on) {
      result.add('view');
      result.add(a);
      if (a === 'import') result.add('add');
    } else if (a === 'view') result.clear();
    else {
      result.delete(a);
      if (a === 'add') result.delete('import');
    }
    setGrants({ ...grants, [area]: Array.from(result) });
  }
  const isNew = !role || copy;
  return (
    <Modal
      title={readonly ? 'Role permissions' : isNew ? 'Add role' : 'Edit role'}
      size="wide"
      close={close}
      sub="Print includes PDF. Export allows Excel and CSV. Import also requires Add. Changes end assigned sessions."
      onSubmit={(e) => {
        e.preventDefault();
        if (readonly) return;
        const form = Object.fromEntries(new FormData(e.currentTarget));
        action.run(async () => {
          await api('saveRole', { ...form, id: isNew ? undefined : role?.id, grants });
          notify(isNew ? 'Role created.' : 'Permissions updated.');
          refresh();
          close();
        });
      }}
      footer={
        <>
          <div className="footer-status">
            <Alert text={action.error} />
          </div>
          <Cancel onClick={close} label={readonly ? 'Close' : 'Cancel'} />
          {!readonly && <Submit label={isNew ? 'Create role' : 'Save changes'} busy={action.busy} />}
        </>
      }
    >
      <div className="form-grid role-fields">
        <Field label="Role name" required>
          <input
            maxLength={60}
            name="name"
            required
            readOnly={readonly}
            defaultValue={copy ? `${role?.name} copy` : role?.name}
          />
        </Field>
        <Field label="Description">
          <input name="description" defaultValue={role?.description} readOnly={readonly} maxLength={220} />
        </Field>
      </div>
      <div className="matrix-tools">
        <div className="matrix-tabs">
          <button type="button" aria-pressed={!reportTab} onClick={() => setReportTab(false)}>
            {tx('Menus & forms (')}
            {forms.length})
          </button>
          <button type="button" aria-pressed={reportTab} onClick={() => setReportTab(true)}>
            {tx('Reports (')}
            {reportKeys.length})
          </button>
        </div>
        {!readonly && (
          <>
            <button type="button" className="text-btn" onClick={() => selectTab(true)}>
              {tx('Select all in tab')}{' '}
            </button>
            <button type="button" className="text-btn" onClick={() => selectTab(false)}>
              {tx('Clear tab')}{' '}
            </button>
          </>
        )}
      </div>
      <div className="table-wrap matrix" key={reportTab ? 'reports' : 'forms'}>
        <table>
          <thead>
            <tr>
              <th>{tx('Menu / report')}</th>
              {actions.map((a) => (
                <th key={a}>{tx(a)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((area) => {
              const label =
                area in modules
                  ? modules[area as keyof typeof modules]
                  : reports[area as keyof typeof reports].title;
              return (
                <tr key={area}>
                  <td>{tx(label)}</td>
                  {actions.map((a) => (
                    <td key={a}>
                      {available(area).includes(a) ? (
                        <input
                          aria-label={`${tx(label)}: ${tx(a)}`}
                          type="checkbox"
                          checked={grants[area]?.includes(a) ?? false}
                          disabled={readonly || !can(area, a)}
                          onChange={(e) => change(area, a, e.target.checked)}
                        />
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
export function RolesPage() {
  const { tx, locale } = useLang();
  const { can, refresh, notify } = useApp();
  const query = useData<Group[]>('roles');
  const [edit, setEdit] = useState<Edit>(),
    [del, setDel] = useState<Group>();
  return (
    <>
      <Heading title="Roles & permissions" subtitle="Define access to each form, action and report.">
        {can('roles', 'add') && (
          <button className="btn primary" onClick={() => setEdit({})}>
            <Plus size={16} />
            {tx('Add role')}{' '}
          </button>
        )}
      </Heading>
      <Wait query={query} />
      <div className="role-grid">
        {query.data?.map((r) => (
          <section className="card role-card" key={r.id}>
            <div className="role-name">
              <span className="tile-icon mint">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h3>{builtIn(locale, r.name)}</h3>
                <small>
                  {r.count} {tx(r.count === 1 ? 'user' : 'users')} ·{' '}
                  {Object.values(r.grants).filter((a) => a.includes('view')).length}{' '}
                  {tx('menus & reports')}{' '}
                </small>
              </div>
              {!r.manageable && <LockKeyhole size={15} />}
            </div>
            <p>{r.description ? builtIn(locale, r.description) : tx('Custom workspace permissions.')}</p>
            <div className="inline-head">
              <button className="text-btn" onClick={() => setEdit({ role: r, readonly: true })}>
                <Eye size={15} />
                {tx('View permissions')}{' '}
              </button>
              <div className="row-actions">
                {can('roles', 'add') &&
                  (r.manageable ||
                    (can('roles', 'update') &&
                      Object.entries(r.grants).every(([k, v]) => v.every((a) => can(k as Area, a))))) && (
                    <IconButton
                      label="Duplicate role"
                      icon={Copy}
                      onClick={() => setEdit({ role: r, copy: true })}
                    />
                  )}
                {r.manageable && can('roles', 'update') && (
                  <IconButton label="Edit role" icon={Pencil} onClick={() => setEdit({ role: r })} />
                )}
                {r.manageable && can('roles', 'delete') && (
                  <IconButton label="Delete role" icon={Trash2} danger onClick={() => setDel(r)} />
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
      {edit && <RoleDialog edit={edit} close={() => setEdit(undefined)} />}
      {del && (
        <Confirm
          title="Delete role?"
          description={
            locale === 'ur'
              ? `${del.name} کردار حذف کریں؟ پہلے اس کردار کے صارفین کو کوئی اور کردار دیں۔`
              : `Remove the ${del.name} role? Reassign any users of this role first.`
          }
          close={() => setDel(undefined)}
          onConfirm={async () => {
            await api('deleteRole', { id: del.id });
            notify('Role removed.');
            refresh();
          }}
        />
      )}
    </>
  );
}
