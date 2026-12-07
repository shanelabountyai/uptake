import { moduleExportTables } from '@/app/modules';
import type { ExportTable } from '@/core/tenancy/export';

// Clone-owned (v1.6.0), like org-hooks.ts: which tables a data export holds beyond the template's core ones
// (addendum §5). Add one entry per org-owned table, selecting only columns that are safe to hand over: never a
// sealed column, token hash or recovery code (INV-34 scans the output). Every query runs inside withOrg.
//   { name: 'Booking', rows: (tx, orgId) => tx.booking.findMany({ where: { orgId }, select: { id: true, startsAt: true } }) },
export const exportTables: readonly ExportTable[] = [
  ...moduleExportTables,
  // uptake (Phase 2). Every column is a fact a person entered or a member id; nothing sealed.
  { name: 'UseCase', rows: (tx, orgId) => tx.useCase.findMany({ where: { orgId }, orderBy: { createdAt: 'asc' } }) },
  { name: 'StageChange', rows: (tx, orgId) => tx.stageChange.findMany({ where: { orgId }, orderBy: [{ useCaseId: 'asc' }, { sequence: 'asc' }] }) },
  { name: 'RosterEntry', rows: (tx, orgId) => tx.rosterEntry.findMany({ where: { orgId }, orderBy: { createdAt: 'asc' } }) },
  { name: 'CheckIn', rows: (tx, orgId) => tx.checkIn.findMany({ where: { orgId }, orderBy: { createdAt: 'asc' } }) },
  { name: 'Blocker', rows: (tx, orgId) => tx.blocker.findMany({ where: { orgId }, orderBy: { createdAt: 'asc' } }) },
  { name: 'AssistSuggestion', rows: (tx, orgId) => tx.assistSuggestion.findMany({ where: { orgId }, orderBy: { createdAt: 'asc' } }) },
];

// An org-owned table left out on purpose, with the reason. INV-34 fails on any model with an orgId column that is in
// neither list, so a new table cannot silently drop out of every export.
export const exportSkipped: Readonly<Record<string, string>> = {};
