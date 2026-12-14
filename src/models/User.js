const db = require('../config/database');

class User {
  static async findByEmail(email) {
    const [rows] = await db.query(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );
    return rows[0] || null;
  }

  static async findById(id) {
    const [rows] = await db.query(
      'SELECT id, name, email, role, status, avatar, created_at, updated_at FROM users WHERE id = ?',
      [id]
    );
    return rows[0] || null;
  }

  static async create(data) {
    const fields = Object.keys(data);
    if (fields.length === 0) return null;

    const setClause = fields.map((f) => `\`${f}\` = ?`).join(', ');
    const values = Object.values(data);

    const [result] = await db.query(
      `INSERT INTO users SET ${setClause}`,
      values
    );

    return this.findById(result.insertId);
  }

  static async update(id, data) {
    const fields = Object.keys(data);
    if (fields.length === 0) return false;

    const setClause = fields.map((f) => `\`${f}\` = ?`).join(', ');
    const values = Object.values(data);

    const [result] = await db.query(
      `UPDATE users SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    return result.affectedRows > 0;
  }
}

module.exports = User;
