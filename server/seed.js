import { insertLogs } from './db.js';

const seedData = async () => {
    console.log('Seeding mock biometric log data into SQLite...');

    const mockLogs = [];
    const empIds = ['EMP001', 'EMP002', 'EMP003', 'EMP004', 'EMP005'];

    // Create mock logs for the last 5 days
    for (let i = 0; i < 5; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];

        empIds.forEach((empId, index) => {
            // Not everyone is present every day
            if (Math.random() > 0.2) {
                // IN Punch (around 9 AM)
                mockLogs.push({
                    deviceUserId: empId,
                    recordTime: `${dateStr}T09:${String(Math.floor(Math.random() * 30)).padStart(2, '0')}:00Z`
                });

                // OUT Punch (around 6 PM)
                mockLogs.push({
                    deviceUserId: empId,
                    recordTime: `${dateStr}T18:${String(Math.floor(Math.random() * 30)).padStart(2, '0')}:00Z`
                });
            }
        });
    }

    try {
        const result = await insertLogs(mockLogs);
        console.log(result.message);
    } catch (e) {
        console.error('Failed to insert mock logs:', e);
    }

    console.log('Seed completed. You can verify the dashboard now.');
    process.exit(0);
};

// Wait for DB to connect slightly
setTimeout(seedData, 1000);
