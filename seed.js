require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL || 'admin@gmail.com';
  const password = process.env.ADMIN_PASSWORD || 'adminadmin123';

  // --- Seed admin user ---
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin already exists: ${email} (id=${existing.id})`);
  } else {
    const hashed = await bcrypt.hash(password, 10);
    const admin = await prisma.user.create({
      data: {
        name: 'Super Admin',
        email,
        password: hashed,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    console.log(`Created admin: ${admin.email} (id=${admin.id})`);
  }

  // --- Seed company profile (singleton) ---
  // Company is created here, not via an API endpoint. Use
  // PATCH /company/admin to update it after seeding.
  const COMPANY_NAME = process.env.COMPANY_NAME || 'RVN Management';
  const companyCount = await prisma.company.count();
  if (companyCount === 0) {
    const company = await prisma.company.create({
      data: {
        name: COMPANY_NAME,
        tagline: 'Event Organizer & Digital Ticketing',
        about:
          'RVN Management adalah event organizer terkemuka.',
        phone: '+6281234567890',
        email: 'info@rvmgmt.com',
      },
    });
    console.log(`Created company: ${company.name} (id=${company.id})`);
  } else {
    console.log('Company profile already exists (id=1); skipping');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
