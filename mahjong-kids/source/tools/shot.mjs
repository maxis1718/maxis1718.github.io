// node tools/shot.mjs <hub|lessonIndex> <out.png> [device] [waitMs]
import { open } from './harness.mjs';
const [what = 'hub', out = '/tmp/mj.png', device = 'iphone', wait = '800'] = process.argv.slice(2);
const h = await open({ device });
if (what !== 'hub') await h.lesson(+what);
await h.page.waitForTimeout(+wait);
await h.shot(out);
console.log(h.errors.filter((e) => !e.includes('404')).join('\n') || 'no errors');
await h.close();
