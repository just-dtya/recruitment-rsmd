import { Router } from 'express';
import { requireCsrf } from '../lib/csrf.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import {
  applicantRouter,
  documentDownloadRouter,
  trackingRouter,
} from '../modules/applications/applications.routes.js';
import { adminApplicationsRouter } from '../modules/admin-applications/admin-applications.routes.js';
import {
  adminAnnouncementsRouter,
  publicAnnouncementsRouter,
} from '../modules/announcements/announcements.routes.js';
import { adminInterviewsRouter } from '../modules/interviews/interviews.routes.js';
import { reportsRouter } from '../modules/reports/reports.routes.js';
import { publicSiteRouter, settingsRouter } from '../modules/settings/settings.routes.js';
import {
  adminObjectionsRouter,
  applicantObjectionsRouter,
} from '../modules/objections/objections.routes.js';
import { adminFormsRouter } from '../modules/forms/forms.routes.js';
import {
  adminMasterDataRouter,
  publicMasterDataRouter,
} from '../modules/master-data/master-data.routes.js';
import {
  adminVacanciesRouter,
  publicVacanciesRouter,
} from '../modules/vacancies/vacancies.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);

const publicRouter = Router();
publicRouter.use('/site', publicSiteRouter);
publicRouter.use('/master-data', publicMasterDataRouter);
publicRouter.use('/vacancies', publicVacanciesRouter);
publicRouter.use('/announcements', publicAnnouncementsRouter);
publicRouter.use('/tracking', trackingRouter);
apiRouter.use('/public', publicRouter);

const adminRouter = Router();
adminRouter.use(requireCsrf);
adminRouter.use(reportsRouter);
adminRouter.use(settingsRouter);
adminRouter.use(adminApplicationsRouter);
adminRouter.use('/interviews', adminInterviewsRouter);
adminRouter.use('/announcements', adminAnnouncementsRouter);
adminRouter.use('/objections', adminObjectionsRouter);
adminRouter.use(adminFormsRouter);
adminRouter.use('/master-data', adminMasterDataRouter);
adminRouter.use('/vacancies', adminVacanciesRouter);
apiRouter.use('/admin', adminRouter);

apiRouter.use('/applications', documentDownloadRouter);
apiRouter.use('/applications', applicantObjectionsRouter);
apiRouter.use('/applications', applicantRouter);
