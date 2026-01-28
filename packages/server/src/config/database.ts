import mysql from 'mysql2/promise';
import { config } from './index.js';

// Create connection pool
const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// Database query helper
export const db = {
  async query<T = any>(sql: string, params?: any[]): Promise<T[]> {
    const [rows] = await pool.execute(sql, params);
    return rows as T[];
  },

  async queryOne<T = any>(sql: string, params?: any[]): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] || null;
  },

  async insert(sql: string, params?: any[]): Promise<{ insertId: number; affectedRows: number }> {
    const [result] = await pool.execute(sql, params);
    const r = result as mysql.ResultSetHeader;
    return { insertId: r.insertId, affectedRows: r.affectedRows };
  },

  async update(sql: string, params?: any[]): Promise<{ affectedRows: number; changedRows: number }> {
    const [result] = await pool.execute(sql, params);
    const r = result as mysql.ResultSetHeader;
    return { affectedRows: r.affectedRows, changedRows: r.changedRows };
  },

  async delete(sql: string, params?: any[]): Promise<{ affectedRows: number }> {
    const [result] = await pool.execute(sql, params);
    const r = result as mysql.ResultSetHeader;
    return { affectedRows: r.affectedRows };
  },

  // Transaction helper
  async transaction<T>(callback: (connection: mysql.PoolConnection) => Promise<T>): Promise<T> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  // Get raw pool for advanced usage
  getPool() {
    return pool;
  },

  // Test connection
  async testConnection(): Promise<boolean> {
    try {
      await pool.execute('SELECT 1');
      return true;
    } catch (error) {
      console.error('Database connection failed:', error);
      return false;
    }
  },

  // Close pool
  async close(): Promise<void> {
    await pool.end();
  },
};
