// Registry of activities (each owned by an activity agent — see SPEC.md)
import { SameActivity } from './same.js';
import { PairsActivity } from './pairs.js';
import { PungActivity } from './pung.js';
import { ChowActivity } from './chow.js';
import { GroupActivity } from './group.js';
import { WinActivity } from './win.js';
export const ACTIVITIES = { same: SameActivity, pairs: PairsActivity, pung: PungActivity, chow: ChowActivity, group: GroupActivity, win: WinActivity };
