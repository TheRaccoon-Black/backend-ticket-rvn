const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  tagline: true,
  about: true,
  logo: true,
  heroImage: true,
  address: true,
  phone: true,
  email: true,
  website: true,
  socialLinks: true,
  mission: true,
  vision: true,
  updatedAt: true,
};

const serviceFields = {
  id: true,
  name: true,
  slug: true,
  description: true,
  icon: true,
};

function shape(company, services) {
  if (!company) return null;
  return {
    ...company,
    socialLinks: company.socialLinks ? JSON.parse(company.socialLinks) : null,
    services: services || [],
  };
}

// Company.services is not a stored relation — it always reflects ALL
// services currently registered in the `services` table.
function fetchAllServices() {
  return prisma.service.findMany({
    select: serviceFields,
    orderBy: { name: 'asc' },
  });
}

class Company {
  static async get() {
    const company = await prisma.company.findFirst({ select: publicFields });
    if (!company) return null;
    const services = await fetchAllServices();
    return shape(company, services);
  }

  static async update(data) {
    const existing = await prisma.company.findFirst();
    if (!existing) throw new Error('Company not found');

    const { services: _ignored, ...rest } = data;
    const updateData = { ...rest };
    if (rest.socialLinks !== undefined) {
      let sl = rest.socialLinks;
      if (typeof sl === 'string') {
        try { sl = JSON.parse(sl); } catch { sl = null; }
      }
      updateData.socialLinks = sl ? JSON.stringify(sl) : null;
    }

    const updated = await prisma.company.update({
      where: { id: existing.id },
      data: updateData,
      select: publicFields,
    });
    const services = await fetchAllServices();
    return shape(updated, services);
  }
}

module.exports = Company;
