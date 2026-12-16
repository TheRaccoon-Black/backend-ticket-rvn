const Company = require('../models/Company');
const { ApiError } = require('../utils');

class CompanyService {
  async get() {
    const company = await Company.get();
    if (!company) throw ApiError.notFound('Company profile not found. Run `npm run seed` to create it.');
    return company;
  }

  async update(data) {
    const existing = await Company.get();
    if (!existing) throw ApiError.notFound('Company profile not found');
    return Company.update(data);
  }
}

module.exports = new CompanyService();
