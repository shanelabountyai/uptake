// AC-9: StageChange and CheckIn refuse UPDATE and DELETE in the database, from raw SQL too. The workspace's own
// deletion still cascades through them (PRD §11: nothing is deleted except by deleting the whole workspace).
import { beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { seedApp } from '../fixtures/app';
import { resetAuthTables } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';

let rows: Record<string, string> = {};
let orgId = '';
beforeEach(async () => {
  await resetAuthTables();
  orgId = (await makeOrg('append')).id;
  rows = await seedApp({ orgId, userId: (await addMember(orgId, 'owner', 'owner@example.com')).id }, 'a');
});

describe('AC-9 append-only', () => {
  for (const [table, key] of [['StageChange', 'stageChange'], ['CheckIn', 'checkIn']] as const) {
    it(`${table}: UPDATE and DELETE are refused`, async () => {
      const id = rows[key]!;
      await expect(db.$executeRawUnsafe(`UPDATE "${table}" SET "createdAt" = now() WHERE "id" = $1::uuid`, id)).rejects.toThrow(`${table} is append-only`);
      await expect(db.$executeRawUnsafe(`DELETE FROM "${table}" WHERE "id" = $1::uuid`, id)).rejects.toThrow(`${table} is append-only`);
      expect(await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM "${table}" WHERE "id" = $1::uuid`, id)).toHaveLength(1);
    });
  }

  it('deleting a use case alone is refused through its stage history', async () => {
    await expect(db.useCase.delete({ where: { id: rows.useCase! } })).rejects.toThrow(/append-only/);
  });

  it("the workspace's deletion cascades through every uptake table", async () => {
    await db.org.delete({ where: { id: orgId } });
    for (const t of ['UseCase', 'StageChange', 'RosterEntry', 'CheckIn', 'Blocker'])
      expect(await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM "${t}"`), t).toHaveLength(0);
  });
});
