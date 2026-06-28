import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminPassword = await bcrypt.hash('admin123', 10);
  
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      name: 'Administrator',
      email: 'admin@faceid.uz',
      password: adminPassword,
      role: 'ADMIN',
      status: 'VERIFIED',
    },
  });

  console.log('✅ Admin user created: admin / admin123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
