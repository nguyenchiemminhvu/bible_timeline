import fs from 'node:fs';
import path from 'node:path';
import AppShell from '@/components/AppShell';
import type { TimelineData } from '@/lib/types';

export const dynamic = 'force-static';

function loadTimeline(): TimelineData {
  const file = path.join(process.cwd(), 'public', 'data', 'timeline.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')) as TimelineData;
}

export default function Page() {
  const data = loadTimeline();
  return <AppShell data={data} />;
}
