# SyndicPro - Application Architecture

## Frontend Structure (React Native + Expo)

```
SyndicPro/
├── .firebase/                    # Firebase configuration files
├── .vscode/                      # VSCode settings
├── assets/                       # Static assets
│   ├── profile.jpg
│   ├── residence1.png
│   ├── residence2.png
│   ├── adaptive-icon.png
│   ├── favicon.png
│   ├── icon.png
│   └── splash-icon.png
├── src/
│   ├── assets/                   # App-specific assets
│   │   ├── profile.jpg
│   │   ├── residence1.png
│   │   └── residence2.png
│   │
│   ├── components/               # Reusable UI components
│   │   ├── AppGuide.tsx          # In-app guidance/tutorial
│   │   ├── CenteredNotification.tsx
│   │   ├── ChatBot.tsx           # AI chatbot integration
│   │   ├── CountUpText.tsx
│   │   ├── DeleteConfirmationDialog.tsx
│   │   ├── InteractiveCard.tsx
│   │   ├── MetricCard.tsx        # Dashboard metrics display
│   │   │
│   │   ├── charts/               # Chart components
│   │   │   ├── DashboardPieChart.tsx
│   │   │   ├── DashboardPieChart.web.tsx
│   │   │   ├── ModernBarChart.tsx
│   │   │   ├── ModernBarChart.web.tsx
│   │   │   ├── ModernLineChart.tsx
│   │   │   └── ModernLineChart.web.tsx
│   │   │
│   │   └── layout/               # Layout components
│   │       ├── ResponsiveLayout.tsx
│   │       └── Sidebar.tsx
│   │
│   ├── config/                   # Configuration files
│   │   └── firebase.ts           # Firebase initialization
│   │
│   ├── constants/                # App constants
│   │   ├── Colors.ts             # Color palette
│   │   └── Theme.ts              # Theme configuration
│   │
│   ├── context/                  # React Context providers
│   │   ├── AuthContext.tsx       # Authentication state
│   │   ├── DataContext.tsx       # Global data state
│   │   ├── GuideContext.tsx      # In-app guide state
│   │   └── LanguageContext.tsx   # i18n/language state
│   │
│   ├── data/                     # Static data
│   │   ├── ExpenseCatalog.ts     # Expense categories catalog
│   │   └── MockData.ts           # Development mock data
│   │
│   ├── hooks/                    # Custom React hooks
│   │   ├── useNotifications.ts   # Push notifications
│   │   └── useResponsive.ts      # Responsive design helpers
│   │
│   ├── i18n/                     # Internationalization
│   │   ├── index.ts
│   │   └── translations.ts       # Translation strings
│   │
│   ├── navigation/               # Navigation configuration
│   │   ├── AuthNavigator.tsx     # Auth flow navigation
│   │   ├── MainNavigator.tsx     # Main app navigation
│   │   └── RootNavigator.tsx     # Root navigator
│   │
│   ├── screens/                  # App screens (organized by feature)
│   │   ├── apartments/
│   │   │   ├── ApartmentListScreen.tsx
│   │   │   └── ApartmentDetailScreen.tsx
│   │   │
│   │   ├── auth/
│   │   │   ├── CompleteProfileScreen.tsx
│   │   │   ├── LoginScreen.tsx
│   │   │   └── SplashScreen.tsx
│   │   │
│   │   ├── buildings/
│   │   │   ├── BuildingsListScreen.tsx
│   │   │   ├── BuildingDetailScreen.tsx
│   │   │   └── auth/
│   │   │       ├── LoginScreen.tsx
│   │   │       └── SplashScreen.tsx
│   │   │
│   │   ├── common/
│   │   │   └── WebViewScreen.tsx
│   │   │
│   │   ├── dashboard/
│   │   │   ├── DashboardScreen.tsx
│   │   │   └── NotificationHistoryScreen.tsx
│   │   │
│   │   ├── financial/
│   │   │   └── FinancialScreen.tsx
│   │   │
│   │   ├── incidents/
│   │   │   └── IncidentsListScreen.tsx
│   │   │
│   │   ├── payments/
│   │   │   └── BuildingPaymentScreen.tsx
│   │   │
│   │   ├── residences/
│   │   │   ├── ResidenceListScreen.tsx
│   │   │   └── ResidenceDetailScreen.tsx
│   │   │
│   │   ├── services/
│   │   │   └── ServiceManagementScreen.tsx
│   │   │
│   │   └── settings/
│   │       ├── DataManagementScreen.tsx
│   │       ├── ExcelGuideScreen.tsx
│   │       ├── ProfileScreen.tsx
│   │       └── SettingsScreen.tsx
│   │
│   ├── services/                 # API and external services
│   │   ├── DeepSeekService.ts    # AI/DeepSeek integration
│   │   ├── ExportService.ts      # Data export functionality
│   │   └── GptClient.ts          # OpenAI GPT integration
│   │
│   ├── types/                    # TypeScript type definitions
│   │   ├── images.d.ts
│   │   └── index.ts              # Main types export
│   │
│   └── utils/                    # Utility functions
│
├── App.tsx                       # App entry point
├── index.ts                      # Index file
├── babel.config.js
├── metro.config.js
├── tsconfig.json
├── package.json
├── app.json
├── firebase.json
└── .firebaserc
```

## Data Models (TypeScript Interfaces)

```typescript
// Core Types
- PaymentStatus: "Paid" | "Unpaid" | "Late" | "Expected"
- PaymentFrequency: "Monthly" | "Yearly"
- ServiceCategory: Security | Maintenance | Lift | Electrical | Plumbing | Cleaning | Gardener | Other
- IncidentStatus: "Pending" | "In Progress" | "Resolved" | "Closed"
- Priority: "Low" | "Medium" | "High" | "Urgent"

// Domain Entities
- Residence: Multi-building complex/property
- Building: Individual building within a residence
- Apartment: Individual unit within a building
- Payment: Payment record for an apartment
- Service: External service contract (security, maintenance, etc.)
- Charge: Financial charge/expense
- Incident: Issue/incident report
```

## Frontend Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | React Native + Expo |
| Language | TypeScript |
| State Management | React Context |
| Backend | Firebase (Auth + Firestore) |
| AI Integration | DeepSeek, OpenAI GPT |
| Navigation | React Navigation |
| Charts | Recharts (web) / React Native SVG (mobile) |
| Storage | AsyncStorage |
| i18n | Custom i18n implementation |

## Proposed Backend Structure

```
backend/                          # Backend server directory
├── src/
│   ├── config/                   # Configuration files
│   │   ├── database.ts           # Database connection
│   │   ├── firebase-admin.ts     # Firebase Admin SDK
│   │   └── env.ts                # Environment variables
│   │
│   ├── controllers/              # Request handlers
│   │   ├── authController.ts
│   │   ├── residenceController.ts
│   │   ├── buildingController.ts
│   │   ├── apartmentController.ts
│   │   ├── paymentController.ts
│   │   ├── incidentController.ts
│   │   ├── serviceController.ts
│   │   ├── chargeController.ts
│   │   ├── exportController.ts
│   │   └── notificationController.ts
│   │
│   ├── middleware/               # Express middleware
│   │   ├── authMiddleware.ts     # JWT verification
│   │   ├── errorMiddleware.ts
│   │   ├── validationMiddleware.ts
│   │   └── rateLimitMiddleware.ts
│   │
│   ├── models/                   # Data models
│   │   ├── User.ts
│   │   ├── Residence.ts
│   │   ├── Building.ts
│   │   ├── Apartment.ts
│   │   ├── Payment.ts
│   │   ├── Incident.ts
│   │   ├── Service.ts
│   │   ├── Charge.ts
│   │   └── Notification.ts
│   │
│   ├── routes/                   # API routes
│   │   ├── authRoutes.ts
│   │   ├── residenceRoutes.ts
│   │   ├── buildingRoutes.ts
│   │   ├── apartmentRoutes.ts
│   │   ├── paymentRoutes.ts
│   │   ├── incidentRoutes.ts
│   │   ├── serviceRoutes.ts
│   │   ├── chargeRoutes.ts
│   │   ├── exportRoutes.ts
│   │   └── notificationRoutes.ts
│   │
│   ├── services/                 # Business logic services
│   │   ├── authService.ts
│   │   ├── residenceService.ts
│   │   ├── apartmentService.ts
│   │   ├── paymentService.ts
│   │   ├── financialService.ts
│   │   ├── exportService.ts
│   │   ├── notificationService.ts
│   │   └── aiService.ts          # AI/ML services
│   │
│   ├── utils/                    # Utility functions
│   │   ├── dateUtils.ts
│   │   ├── validationUtils.ts
│   │   └── formatUtils.ts
│   │
│   ├── validators/               # Request validation schemas
│   │   ├── residenceValidator.ts
│   │   ├── buildingValidator.ts
│   │   ├── apartmentValidator.ts
│   │   └── paymentValidator.ts
│   │
│   ├── types/                    # TypeScript definitions
│   │   └── express.d.ts
│   │
│   ├── app.ts                    # Express app setup
│   └── server.ts                 # Server entry point
│
├── prisma/                       # Prisma ORM (optional)
│   ├── schema.prisma
│   └── migrations/
│
├── functions/                    # Firebase Cloud Functions
│   ├── src/
│   │   ├── index.ts
│   │   ├── triggers/
│   │   │   ├── onPaymentCreate.ts
│   │   │   ├── onIncidentUpdate.ts
│   │   │   └── onUserDelete.ts
│   │   └── scheduled/
│   │       └── monthlyReports.ts
│   └── package.json
│
├── tests/                        # Test files
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── .env                          # Environment variables
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

## Proposed Backend API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | User login |
| POST | /api/auth/logout | User logout |
| GET | /api/auth/me | Get current user |
| PUT | /api/auth/password | Change password |
| POST | /api/auth/reset-password | Request password reset |

### Residences
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/residences | List all residences |
| POST | /api/residences | Create residence |
| GET | /api/residences/:id | Get residence details |
| PUT | /api/residences/:id | Update residence |
| DELETE | /api/residences/:id | Delete residence |

### Buildings
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/buildings | List all buildings |
| GET | /api/residences/:residenceId/buildings | List buildings by residence |
| POST | /api/buildings | Create building |
| GET | /api/buildings/:id | Get building details |
| PUT | /api/buildings/:id | Update building |
| DELETE | /api/buildings/:id | Delete building |

### Apartments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/apartments | List all apartments |
| GET | /api/buildings/:buildingId/apartments | List apartments by building |
| POST | /api/apartments | Create apartment |
| GET | /api/apartments/:id | Get apartment details |
| PUT | /api/apartments/:id | Update apartment |
| DELETE | /api/apartments/:id | Delete apartment |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/payments | List all payments |
| GET | /api/apartments/:apartmentId/payments | Get payments for apartment |
| POST | /api/payments | Create payment |
| GET | /api/payments/:id | Get payment details |
| PUT | /api/payments/:id | Update payment |
| GET | /api/payments/summary/building/:buildingId | Get payment summary |
| GET | /api/payments/summary/residence/:residenceId | Get financial summary |

### Incidents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/incidents | List all incidents |
| POST | /api/incidents | Create incident |
| GET | /api/incidents/:id | Get incident details |
| PUT | /api/incidents/:id | Update incident |
| PATCH | /api/incidents/:id/status | Update incident status |

### Services
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/services | List all services |
| POST | /api/services | Create service |
| GET | /api/services/:id | Get service details |
| PUT | /api/services/:id | Update service |
| DELETE | /api/services/:id | Delete service |

### Charges/Expenses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/charges | List all charges |
| POST | /api/charges | Create charge |
| GET | /api/charges/summary/building/:buildingId | Get expense summary |

### Export
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/export/excel/residence/:id | Export residence data to Excel |
| GET | /api/export/pdf/report/:type | Generate PDF report |

## Proposed Backend Technology Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js (v18+) |
| Framework | Express.js or NestJS |
| Language | TypeScript |
| Database | PostgreSQL (with Prisma ORM) OR MongoDB |
| Authentication | Firebase Admin SDK + JWT |
| File Storage | Firebase Storage / AWS S3 |
| Cloud Functions | Firebase Cloud Functions |
| AI Services | OpenAI API / DeepSeek API |
| Email Service | SendGrid / Nodemailer |
| Push Notifications | Firebase Cloud Messaging |
| Documentation | Swagger/OpenAPI |

## System Architecture Diagram

```mermaid
graph TB
    subgraph Mobile Client
        App[React Native App]
    end
    
    subgraph Backend Server
        API[Express API]
        Auth[JWT Auth]
        Controllers[Controllers]
        Services[Services]
    end
    
    subgraph Database
        DB[(PostgreSQL/MongoDB)]
    end
    
    subgraph External Services
        Firebase[Firebase Auth/Firestore]
        OpenAI[OpenAI API]
        DeepSeek[DeepSeek API]
        Email[Email Service]
        Storage[Cloud Storage]
    end
    
    App -->|REST API| API
    API --> Auth
    API --> Controllers
    Controllers --> Services
    Services --> DB
    Services --> Firebase
    Services --> OpenAI
    Services --> DeepSeek
    Services --> Email
    Services --> Storage
```

## Migration Strategy

1. **Phase 1**: Keep Firebase as-is, add backend for complex operations
2. **Phase 2**: Migrate Firestore data to PostgreSQL gradually
3. **Phase 3**: Replace Firebase Auth with custom JWT auth (optional)
4. **Phase 4**: Enable advanced features (AI analytics, complex reports)

## Next Steps

1. Set up backend project structure
2. Configure database (PostgreSQL recommended for relational data)
3. Implement authentication APIs
4. Create CRUD endpoints for each entity
5. Integrate with existing Firebase for storage
6. Add AI service integrations
7. Implement export functionality
8. Set up CI/CD pipeline
