const db = require('../config/database');

class BaseModel {
  constructor(tableName) {
    this.table = tableName;
  }

  async findAll(options = {}) {
    const { where = {}, orderBy = 'id', orderDir = 'DESC', limit = null, offset = 0 } = options;

    let sql = `SELECT * FROM \`${this.table}\``;
    const params = [];

    if (Object.keys(where).length > 0) {
      const conditions = Object.entries(where).map(([col, val]) => {
        params.push(val);
        return `\`${col}\` = ?`;
      });
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    sql += ` ORDER BY \`${orderBy}\` ${orderDir}`;

    if (limit !== null) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(limit, offset);
    }

    const [rows] = await db.query(sql, params);
    return rows;
  }

  async findById(id) {
    const [rows] = await db.query(`SELECT * FROM \`${this.table}\` WHERE id = ?`, [id]);
    return rows[0] || null;
  }

  async create(data) {
    const [result] = await db.execute(
      `INSERT INTO \`${this.table}\` SET ?`,
      data
    );
    return {
      id: result.insertId,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async update(id, data) {
    const fields = Object.keys(data);
    if (fields.length === 0) return false;

    const setClause = fields.map((f) => `\`${f}\` = ?`).join(', ');
    const values = Object.values(data);

    const [result] = await db.query(
      `UPDATE \`${this.table}\` SET ${setClause} WHERE id = ?`,
      [...values, id]
    );
    return result.affectedRows > 0;
  }

  async delete(id) {
    const [result] = await db.query(
      `DELETE FROM \`${this.table}\` WHERE id = ?`,
      [id]
    );
    return result.affectedRows > 0;
  }

  async count(options = {}) {
    const { where = {} } = options;
    let sql = `SELECT COUNT(*) as total FROM \`${this.table}\``;
    const params = [];

    if (Object.keys(where).length > 0) {
      const conditions = Object.entries(where).map(([col, val]) => {
        params.push(val);
        return `\`${col}\` = ?`;
      });
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    const [rows] = await db.query(sql, params);
    return rows[0].total;
  }
}

module.exports = BaseModel;
