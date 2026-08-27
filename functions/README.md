# Seller admin (Spark / no Blaze)

Cloud Functions require the Blaze plan. This app uses a **Spark-compatible** path instead:

1. Secondary Firebase Auth app → create client email/password (seller stays logged in)
2. Firestore rules → seller can read/write client `users/{uid}` plan fields
3. Password reset → Firebase email link (`sendPasswordResetEmail`)

## Deploy rules only (Spark OK)

```bash
npx firebase-tools@13 login --reauth
npm run deploy:rules
```

Or:

```bash
npx firebase-tools@13 deploy --only firestore:rules --project syndicpro-b4816
```

The `functions/` folder is unused unless you later upgrade to Blaze.
