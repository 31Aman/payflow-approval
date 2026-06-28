import { PrismaClient, Role, ClaimStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clear existing data (in reverse dependency order)
  await prisma.session.deleteMany();
  await prisma.auditTrail.deleteMany();
  await prisma.expenseClaim.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const saltRounds = 10;
  const commonPasswordHash = await bcrypt.hash('password123', saltRounds);

  // 1. Create Organizations
  const acme = await prisma.organization.create({
    data: {
      name: 'Acme Corp',
    },
  });

  const globex = await prisma.organization.create({
    data: {
      name: 'Globex Corp',
    },
  });

  console.log(`Created Organizations: ${acme.name} (${acme.id}), ${globex.name} (${globex.id})`);

  // 2. Create Users for Acme Corp
  const acmeEmployee = await prisma.user.create({
    data: {
      email: 'employee@acme.com',
      passwordHash: commonPasswordHash,
      name: 'Alice Employee',
      role: Role.EMPLOYEE,
      organizationId: acme.id,
    },
  });

  const acmeManager = await prisma.user.create({
    data: {
      email: 'manager@acme.com',
      passwordHash: commonPasswordHash,
      name: 'Bob Manager',
      role: Role.MANAGER,
      organizationId: acme.id,
    },
  });

  const acmeFinance = await prisma.user.create({
    data: {
      email: 'finance@acme.com',
      passwordHash: commonPasswordHash,
      name: 'Charlie Finance',
      role: Role.FINANCE,
      organizationId: acme.id,
    },
  });

  // Create Users for Globex Corp
  const globexEmployee = await prisma.user.create({
    data: {
      email: 'employee@globex.com',
      passwordHash: commonPasswordHash,
      name: 'David Employee',
      role: Role.EMPLOYEE,
      organizationId: globex.id,
    },
  });

  const globexManager = await prisma.user.create({
    data: {
      email: 'manager@globex.com',
      passwordHash: commonPasswordHash,
      name: 'Eva Manager',
      role: Role.MANAGER,
      organizationId: globex.id,
    },
  });

  const globexFinance = await prisma.user.create({
    data: {
      email: 'finance@globex.com',
      passwordHash: commonPasswordHash,
      name: 'Frank Finance',
      role: Role.FINANCE,
      organizationId: globex.id,
    },
  });

  console.log('Created Users.');

  // 3. Create Claims and Audit Trails for Acme Corp

  // Claim 1: DRAFT
  await prisma.expenseClaim.create({
    data: {
      amount: 150.00,
      category: 'MEALS',
      description: 'Client dinner with Acme partners',
      status: ClaimStatus.DRAFT,
      createdById: acmeEmployee.id,
      organizationId: acme.id,
    },
  });

  // Claim 2: SUBMITTED
  const claimSubmitted = await prisma.expenseClaim.create({
    data: {
      amount: 1200.00,
      category: 'TRAVEL',
      description: 'Flight ticket to annual SaaS conference',
      status: ClaimStatus.SUBMITTED,
      createdById: acmeEmployee.id,
      organizationId: acme.id,
    },
  });
  // Audit trail for submission
  await prisma.auditTrail.create({
    data: {
      expenseClaimId: claimSubmitted.id,
      oldStatus: ClaimStatus.DRAFT,
      newStatus: ClaimStatus.SUBMITTED,
      userId: acmeEmployee.id,
      note: 'Initial submission of travel expense',
    },
  });

  // Claim 3: APPROVED
  const claimApproved = await prisma.expenseClaim.create({
    data: {
      amount: 350.00,
      category: 'EQUIPMENT',
      description: 'Ergonomic office monitor',
      status: ClaimStatus.APPROVED,
      createdById: acmeEmployee.id,
      organizationId: acme.id,
    },
  });
  // Audit trails for draft -> submitted -> approved
  await prisma.auditTrail.createMany({
    data: [
      {
        expenseClaimId: claimApproved.id,
        oldStatus: ClaimStatus.DRAFT,
        newStatus: ClaimStatus.SUBMITTED,
        userId: acmeEmployee.id,
        note: 'Submitted office monitor claim',
      },
      {
        expenseClaimId: claimApproved.id,
        oldStatus: ClaimStatus.SUBMITTED,
        newStatus: ClaimStatus.APPROVED,
        userId: acmeManager.id,
        note: 'Approved. Essential equipment for remote work.',
      },
    ],
  });

  // Claim 4: REJECTED
  const claimRejected = await prisma.expenseClaim.create({
    data: {
      amount: 75.00,
      category: 'OTHER',
      description: 'Fancy coffee beans for home office',
      status: ClaimStatus.REJECTED,
      createdById: acmeEmployee.id,
      organizationId: acme.id,
    },
  });
  await prisma.auditTrail.createMany({
    data: [
      {
        expenseClaimId: claimRejected.id,
        oldStatus: ClaimStatus.DRAFT,
        newStatus: ClaimStatus.SUBMITTED,
        userId: acmeEmployee.id,
        note: 'Coffee bean purchase',
      },
      {
        expenseClaimId: claimRejected.id,
        oldStatus: ClaimStatus.SUBMITTED,
        newStatus: ClaimStatus.REJECTED,
        userId: acmeManager.id,
        note: 'Rejected. Personal luxury items are not covered by company policy.',
      },
    ],
  });

  // Claim 5: PAID
  const claimPaid = await prisma.expenseClaim.create({
    data: {
      amount: 5000.00,
      category: 'SERVICES',
      description: 'Annual team collaboration software license',
      status: ClaimStatus.PAID,
      createdById: acmeEmployee.id,
      organizationId: acme.id,
    },
  });
  await prisma.auditTrail.createMany({
    data: [
      {
        expenseClaimId: claimPaid.id,
        oldStatus: ClaimStatus.DRAFT,
        newStatus: ClaimStatus.SUBMITTED,
        userId: acmeEmployee.id,
        note: 'Annual tool subscription payment',
      },
      {
        expenseClaimId: claimPaid.id,
        oldStatus: ClaimStatus.SUBMITTED,
        newStatus: ClaimStatus.APPROVED,
        userId: acmeManager.id,
        note: 'Approved. Pre-authorized by project budget.',
      },
      {
        expenseClaimId: claimPaid.id,
        oldStatus: ClaimStatus.APPROVED,
        newStatus: ClaimStatus.PAID,
        userId: acmeFinance.id,
        note: 'Paid via direct bank transfer.',
      },
    ],
  });

  // 4. Create a Claim for Globex Corp (to verify separation)
  const globexClaim = await prisma.expenseClaim.create({
    data: {
      amount: 850.00,
      category: 'TRAVEL',
      description: 'Hotel stay during site visit',
      status: ClaimStatus.SUBMITTED,
      createdById: globexEmployee.id,
      organizationId: globex.id,
    },
  });
  await prisma.auditTrail.create({
    data: {
      expenseClaimId: globexClaim.id,
      oldStatus: ClaimStatus.DRAFT,
      newStatus: ClaimStatus.SUBMITTED,
      userId: globexEmployee.id,
      note: 'Hotel booking invoice',
    },
  });

  console.log('Seeded database claims and audit trails.');
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log('Seeding finished successfully.');
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
