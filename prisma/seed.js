const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
  console.log('Seeding...');

  // Update company
  await prisma.company.upsert({
    where: { id: 1 },
    update: {
      name: 'RVN Management',
      tagline: 'Event Organizer & Digital Ticketing',
      about: 'Event organizer terkemuka untuk penyelenggaraan acara lokal hingga nasional.',
      address: 'Jl. Sudirman No. 45, Jakarta Selatan',
      phone: '+62 812-3456-7890',
      email: 'info@rvmgmt.com',
      website: 'https://rvmgmt.com',
      socialLinks: JSON.stringify({
        instagram: 'rvmgmt',
        twitter: 'rvmgmt',
        linkedin: 'rvmgmt',
        youtube: 'rvmgmt',
      }),
      mission: 'Membuat penyelenggaraan event lebih mudah melalui teknologi.',
      vision: 'Menjadi platform ticketing terpercaya #1 di Indonesia.',
    },
    create: {
      id: 1,
      name: 'RVN Management',
      tagline: 'Event Organizer & Digital Ticketing',
      about: 'Event organizer terkemuka untuk penyelenggaraan acara lokal hingga nasional.',
      phone: '+62 812-3456-7890',
      email: 'info@rvmgmt.com',
      website: 'https://rvmgmt.com',
      address: 'Jl. Sudirman No. 45, Jakarta Selatan',
      mission: 'Membuat penyelenggaraan event lebih mudah melalui teknologi.',
      vision: 'Menjadi platform ticketing terpercaya #1 di Indonesia.',
    },
  });
  console.log('  Company: OK');

  // Services
  const serviceData = [
    { name: 'Konser Musik', slug: 'konser-musik', description: 'Konser dengan tata sound & staging profesional.', icon: '🎵' },
    { name: 'Seminar & Workshop', slug: 'seminar-workshop', description: 'Event edukasi dengan fasilitas lengkap.', icon: '📋' },
    { name: 'Pameran', slug: 'pameran', description: 'Pameran seni & expo dengan registrasi digital.', icon: '🖼️' },
    { name: 'Sporting Event', slug: 'sporting-event', description: 'Lomba olahraga dengan check-in cepat.', icon: '🏆' },
  ];

  for (const svc of serviceData) {
    await prisma.service.upsert({
      where: { slug: svc.slug },
      update: svc,
      create: svc,
    });
  }
  console.log('  Services: OK');

  // Get service IDs for FK
  const services = await prisma.service.findMany();
  const svcId = (slug) => services.find((s) => s.slug === slug)?.id ?? null;

  // Events (with realistic upcoming dates)
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 15);
  const nextMonth2 = new Date(now.getFullYear(), now.getMonth() + 2, 10);
  const nextMonth3 = new Date(now.getFullYear(), now.getMonth() + 2, 22);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  const thisMonth2 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);

  const eventData = [
    {
      title: 'Jakarta Music Fest 2026',
      slug: 'jakarta-music-fest-2026',
      description: 'Festival musik dengan 12 band lokal & 3 internasional di 3 panggung.',
      venue: 'GBK Stadium, Jakarta',
      eventDate: nextMonth,
      status: 'UPCOMING',
      isFeatured: true,
      serviceId: svcId('konser-musik'),
    },
    {
      title: 'Tech Summit 2026',
      slug: 'tech-summit-2026',
      description: 'Konferensi teknologi: 50+ speaker, 20 workshop, 100+ exhibitor.',
      venue: 'JCC Senayan, Jakarta',
      eventDate: nextMonth2,
      status: 'UPCOMING',
      isFeatured: true,
      serviceId: svcId('seminar-workshop'),
    },
    {
      title: 'Art & Craft Fair',
      slug: 'art-craft-fair',
      description: 'Pameran seni rupa & kerajinan dari 200+ seniman Indonesia.',
      venue: 'Galeri Nasional, Jakarta',
      eventDate: thisMonth,
      status: 'UPCOMING',
      isFeatured: false,
      serviceId: svcId('pameran'),
    },
    {
      title: 'Marathon Nusantara 10K',
      slug: 'marathon-nusantara-10k',
      description: 'Lari 10K & 5K melintasi landmark kota. Medali finisher.',
      venue: 'Monas, Jakarta',
      eventDate: thisMonth2,
      status: 'UPCOMING',
      isFeatured: false,
      serviceId: svcId('sporting-event'),
    },
    {
      title: 'Indie Film Night',
      slug: 'indie-film-night',
      description: '5 film indie pilihan + diskusi bersama sutradara & live score.',
      venue: 'Teater Kesenian Jakarta',
      eventDate: nextMonth3,
      status: 'UPCOMING',
      isFeatured: false,
      serviceId: svcId('seminar-workshop'),
    },
  ];

  for (const ev of eventData) {
    const existing = await prisma.event.findUnique({ where: { slug: ev.slug } });
    if (existing) {
      await prisma.event.update({ where: { id: existing.id }, data: ev });
    } else {
      await prisma.event.create({ data: ev });
    }
  }
  console.log('  Events: OK');

  // Event classes
  const allEvents = await prisma.event.findMany();
  for (const ev of allEvents) {
    const classes = await prisma.eventClass.findMany({ where: { eventId: ev.id } });
    if (classes.length === 0) {
      const classData = [
        { name: 'Regular', price: 250000, capacity: 500, soldCount: Math.floor(Math.random() * 200), benefits: ['1 tiket masuk', 'Access ke semua panggung', 'Souvenir eksklusif'] },
        { name: 'VIP', price: 750000, capacity: 100, soldCount: Math.floor(Math.random() * 80), benefits: ['1 tiket masuk', 'Priority seating', 'Meet & greet', 'Merchandise VIP', 'Free parking'] },
        { name: 'Premium', price: 1500000, capacity: 30, soldCount: Math.floor(Math.random() * 20), benefits: ['1 tiket masuk', 'Front row seating', 'All VIP benefits', 'Dinner access', 'Backstage tour'] },
      ];
      for (const cls of classData) {
        await prisma.eventClass.create({
          data: { ...cls, eventId: ev.id },
        });
      }
    }
  }
  console.log('  Event classes: OK');

  // Testimonials
  const testimonialData = [
    { id: 1, name: 'Dewi Anggraini', role: 'Event Manager, Tech Summit', content: 'RVN sangat membantu penyelenggaraan event kami. Proses check-in cepat dan user-friendly.', rating: 5, isFeatured: true },
    { id: 2, name: 'Budi Santoso', role: 'Organizer, Jakarta Music Fest', content: 'Platform ticketing yang mudah digunakan. Tim support responsif dan fitur calendar sangat membantu.', rating: 5, isFeatured: true },
    { id: 3, name: 'Sari Wulandari', role: 'Marketing Director', content: 'Sudah 3 tahun bekerja sama dengan RVN untuk semua event. Selalu professional.', rating: 4, isFeatured: false },
    { id: 4, name: 'Andi Pratama', role: 'Event Volunteer', content: 'Sistem ticketing mereka membuat proses verifikasi tiket sangat efisien.', rating: 4, isFeatured: false },
  ];

  for (const t of testimonialData) {
    await prisma.testimonial.upsert({
      where: { id: t.id },
      update: t,
      create: t,
    });
  }
  console.log('  Testimonials: OK');

  // FAQ
  const faqData = [
    { question: 'Bagaimana cara membeli tiket event?', answer: 'Pilih event, pilih kelas tiket, isi data, pilih metode pembayaran. Tiket otomatis masuk ke akun setelah pembayaran berhasil.', category: 'TICKETING', sortOrder: 1 },
    { question: 'Apakah tiket bisa di-refund?', answer: 'Refund 100% jika event dibatalkan oleh penyelenggara. Pembatalan oleh peserta: refund 50% maksimal H-7.', category: 'PAYMENT', sortOrder: 2 },
    { question: 'Kapan tiket tersedia di akun saya?', answer: 'Tiket otomatis masuk setelah pembayaran terverifikasi, biasanya 1-5 menit. Hubungi support jika lebih dari 30 menit.', category: 'TICKETING', sortOrder: 3 },
    { question: 'Bagaimana cara check-in?', answer: 'Tunjukkan QR code tiket Anda ke petugas check-in di hari event. Tiket akan berubah status menjadi CHECKED_IN.', category: 'EVENTS', sortOrder: 4 },
    { question: 'Bisakah mengajak teman tanpa beli tiket sendiri?', answer: 'Setiap orang harus punya tiket sendiri. Anda bisa bantu teman membeli lewat akun Anda.', category: 'TICKETING', sortOrder: 5 },
    { question: 'Apa jika event dibatalkan?', answer: 'Notifikasi dikirim dan refund 100% otomatis dalam 7-14 hari kerja. Jika ditunda, tiket tetap valid.', category: 'EVENTS', sortOrder: 6 },
  ];

  // Delete existing FAQs first to avoid duplicates
  await prisma.faq.deleteMany({});
  for (const f of faqData) {
    await prisma.faq.create({ data: f });
  }
  console.log('  FAQ: OK');

  console.log('Done! Seeding complete.');
  await prisma.$disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
