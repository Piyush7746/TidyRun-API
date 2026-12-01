const { createApp } = require('./app');

const PORT = process.env.PORT || 3001;

createApp()
    .then(({ httpServer }) => {
        httpServer.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
        });
    })
    .catch((err) => {
        console.error('Failed to start server:', err);
        process.exit(1);
    });
