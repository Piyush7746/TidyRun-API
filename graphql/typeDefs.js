const typeDefs = /* GraphQL */ `
    type User {
        id: ID!
        email: String
    }

    type Profile {
        id: ID!
        fullName: String
        avatarUrl: String
        createdAt: String
        updatedAt: String
    }

    type Session {
        accessToken: String!
        refreshToken: String!
        expiresAt: Int
    }

    type AuthPayload {
        user: User
        session: Session
    }

    input UpdateProfileInput {
        fullName: String
        avatarUrl: String
    }

    type Query {
        health: String!
        me: User
        myProfile: Profile
    }

    type Mutation {
        signUp(email: String!, password: String!): AuthPayload!
        login(email: String!, password: String!): AuthPayload!
        updateProfile(input: UpdateProfileInput!): Profile!
    }
`;

module.exports = { typeDefs };
