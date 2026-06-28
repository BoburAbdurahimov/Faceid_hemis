import 'dotenv/config';
import prisma from '../src/lib/db';
import bcrypt from 'bcryptjs';


async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing data
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.submissionAnswer.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.exerciseSubmission.deleteMany();
  await prisma.question.deleteMany();
  await prisma.exam.deleteMany();
  await prisma.exercise.deleteMany();
  await prisma.material.deleteMany();
  await prisma.groupTeacher.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.teacherProfile.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.group.deleteMany();
  await prisma.subject.deleteMany();

  const hashedPassword = await bcrypt.hash('password123', 12);

  // Create Admin
  await prisma.user.create({
    data: {
      email: 'admin@eduflow.uz',
      name: 'System Admin',
      password: hashedPassword,
      role: 'ADMIN',
    },
  });
  console.log('✅ Admin created');

  // Create Subjects
  const subjects = await Promise.all([
    prisma.subject.create({ data: { name: 'Matematika', code: 'MATH', color: '#6366f1', icon: '📐' } }),
    prisma.subject.create({ data: { name: 'Fizika', code: 'PHYS', color: '#06b6d4', icon: '⚡' } }),
    prisma.subject.create({ data: { name: 'Ingliz tili', code: 'ENG', color: '#10b981', icon: '🌍' } }),
    prisma.subject.create({ data: { name: 'Informatika', code: 'CS', color: '#f59e0b', icon: '💻' } }),
    prisma.subject.create({ data: { name: 'Kimyo', code: 'CHEM', color: '#ef4444', icon: '🧪' } }),
  ]);
  console.log('✅ Subjects created');

  // Create Groups
  const groups = await Promise.all([
    prisma.group.create({ data: { name: '11-A sinf', description: 'Aniq fanlar yo\'nalishi', code: 'GRP-11A' } }),
    prisma.group.create({ data: { name: '11-B sinf', description: 'Tabiiy fanlar yo\'nalishi', code: 'GRP-11B' } }),
    prisma.group.create({ data: { name: '10-A sinf', description: 'Umumiy ta\'lim', code: 'GRP-10A' } }),
  ]);
  console.log('✅ Groups created');

  // Create Teachers
  const teachers = await Promise.all([
    prisma.user.create({
      data: {
        email: 'teacher@eduflow.uz',
        name: 'Karimov Abbos',
        password: hashedPassword,
        role: 'TEACHER',
        teacherProfile: { create: { bio: 'Matematika fani o\'qituvchisi, 15 yillik tajriba' } },
      },
      include: { teacherProfile: true },
    }),
    prisma.user.create({
      data: {
        email: 'teacher2@eduflow.uz',
        name: 'Rahimova Dilnoza',
        password: hashedPassword,
        role: 'TEACHER',
        teacherProfile: { create: { bio: 'Fizika fani o\'qituvchisi' } },
      },
      include: { teacherProfile: true },
    }),
  ]);
  console.log('✅ Teachers created');

  // Assign teachers to groups
  await Promise.all([
    prisma.groupTeacher.create({ data: { groupId: groups[0].id, teacherId: teachers[0].teacherProfile!.id, subjectId: subjects[0].id } }),
    prisma.groupTeacher.create({ data: { groupId: groups[0].id, teacherId: teachers[1].teacherProfile!.id, subjectId: subjects[1].id } }),
    prisma.groupTeacher.create({ data: { groupId: groups[1].id, teacherId: teachers[0].teacherProfile!.id, subjectId: subjects[0].id } }),
    prisma.groupTeacher.create({ data: { groupId: groups[2].id, teacherId: teachers[1].teacherProfile!.id, subjectId: subjects[2].id } }),
  ]);
  console.log('✅ Group-Teacher relations created');

  // Create Students
  const studentNames = [
    'Aliyev Jasur', 'Bobojonov Sardor', 'Qodirov Sherzod',
    'Toshmatov Asilbek', 'Xolmatova Madina', 'Yusupova Nilufar',
    'Ergashev Otabek', 'Rashidov Bekzod',
  ];

  const students = await Promise.all(
    studentNames.map((name, i) =>
      prisma.user.create({
        data: {
          username: `student${i + 1}`,
          name,
          password: hashedPassword,
          role: 'STUDENT',
          studentProfile: {
            create: {
              groupId: groups[i % 3].id,
              stars: Math.floor(Math.random() * 100) + 10,
              streak: Math.floor(Math.random() * 14) + 1,
            },
          },
        },
        include: { studentProfile: true },
      })
    )
  );
  console.log('✅ Students created');

  // Create Exams
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const exam = await prisma.exam.create({
    data: {
      title: 'Matematika - 1-chorak imtihoni',
      description: 'Barcha mavzularni qamrab olgan test imtihoni',
      type: 'TEST',
      groupId: groups[0].id,
      subjectId: subjects[0].id,
      createdBy: teachers[0].id,
      startTime: tomorrow,
      endTime: nextWeek,
      duration: 45,
      attemptLimit: 2,
      totalPoints: 100,
      isPublished: true,
      questions: {
        create: [
          { type: 'MULTIPLE_CHOICE', content: '2 + 2 = ?', options: JSON.stringify(['3', '4', '5', '6']), correctAnswer: '4', points: 20, order: 0 },
          { type: 'MULTIPLE_CHOICE', content: 'Uchburchakning ichki burchaklari yig\'indisi nechaga teng?', options: JSON.stringify(['90°', '180°', '270°', '360°']), correctAnswer: '180°', points: 20, order: 1 },
          { type: 'MULTIPLE_CHOICE', content: 'π ning taxminiy qiymati qancha?', options: JSON.stringify(['2.14', '3.14', '4.14', '5.14']), correctAnswer: '3.14', points: 20, order: 2 },
          { type: 'TRUE_FALSE', content: '0 natural son hisoblanadi', options: JSON.stringify(['Ha', 'Yo\'q']), correctAnswer: 'Yo\'q', points: 20, order: 3 },
          { type: 'MULTIPLE_CHOICE', content: '5! (5 faktorial) nechaga teng?', options: JSON.stringify(['60', '100', '120', '150']), correctAnswer: '120', points: 20, order: 4 },
        ],
      },
    },
  });

  await prisma.exam.create({
    data: {
      title: 'Fizika - Laboratoriya ishi',
      description: 'Mexanika bo\'yicha yozma ish',
      type: 'WRITING',
      groupId: groups[0].id,
      subjectId: subjects[1].id,
      createdBy: teachers[1].id,
      startTime: tomorrow,
      endTime: nextWeek,
      duration: 60,
      totalPoints: 50,
      isPublished: true,
      questions: {
        create: [
          { type: 'SHORT_ANSWER', content: 'Nyutonning birinchi qonunini yozing va misollar keltiring.', points: 25, order: 0 },
          { type: 'SHORT_ANSWER', content: 'Erkin tushish tezlanishi nima? Formulasini yozing.', points: 25, order: 1 },
        ],
      },
    },
  });
  console.log('✅ Exams created');

  // Create Materials
  await Promise.all([
    prisma.material.create({
      data: {
        title: 'Algebra asoslari - Darslik',
        description: '11-sinf uchun algebra darsligi',
        fileUrl: '/uploads/sample.pdf',
        fileName: 'algebra_asoslari.pdf',
        fileType: 'application/pdf',
        fileSize: 2048000,
        groupId: groups[0].id,
        subjectId: subjects[0].id,
        uploadedBy: teachers[0].id,
      },
    }),
    prisma.material.create({
      data: {
        title: 'Mexanika formulalari',
        description: 'Barcha asosiy mexanika formulalari to\'plami',
        fileUrl: '/uploads/sample.pdf',
        fileName: 'mexanika_formulalari.docx',
        fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 512000,
        groupId: groups[0].id,
        subjectId: subjects[1].id,
        uploadedBy: teachers[1].id,
      },
    }),
  ]);
  console.log('✅ Materials created');

  // Create Exercises
  await prisma.exercise.create({
    data: {
      title: 'Kundalik mashq - Tenglamalar',
      content: 'Quyidagi tenglamalarni yeching:\n1. 2x + 5 = 15\n2. 3x - 7 = 2x + 4\n3. x² - 9 = 0',
      groupId: groups[0].id,
      subjectId: subjects[0].id,
      createdBy: teachers[0].id,
      dueDate: tomorrow,
    },
  });
  console.log('✅ Exercises created');

  // Create Notifications
  for (const student of students) {
    await prisma.notification.create({
      data: {
        userId: student.id,
        type: 'NEW_EXAM',
        title: 'Yangi imtihon!',
        content: 'Matematika - 1-chorak imtihoni e\'lon qilindi',
        link: '/dashboard/exams',
      },
    });
  }
  console.log('✅ Notifications created');

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📋 Login credentials:');
  console.log('  Admin: email=admin@eduflow.uz, password=password123');
  console.log('  Teacher: email=teacher@eduflow.uz, password=password123');
  console.log('  Student: username=student1, password=password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
