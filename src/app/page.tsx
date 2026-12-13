import { current } from '@/server/session';
import { Login } from '@/client/login';
import { Workspace } from '@/client/workspace';
export const dynamic = 'force-dynamic';
export default async function HomePage() {
  const account = await current();
  return account ? <Workspace account={account} /> : <Login />;
}
