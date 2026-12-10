const { createApp } = require('./app');
const { scheduleReminderJob } = require('./lib/reminderJob');

const PORT = process.env.PORT || 3001;

createApp()
    .then(({ httpServer, io }) => {
        httpServer.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
        });
        if (process.env.DISABLE_REMINDER_JOB !== 'true') scheduleReminderJob(io);
    })
    .catch((err) => {
        console.error('Failed to start server:', err);
        process.exit(1);
    });
