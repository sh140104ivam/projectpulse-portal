/**
 * ProjectPulse demo seed.
 *
 *   npm run db:seed                 -> seeds only if the database has no users yet
 *   SEED_RESET=true npm run db:seed -> wipes all data first, then seeds
 *
 * Demo credentials (also wired to the one-click buttons on the login page):
 *   Admin    admin@projectpulse.io    / Admin@123
 *   Manager  manager@projectpulse.io  / Manager@123
 *   Client   client@projectpulse.io   / Client@123
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// All dates are relative to "now" so the demo always looks current (and always has overdue work).
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const now = Date.now();
const inDays = (n) => {
  const d = new Date(now + n * DAY);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); // date-only, UTC midnight
};
const ago = (days, hours = 0) => new Date(now - days * DAY - hours * HOUR);

async function main() {
  const existing = await prisma.user.count();
  if (existing > 0 && process.env.SEED_RESET !== 'true') {
    console.log(`[seed] Database already has ${existing} user(s) - skipping. Use SEED_RESET=true to wipe and re-seed.`);
    return;
  }

  if (process.env.SEED_RESET === 'true') {
    console.log('[seed] SEED_RESET=true - clearing existing data...');
    await prisma.auditLog.deleteMany();
    await prisma.task.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
  }

  /* ---------------- Users ---------------- */
  const hash = (pw) => bcrypt.hash(pw, 12);
  const [adminHash, managerHash, clientHash] = await Promise.all([hash('Admin@123'), hash('Manager@123'), hash('Client@123')]);

  const admin = await prisma.user.create({
    data: { name: 'Alex Morgan', email: 'admin@projectpulse.io', passwordHash: adminHash, role: 'Admin', createdAt: ago(60) },
  });
  const manager = await prisma.user.create({
    data: { name: 'Priya Sharma', email: 'manager@projectpulse.io', passwordHash: managerHash, role: 'Manager', createdAt: ago(55) },
  });
  const client = await prisma.user.create({
    data: { name: 'Daniel Brooks', email: 'client@projectpulse.io', passwordHash: clientHash, role: 'Client', createdAt: ago(40) },
  });

  /* ---------------- Projects ---------------- */
  const cloud = await prisma.project.create({
    data: {
      name: 'Cloud Migration - Northwind Retail',
      description:
        'Lift-and-optimise migration of Northwind\'s on-prem e-commerce stack to AWS, including landing zone, database migration, CI/CD and production cutover.',
      clientId: client.id,
      managerId: manager.id,
      budget: 185000,
      deadline: inDays(38),
      status: 'ACTIVE',
      createdAt: ago(28),
    },
  });
  const erp = await prisma.project.create({
    data: {
      name: 'ERP Integration & API Gateway',
      description:
        'Design and build an API gateway layer that integrates the legacy ERP with the new storefront, inventory and finance systems.',
      clientId: client.id,
      managerId: manager.id,
      budget: 92000,
      deadline: inDays(95),
      status: 'PLANNING',
      createdAt: ago(16),
    },
  });
  const crm = await prisma.project.create({
    data: {
      name: 'Legacy CRM Data Migration',
      description:
        'Cleanse, deduplicate and migrate 12 years of customer records from the legacy CRM into the new platform. Paused pending client sign-off on the mapping rules.',
      clientId: client.id,
      managerId: manager.id,
      budget: 48500,
      deadline: inDays(9),
      status: 'ON_HOLD',
      createdAt: ago(35),
    },
  });

  /* ---------------- Tasks ---------------- */
  // [project, title, description, status, priority, assignee, dueInDays, isMilestone]
  const taskRows = [
    // Cloud Migration (6)
    [cloud, 'Audit current on-prem infrastructure', 'Inventory servers, databases, network topology and dependencies.', 'DONE', 'HIGH', manager, -20, true],
    [cloud, 'Design target AWS landing zone', 'Multi-account structure, VPC design, IAM guardrails and cost tagging.', 'DONE', 'HIGH', admin, -10, true],
    [cloud, 'Migrate staging databases to RDS', 'Use DMS for continuous replication; validate row counts and checksums.', 'REVIEW', 'HIGH', manager, 3, false],
    [cloud, 'Configure CI/CD pipelines', 'GitHub Actions to ECS blue/green deployments with automated rollback.', 'IN_PROGRESS', 'MEDIUM', admin, 6, false],
    [cloud, 'Set up monitoring & alerting', 'CloudWatch dashboards, SLO alarms and on-call routing via PagerDuty.', 'IN_PROGRESS', 'MEDIUM', manager, -2, false],
    [cloud, 'Production cutover rehearsal', 'Full dry-run of the cutover runbook with rollback decision points.', 'TODO', 'HIGH', manager, 25, true],
    // ERP Integration (5)
    [erp, 'Stakeholder interviews & requirements', 'Workshops with finance, warehouse and e-commerce leads.', 'DONE', 'MEDIUM', manager, -7, true],
    [erp, 'API gateway vendor evaluation', 'Compare Kong, Apigee and AWS API Gateway against the scoring matrix.', 'REVIEW', 'MEDIUM', admin, 2, false],
    [erp, 'Define canonical data model', 'Shared order, customer and inventory schemas across systems.', 'IN_PROGRESS', 'HIGH', manager, 8, true],
    [erp, 'Draft integration test strategy', 'Contract tests, sandbox data sets and performance thresholds.', 'TODO', 'LOW', manager, 30, false],
    [erp, 'Procure sandbox environments', 'Request ERP sandbox tenants and API credentials from the vendor.', 'TODO', 'MEDIUM', admin, 14, false],
    // CRM Migration (4)
    [crm, 'Data quality assessment of legacy CRM', 'Profile completeness, duplicates and referential integrity issues.', 'DONE', 'MEDIUM', manager, -14, false],
    [crm, 'Resolve duplicate customer records', 'Apply fuzzy-match rules and route low-confidence pairs for manual review.', 'IN_PROGRESS', 'HIGH', admin, -1, false],
    [crm, 'Build ETL mapping specifications', 'Field-level mapping, transformations and default handling.', 'REVIEW', 'MEDIUM', manager, 4, true],
    [crm, 'User acceptance testing plan', 'Test scenarios, sign-off criteria and UAT schedule.', 'TODO', 'LOW', manager, 7, false],
  ];

  const colCounters = {};
  for (const [project, title, description, status, priority, assignee, due, isMilestone] of taskRows) {
    const key = `${project.id}:${status}`;
    const position = colCounters[key] || 0;
    colCounters[key] = position + 1;
    await prisma.task.create({
      data: {
        projectId: project.id,
        title,
        description,
        status,
        priority,
        assigneeId: assignee.id,
        dueDate: inDays(due),
        isMilestone,
        position,
        createdAt: ago(Math.max(1, 26 - Math.abs(due) / 2)),
      },
    });
  }

  /* ---------------- Audit log (backdated so the timeline looks lived-in) ---------------- */
  // [project|null, user, action, daysAgo, hoursAgo]
  const logs = [
    [crm, admin, 'Created project "Legacy CRM Data Migration"', 35, 2],
    [crm, manager, 'Created task "Data quality assessment of legacy CRM" in To Do (Medium priority)', 34, 5],
    [crm, manager, 'Moved task "Data quality assessment of legacy CRM" from To Do to In Progress', 27, 3],
    [crm, manager, 'Moved task "Data quality assessment of legacy CRM" from In Progress to Done', 15, 6],
    [cloud, admin, 'Created project "Cloud Migration - Northwind Retail"', 28, 1],
    [cloud, manager, 'Created task "Audit current on-prem infrastructure" in To Do (High priority)', 27, 4],
    [cloud, manager, 'Moved task "Audit current on-prem infrastructure" from To Do to In Progress', 24, 2],
    [cloud, manager, 'Moved task "Audit current on-prem infrastructure" from In Progress to Done', 20, 5],
    [cloud, admin, 'Moved task "Design target AWS landing zone" from To Do to In Progress', 18, 3],
    [cloud, admin, 'Moved task "Design target AWS landing zone" from In Progress to Done', 10, 4],
    [erp, admin, 'Created project "ERP Integration & API Gateway"', 16, 3],
    [erp, manager, 'Created task "Stakeholder interviews & requirements" in To Do (Medium priority)', 15, 2],
    [erp, manager, 'Moved task "Stakeholder interviews & requirements" from In Progress to Done', 8, 1],
    [cloud, manager, 'Moved task "Migrate staging databases to RDS" from In Progress to Review', 6, 3],
    [crm, admin, 'Updated project "Legacy CRM Data Migration": status Active → On Hold', 5, 6],
    [erp, manager, 'Moved task "API gateway vendor evaluation" from In Progress to Review', 4, 2],
    [cloud, admin, 'Updated task "Set up monitoring & alerting": priority Low → Medium', 3, 5],
    [crm, admin, 'Moved task "Build ETL mapping specifications" from In Progress to Review', 2, 4],
    [erp, manager, 'Moved task "Define canonical data model" from To Do to In Progress', 1, 6],
    [cloud, manager, 'Updated task "Configure CI/CD pipelines": assigned to Alex Morgan', 0, 5],
    [cloud, admin, 'Exported PDF status report', 0, 2],
  ];
  await prisma.auditLog.createMany({
    data: logs.map(([project, user, action, d, h]) => ({
      projectId: project ? project.id : null,
      userId: user.id,
      action,
      createdAt: ago(d, h),
    })),
  });

  console.log('[seed] Done. Seeded 3 users, 3 projects, %d tasks, %d audit log entries.', taskRows.length, logs.length);
  console.log('[seed] Demo logins:');
  console.log('         Admin    admin@projectpulse.io    / Admin@123');
  console.log('         Manager  manager@projectpulse.io  / Manager@123');
  console.log('         Client   client@projectpulse.io   / Client@123');
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
