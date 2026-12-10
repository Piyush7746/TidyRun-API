const typeDefs = /* GraphQL */ `
    "Arbitrary JSON (service configurator options and booking configs)."
    scalar JSON

    # ---------------------------------------------------------------- Auth
    type User {
        id: ID!
        email: String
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

    # ---------------------------------------------------------------- Profile
    type Profile {
        id: ID!
        fullName: String
        avatarUrl: String
        homeProvince: String!
        homeTax: TaxRate!
        carePlan: CarePlan
        carePlanSince: String
        createdAt: String
        updatedAt: String
    }

    input UpdateProfileInput {
        fullName: String
        avatarUrl: String
        homeProvince: String
    }

    type Address {
        id: ID!
        label: String!
        line1: String!
        city: String!
        province: String!
        postalCode: String!
        isDefault: Boolean!
        "e.g. HST (NL) 15%"
        taxLabel: String!
    }

    input AddressInput {
        label: String!
        line1: String!
        city: String!
        province: String!
        postalCode: String
        isDefault: Boolean
    }

    type Phone {
        id: ID!
        number: String!
        type: String!
    }

    input PhoneInput {
        number: String!
        type: String
    }

    type Vehicle {
        id: ID!
        year: Int
        make: String!
        model: String!
        type: String!
        "Detailing price multiplier for this vehicle size (1 = base price)."
        sizeMultiplier: Float!
        displayName: String!
    }

    input VehicleInput {
        year: Int
        make: String!
        model: String!
        type: String!
    }

    # ---------------------------------------------------------------- Catalog
    type Service {
        key: String!
        slug: String!
        name: String!
        short: String!
        fromPrice: Float!
        description: String!
        includes: [String!]!
        image: String
        "Options for the configurator UI (properties, packages, loads, ...)."
        options: JSON!
    }

    type TaxRate {
        code: String!
        name: String!
        type: String!
        rate: Float!
        label: String!
    }

    type CarePlan {
        key: String!
        name: String!
        monthlyPrice: Float!
        tagline: String!
        perks: [String!]!
        discountPercent: Int!
        popular: Boolean!
    }

    type ProductColor {
        name: String!
        hex: String!
    }

    type Product {
        id: ID!
        name: String!
        kind: String!
        price: Float!
        image: String
        description: String!
        colors: [ProductColor!]!
        sizes: [String!]!
    }

    # ---------------------------------------------------------------- Pricing
    type PriceLine {
        label: String!
        amount: Float!
    }

    type Quote {
        category: String!
        "Normalized config (defaults filled, quantities clamped)."
        config: JSON!
        lines: [PriceLine!]!
        subtotal: Float!
        tax: Float!
        total: Float!
        province: String!
        taxLabel: String!
        summary: String!
        duration: String!
        promoApplied: String
        promoMessage: String
    }

    input QuoteInput {
        category: String!
        config: JSON!
        "Signed-in users: tax comes from this address's province."
        addressId: ID
        "Signed-in users: vehicle size for car detailing."
        vehicleId: ID
        "Guests: province for tax (defaults to the home province, else NL)."
        province: String
        promoCode: String
    }

    type PromoResult {
        valid: Boolean!
        code: String
        percentOff: Float
        message: String!
    }

    # ---------------------------------------------------------------- Scheduling
    type Slot {
        time: String!
        label: String!
        available: Boolean!
    }

    type Day {
        date: String!
        dow: String!
        day: Int!
        month: String!
        label: String!
        closed: Boolean!
        slots: [Slot!]!
    }

    # ---------------------------------------------------------------- Bookings
    enum BookingStatus {
        CONFIRMED
        COMPLETED
        CANCELLED
    }

    enum PaymentMethod {
        CARD
        PAYPAL
    }

    type Reminder {
        "Days between service and reminder; null when reminders are off."
        cadence: Int
        daysSince: Int!
        daysLeft: Int
        dueOn: String
        text: String!
    }

    type Booking {
        id: ID!
        reference: String!
        category: String!
        serviceName: String!
        image: String
        summary: String!
        config: JSON!
        status: BookingStatus!
        scheduledDate: String!
        slot: String!
        whenText: String!
        addressId: ID
        addressText: String!
        province: String!
        phone: String
        vehicleId: ID
        vehicleText: String
        notes: String
        lines: [PriceLine!]!
        subtotal: Float!
        tax: Float!
        total: Float!
        taxLabel: String!
        promoCode: String
        paymentMethod: String!
        completedAt: String
        createdAt: String!
        "Completed bookings only."
        reminder: Reminder
    }

    input CreateBookingInput {
        category: String!
        config: JSON!
        addressId: ID!
        phoneId: ID
        vehicleId: ID
        date: String!
        slot: String!
        notes: String
        promoCode: String
        paymentMethod: PaymentMethod!
        "Demo payments: only the last 4 digits are ever sent or stored."
        cardLast4: String
        "Turn rebook reminders on/off for this service."
        remind: Boolean
    }

    # ---------------------------------------------------------------- Reminders & inbox
    type ReminderChannels {
        push: Boolean!
        email: Boolean!
        inApp: Boolean!
    }

    type ServiceReminder {
        category: String!
        serviceName: String!
        "default | 30 | 60 | 90 | never"
        setting: String!
        effectiveDays: Int
        nextText: String!
    }

    type ReminderSettings {
        "null = never"
        defaultDays: Int
        services: [ServiceReminder!]!
        channels: ReminderChannels!
    }

    input ReminderSettingsInput {
        "30, 60, 90 or null for never; omit to keep"
        defaultDays: Int
        defaultNever: Boolean
        push: Boolean
        email: Boolean
        inApp: Boolean
    }

    type Notification {
        id: ID!
        kind: String!
        title: String!
        body: String!
        bookingId: ID
        read: Boolean!
        createdAt: String!
    }

    # ---------------------------------------------------------------- Shop
    enum Fulfillment {
        SHIP
        PICKUP
    }

    input OrderItemInput {
        productId: ID!
        color: String!
        size: String!
        qty: Int!
    }

    input OrderQuoteInput {
        items: [OrderItemInput!]!
        fulfillment: Fulfillment!
    }

    input PlaceOrderInput {
        items: [OrderItemInput!]!
        fulfillment: Fulfillment!
        paymentMethod: PaymentMethod!
        cardLast4: String
    }

    type OrderQuote {
        lines: [PriceLine!]!
        subtotal: Float!
        shipping: Float!
        tax: Float!
        total: Float!
        taxLabel: String!
    }

    type Order {
        id: ID!
        reference: String!
        lines: [PriceLine!]!
        subtotal: Float!
        shipping: Float!
        tax: Float!
        total: Float!
        taxLabel: String!
        fulfillment: Fulfillment!
        paymentMethod: String!
        note: String!
        createdAt: String!
    }

    # ---------------------------------------------------------------- Contact
    input ContactInput {
        name: String!
        email: String!
        phone: String
        topic: String!
        details: String
        message: String!
    }

    type ContactResult {
        ticket: String!
    }

    type Query {
        health: String!
        me: User
        myProfile: Profile

        # Public catalog
        services: [Service!]!
        service(slug: String!): Service
        taxRates: [TaxRate!]!
        carePlans: [CarePlan!]!
        products: [Product!]!
        product(id: ID!): Product
        quote(input: QuoteInput!): Quote!
        orderQuote(input: OrderQuoteInput!): OrderQuote!
        availability(days: Int): [Day!]!
        checkPromo(code: String!): PromoResult!

        # Signed-in
        myAddresses: [Address!]!
        myPhones: [Phone!]!
        myVehicles: [Vehicle!]!
        myBookings(status: BookingStatus): [Booking!]!
        booking(id: ID!): Booking
        "Most overdue rebook reminder, if any."
        rebookDue: Booking
        reminderSettings: ReminderSettings!
        notifications: [Notification!]!
        unreadNotificationCount: Int!
        order(id: ID!): Order
        myOrders: [Order!]!
    }

    type Mutation {
        signUp(email: String!, password: String!, fullName: String): AuthPayload!
        login(email: String!, password: String!): AuthPayload!
        updateProfile(input: UpdateProfileInput!): Profile!

        addAddress(input: AddressInput!): Address!
        updateAddress(id: ID!, input: AddressInput!): Address!
        deleteAddress(id: ID!): Boolean!
        addPhone(input: PhoneInput!): Phone!
        updatePhone(id: ID!, input: PhoneInput!): Phone!
        deletePhone(id: ID!): Boolean!
        addVehicle(input: VehicleInput!): Vehicle!
        updateVehicle(id: ID!, input: VehicleInput!): Vehicle!
        deleteVehicle(id: ID!): Boolean!

        createBooking(input: CreateBookingInput!): Booking!
        cancelBooking(id: ID!): Booking!
        "Crew/admin action in production; exposed for the demo flow."
        completeBooking(id: ID!): Booking!

        updateReminderSettings(input: ReminderSettingsInput!): ReminderSettings!
        setServiceReminder(category: String!, setting: String!): ReminderSettings!
        markNotificationRead(id: ID!): Notification!
        markAllNotificationsRead: Int!

        subscribeCarePlan(key: String!): Profile!
        cancelCarePlan: Profile!

        placeOrder(input: PlaceOrderInput!): Order!
        submitContact(input: ContactInput!): ContactResult!
    }
`;

module.exports = { typeDefs };
