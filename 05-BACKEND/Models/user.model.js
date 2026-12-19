/**
 * User Model — Timberloop / Focus Forge
 * 
 * Data model for user accounts with bcrypt-hashed passwords,
 * session tracking, and timestamps.
 * 
 * Uses SQLite via `node:sqlite` `DatabaseSync`.
 * 
 * NOTE: This is a conceptual model. Actual database operations
 * use DatabaseSync directly (see `06-DATABASE/Seed-Data/db.js`).
 */

import db from '../db.js';
import { v4 as uuidv4 } from 'uuid';

const TABLE_NAME = 'users';

// Raw SQL queries for DatabaseSync
const CREATE_USER_SQL = `
  INSERT INTO users (id, name, email, password, created_at, updated_at)
  VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
`;

// Find user by email
export const findByEmail = async (email) => {
  const sql = `SELECT * FROM ${TABLE_NAME} WHERE email = ?`;
  const result = db.exec(sql, [email]);
  if (result && result.length > 0) {
    const rows = result[0];
    // DatabaseSync returns rows in a specific format
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      return rows.a_rows[0];
    }
    if (rows.a) {
      return rows.a[0];
    }
  }
  return null;
};

// Find user by ID
export const findById = async (id) => {
  const sql = `SELECT id, name, email, password, created_at, updated_at FROM ${TABLE_NAME} WHERE id = ?`;
  const result = db.exec(sql, [id]);
  if (result && result.length > 0) {
    const rows = result[0];
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      return rows.a_rows[0];
    }
    if (rows.a) {
      return rows.a[0];
    }
  }
  return null;
};

// Create new user
export const create = async (userData) => {
  const { name, email, password } = userData;

  // Hash password with cost 12
  const bcrypt = await import('bcryptjs');
  const saltRounds = 12;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  const id = uuidv4();

  db.exec(
    CREATE_USER_SQL,
    [id, name, email, hashedPassword]
  );

  // Return created user (without password in practice)
  return { id, name, email };
};

// Get all users (for admin/migration purposes)
export const findAll = async () => {
  const sql = `SELECT id, name, email, created_at FROM ${TABLE_NAME}`;
  const result = db.exec(sql);
  if (result && result.length > 0) {
    const rows = result[0];
    if (rows && rows.a_rows) {
      return rows.a_rows;
    }
    if (rows.a) {
      return rows.a;
    }
  }
  return [];
};

export default {
  findByEmail,
  findById,
  create,
  findAll,
};