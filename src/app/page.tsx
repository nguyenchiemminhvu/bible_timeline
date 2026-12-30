import AppShell from '@/components/AppShell';
import { loadCatalog, loadDefaultTimeline } from '@/lib/server-data';

export const dynamic = 'force-static';

export default function Page() {
  const catalog = loadCatalog();
  const data = loadDefaultTimeline(catalog);
  return <AppShell initialData={data} catalog={catalog} />;
}
