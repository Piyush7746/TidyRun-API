const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@as-integrations/express5');
const { ApolloServerPluginDrainHttpServer } = require('@apollo/server/plugin/drainHttpServer');
require('dotenv').config();

const { typeDefs } = require('./graphql/typeDefs');
const { resolvers } = require('./graphql/resolvers');
const { buildContext } = require('./graphql/context');

async function createApp() {
    const app = express();
    const httpServer = http.createServer(app);
    const origin = process.env.FRONTEND_URL || '*';

    // Realtime events (pushed from resolvers via context.io)
    const io = new Server(httpServer, { cors: { origin, methods: ['GET', 'POST'] } });
    app.set('io', io);
    io.on('connection', (socket) => {
        console.log('Client connected:', socket.id);
        socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
    });

    const apollo = new ApolloServer({
        typeDefs,
        resolvers,
        introspection: process.env.NODE_ENV !== 'production',
        plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
    });
    await apollo.start();

    app.use(cors({ origin, allowedHeaders: ['Content-Type', 'Authorization'] }));

    // Plain REST health check for load balancers / uptime monitors
    app.get('/health', (req, res) => res.json({ status: 'ok' }));

    app.use('/graphql', express.json(), expressMiddleware(apollo, { context: buildContext }));

    return { app, httpServer, apollo };
}

module.exports = { createApp };
