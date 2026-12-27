import { ADMIN, createAuthUser, createDoc, resetEmulators } from './helpers.js';

// Fresh emulator state + one organizer account for every run.
export default async function globalSetup() {
  await resetEmulators();
  const uid = await createAuthUser(ADMIN.email, ADMIN.password);
  await createDoc('admins', uid, { name: { stringValue: 'E2E admin' } });
}
