import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { seedSourceRegistry } from './seed-source-registry';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const email = 'admin@adminael.com';
  const password = 'Admin123!';
  const hashedPassword = await bcrypt.hash(password, 12);

  await prisma.user.upsert({
    where: { email },
    update: {
      userName: 'Admin User',
      password: hashedPassword,
      activeFlag: true,
      isEmailVerified: true,
    },
    create: {
      email,
      userName: 'Admin User',
      password: hashedPassword,
      activeFlag: true,
      isEmailVerified: true,
      roleType: 'ADMIN',
      permissionLevel: 'ADMIN',
    },
  });

  console.log('✓ Admin user seeded');
  console.log(`  Admin login: ${email} / ${password}`);

  await seedSourceRegistry(prisma);

  console.log('\nSeed complete.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
