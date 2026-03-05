import cron from 'node-cron';
import { getSetting } from './db.js';
import { syncBiometricData } from './zktecoService.js';

// Schedule tasks to be run on the server.
// Runs every 5 minutes: '*/5 * * * *'
cron.schedule('*/5 * * * *', async () => {
    console.log('Running scheduled sync job for biometric device...');
    try {
        const ip = await getSetting('DEVICE_IP');
        const port = await getSetting('DEVICE_PORT') || 4370;

        if (ip) {
            await syncBiometricData(ip, parseInt(port));
            console.log('Scheduled sync complete.');
        } else {
            console.log('Scheduled sync skipped: Device IP not configured.');
        }
    } catch (err) {
        console.error('Error in scheduled sync:', err);
    }
});

console.log('Cron scheduler initialized.');
