import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create or open the database file
const dbPath = path.resolve(__dirname, 'attendance.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to SQLite database at', dbPath);

        // Create the attendance_logs table
        db.run(`
      CREATE TABLE IF NOT EXISTS attendance_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        UNIQUE(employee_id, timestamp)
      )
    `, (err) => {
            if (err) {
                console.error('Error creating table', err.message);
            } else {
                console.log('attendance_logs table ready');
            }
        });

        // Create a settings table for device IP/Port config
        db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `, (err) => {
            if (!err) {
                console.log('settings table ready');
            }
        });
    }
});

// Helper function to insert logs
export const insertLogs = (logs) => {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            db.run("BEGIN TRANSACTION");

            const stmt = db.prepare("INSERT OR IGNORE INTO attendance_logs (employee_id, timestamp) VALUES (?, ?)");

            let insertedCount = 0;

            logs.forEach(log => {
                // ZKTeco returns uid, userSn, deviceUserId, recordTime
                // We will store deviceUserId as employee_id and recordTime as ISO string timestamp
                const empId = log.deviceUserId || log.uid;
                // Convert ZKTeco datetime string if needed, assuming it's already a Date object or valid string
                const timestamp = new Date(log.recordTime).toISOString();

                stmt.run(empId, timestamp, function (err) {
                    if (!err && this.changes > 0) {
                        insertedCount++;
                    }
                });
            });

            stmt.finalize();

            db.run("COMMIT", (err) => {
                if (err) reject(err);
                else resolve({ message: `Successfully inserted ${insertedCount} new logs out of ${logs.length} fetched.` });
            });
        });
    });
};

export const getLogs = (limit = 100) => {
    return new Promise((resolve, reject) => {
        db.all("SELECT employee_id, timestamp FROM attendance_logs ORDER BY timestamp DESC LIMIT ?", [limit], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

export const getSetting = (key) => {
    return new Promise((resolve, reject) => {
        db.get("SELECT value FROM settings WHERE key = ?", [key], (err, row) => {
            if (err) reject(err);
            else resolve(row ? row.value : null);
        });
    });
};

export const setSetting = (key, value) => {
    return new Promise((resolve, reject) => {
        db.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, value], function (err) {
            if (err) reject(err);
            else resolve(true);
        });
    });
}

export default db;
