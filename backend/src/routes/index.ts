import { Router } from 'express';
import healthRoutes from '../shared/health/routes';
import authRoutes from '../shared/auth/routes/auth.routes';
import papRoutes from '../modules/pap/routes';
import papContentRoutes from '../modules/pap/routes/content.routes';
import papArticleRoutes from '../modules/pap/routes/article.routes';
import papBlogRoutes from '../modules/pap/routes/blog.routes';
import papWebinarRoutes from '../modules/pap/routes/webinar.routes';
import papCalendlyBookingRoutes from '../modules/pap/routes/calendly-booking.routes';
import papBlogAnalyticsRoutes from '../modules/pap/routes/blog-analytics.routes';
import adminRoutes from '../modules/admin/routes';
import baeRoutes from '../modules/bae/routes';
import newsletterRoutes from '../modules/newsletter/routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/leads', papRoutes);
router.use('/pap', papContentRoutes);
router.use('/pap', papArticleRoutes);
router.use('/pap', papBlogRoutes);
router.use('/pap', papWebinarRoutes);
router.use('/pap', papBlogAnalyticsRoutes);
router.use('/pap/calendly-bookings', papCalendlyBookingRoutes);
router.use('/leads', adminRoutes);
router.use('/bae', baeRoutes);
router.use('/newsletter', newsletterRoutes);

export default router;
