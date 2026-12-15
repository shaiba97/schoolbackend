import { PortalModule } from '@prisma/client';

export const ADMIN_ROLE_SLUG = 'ADMIN';

/** Length of the self-serve trial that starts the moment a school is provisioned. */
export const TRIAL_DURATION_DAYS = 14;

/** Feature flags a freshly provisioned school starts from, all off. */
export const DEFAULT_FEATURE_FLAGS: Record<string, boolean> = {
  'portal.transport.tracking': false,
  'notifications.whatsapp': false,
  'compliance.vat': false,
  'payments.bankak': false,
  'payments.mada_knet': false,
};

export const ALL_MODULES: PortalModule[] = [
  'ADMIN',
  'ACADEMIC',
  'FINANCIAL',
  'TEACHER',
  'GUARDIAN',
  'STUDENT',
  'TRANSPORT',
  'RECEPTION',
];
