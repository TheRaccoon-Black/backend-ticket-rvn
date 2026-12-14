const Company = require('../models/Company');
const { ApiError } = require('../utils');

class CompanyService {
  async get() {
    const company = await Company.get();
    if (!company) throw ApiError.notFound('Company profile not found');
    return company;
  }

  async create(data) {
    const existing = await Company.get();
    if (existing) throw ApiError.conflict('Company profile already exists');
    return Company.create(data);
  }

  async update(data) {
    const existing = await Company.get();
    if (!existing) throw ApiError.notFound('Company profile not found');
    return Company.update(data);
  }
}

module.exports = new CompanyService();
