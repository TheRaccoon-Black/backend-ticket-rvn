const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  tagline: true,
  about: true,
  logo: true,
  address: true,
  phone: true,
  email: true,
  website: true,
  socialLinks: true,
  mission: true,
  vision: true,
  services: true,
  updatedAt: true,
};

class Company {
  static async get() {
    const company = await prisma.company.findFirst({ select: publicFields });
    return company ? { ...company, socialLinks: company.socialLinks ? JSON.parse(company.socialLinks) : null, services: company.services ? JSON.parse(company.services) : [] } : null;
  }

  static async create(data) {
    const created = await prisma.company.create({
      data: {
        ...data,
        socialLinks: data.socialLinks ? JSON.stringify(data.socialLinks) : null,
        services: data.services ? JSON.stringify(data.services) : null,
      },
      select: publicFields,
    });
    return { ...created, socialLinks: created.socialLinks ? JSON.parse(created.socialLinks) : null, services: created.services ? JSON.parse(created.services) : [] };
  }

  static async update(data) {
    const existing = await prisma.company.findFirst();
    if (!existing) throw new Error('Company not found');

    const updateData = {
      ...data,
      socialLinks: data.socialLinks ? JSON.stringify(data.socialLinks) : null,
      services: data.services ? JSON.stringify(data.services) : null,
    };

    const updated = await prisma.company.update({
      where: { id: existing.id },
      data: updateData,
      select: publicFields,
    });

    return { ...updated, socialLinks: updated.socialLinks ? JSON.parse(updated.socialLinks) : null, services: updated.services ? JSON.parse(updated.services) : [] };
  }
}

module.exports = Company;
