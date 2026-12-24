import { app, auth } from './app';
import { common } from './common';
import { errors } from './errors';
import { landing } from './landing';
import { legal } from './legal';
import { pricing } from './pricing';

export const ru = { app, auth, common, landing, legal, pricing, errors } as const;
