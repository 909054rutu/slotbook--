const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = require('../controllers/authController');
const providers = require('../controllers/providerController');
const appts = require('../controllers/appointmentController');

router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', requireAuth, auth.me);

router.get('/providers', requireAuth, providers.list);
router.get('/providers/:id/slots', requireAuth, providers.slots);
router.put('/providers/me/availability', requireAuth, requireRole('provider'), providers.updateAvailability);

router.post('/appointments', requireAuth, requireRole('patient'), appts.create);
router.get('/appointments/mine', requireAuth, appts.mine);
router.get('/appointments/stats', requireAuth, requireRole('provider'), appts.stats);
router.patch('/appointments/:id/cancel', requireAuth, appts.cancel);
router.patch('/appointments/:id/reschedule', requireAuth, requireRole('patient'), appts.reschedule);
router.patch('/appointments/:id/status', requireAuth, requireRole('provider'), appts.setStatus);

module.exports = router;
