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

    // Empty string = explicit clear → NULL (sent by admin UI when a file field is removed)
    const cleaned = { ...data };
    for (const key of ['logo', 'heroImage']) {
      if (cleaned[key] === '') cleaned[key] = null;
    }
    return Company.update(cleaned);
  }
}

module.exports = new CompanyService();
