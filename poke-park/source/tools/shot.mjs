// node tools/shot.mjs <scene> <out.png> [steps=60] [device=iphone]
import { open } from './harness.mjs';
const [scene = 'hub', out = '/tmp/shot.png', steps = '60', device = 'iphone'] = process.argv.slice(2);
const h = await open({ device });
if (scene !== 'hub') await h.go(scene);
await h.step(+steps);
await h.shot(out);
console.log(h.errors.length ? h.errors.join('\n') : 'no errors');
await h.close();
